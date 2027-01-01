import { poolRisk } from "../sentinel/risk.ts";
import type { Pool } from "pg";
import { tx } from "../db.ts";
import { technical } from "./technical.ts";
import { candles, type Tick } from "../../../../src/asterforge/global-bars.ts";

export function assess(tape: Tick[], usd: number, now = Date.now()) {
  const latest = tape.at(-1),
    price = Number(latest?.price || 0);
  const bars = candles(tape, 60).filter((b) => b.time + 60 <= now / 1000);
  const metrics = technical(bars);
  const observed = latest ? Date.parse(latest.created) : 0;
  const base = {
    price,
    observed,
    metrics,
    stop: price * 0.95,
    target: price * 1.1,
    source: "Testnet AMM",
    strategy: "Waiting",
  };
  const reason = poolRisk(
    usd,
    observed,
    now,
    price,
    metrics?.atr ?? null,
    bars.length,
    bars.at(-1)?.time ?? 0,
  );
  if (reason || !metrics)
    return {
      ...base,
      state: "BLOCKED",
      sentinel: "BLOCKED",
      reason: reason || "Missing history",
    };
  const recent = tape.filter((x) => Date.parse(x.created) > now - 300000);
  const total = recent.reduce((a, x) => a + Math.abs(+x.usd), 0);
  const pressure = recent.reduce((a, x) => a + Math.max(0, -x.usd), 0) / total;
  const up = metrics.ema9! > metrics.ema20!,
    rsi = metrics.rsi ?? 50;
  const strategy = metrics.breakout
    ? "Breakout"
    : rsi < 32
      ? "Mean Reversion"
      : up
        ? "Momentum"
        : "Trend Following";
  const state =
    pressure < 0.35 || rsi > 80
      ? "SELL"
      : pressure > 0.6 && (up || metrics.breakout || rsi < 32)
        ? "BUY"
        : up
          ? "HOLD"
          : "WATCH";
  return {
    ...base,
    strategy,
    pressure,
    state,
    sentinel: "PASS",
    reason:
      strategy +
      " · RSI " +
      rsi.toFixed(1) +
      " · buy pressure " +
      Math.round(pressure * 100) +
      "%",
  };
}
export async function scanGlobal(db: Pool) {
  await tx(db, async (c) => {
    if (
      !(await c.query("select pg_try_advisory_xact_lock(834023) as ok")).rows[0]
        .ok
    )
      return;
    const token = (
      await c.query(
        "select symbol,usd from tn_tokens where due<=now() order by due limit 1 for update skip locked",
      )
    ).rows[0];
    if (!token) return;
    const sym = token.symbol;
    await c.query("savepoint scan");
    try {
      const tape = (
        await c.query(
          "select id,price,usd,created,action from tn_events where symbol=$1 and price is not null order by id desc limit 1000",
          [sym],
        )
      ).rows.reverse();
      const signal = assess(tape, +token.usd),
        tick = tape.at(-1)?.id;
      await c.query(
        "update tn_tokens set signal=$2,retries=0,due=case when $3 then now()+interval '121 seconds' end where symbol=$1",
        [sym, signal, signal.sentinel === "PASS"],
      );
      if (signal.sentinel !== "PASS" || process.env.FEATURE_SENTINEL !== "true")
        return;
      const positions = (
        await c.query(
          `select p.*,a.cash from tn_positions p join tn_accounts a using(owner)
 where symbol=$1 and auto and last_tick is distinct from $2 order by last_tick nulls first,owner limit 21`,
          [sym, tick],
        )
      ).rows;
      for (const p of positions.slice(0, 20)) {
        const peak = Math.max(+p.peak, signal.price);
        await c.query(
          "update tn_positions set peak=$3,last_tick=$4 where owner=$1 and symbol=$2",
          [p.owner, sym, peak, tick],
        );
        const exit =
          +p.units > 0 &&
          (signal.state === "SELL" ||
            signal.price <= peak * 0.95 ||
            signal.price * p.units >= p.cost * 1.1);
        const enter =
          signal.state === "BUY" &&
          !+p.units &&
          +p.cash >= 25e6 &&
          +p.realized > -100e6;
        if (!exit && !enter) continue;
        await c.query(
          "select tn_apply($1,gen_random_uuid(),$2,$3,$4,null,true)",
          [p.owner, exit ? "sell" : "buy", sym, exit ? p.units : 25e6],
        );
        // A fill changes the reserve ratio. Re-evaluate the next participant on a new snapshot.
        return;
      }
      if (positions.length > 20)
        await c.query("update tn_tokens set due=now() where symbol=$1", [sym]);
    } catch {
      await c.query("rollback to scan");
      await c.query(
        `update tn_tokens set signal='{"state":"ERROR","reason":"Analysis failed"}',retries=retries+1,due=case when retries<3 then now()+interval '30 seconds' end where symbol=$1`,
        [sym],
      );
    }
  });
}
