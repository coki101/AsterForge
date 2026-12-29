import { isDeepStrictEqual } from "node:util";
import type { Pool } from "pg";
import { one, emit, fail, tx, type DB } from "../db.ts";
import { address, id } from "../auth.ts";
import { z } from "zod";
import { wallet } from "./activity.ts";
import { analyze } from "./api.ts";
const rules = z.enum([
  "Critical flags",
  "Authorities",
  "Supply",
  "Liquidity %",
  "Score drop",
  "Top 10",
  "Volume %",
  "Metadata",
  "Curve",
  "Creator sell signal",
  "Large transfers",
  "Top owners",
  "Wallet SOL",
  "Wallet positions",
]);
const freq = z.number().refine((n) => [0, 15, 60, 360, 1440].includes(n));
const threshold = z.number().min(0).max(1e12);
function measure(w: any, r: any) {
  switch (w.rule) {
    case "Critical flags":
      return r.score?.criticalFlags.map((x: any) => x.name).sort();
    case "Authorities":
      return r.info
        ? [r.info.mintAuthority, r.info.freezeAuthority, r.extensions]
        : null;
    case "Supply":
      return r.info?.supply;
    case "Liquidity %":
      return r.market.liquidity;
    case "Score drop":
      return r.score?.score;
    case "Top 10":
      return r.distribution?.adjusted.top10;
    case "Volume %":
      return r.market.volume?.h24;
    case "Metadata":
      return r.metadata?.symbol ? [r.metadata.name, r.metadata.symbol] : null;
    case "Curve":
      return r.launch?.complete;
    case "Top owners":
      return r.holders
        ?.slice(0, 10)
        .map((x: any) => x.owner)
        .sort();
    case "Creator sell signal":
      return r.creator.sampledTrades
        ?.filter((x: any) => x.side === "sell")
        .map((x: any) => x.signature);
    case "Large transfers":
      return r.info && r.activity?.transactions.length
        ? r.relationships
            .filter(
              (x: any) =>
                x.mint === r.mint &&
                BigInt(x.raw) * 1000000n >=
                  BigInt(r.info.supply) *
                    BigInt(Math.floor(Number(w.threshold) * 10000)),
            )
            .map((x: any) => x.signature)
        : null;
    case "Wallet SOL":
      return r.lamports == null ? null : Number(r.lamports) / 1e9;
    case "Wallet positions":
      return r.positions?.sort((a: any, b: any) =>
        a.mint.localeCompare(b.mint),
      );
  }
}
async function evaluate(c: DB, w: any, r: any) {
  const v = measure(w, r),
    p = w.baseline;
  if (v == null)
    fail(503, "Missing measurement. Previous observation retained.");
  const n = Number(w.threshold);
  let changed = p != null && !isDeepStrictEqual(p, v);
  if (changed) {
    if (w.rule.endsWith("%")) changed = p > 0 && Math.abs(v / p - 1) * 100 >= n;
    if (w.rule === "Score drop") changed = p > v && p - v >= n;
    if (["Top 10", "Wallet SOL"].includes(w.rule))
      changed = Math.abs(v - p) >= n;
    if (
      ["Critical flags", "Large transfers", "Creator sell signal"].includes(
        w.rule,
      )
    )
      changed = v.some((k: string) => !p.includes(k));
    if (w.rule === "Supply") changed = BigInt(v) > BigInt(p);
  }
  await c.query(
    "update sentinel_watch set lease_until=null,updated=now(),baseline=$2,attempts=jsonb_insert(case when jsonb_array_length(attempts)>=12 then attempts-11 else attempts end,'{0}',jsonb_build_object('at',now(),'result','OK','changed',$3::boolean)),due=now()+minutes*interval '1 minute' where id=$1",
    [w.id, JSON.stringify(v), changed],
  );
  if (changed) {
    await c.query(
      "insert into sentinel_changes(watch,evidence) values($1,$2)",
      [
        w.id,
        { previous: p, current: v, report: r.id, observedAt: r.observedAt },
      ],
    );
    await c.query(
      "delete from sentinel_changes where watch=$1 and observed in (select observed from sentinel_changes where watch=$1 order by observed desc offset 25)",
      [w.id],
    );
    await emit(c, w.owner, "sentinel.alert.triggered", {
      watch: w.id,
      target: w.target,
      rule: w.rule,
      report: r.id,
    });
  }
  return { changed, baseline: v, observedAt: r.observedAt };
}
export async function watch(
  c: DB,
  owner: string,
  key: string,
  part: string,
  method: string,
  b: any,
) {
  if (!key && method === "GET")
    return (
      await c.query(
        `select *,case when paused then 'SUSPENDED' when minutes=0 then 'MANUAL_ONLY'
when lease_until>now() then 'RECOVERING' when due<now()-interval '1 minute' or attempts->0->>'result'='DEFERRED' then 'DELAYED'
when updated is not null and updated>now()-minutes*interval '1 minute' then 'ACTIVE' else 'SCHEDULED' end status
from sentinel_watch where owner=$1 order by target`,
        [owner],
      )
    ).rows;
  if (!key && method === "POST") {
    await c.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [
      owner,
    ]);
    if (
      (
        await one(
          c,
          "select count(*)::int n from sentinel_watch where owner=$1",
          [owner],
        )
      ).n >= 10
    )
      fail(409, "Ten monitors per account");
    const rule = rules.parse(b.rule);
    return one(
      c,
      "insert into sentinel_watch(owner,target,kind,rule,threshold,minutes) values($1,$2,$3,$4,$5,$6) returning *",
      [
        owner,
        address.parse(b.target),
        rule.startsWith("Wallet") ? "wallet" : "token",
        rule,
        threshold.parse(b.threshold),
        freq.parse(b.minutes),
      ],
    );
  }
  const w = await one(
    c,
    "select * from sentinel_watch where owner=$1 and id=$2 for update",
    [owner, id.parse(key)],
  );
  if (method === "DELETE")
    return one(c, "delete from sentinel_watch where id=$1 returning id", [key]);
  if (method === "PATCH")
    return one(
      c,
      "update sentinel_watch set threshold=$2,minutes=$3,lease_until=null,due=now() where id=$1 returning *",
      [key, threshold.parse(b.threshold), freq.parse(b.minutes)],
    );
  if (method === "POST" && ["resume", "pause"].includes(part))
    return one(
      c,
      "update sentinel_watch set paused=$2,lease_until=null,due=now() where id=$1 returning *",
      [key, part === "pause"],
    );
  if (method === "POST" && part === "check" && !w.paused) {
    const r =
      w.kind === "wallet"
        ? await wallet(w.target)
        : (
            await one(
              c,
              "select data||jsonb_build_object('id',id) as r from sentinel_reports where mint=$1 and observed>now()-interval '2 minutes' order by observed desc limit 1",
              [w.target],
            )
          ).r;
    return evaluate(c, w, r);
  }
  if (method === "GET" && part === "history")
    return (
      await c.query(
        "select * from sentinel_changes where watch=$1 order by observed desc limit 25",
        [key],
      )
    ).rows;
  if (method === "GET") return w;
  fail(400);
}
export async function tick(db: Pool) {
  // Reserve before any network I/O. Oldest owner attempt wins within priority,
  // overdue rules age into the priority tier even if new critical rules arrive.
  const group = (
    await db.query(`with owners as (
select owner,max(attempted) last from aster.sentinel_watch where not paused and minutes>0 group by owner
), pick as (
select w.target,w.kind from aster.sentinel_watch w join owners using(owner)
where not paused and minutes>0 and due<=now() and (lease_until is null or lease_until<=now())
order by (rule='Critical flags' or due<now()-interval '10 minutes') desc, owners.last nulls first,due,id
limit 1 for update of w skip locked
), batch as (
select w.id from aster.sentinel_watch w join pick using(target,kind)
where not paused and minutes>0 and due<=now() and (lease_until is null or lease_until<=now())
order by due,id limit 20 for update of w skip locked
)
update aster.sentinel_watch set attempted=now(), lease_until=date_trunc('milliseconds',now())+interval '5 minutes'
where id in(select id from batch) returning *`)
  ).rows;
  if (!group.length) return;
  const first = group[0];
  const r = await (
    first.kind === "wallet" ? wallet(first.target) : analyze(db, first.target)
  ).catch(() => null);
  for (const w of group) {
    try {
      if (!r) throw Error("Unavailable");
      await tx(db, async (c) => {
        const current = (
          await c.query(
            "select * from sentinel_watch where id=$1 and not paused and minutes>0 and lease_until=$2 for update",
            [w.id, w.lease_until],
          )
        ).rows[0];
        if (current) await evaluate(c, current, r);
      });
    } catch {
      await db.query(
        `update aster.sentinel_watch set lease_until=null,due=now()+interval '5 minutes',attempts=jsonb_insert(case when jsonb_array_length(attempts)>=12 then attempts-11 else attempts end,'{0}',jsonb_build_object('at',now(),'result','DEFERRED')) where id=$1 and lease_until=$2`,
        [w.id, w.lease_until],
      );
    }
  }
}
