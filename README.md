# port-doctor

**Stop guessing which port your dev server can use.** port-doctor checks whether local ports are free or taken, tells you what common service usually owns a port, and finds the next free port for you.

Zero dependencies. It checks a port by trying to bind it, so the answer matches what your server will actually see.

```bash
npx -y @reneturcios/port-doctor 3000 5173
```

## Quickstart

```bash
# check two common dev server ports
npx -y @reneturcios/port-doctor 3000 5173

# check a list and a range in one go
npx -y @reneturcios/port-doctor 80,3000-3002

# check ports and suggest the next 3 free ports
npx -y @reneturcios/port-doctor 3000 --find 3

# JSON for agents and CI
npx -y @reneturcios/port-doctor 3000 5173 --json
```

Example output:

```
3000  IN USE  (React/Next.js dev server)
5173  free
```

With `--find`:

```
3000  IN USE  (React/Next.js dev server)
Suggested free ports: 3001, 3002, 3003
```

## Usage

```
port-doctor <spec...> [--json] [--find <n>]
```

Each spec is a single port, a comma separated list, a range, or a mix:

- `3000` for a single port
- `3000,5173` for a list
- `3000-3005` for a range
- `80,3000-3002` for a mix

Ports must be between 1 and 65535. Duplicates are removed and results are sorted.

Known services include HTTP (80), HTTPS (443), React and Next.js dev servers (3000), Vite preview (4173), Vite dev server (5173), PostgreSQL (5432), Redis (6379), MySQL (3306), MongoDB (27017), Elasticsearch (9200), Ollama (11434), and more.

## Options

- `--json` prints the full report as JSON, with one result per port and any suggested free ports.
- `--find <n>` after the report, prints n suggested free ports, scanning upward from the highest checked port plus 1, or from 3000 when no port was checked.
- `--version` prints the version.
- `--help` prints the help text.

## Exit codes

- `0` means every checked port is free.
- `1` means at least one checked port is in use.
- `2` means a usage error, such as an invalid port, an invalid range, or an unknown option.

That makes port-doctor easy to use in scripts: run it before starting a server and branch on the exit code, or use `--json` and read the `inUse` field per port.

## Why

"Port already in use" is the most common way a local dev session starts, and the fix is always the same manual hunt: remember what usually runs on 3000, check whether anything is there, then guess another port and hope. port-doctor does that hunt in one command, names the service that usually owns the port, and hands you a free port that it verified by binding.

## License

MIT (c) Rene Turcios
