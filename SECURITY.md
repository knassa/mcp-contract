# Security policy

## Reporting a vulnerability

Please do not report vulnerabilities in a public issue. Use GitHub's **Report a vulnerability** flow on this repository to contact the maintainer privately. Include the affected version, a minimal reproduction, and the impact you observed.

## Scope and design

MCP Contract launches the command explicitly supplied after `--`, connects over stdio, and requests `tools/list`. It never invokes advertised tools. Do not point it at a command you do not trust: the server process has the permissions of the user running the CLI.

Contract files can contain internal tool descriptions and schemas. Review them before committing or sharing them. This scanner is not a sandbox, malware detector, or guarantee that an MCP server is safe.
