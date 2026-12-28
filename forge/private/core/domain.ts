import { models } from "./models.ts";
import { z } from "zod";
import { drizzle } from "drizzle-orm/node-postgres";
import { records, one, type DB } from "./db.ts";
import { id, address } from "./auth.ts";
import { network } from "./solana.ts";
export const kinds = z.enum([
  "agent_memory",
  "agent_configurations",
  "agent_artifacts",
  "agent_permissions",
  "agent_dependencies",
  "conversation_contexts",
  "notification_preferences",
  "usage_limits",
  "feature_flags",
  "ideas",
  "project_versions",
  "project_research",
  "project_sources",
  "project_scores",
  "project_milestones",
  "project_roadmaps",
  "project_assets",
  "project_documents",
  "project_followers",
  "project_votes",
  "project_comments",
  "project_waitlists",
  "collaboration_requests",
  "community_rounds",
  "community_entries",
  "workspaces",
  "workspace_members",
  "repositories",
  "repository_connections",
  "development_tasks",
  "builds",
  "deployments",
  "workspace_artifacts",
  "workspace_versions",
  "security_reports",
  "risk_assessments",
  "risk_flags",
  "token_authorities",
  "holder_snapshots",
  "wallet_clusters",
  "development_evidence",
  "project_verifications",
  "market_tokens",
  "market_pairs",
  "market_snapshots",
  "watchlists",
  "watchlist_items",
  "trading_strategies",
  "trading_signals",
  "trading_orders",
  "trading_positions",
  "trading_history",
  "price_alerts",
  "tracked_wallets",
  "launches",
  "launch_configurations",
  "token_metadata",
  "token_allocations",
  "bonding_curves",
  "liquidity_pools",
  "launch_migrations",
  "creator_profiles",
  "creator_fees",
  "vesting_schedules",
  "staking_pools",
  "staking_positions",
  "staking_transactions",
  "reward_pools",
  "reward_distributions",
  "reward_snapshots",
  "reward_allocations",
  "reward_claims",
  "reward_vesting",
  "mining_preferences",
  "blockchain_events",
  "token_balances",
  "platform_fees",
  "fee_distributions",
  "ledger_entries",
]);
const financial = z
  .object({
    network,
    mint: z.union([address, z.literal("SOL")]),
    amount: z.string().regex(/^-?\d{1,78}$/),
    tx: id.optional(),
  })
  .strict();
export const record = z
  .object({
    project: id.optional(),
    parent: id.optional(),
    key: z.string().min(1).max(200),
    kind: kinds,
    body: z.record(z.unknown()),
    asset: financial.optional(),
  })
  .strict();
export async function append(
  c: DB,
  owner: string,
  input: z.input<typeof record>,
) {
  const { asset, ...r } = record.parse(input);
  r.body = models[r.kind].strict().parse(r.body);
  await c.query("select pg_advisory_xact_lock(hashtextextended($1,1))", [
    owner,
  ]);
  const { version } = await one(
    c,
    "select coalesce(max(version),0)+1 version from records where owner=$1 and project is not distinct from $2 and kind=$3 and key=$4",
    [owner, r.project, r.kind, r.key],
  );
  return (
    await drizzle(c)
      .insert(records)
      .values({ ...r, ...asset, owner, version })
      .returning()
  )[0];
}
export async function revisions(
  c: DB,
  owner: string,
  kind: z.infer<typeof kinds>,
  key: string,
  project?: string,
  before = 2147483647,
) {
  return (
    await c.query(
      "select * from records where owner=$1 and project is not distinct from $2 and kind=$3 and key=$4 and version<$5 order by version desc limit 50",
      [owner, project, kinds.parse(kind), key, before],
    )
  ).rows;
}
