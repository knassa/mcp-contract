# Contributing

Thanks for helping make MCP changes easier to review. Please open an issue for larger features so their scope can be discussed before implementation.

## Development

1. Use Node.js 20 or newer.
2. Run `npm install`.
3. Run `npm run check` before opening a pull request.
4. Keep the CLI read-only with respect to MCP tool execution unless a separately reviewed feature explicitly changes that boundary.

The built-in Node.js test runner is used for future regression coverage. Add focused tests when changing contract normalization or comparison behavior.

## Pull requests

- Explain the user problem and the behavior change.
- Include a before/after CLI example for output changes.
- Update the README and changelog when user-facing behavior changes.
- Avoid adding telemetry, network calls, or model-provider dependencies.
- Do not include real credentials, private prompts, or production traces in fixtures.
