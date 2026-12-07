import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:net";
import { checkPort, parsePortSpec, suggestFreePorts, WELL_KNOWN } from "../src/core.js";

function listenOnEphemeralPort(): Promise<{ server: Server; port: number }> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        reject(new Error("could not read ephemeral port"));
        return;
      }
      resolve({ server, port: address.port });
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

test("parsePortSpec parses a single port", () => {
  assert.deepEqual(parsePortSpec("3000"), [3000]);
});

test("parsePortSpec parses a comma list", () => {
  assert.deepEqual(parsePortSpec("3000,5173"), [3000, 5173]);
});

test("parsePortSpec parses a range", () => {
  assert.deepEqual(parsePortSpec("3000-3005"), [3000, 3001, 3002, 3003, 3004, 3005]);
});

test("parsePortSpec parses a mixed spec", () => {
  assert.deepEqual(parsePortSpec("80,3000-3002"), [80, 3000, 3001, 3002]);
});

test("parsePortSpec dedupes and sorts", () => {
  assert.deepEqual(parsePortSpec("5173,3000,3000,3001-3002"), [3000, 3001, 3002, 5173]);
});

test("parsePortSpec throws on invalid input", () => {
  assert.throws(() => parsePortSpec("abc"), /invalid port/);
  assert.throws(() => parsePortSpec(""), /invalid port spec/);
  assert.throws(() => parsePortSpec("3000-"), /invalid port range/);
  assert.throws(() => parsePortSpec("3005-3000"), /invalid port range/);
  assert.throws(() => parsePortSpec("3000,,5173"), /invalid port spec/);
});

test("parsePortSpec throws on out of range ports", () => {
  assert.throws(() => parsePortSpec("0"), /between 1 and 65535/);
  assert.throws(() => parsePortSpec("65536"), /between 1 and 65535/);
  assert.throws(() => parsePortSpec("3000-70000"), /between 1 and 65535/);
});

test("WELL_KNOWN covers common services", () => {
  assert.equal(WELL_KNOWN[80], "HTTP");
  assert.equal(WELL_KNOWN[443], "HTTPS");
  assert.equal(WELL_KNOWN[3000], "React/Next.js dev server");
  assert.equal(WELL_KNOWN[5173], "Vite dev server");
  assert.equal(WELL_KNOWN[4173], "Vite preview");
  assert.equal(WELL_KNOWN[5432], "PostgreSQL");
  assert.equal(WELL_KNOWN[6379], "Redis");
  assert.equal(WELL_KNOWN[27017], "MongoDB");
  assert.equal(WELL_KNOWN[3306], "MySQL");
  assert.equal(WELL_KNOWN[11434], "Ollama");
  assert.equal(WELL_KNOWN[11435], "Underkeel");
  assert.ok(Object.keys(WELL_KNOWN).length >= 20);
});

test("checkPort reports in use while a server is open and free after close", async () => {
  const { server, port } = await listenOnEphemeralPort();
  try {
    const whileOpen = await checkPort(port);
    assert.equal(whileOpen.port, port);
    assert.equal(whileOpen.host, "127.0.0.1");
    assert.equal(whileOpen.inUse, true);
  } finally {
    await closeServer(server);
  }
  const afterClose = await checkPort(port);
  assert.equal(afterClose.inUse, false);
});

test("suggestFreePorts returns free ports and skips an occupied one", async () => {
  const { server, port } = await listenOnEphemeralPort();
  try {
    const suggestions = await suggestFreePorts(port, 3);
    assert.equal(suggestions.length, 3);
    assert.ok(!suggestions.includes(port), "suggestions must not include the occupied port");
    for (const suggested of suggestions) {
      assert.ok(suggested > port, "suggestions scan upward from the start port");
      const check = await checkPort(suggested);
      assert.equal(check.inUse, false);
    }
  } finally {
    await closeServer(server);
  }
});
