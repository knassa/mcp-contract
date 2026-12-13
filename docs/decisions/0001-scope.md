# Decision 0001: Start with local, read-only tool discovery

**Status:** Accepted for v0.1

## Context

MCP servers expose model-visible tool definitions. Changes to a definition can affect both protocol callers and model routing. MCP Contract should make that surface reviewable without adding another hosted dashboard or calling a model.

## Decision

The first release launches one local stdio server, requests its tool list, stores a normalized JSON snapshot, and compares a later snapshot in CI. It never calls advertised tools. Existing-tool changes fail the check; additions are reported as compatible by default.

The client uses the official MCP TypeScript SDK. Legacy negotiation is the default for compatibility and to avoid an extra probe process. Developers can select automatic negotiation or pin the modern `2026-07-28` protocol era explicitly.

## Trade-offs

- A user-supplied process still runs with the user's permissions. This is not a sandbox.
- A full tool definition can contain internal descriptions. The contract file must be reviewed before sharing.
- Treating all changes to an existing tool as breaking is conservative. In particular, a wording edit may be harmless, but still deserves a review because descriptions influence model selection.
- Remote HTTP servers and tool execution behavior are not covered in this release.

## References

- [MCP protocol version guide](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/protocol-versions.md)
- [MCP tool definition discovery](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-client.html#list-the-server-s-tools)
