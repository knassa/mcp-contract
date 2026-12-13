<div align="center">

# MCP Contract

**Catch MCP tool changes before they surprise your agents.**

Snapshot a server's advertised tools, then check for changes in CI. Read-only by default. No model API key, database, or hosted service.

[![CI](https://github.com/knassa/mcp-contract/actions/workflows/ci.yml/badge.svg)](https://github.com/knassa/mcp-contract/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

</div>

MCP servers advertise tools to agent hosts. A tool can keep working for a human caller while becoming harder for an agent to select after its name, schema, safety annotation, or description changes. MCP Contract snapshots that advertised surface and reports drift without calling any tools.

## Quick start

Requirements: Node.js 20 or later and an MCP server that can run over stdio.

```sh
git clone https://github.com/knassa/mcp-contract.git
cd mcp-contract
npm install
npm link

# Capture the server's advertised tools once
mcp-contract record -- npx -y @modelcontextprotocol/server-memory

# Check the same server against the committed contract
mcp-contract check -- npx -y @modelcontextprotocol/server-memory
```

Commit the generated `mcp.contract.json` beside your server. Run `check` on every pull request that changes the server.

## Example output

```text
~ search_documents (breaking): description, inputSchema
- delete_document (breaking)
+ list_collections

3 contract changes. Review and re-record intentionally.
```

Additions are compatible by default. Removals and changes to an existing tool are reported as breaking because schemas affect calls and descriptions can affect model tool selection. A changed description does not prove behavior is broken; it signals a change that deserves human review.

## CI

```yaml
name: MCP contract
on:
  pull_request:
    paths:
      - "src/mcp-server/**"
      - "mcp.contract.json"
      - ".github/workflows/mcp-contract.yml"

jobs:
  contract:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
        working-directory: tools/mcp-contract
      - run: npx mcp-contract check -- node ../../src/mcp-server/index.js
        working-directory: tools/mcp-contract
```

Adapt the working directories and server command to your repository. The workflow runs the server command you provide, so review it like any other CI process.

## Commands

| Command | What it does |
| --- | --- |
| `mcp-contract record -- COMMAND [ARGS...]` | Connect, list tools, and write `mcp.contract.json` |
| `mcp-contract check -- COMMAND [ARGS...]` | Compare the current tool list with the saved contract |

Options:

```text
--out FILE        Record output path (default: mcp.contract.json)
--contract FILE   Contract path to check (default: mcp.contract.json)
--protocol MODE  legacy (default), auto, or 2026-07-28
--timeout MS      Request timeout (default: 15000)
```

MCP's current `2026-07-28` protocol era removed the old initialize handshake. `legacy` is the default for broad compatibility with existing servers. Use `--protocol auto` to probe and fall back, or `--protocol 2026-07-28` to require the modern protocol. See the [official protocol-version guide](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/protocol-versions.md) before changing CI behavior; auto negotiation can start a short-lived probe process.

## What is captured

- Tool names, titles, and descriptions
- Input and output JSON Schemas
- Tool annotations and execution hints, when present
- Protocol era used for the connection

Object keys are normalized and tools sorted by name so irrelevant ordering changes do not create diffs. The timestamp is informational and is ignored when comparing tool entries.

## Safety and limits

- The CLI launches the server command after `--` as a subprocess. It does not use a shell.
- It requests only the advertised tool list. It never calls a tool or contacts a model provider.
- Local contracts are written to the path you select. Review them before committing; tool descriptions may contain internal implementation details.
- The contract is an inventory of advertised metadata, not a proof that a server behaves correctly or is safe.
- A changed existing tool is conservatively marked breaking. Review the diff and update the snapshot intentionally with `record`.
- This first release supports local stdio servers. Remote HTTP endpoints, tool execution tests, and automatic fixes are out of scope.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before contributing. Please include a small reproduction and explain how a change affects the CLI's safety boundary.

## License

MIT. See [LICENSE](LICENSE).
