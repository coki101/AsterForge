import { tx, fail } from "../db.ts";
import type { Pool } from "pg";
import { decision, names, strategy } from "./decision.ts";
import { exitReason, fill, reset } from "./paper.ts";
import { limits, latest } from "./risk.ts";
import { discover, marketOne } from "./market.ts";
import { inspect } from "./flow.ts";
import { log } from "./scanner.ts";
const season = "opening-v1";
function enabled() {
  return (
    process.env.FEATURE_AI_BATTLE !== "false" &&
    process.env.FEATURE_PAPER_TRADING !== "false" &&
    process.env.NEXUS_PAPER_TRADING_ENABLED !== "false"
  );
}
export async function leaderboard(db: Pool, q: URLSearchParams) {
  if (!enabled()) fail(403);
  const state = (
    await db.query("select state from aster.nexus_battle where season=$1", [
      season,
    ])
  ).rows[0]?.state;
  const events = (
    await db.query(
      "select id,created,data from aster.nexus_log where owner is null and kind=$1 order by created desc limit 25 offset $2",
      [
        season,
        Math.max(0, Math.min(100000, parseInt(q.get("offset") || "0") || 0)),
      ],
    )
  ).rows;
  return { season, ...state, events };
}
export async function round(db: Pool) {
  if (!enabled()) return;
  const at = Date.now();
  const players = names.slice(0, 6).map((name) => {
    const p = {
      limits: limits.parse({}),
      strategy: strategy.parse({ name }),
      version: 1,
    };
    reset(p);
    return p;
  });
  await db.query(
    "insert into aster.nexus_battle values($1,$2,now()) on conflict do nothing",
    [season, { at, end: at + 7 * 86400000, players, cycles: 0 }],
  );
  const s = (
    await db.query(
      "update aster.nexus_battle set due=now()+interval '100 seconds' where season=$1 and due<=now() and (state->>'end')::bigint>$2 returning state",
      [season, at],
    )
  ).rows[0]?.state;
  if (!s) return;
  if (s.cycles % 20 === 0)
    await db.query(
      "delete from aster.nexus_bars where frame=-60 and t<extract(epoch from now())-86400",
    );
  const event: any = {
    at,
    interruption: s.updated && at - s.updated > 150000 ? at - s.updated : null,
  };
  try {
    const open = s.players.find((p: any) => Object.keys(p.positions).length);
    const prev = s.players.find((p: any) => p.pending?.expiresAt > at);
    const target =
      prev?.pending?.mint ||
      (open && Object.keys(open.positions)[0]) ||
      s.target;
    const m = target
      ? await marketOne(target)
      : (await discover("trending")).find((x: any) => x.liquidityUsd > 0);
    if (!m) throw Error();
    event.mint = m.mint;
    event.pool = m.poolAddress;
    event.price = m.priceUsd;
    const x = await inspect(db, m, "1m");
    const swing = await inspect(db, m, "1h");
    let a = await latest(db, m.mint);
    if (
      process.env.FEATURE_SENTINEL === "true" &&
      (!a || Date.parse(a.expiresAt) <= Date.now()) &&
      x.ta
    )
      a = await (
        await import("../sentinel/api.ts")
      )
        .analyze(db, m.mint)
        .then((r) => r.assessment)
        .catch(() => null);
    event.report = a?.reportId;
    event.decisions = [];
    s.target = s.cycles % 7 === 6 ? null : m.mint;
    for (const p of s.players) {
      const pos = p.positions[m.mint],
        why = exitReason(pos, m, p.limits);
      const trade = why
        ? fill(p, m, a, null, why)
        : p.pending
          ? fill(p, m, a, p.pending, "Entry")
          : null;
      const d = decision(
        p.strategy,
        m,
        p.strategy.name === "SWING" ? swing : x,
        a,
      );
      p.pending = d.state === "BUY_SETUP" && !p.positions[m.mint] ? d : null;
      p.last = d.state;
      event.decisions.push({
        name: p.strategy.name,
        state: d.state,
        at: d.at,
        reason: d.reason,
        trade,
      });
    }
    s.cycles++;
  } catch {
    event.error = "Market data unavailable";
    s.target = null;
  }
  s.updated = at;
  await tx(db, async (c) => {
    await log(c, null, season, event);
    await c.query(
      "update nexus_battle set state=$2,due=now()+interval '30 seconds' where season=$1",
      [season, s],
    );
  });
}
