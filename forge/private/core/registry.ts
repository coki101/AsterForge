import { z } from "zod";
import { configured, provider, providers, keys } from "./providers.ts";
import { env } from "./db.ts";
export const agent = z.enum([
  "prometheus",
  "genesis",
  "sentinel",
  "helios",
  "nexus",
]);
export const modules = [
  "forge",
  "workspaces",
  "security",
  "markets",
  "trading",
  "launchpad",
  "staking",
  "rewards",
  "portfolio",
] as const;
const catalog = {
  prometheus: [
    "AI Venture Builder",
    "The Forge",
    "idea analysis,market research,opportunity discovery,business planning,product architecture,code generation,project management,development orchestration",
  ],
  genesis: [
    "AI Launchpad",
    "Launchpad",
    "token creation,tokenomics,launch configuration,bonding curves,liquidity management,launch monitoring",
  ],
  sentinel: [
    "AI Security",
    "Intelligence",
    "token analysis,wallet intelligence,risk assessment,development verification,security reporting",
  ],
  helios: [
    "AI Launchpool",
    "Launchpool",
    "staking management,reward allocation,distribution management,mining preferences,claim tracking",
  ],
  nexus: [
    "AI Trading",
    "Trading Terminal",
    "market discovery,market analysis,strategy execution,wallet tracking,price monitoring,trading intelligence",
  ],
};
export function config(id: string, fallback = false) {
  const prefix = fallback ? "AI_FALLBACK_" : "AI_" + id.toUpperCase() + "_";
  return {
    provider: provider.safeParse(
      env[prefix + "PROVIDER"] || (!fallback && env.AI_DEFAULT_PROVIDER),
    ).data,
    model: env[prefix + "MODEL"] || (!fallback && env.AI_DEFAULT_MODEL) || "",
  };
}
export const agents = () =>
  agent.options.map((id) => {
    const [role, module, list] = catalog[id],
      c = config(id);
    return {
      id,
      name: id.toUpperCase(),
      role,
      module,
      capabilities: [
        { name: "context", status: "AVAILABLE" },
        {
          name: "chat",
          status:
            c.provider && c.model && configured(c.provider)
              ? "AVAILABLE"
              : "NOT_CONFIGURED",
        },
        ...list.split(",").map((name) => ({ name, status: "NOT_IMPLEMENTED" })),
      ],
    };
  });
export const step = z.object({
  agent,
  action: z.enum(["context", "chat", "structured"]),
  after: z.array(z.number().int().min(0)).max(5).default([]),
  needsInput: z.boolean().default(false),
  approval: z.boolean().default(false),
  whenContains: z.string().min(1).max(80).optional(),
});
export const plan = z.object({
  project: z.string().uuid().optional(),
  conversation: z.string().uuid().optional(),
  parent: z.string().uuid().optional(),
  prompt: z.string().trim().min(1).max(4000),
  steps: z
    .array(step)
    .min(1)
    .max(5)
    .refine((a) => a.every((s, i) => s.after.every((n) => n < i))),
  priority: z.number().int().min(0).max(5).default(0),
  delay: z.number().int().min(0).max(3600).default(0),
});
export type Plan = z.infer<typeof plan>;
export function connectors() {
  function connector(
    id: string,
    status: string,
    requiredCredentials: string[] = [],
    capabilities: string[] = [],
  ) {
    return {
      id,
      name: id,
      configuration: { managedBy: "server" },
      requiredCredentials,
      capabilities,
      status,
      enabled: status === "CONFIGURED",
      lastError: null,
    };
  }
  return [
    ...providers.map((p) =>
      connector(
        p,
        configured(p) ? "CONFIGURED" : "NOT_CONFIGURED",
        [keys[p]],
        ["chat", "structured"],
      ),
    ),
    connector("Phantom", "CLIENT_REQUIRED", [], ["signMessage"]),
    connector("GitHub", "CONFIGURED", [], ["public repository metadata"]),
    connector(
      "Solana RPC",
      "CONFIGURED",
      [],
      ["read", "prepare devnet/testnet"],
    ),
    connector("LangGraph", "CONFIGURED", [], ["routing", "tools"]),
    connector(
      "Neon",
      env.DATABASE_URL?.includes(".neon.tech")
        ? "CONFIGURED"
        : "NOT_CONFIGURED",
      ["DATABASE_URL"],
      ["persistence"],
    ),
    connector("Helius", env.HELIUS_API_KEY ? "CONFIGURED" : "NOT_CONFIGURED", [
      "HELIUS_API_KEY",
    ]),
    connector(
      "pg-boss",
      env.WORKER_ENABLED === "true" ? "CONFIGURED" : "DISABLED",
    ),
    connector(
      "S3",
      ["s3", "r2"].includes(env.STORAGE_PROVIDER || "") &&
        env.S3_BUCKET &&
        env.S3_ACCESS_KEY_ID &&
        env.S3_SECRET_ACCESS_KEY
        ? "CONFIGURED"
        : "NOT_CONFIGURED",
      ["S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"],
    ),
    ...[
      "OpenHands",
      "Meteora DBC",
      "Meteora DAMM v2",
      "Jupiter",
      "DexScreener",
      "Pump.fun",
      "RugCheck",
      "SPL Token Staking",
      "Solana Foundation Rewards",
      "Web Research",
      "Render API",
    ].map((p) => connector(p, "NOT_IMPLEMENTED")),
  ];
}
