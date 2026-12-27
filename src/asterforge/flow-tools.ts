/** Fixed pure text tools. No filesystem, shell, network or credentials. */
export const flowTools = {
  trim: {
    id: "trim",
    name: "Trim whitespace",
    description: "Remove leading and trailing whitespace.",
    inputSchema: { type: "string" },
    permission: "text-only",
    available: true,
    execute: (text: string) => text.trim(),
  },
  length: {
    id: "length",
    name: "Count Unicode characters",
    description: "Count Unicode code points.",
    inputSchema: { type: "string" },
    permission: "text-only",
    available: true,
    execute: (text: string) => String([...text].length),
  },
} as const;
export type FlowToolId = keyof typeof flowTools;
export function isFlowTool(id: string): id is FlowToolId {
  return Object.hasOwn(flowTools, id);
}
