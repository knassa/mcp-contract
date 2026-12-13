export const CONTRACT_VERSION = 1;

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]));
  }
  return value;
}

export function normalizeTools(tools) {
  return [...tools]
    .map((tool) => sorted({
      name: tool.name,
      ...(tool.title ? { title: tool.title } : {}),
      ...(tool.description !== undefined ? { description: tool.description } : {}),
      inputSchema: tool.inputSchema,
      ...(tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
      ...(tool.annotations ? { annotations: tool.annotations } : {}),
      ...(tool.execution ? { execution: tool.execution } : {}),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function makeContract(tools, protocolEra = "legacy") {
  return {
    contractVersion: CONTRACT_VERSION,
    protocolEra,
    recordedAt: new Date().toISOString(),
    tools: normalizeTools(tools),
  };
}

export function compareContracts(before, after) {
  const oldTools = new Map(before.tools.map((tool) => [tool.name, tool]));
  const newTools = new Map(after.tools.map((tool) => [tool.name, tool]));
  const changes = [];

  for (const [name, oldTool] of oldTools) {
    const newTool = newTools.get(name);
    if (!newTool) {
      changes.push({ kind: "removed", name, breaking: true, before: oldTool });
    } else if (JSON.stringify(sorted(oldTool)) !== JSON.stringify(sorted(newTool))) {
      changes.push({ kind: "changed", name, breaking: true, before: oldTool, after: newTool });
    }
  }
  for (const [name, newTool] of newTools) {
    if (!oldTools.has(name)) changes.push({ kind: "added", name, breaking: false, after: newTool });
  }

  changes.sort((a, b) => a.name.localeCompare(b.name));
  return { changes, hasBreakingChanges: changes.some((change) => change.breaking) };
}
