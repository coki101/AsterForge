import { strategy, decision } from "./decision.ts";
import { limits, latest, blocked } from "./risk.ts";
import { inspect } from "./flow.ts";
import { z } from "zod";
import type { Pool } from "pg";
import { address } from "../auth.ts";
import { tx, fail, emit, one, type DB } from "../db.ts";
import { pairs, discover } from "./market.ts";
const max = Math.min(
  5,
  Math.max(1, Number(process.env.NEXUS_MAX_ACTIVE_TOKENS) || 5),
);
const windowSeconds = Math.min(
  3600,
  Math.max(60, Number(process.env.NEXUS_OBSERVATION_WINDOW_SECONDS) || 420),
);
export async function log(
  c: DB,
  owner: string | null,
  kind: string,
  data: any,
) {
  await c.query(
    "insert into nexus_log(owner,kind,mint,data) values($1,$2,$3,$4)",
    [owner, kind, data.mint || null, data],
  );
}
export async function save(c: DB, owner: string, s: any) {
  await c.query(
    "update nexus_profiles set state=$2,revision=revision+1,due=case when $3 then now() else null end where owner=$1",
    [owner, s, s.enabled],
  );
}
function rotate(s: any, mint: string, why: string) {
  if (
    !s.queue.length ||
    !s.active.includes(mint) ||
    s.pins.includes(mint) ||
    s.positions?.[mint]
  )
    fail(409, "Cannot rotate");
  const next = s.queue.shift();
  s.active[s.active.indexOf(mint)] = next;
  s.queue.push(mint);
  delete s.rows[mint];
  s.rotation = { at: Date.now(), mint, next, why };
}
export async function privateTrading(
  c: DB,
  owner: string,
  path: string,
  method: string,
  b: any,
) {
  const [, kind, action] = path.split("/");
  if (process.env.FEATURE_MULTI_TOKEN_SCANNER === "false") fail(403);
  await c.query(
    "insert into nexus_profiles(owner,state) values($1,$2) on conflict do nothing",
    [
      owner,
      {
        active: [],
        pins: [],
        queue: [],
        rows: {},
        enabled: false,
        windowSeconds,
      },
    ],
  );
  const { state: s } = await one(
    c,
    "select state from nexus_profiles where owner=$1 for update",
    [owner],
  );
  s.strategy ??= strategy.parse({});
  s.version ??= 1;
  if (kind === "strategies" && method === "POST") {
    s.strategy = strategy.parse(b);
    s.version++;
    await log(c, owner, kind, { version: s.version, ...s.strategy });
    await save(c, owner, s);
    return s;
  }
  if (kind === "signals" && method !== "GET") fail();
  s.limits ??= limits.parse({});
  if (kind === "risk" && method === "POST") {
    if (action === "emergency-stop") s.halted = b.halted !== false;
    else if (action === "limits") {
      const r = limits.parse(b);
      if (s.cash != null && s.limits.capital !== r.capital)
        fail(400, "Reset account to change capital");
      s.limits = r;
    } else fail();
    await save(c, owner, s);
    await log(c, owner, kind, { limits: s.limits, halted: s.halted });
    return s;
  }
  if (method === "GET") {
    if (kind === "signals" || action === "history" || action === "versions")
      return (
        await c.query(
          "select * from nexus_log where owner=$1 and kind=$2 order by created desc limit 100",
          [owner, kind],
        )
      ).rows;
    return {
      ...s,
      status: !s.enabled
        ? "PAUSED"
        : !s.updated
          ? "LOADING"
          : Date.now() - s.updated > 120000
            ? "STALE"
            : s.status,
    };
  }
  if (method !== "POST") fail();
  if (action === "start") {
    const keys = [...new Set(z.array(address).min(1).max(30).parse(b.mints))];
    s.active = keys.slice(0, max);
    s.queue = keys.slice(max);
    s.pins = z
      .array(address)
      .max(max)
      .parse(b.pins || [])
      .filter((k) => s.active.includes(k));
    s.watch = z
      .array(address)
      .max(25)
      .parse(b.watch || []);
    s.auto = b.auto ?? process.env.NEXUS_AUTO_ROTATION !== "false";
    s.enabled = true;
    s.rows = {};
    s.updated = null;
    s.windowSeconds = z
      .number()
      .int()
      .min(60)
      .max(3600)
      .parse(b.windowSeconds ?? windowSeconds);
  } else if (action === "rotate") rotate(s, address.parse(b.mint), "Manual");
  else if (action === "pause" || action === "stop") s.enabled = false;
  else if (action === "resume" && s.active.length) s.enabled = true;
  else fail();
  await save(c, owner, s);
  await log(c, owner, kind, { action, active: s.active, rotation: s.rotation });
  await emit(c, owner, "nexus.scanner." + action, { active: s.active });
  return s;
}
async function scan(db: Pool, { owner, state: s, revision }: any) {
  s.strategy ??= strategy.parse({});
  s.version ??= 1;
  let refresh = true;
  const markets = await pairs(s.active).catch(() => []);
  const now = Date.now();
  for (const mint of s.active) {
    const m = markets.find((x: any) => x.mint === mint);
    const prev = s.rows[mint];
    if (!m) {
      s.rows[mint] = {
        mint,
        status: "ERROR",
        reason: "No priced pool or provider unavailable",
        since: prev?.since || now,
      };
      continue;
    }
    const points =
      prev?.pool === m.poolAddress
        ? prev.points.filter((p: any) => p.at >= now - s.windowSeconds * 1000)
        : [];
    if (points.at(-1)?.at !== m.timestamp)
      points.push({
        at: m.timestamp,
        price: +m.priceUsd,
        liquidity: m.liquidityUsd,
      });
    const row: any = {
      mint,
      pool: m.poolAddress,
      symbol: m.symbol,
      points,
      since: prev?.pool === m.poolAddress ? prev.since : now,
      price: +m.priceUsd,
      at: m.timestamp,
      change: 100 * (+m.priceUsd / points[0].price - 1),
      status: "OBSERVING",
      reason: "Collecting observations",
    };
    if (points.length >= 4 && points.every((p: any) => p.price === row.price)) {
      row.status = "STALE";
      row.reason = "Unchanged feed — verify trades";
    }
    let a = await latest(db, mint);
    if (
      refresh &&
      process.env.FEATURE_SENTINEL === "true" &&
      (!a || Date.parse(a.expiresAt) <= Date.now())
    ) {
      refresh = false;
      a = await (
        await import("../sentinel/api.ts")
      )
        .analyze(db, mint)
        .then((r) => r.assessment)
        .catch(() => null);
    }
    try {
      const x = await inspect(
        db,
        m,
        s.strategy.name === "SWING" ? "1h" : "1m",
        s.windowSeconds,
        points,
        s.watch,
      );
      row.signal = decision(s.strategy, m, x, a, s.version);
      row.score = x.flow?.score ?? null;
      row.previous = prev?.score ?? null;
      row.reason = x.flow?.status || "Missing trades";
      row.tracked = x.flow?.selected ?? null;
      row.ta = x.ta;
      row.volume = x.flow?.buy != null ? x.flow.buy + x.flow.sell : null;
      row.delta = x.flow?.delta ?? null;
      if (row.status !== "STALE")
        row.status = x.flow?.stale ? "STALE" : "WATCHING";
    } catch {
      row.reason = "Feed delayed";
    }

    row.reportId = a?.reportId;
    row.veto = blocked(a, mint);
    if (row.veto && a && Date.parse(a.expiresAt) > Date.now())
      row.status = "BLOCKED";
    if (row.status === "WATCHING" && row.signal?.state === "BUY_SETUP")
      row.status = "QUALIFIED";
    row.changed =
      row.signal &&
      (row.signal.state !== prev?.signal?.state ||
        row.signal.version !== prev?.signal?.version ||
        row.signal.state === "BUY_SETUP");
    s.rows[mint] = row;
  }
  s.updated = Date.now();
  s.status = markets.length ? "POLLING" : "ERROR";
  const weakest = s.active.filter(
    (k: string) =>
      !s.pins.includes(k) &&
      !s.positions?.[k] &&
      now - s.rows[k].since >= s.windowSeconds * 1000 &&
      ["ERROR", "STALE", "BLOCKED"].includes(s.rows[k].status),
  )[0];
  if (s.auto && weakest && s.queue.length)
    rotate(s, weakest, s.rows[weakest].reason);
  await tx(db, async (c) => {
    const result = await c.query(
      "update nexus_profiles set state=$2,revision=revision+1,due=now()+interval '25 seconds' where owner=$1 and revision=$3",
      [owner, s, revision],
    );
    if (!result.rowCount) return;
    for (const row of Object.values<any>(s.rows))
      if (row.changed) {
        await log(c, owner, "signals", row.signal);
        await emit(c, owner, "nexus.signal.created", {
          mint: row.mint,
          state: row.signal.state,
        });
      }
    if (s.rotation?.at >= now) await log(c, owner, "scanner", s.rotation);
    await emit(c, owner, "nexus.scanner.updated", {
      at: s.updated,
      status: s.status,
    });
  });
}
export async function scanDue(db: Pool) {
  if (process.env.FEATURE_MULTI_TOKEN_SCANNER === "false") return;
  const jobs = await db.query(
    "with job as (select owner from aster.nexus_profiles where due<=now() order by due limit 2 for update skip locked) update aster.nexus_profiles set due=now()+interval '3 minutes',revision=revision+1 where owner in(select owner from job) returning *",
  );
  for (const job of jobs.rows) await scan(db, job);
}
