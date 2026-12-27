export const nodeKinds = [
  "Manual Trigger",
  "Schedule Trigger",
  "Event Trigger",
  "AI Prompt",
  "Ollama Model",
  "AI Agent",
  "Condition",
  "Router",
  "Merge",
  "OpenHands Task",
  "Tool Execution",
  "Result",
  "Notification",
] as const;
export type NodeKind = (typeof nodeKinds)[number];
export type FlowNode = {
  id: string;
  kind: NodeKind;
  name: string;
  x: number;
  y: number;
  prompt: string;
  model: string;
  profile: string;
};
export type Edge = { from: string; to: string; branch?: "true" | "false" };
export type Graph = { nodes: FlowNode[]; edges: Edge[] };
export const supported = new Set<NodeKind>([
  "Manual Trigger",
  "AI Prompt",
  "Ollama Model",
  "Merge",
  "Result",
  "AI Agent",
  "OpenHands Task",
  "Condition",
  "Router",
  "Tool Execution",
]);
export function validateGraph(
  graph: Graph,
  models: string[],
): { errors: string[]; order: FlowNode[] } {
  const errors: string[] = [],
    order: FlowNode[] = [];
  if (!graph.nodes.length || graph.nodes.length > 50)
    errors.push("Add 1–50 nodes.");
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const parents = new Map(graph.nodes.map((n) => [n.id, [] as string[]]));
  const children = new Map(graph.nodes.map((n) => [n.id, [] as string[]]));
  if (byId.size !== graph.nodes.length) errors.push("Duplicate node IDs.");
  for (const e of graph.edges) {
    if (
      !byId.has(e.from) ||
      !byId.has(e.to) ||
      e.from === e.to ||
      children.get(e.from)?.includes(e.to)
    ) {
      errors.push("Invalid or duplicate connection.");
      continue;
    }
    children.get(e.from)?.push(e.to);
    parents.get(e.to)?.push(e.from);
  }
  for (const e of graph.edges) {
    const source = byId.get(e.from);
    if (source && ["Condition", "Router"].includes(source.kind)) {
      if (e.branch !== "true" && e.branch !== "false")
        errors.push(source.name + ": select a true or false output port.");
      if (
        graph.edges.filter((x) => x.from === e.from && x.branch === e.branch)
          .length !== 1
      )
        errors.push(source.name + ": each branch permits one connection.");
    } else if (e.branch)
      errors.push(
        "Branch ports are only available on Condition and Router nodes.",
      );
  }
  for (const n of graph.nodes) {
    const count = parents.get(n.id)?.length ?? 0;
    if (!supported.has(n.kind))
      errors.push(n.name + ": execution not implemented.");
    if (
      n.kind === "Manual Trigger"
        ? count !== 0
        : count === 0 || (count > 1 && n.kind !== "Merge")
    )
      errors.push(n.name + ": invalid input count.");
    if (n.kind === "Result" && children.get(n.id)?.length)
      errors.push(n.name + ": Result has no output port.");
    if (
      ["Condition", "Router"].includes(n.kind) &&
      (!n.prompt.trim() ||
        !graph.edges.some((e) => e.from === n.id && e.branch === "true") ||
        !graph.edges.some((e) => e.from === n.id && e.branch === "false"))
    )
      errors.push(
        n.name + ": enter a contains-text rule and connect both branch ports.",
      );
    if (n.kind === "Tool Execution" && !["trim", "length"].includes(n.prompt))
      errors.push(n.name + ": choose an authorized text tool.");
    if (n.kind === "AI Prompt" && !n.prompt.trim())
      errors.push(n.name + ": prompt required.");
    if (
      ["Ollama Model", "AI Agent", "OpenHands Task"].includes(n.kind) &&
      !models.includes(n.model)
    )
      errors.push(n.name + ": select an installed model.");
    if (
      ["AI Agent", "OpenHands Task"].includes(n.kind) &&
      (!n.profile || !n.prompt.trim())
    )
      errors.push(n.name + ": profile and instructions required.");
  }
  if (graph.nodes.filter((n) => n.kind === "Manual Trigger").length !== 1)
    errors.push("Exactly one manual trigger is required.");
  const degrees = new Map([...parents].map(([id, p]) => [id, p.length]));
  const queue = graph.nodes.filter((n) => degrees.get(n.id) === 0);
  while (queue.length) {
    const n = queue.shift()!;
    order.push(n);
    for (const id of children.get(n.id) ?? []) {
      const d = (degrees.get(id) ?? 0) - 1;
      degrees.set(id, d);
      if (d === 0) queue.push(byId.get(id)!);
    }
  }
  if (order.length !== graph.nodes.length)
    errors.push("Cycles are not supported.");
  return { errors, order };
}
