import { z } from "zod";
import type { Pool } from "pg";
import { tx, one, fail, emit, type DB } from "../db.ts";
import { requireRole } from "../auth.ts";
import { blocked } from "../nexus/risk.ts";
import { configured, enabled, pool, log } from "./staking.ts";
const uuid = z.string().uuid();
const settings = z.object({
  strategy: z.enum(["Auto", "Selective", "Smart", "Sector"]).default("Auto"),
  selections: z.array(uuid).max(100).default([]),
  sectors: z.array(z.string().trim().min(1).max(60)).max(25).default([]),
  leaderboard: z.boolean().default(false),
  minScore: z.number().int().min(83).max(100).default(83),
});
const listing = `select l.id,l.published->>'name' as name,l.published->>'symbol' symbol,l.published->>'rewardDays' as reward_days,l.published->>'rewardCliff' as reward_cliff,l.published->>'sector' sector,l.chain->>'mint' mint,l.chain->>'network' network,l.chain->>'reserve' reserve,l.chain->>'state' phase,l.chain->>'graduatedPool' graduated,
 r.amount,r.signature,r.vault,r.slot,e.root,e.total,e.policy,e.start_at,e.end_at,e.manifest->>'distribution' distribution,e.manifest->>'end' vesting_end,jsonb_array_length(e.manifest->'shares') participants,
 (select data->'assessment' from sentinel_reports where mint=l.chain->>'mint' and l.chain->>'network'='mainnet-beta' order by observed desc limit 1) risk
 from genesis_launches l left join genesis_receipts r on r.launch=l.id and r.signature=l.chain->>'receipt' and r.network=l.chain->>'network' left join helios_epochs e on e.launch=l.id
 where l.published is not null and not l.hidden`;
export async function catalogue(c: DB, path: string, q: URLSearchParams) {
  const [, key] = path.replace("helios/reserves", "launchpool").split("/");
  if (path === "helios/statistics")
    return one(
      c,
      `select (select count(*) from genesis_launches where published is not null and not hidden) listings,(select count(*) from helios_epochs) epochs,(select count(*) from helios_snapshots where pool=$1) observations,(select max(observed) from helios_snapshots where pool=$1) latest`,
      [pool || null],
    );
  if (path === "helios/leaderboard") {
    const days = z.enum(["7", "30", "90", "all"]).parse(q.get("days") || "7");
    return (
      await c.query(
        `with latest as (select positions from helios_snapshots where pool=$1 and observed>extract(epoch from now())-180 order by slot desc limit 1)
 select left(u.wallet,4)||'…'||right(u.wallet,4) as alias,sum((p.value->>'amount')::numeric)::text as amount,sum((p.value->>'weight')::numeric)::text as weight,min((p.value->>'since')::bigint) since from latest,jsonb_each(positions) p join users u on u.wallet=p.value->>'wallet' join helios_preferences h on h.owner=u.id where h.settings->>'leaderboard'='true' and ($2::int=0 or (p.value->>'since')::bigint>=extract(epoch from now())-86400*$2) group by u.wallet order by sum((p.value->>'weight')::numeric) desc limit 50`,
        [pool || null, days === "all" ? 0 : Number(days)],
      )
    ).rows;
  }
  const id =
    key && !["upcoming", "active", "completed"].includes(key)
      ? uuid.parse(key)
      : null;
  const rows = (
    await c.query(
      listing +
        " and ($1::uuid is null or l.id=$1) order by l.published_at desc limit 100",
      [id],
    )
  ).rows.map((x) => {
    const reason = blocked(x.risk, x.mint);
    return {
      ...x,
      risk: undefined,
      reason,
      score: x.risk?.score,
      coverage: x.risk?.coverage,
      status: x.root
        ? "SNAPSHOT_CLOSED"
        : x.signature
          ? x.reserve==="FUNDED"?"RECEIPT_RECORDED":"RESERVE_MISMATCH"
          : "AWAITING_FUNDING",
    };
  });
  if (id) return rows[0] ?? fail(404);
  return rows.filter((x) =>
    key === "upcoming"
      ? !x.signature
      : key === "active"
        ? x.signature && !x.root
        : key === "completed"
          ? !!x.root
          : true,
  );
}
export async function privateApi(
  c: DB,
  u: any,
  path: string,
  method: string,
  b: any,
) {
  const [group, key, op, action] = path.split("/"),
    get = method === "GET";
  if (!get && method !== "POST") fail(405);
  if (path === "helios/dashboard" && get)
    return one(
      c,
      `select (select count(*) from projects where owner=$1) projects,(select count(*) from development where owner=$1) workspaces,(select count(*) from sentinel_watch where owner=$1) watches,(select count(*) from genesis_launches where owner=$1) launches,(select count(*) from nexus_log where owner=$1) market_events,(select count(*) from notifications where owner=$1) notifications,(select count(*) from helios_epochs where manifest->'shares' @> jsonb_build_array(jsonb_build_object('wallet',$2::text))) allocations`,
      [u.id, u.wallet],
    );
  if (
    group === "helios" &&
    ["preferences", "selections", "sectors", "strategies"].includes(key)
  ) {
    if (get)
      return settings.parse(
        (
          await c.query(
            "select settings from helios_preferences where owner=$1",
            [u.id],
          )
        ).rows[0]?.settings || {},
      );
    const prefs = settings.parse(b);
    await c.query(
      "insert into helios_preferences(owner,settings) values($1,$2) on conflict(owner) do update set settings=excluded.settings,updated=now()",
      [u.id, prefs],
    );
    await emit(c, u.id, "helios.preferences.updated", {
      strategy: prefs.strategy,
    });
    return prefs;
  }
  if (!get && key === "reserves" && action === "reconcile") {
    requireRole(u, "Administrator");
    return (await import("./rewards.ts")).close(c, uuid.parse(op));
  }
  if (!get && key === "reserves" && action === "proposal") {
    requireRole(u, "Administrator");
    return (await import("./rewards.ts")).inspect(
      c,
      u,
      uuid.parse(op),
      "proposal",
    );
  }
  if (group !== "rewards" && path !== "helios/portfolio") fail(404);
  if (get && key === "history")
    return (
      await c.query(
        "select data,created from helios_log where owner=$1 and kind='claim.observed' order by created desc limit 100",
        [u.id],
      )
    ).rows;
  const rows = (
    await c.query(
      `select e.launch,e.policy,e.total,e.signature,e.network,e.pool,e.root,e.manifest->>'mint' mint,e.manifest->>'distribution' distribution,e.manifest->>'vault' vault,e.manifest->>'mode' as mode,e.manifest->>'cliff' as cliff,e.manifest->>'start' as start,e.manifest->>'end' as finish,x.value as share,(select data from helios_log h where h.launch=e.launch and h.owner=$2 and h.kind='claim.observed' order by created desc limit 1) verified from helios_epochs e cross join lateral jsonb_array_elements(e.manifest->'shares') x where x.value->>'wallet'=$1 order by e.created desc limit 100`,
      [u.wallet, u.id],
    )
  ).rows;
  if (get) {
    if (key === "claimed" || key === "claimable")
      return rows.filter((r) => BigInt(r.verified?.[key] || 0) > 0n);
    if (key === "pending")
      return rows.filter(
        (r) => !r.verified || BigInt(r.verified.claimed) < BigInt(r.share.raw),
      );
    if (group === "rewards" && key)
      return rows.find((r) => r.launch === uuid.parse(key)) ?? fail(404);
    return rows;
  }
  const { inspect } = await import("./rewards.ts");
  if (key === "claim-all" && op === "prepare") {
    const ids = z.array(uuid).min(1).max(4).parse(b.launches);
    const prepared = [];
    for (const id of new Set(ids)) {
      try {
        prepared.push({ id, ...(await inspect(c, u, id, "prepare")) });
      } catch {
        prepared.push({ id, status: "UNAVAILABLE" });
      }
    }
    return prepared;
  }
  if (key === "reconcile")
    return inspect(c, u, uuid.parse(b.launch), "reconcile");
  if (op === "claim" && action === "prepare")
    return inspect(c, u, uuid.parse(key), "prepare");
  fail(404);
}
export async function reconcile(db: Pool) {
  if (!configured || !process.env.HELIOS_MULTISIG_DEVNET) return;
  await tx(db, async (c) => {
    const r = (
      await c.query(
        `select l.id,l.owner from genesis_launches l where chain->>'reserve'='FUNDED' and chain->>'network'='devnet' and not exists(select 1 from helios_epochs where launch=l.id) and (select count(*) from helios_log where launch=l.id and kind='retry')<4 and not exists(select 1 from helios_log where launch=l.id and kind='retry' and created>now()-interval '10 minutes') order by l.created limit 1 for update skip locked`,
      )
    ).rows[0];
    if (!r) return;
    await c.query("savepoint verify_receipt");
    try {
      await (await import("./rewards.ts")).close(c, r.id);
    } catch (e: any) {
      await c.query("rollback to savepoint verify_receipt");
      await log(
        c,
        r.owner,
        "retry",
        r.id + ":" + Date.now(),
        { reason: e.status === 409 ? e.message : "Verification unavailable" },
        r.id,
      );
    }
  });
}
