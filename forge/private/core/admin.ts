import { type DB, env, one, fail } from "./db.ts";
import { requireRole, id } from "./auth.ts";
import { control } from "./runs.ts";
import { features } from "./features.ts";
import { connectors } from "./registry.ts";
export async function admin(
  c: DB,
  user: any,
  path: string,
  method: string,
  body: unknown,
) {
  requireRole(user, "Administrator", "Operator");
  if (method === "POST" && path === "admin/helios/setup")
    return (await import("./helios/setup.ts")).inspectSetup(c, user, body);
  const [, area, run, action] = path.split("/");
  if (
    method === "POST" &&
    area === "jobs" &&
    ["pause", "cancel", "resume"].includes(action)
  ) {
    requireRole(user, "Administrator");
    const job = await one(
      c,
      "select owner,status from runs where id=$1 and finished is null for update",
      [id.parse(run)],
    );
    if (action === "resume" && job.status !== "PAUSED") fail(409);
    const result = await control(c, job.owner, run, action);
    await c.query(
      "insert into audit_logs(owner,action,resource) values($1,$2,$3)",
      [user.id, "admin." + action, run],
    );
    return result;
  }
  if (method !== "GET" || path !== "admin") fail(404);
  const privileged = user.roles.includes("Administrator");
  const rows = async (sql: string) => (await c.query(sql)).rows;
  return {
    overview: await one(
      c,
      `select (select count(*) from users) users,(select count(*) from organizations) organizations,(select count(*) from teams) teams,
    (select count(*) from files) files,(select coalesce(sum(bytes),0) from files) bytes,(select count(*) from notifications) notifications,
    (select count(*) from sentinel_watch where not paused) monitors,(select count(*) from helios_epochs) distributions,
    (select count(*) from genesis_receipts) receipts,(select max(observed) from helios_snapshots) last_snapshot,
    (select count(*) from helios_log where kind='retry') reconciliation_retries,
    exists(select 1 from studio_github_app) github_registration`,
    ),
    features: features(),
    providers: connectors().map(({ name, status }) => ({ name, status })),
    configuration: Object.fromEntries(
      [
        "GITHUB_CLIENT_ID",
        "GITHUB_CLIENT_SECRET",
        "JUPITER_API_KEY",
        "HELIUS_API_KEY",
        "HELIOS_STAKING_MINT_DEVNET",
        "HELIOS_STAKING_POOL_DEVNET",
        "HELIOS_MULTISIG_DEVNET",
        "GENESIS_HELIOS_RESERVE_AUTHORITY",
        "HELIOS_REWARDS_PROGRAM_DEVNET",
        "FORGE_REDDIT_TOKEN",
        "FORGE_PRODUCTHUNT_TOKEN",
      ].map((k) => [k, !!env[k]]),
    ),
    worker: {
      enabled: env.WORKER_ENABLED === "true",
      mode: env.WORKER_MODE === "embedded" ? "Embedded" : "External",
      lastCycle: env.ASTER_LAST_CYCLE
        ? new Date(Number(env.ASTER_LAST_CYCLE)).toISOString()
        : null,
    },
    queue: await rows(
      "select status,count(*) jobs from runs group by status order by status",
    ),
    migrations: await rows("select name from migrations order by name desc"),
    jobs: privileged
      ? await rows(
          "select id,agent,status,created from runs where finished is null order by created limit 50",
        )
      : [],
    requests: privileged
      ? await rows(
          "select owner,requested from account_requests where cancelled is null order by requested limit 50",
        )
      : [],
    audit: privileged
      ? await rows(
          "select action,created,owner,resource from audit_logs order by id desc limit 50",
        )
      : [],
  };
}
