#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { compareContracts, makeContract } from "../src/contract.js";

const VERSION = "0.1.0";
const HELP = `mcp-contract ${VERSION}\n\nTest the advertised tool contract of a local MCP server.\n\nUsage:\n  mcp-contract record [--out FILE] [--protocol legacy|auto|2026-07-28] -- COMMAND [ARGS...]\n  mcp-contract check  [--contract FILE] [--protocol legacy|auto|2026-07-28] -- COMMAND [ARGS...]\n\nCommands:\n  record   Connect once and write the current tools contract (default: mcp.contract.json)\n  check    Compare current tools with the saved contract; exit 1 on removals or changes\n\nOptions:\n  --out FILE        Output path for record (default: mcp.contract.json)\n  --contract FILE   Contract path for check (default: mcp.contract.json)\n  --protocol MODE   legacy (default), auto, or 2026-07-28\n  --timeout MS      Connection timeout (default: 15000)\n  -h, --help        Show help\n  -v, --version     Show version\n\nThe command after -- is launched as a child process. Its stderr is inherited. Tool calls are never run.\n`;

function parseArgs(argv) {
  const [action = "check", ...rest] = argv;
  if (action === "--help" || action === "-h") return { help: true };
  if (action === "--version" || action === "-v") return { version: true };
  if (!new Set(["record", "check"]).has(action)) throw new Error(`Unknown command: ${action}`);

  const separator = rest.indexOf("--");
  if (separator < 0 || separator === rest.length - 1) throw new Error("Provide the server command after --. Run mcp-contract --help.");
  const flags = rest.slice(0, separator);
  const command = rest.slice(separator + 1);
  const options = { action, command, file: action === "record" ? "mcp.contract.json" : "mcp.contract.json", protocol: "legacy", timeout: 15000 };

  for (let index = 0; index < flags.length; index += 1) {
    const flag = flags[index];
    if (flag === "--out" || flag === "--contract") {
      const value = flags[++index];
      if (!value) throw new Error(`${flag} needs a file path.`);
      options.file = value;
    } else if (flag === "--protocol") {
      const value = flags[++index];
      if (!new Set(["legacy", "auto", "2026-07-28"]).has(value)) throw new Error("--protocol must be legacy, auto, or 2026-07-28.");
      options.protocol = value;
    } else if (flag === "--timeout") {
      const value = Number(flags[++index]);
      if (!Number.isInteger(value) || value < 100 || value > 300000) throw new Error("--timeout must be between 100 and 300000 milliseconds.");
      options.timeout = value;
    } else throw new Error(`Unknown option: ${flag}`);
  }
  return options;
}

function versionOptions(protocol) {
  if (protocol === "auto") return { versionNegotiation: { mode: "auto" } };
  if (protocol === "2026-07-28") return { versionNegotiation: { mode: { pin: "2026-07-28" } } };
  return {};
}

async function inspectServer(command, protocol, timeout) {
  const transport = new StdioClientTransport({ command: command[0], args: command.slice(1), stderr: "inherit" });
  const client = new Client({ name: "mcp-contract", version: VERSION }, versionOptions(protocol));
  const withTimeout = (promise, label) => {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeout} ms.`)), timeout); }),
    ]).finally(() => clearTimeout(timer));
  };
  try {
    await withTimeout(client.connect(transport), "Connection");
    const result = await withTimeout(client.listTools(), "tools/list");
    return makeContract(result.tools, client.getProtocolEra() ?? "legacy");
  } finally {
    await client.close().catch(() => {});
  }
}

async function run(options) {
  const target = resolve(options.file);
  const current = await inspectServer(options.command, options.protocol, options.timeout);
  if (options.action === "record") {
    await writeFile(target, `${JSON.stringify(current, null, 2)}\n`, "utf8");
    console.log(`Recorded ${current.tools.length} tool${current.tools.length === 1 ? "" : "s"} to ${target}`);
    return 0;
  }

  let baseline;
  try {
    baseline = JSON.parse(await readFile(target, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") throw new Error(`No contract found at ${target}. Record one first with: mcp-contract record --out ${options.file} -- ${options.command.join(" ")}`);
    throw new Error(`Could not read contract ${target}: ${error.message}`);
  }
  if (baseline.contractVersion !== 1 || !Array.isArray(baseline.tools)) throw new Error("Unsupported or invalid contract file.");

  const { changes, hasBreakingChanges } = compareContracts(baseline, current);
  if (changes.length === 0) {
    console.log(`✓ Contract matches (${current.tools.length} tools, ${current.protocolEra} protocol).`);
    return 0;
  }
  for (const change of changes) {
    const marker = change.kind === "added" ? "+" : change.kind === "removed" ? "−" : "~";
    const detail = change.kind === "changed" ? changedFields(change.before, change.after) : "";
    console.log(`${marker} ${change.name}${change.breaking ? " (breaking)" : ""}${detail ? `: ${detail}` : ""}`);
  }
  console.log(`\n${changes.length} contract change${changes.length === 1 ? "" : "s"}. ${hasBreakingChanges ? "Review and re-record intentionally." : "Additions only; contract remains compatible."}`);
  return hasBreakingChanges ? 1 : 0;
}

function changedFields(before, after) {
  return ["title", "description", "inputSchema", "outputSchema", "annotations", "execution"]
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .join(", ");
}

export async function main(argv = process.argv.slice(2)) {
  try {
    const options = parseArgs(argv);
    if (options.help) { console.log(HELP); return 0; }
    if (options.version) { console.log(VERSION); return 0; }
    return await run(options);
  } catch (error) {
    console.error(`mcp-contract: ${error.message}`);
    return 2;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main();
}
