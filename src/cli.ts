#!/usr/bin/env node
import { checkPort, parsePortSpec, suggestFreePorts, type PortCheck } from "./core.js";

const VERSION = "1.0.0";

function usage(): string {
  return [
    `port-doctor ${VERSION}`,
    "",
    "Check whether local ports are free or taken, what common service usually owns them, and find the next free port.",
    "",
    "Usage:",
    "  port-doctor <spec...> [--json] [--find <n>]",
    "",
    "Specs:",
    "  3000            a single port",
    "  3000,5173       a comma separated list",
    "  3000-3005       a range",
    "  80,3000-3002    a mix of ports and ranges",
    "",
    "Options:",
    "  --json       Print the full report as JSON (for agents and CI).",
    "  --find <n>   After the report, print n suggested free ports.",
    "  --version    Print the version.",
    "  --help       Print this help.",
    "",
    "Exit codes: 0 = all checked ports are free, 1 = at least one checked port is in use, 2 = usage error.",
  ].join("\n");
}

async function main(argv: string[]): Promise<number> {
  const args = argv.slice(2);
  if (args.includes("--version") || args.includes("-v")) {
    console.log(VERSION);
    return 0;
  }
  if (args.includes("--help") || args.includes("-h")) {
    console.log(usage());
    return 0;
  }

  const json = args.includes("--json");
  const specs: string[] = [];
  let findCount: number | null = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--json") {
      continue;
    } else if (arg === "--find") {
      const value = args[i + 1];
      if (value === undefined || value.startsWith("-")) {
        console.error("error: --find requires a positive integer argument");
        console.error(usage());
        return 2;
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 1) {
        console.error(`error: --find requires a positive integer, got "${value}"`);
        console.error(usage());
        return 2;
      }
      findCount = parsed;
      i++;
    } else if (arg.startsWith("--find=")) {
      const value = arg.slice("--find=".length);
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 1) {
        console.error(`error: --find requires a positive integer, got "${value}"`);
        console.error(usage());
        return 2;
      }
      findCount = parsed;
    } else if (arg.startsWith("-")) {
      console.error(`error: unknown option "${arg}"`);
      console.error(usage());
      return 2;
    } else {
      specs.push(arg);
    }
  }

  if (specs.length === 0 && findCount === null) {
    console.error(usage());
    return 2;
  }

  let ports: number[] = [];
  try {
    const all = new Set<number>();
    for (const spec of specs) {
      for (const port of parsePortSpec(spec)) {
        all.add(port);
      }
    }
    ports = [...all].sort((a, b) => a - b);
  } catch (err) {
    console.error(`error: ${(err as Error).message}`);
    return 2;
  }

  const results: PortCheck[] = [];
  for (const port of ports) {
    results.push(await checkPort(port));
  }

  let suggestions: number[] = [];
  if (findCount !== null) {
    const start = ports.length > 0 ? ports[ports.length - 1] + 1 : 3000;
    try {
      suggestions = await suggestFreePorts(start, findCount);
    } catch (err) {
      console.error(`error: ${(err as Error).message}`);
      return 2;
    }
  }

  if (json) {
    const report: { results: PortCheck[]; suggestions?: number[] } = { results };
    if (findCount !== null) {
      report.suggestions = suggestions;
    }
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const result of results) {
      if (result.inUse) {
        if (result.service) {
          console.log(`${result.port}  IN USE  (${result.service})`);
        } else {
          console.log(`${result.port}  IN USE`);
        }
      } else {
        console.log(`${result.port}  free`);
      }
    }
    if (findCount !== null) {
      console.log(`Suggested free ports: ${suggestions.join(", ")}`);
    }
  }

  if (results.some((r) => r.inUse)) return 1;
  return 0;
}

main(process.argv).then(
  (code) => process.exit(code),
  (err) => {
    console.error(`error: ${(err as Error).message}`);
    process.exit(2);
  },
);
