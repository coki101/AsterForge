export const templates = {
  Researcher:
    "Compare three approaches to storing project notes. Cite the sources and explain the trade-offs.",
  Developer:
    "Review the latest changes for regressions and suggest focused tests for each risk.",
  "Solana Analyst":
    "Summarize network activity for the past week using public data. Include sources and timestamps.",
} as const;
export const formats = ["Brief", "Checklist", "Report"] as const;
export type Draft = {
  role: keyof typeof templates;
  goal: string;
  format: (typeof formats)[number];
};
export type Agent = Draft & { id: string };
export type Run = {
  id: string;
  agent_id: string;
  created_at: string;
  status: "queued" | "running" | "failed" | "cancelled" | "completed";
};
export type API = {
  "GET /me": { id: string };
  "POST /agents": Agent;
  "GET /agents": Agent[];
  "GET /runs": Run[];
  "POST /runs": Run;
};
export function parseDraft(input: unknown): Draft {
  const d = input as Draft;
  if (
    !d ||
    Object.keys(d).length !== 3 ||
    typeof d.role !== "string" ||
    !Object.hasOwn(templates, d.role) ||
    !formats.includes(d.format) ||
    typeof d.goal !== "string" ||
    !d.goal.trim() ||
    d.goal.length > 1500 ||
    /\u0000|(?:password|token|api[_ -]?key)\s*[:=]|-----BEGIN .*PRIVATE KEY|\b(?:sk-|ghp_|github_pat_)[\w-]{10,}/i.test(
      d.goal,
    )
  )
    throw Error("Use a mission of 1–1500 characters without credentials.");
  return { role: d.role, goal: d.goal.trim(), format: d.format };
}
