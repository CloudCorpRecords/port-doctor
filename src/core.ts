import { createServer } from "node:net";

export const WELL_KNOWN: Record<number, string> = {
  22: "SSH",
  25: "SMTP",
  53: "DNS",
  80: "HTTP",
  443: "HTTPS",
  1433: "SQL Server",
  3000: "React/Next.js dev server",
  3306: "MySQL",
  4173: "Vite preview",
  5173: "Vite dev server",
  5432: "PostgreSQL",
  5672: "RabbitMQ",
  6379: "Redis",
  8000: "HTTP alternate",
  8080: "HTTP proxy/alternate",
  9200: "Elasticsearch",
  9229: "Node.js inspector",
  11434: "Ollama",
  11435: "Underkeel",
  27017: "MongoDB",
};

export interface PortCheck {
  port: number;
  host: string;
  inUse: boolean;
  service: string | null;
}

function validatePort(port: number, spec: string): number {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`invalid port "${port}" in spec "${spec}": ports must be integers between 1 and 65535`);
  }
  return port;
}

export function parsePortSpec(spec: string): number[] {
  if (typeof spec !== "string" || spec.trim().length === 0) {
    throw new Error(`invalid port spec "${spec}": spec must not be empty`);
  }
  const ports = new Set<number>();
  for (const rawPart of spec.split(",")) {
    const part = rawPart.trim();
    if (part.length === 0) {
      throw new Error(`invalid port spec "${spec}": empty entry in list`);
    }
    if (part.includes("-")) {
      const pieces = part.split("-");
      if (pieces.length !== 2 || pieces[0].trim() === "" || pieces[1].trim() === "") {
        throw new Error(`invalid port range "${part}" in spec "${spec}": expected a range like 3000-3005`);
      }
      const startRaw = pieces[0].trim();
      const endRaw = pieces[1].trim();
      if (!/^\d+$/.test(startRaw) || !/^\d+$/.test(endRaw)) {
        throw new Error(`invalid port range "${part}" in spec "${spec}": range bounds must be integers between 1 and 65535`);
      }
      const start = validatePort(Number(startRaw), spec);
      const end = validatePort(Number(endRaw), spec);
      if (end < start) {
        throw new Error(`invalid port range "${part}" in spec "${spec}": range end must be greater than or equal to range start`);
      }
      for (let p = start; p <= end; p++) {
        ports.add(p);
      }
    } else {
      if (!/^\d+$/.test(part)) {
        throw new Error(`invalid port "${part}" in spec "${spec}": ports must be integers between 1 and 65535`);
      }
      ports.add(validatePort(Number(part), spec));
    }
  }
  return [...ports].sort((a, b) => a - b);
}

export function checkPort(port: number, host = "127.0.0.1"): Promise<PortCheck> {
  const service = WELL_KNOWN[port] ?? null;
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE") {
        resolve({ port, host, inUse: true, service });
      } else {
        // Any other bind error (for example EACCES on a privileged port)
        // means the port cannot be taken by this process, so report it
        // as in use rather than claiming it is free.
        resolve({ port, host, inUse: true, service });
      }
    });
    server.once("listening", () => {
      server.close(() => {
        resolve({ port, host, inUse: false, service });
      });
    });
    server.listen(port, host);
  });
}

export async function suggestFreePorts(fromPort: number, count: number, host = "127.0.0.1"): Promise<number[]> {
  if (!Number.isInteger(fromPort) || fromPort < 1 || fromPort > 65535) {
    throw new Error(`invalid start port "${fromPort}": ports must be integers between 1 and 65535`);
  }
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`invalid count "${count}": count must be a positive integer`);
  }
  const found: number[] = [];
  const last = Math.min(65535, fromPort + 500);
  for (let port = fromPort; port <= last && found.length < count; port++) {
    const result = await checkPort(port, host);
    if (!result.inUse) {
      found.push(port);
    }
  }
  return found;
}
