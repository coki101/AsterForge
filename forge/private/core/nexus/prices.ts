import { ingest, aggregate } from "../../../../src/asterforge/nexus/sample.ts";
import type { Pool } from "pg";
import { fail } from "../db.ts";
import { cached, external } from "../sentinel/sources.ts";
const frames: Record<string, number> = {
  "1s": 1,
  "5s": 5,
  "15s": 15,
  "30s": 30,
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
  "1w": 604800,
};

let requests: number[] = [],
  active = 0,
  blocked = 0;
function source(pool: string, path: string, ms: number) {
  const url =
    "https://api.geckoterminal.com/api/v2/networks/solana/pools/" +
    pool +
    "/" +
    path;
  return cached("geo:" + url, ms, async () => {
    const now = Date.now();
    requests = requests.filter((t) => now - t < 60000);
    if (
      requests.length >= 26 ||
      blocked > now ||
      active >=
        Math.max(
          1,
          Math.min(2, Number(process.env.NEXUS_MAX_PROVIDER_CONCURRENCY) || 2),
        )
    )
      fail(429, "Feed busy");
    requests.push(now);
    active++;
    try {
      return await external(url, {}, ms);
    } catch (e) {
      blocked = Date.now() + 60000;
      throw e;
    } finally {
      active--;
    }
  });
}
export async function tape(db: Pool, m: any) {
  const keys = [m.mint, m.poolAddress];
  return cached("tape:" + keys.join(":"), 16000, async () => {
    const [data, stored] = await Promise.all([
      source(m.poolAddress, "trades", 16000),
      db.query(
        "select tick from aster.nexus_tape where mint=$1 and pool=$2 and observed>=now()-interval '1 hour' order by observed desc limit 3000",
        keys,
      ),
    ]);
    const previous = stored.rows.map((x) => x.tick);
    const known = new Set(previous.map((t) => t.id));
    const rows = ingest(m, data, previous);
    const fresh = rows.filter(
      (t) => !known.has(t.id) && t.time > Date.now() / 1000 - 3600,
    );
    if (fresh.length)
      await db.query(
        `insert into aster.nexus_tape(mint,pool,trade_id,observed,tick)
    select $1,$2,t->>'id',to_timestamp((t->>'time')::double precision),t from jsonb_array_elements($3::jsonb) t
    on conflict do nothing`,
        [...keys, JSON.stringify(fresh)],
      );
    return rows;
  });
}
export async function candles(db: Pool, m: any, frame: string, before = 0) {
  const sec = frames[frame];
  if (
    !Number.isInteger(sec) ||
    !Number.isSafeInteger(before) ||
    before < 0 ||
    before > Date.now() / 1000
  )
    fail();
  const { mint, poolAddress: pool } = m;
  return cached(
    ["bars", mint, pool, frame, before].join(":"),
    sec < 60 ? 10000 : 45000,
    async () => {
      let bars: any[] = [],
        stale = false;
      const now = Date.now() / 1000;
      if (sec < 60) {
        const ticks = await tape(db, m).catch(async () => {
          stale = true;
          const { rows } = await db.query(
            "select tick from aster.nexus_tape where mint=$1 and pool=$2 and observed>=now()-interval '1 hour' order by observed desc limit 3000",
            [mint, pool],
          );
          return ingest(
            m,
            { data: [] },
            rows.map((x) => x.tick),
          );
        });
        bars = aggregate(ticks, sec);
      } else {
        const [unit, n] =
          sec >= 86400
            ? ["day", 1]
            : sec >= 3600
              ? ["hour", sec / 3600]
              : ["minute", sec / 60];
        const args = [mint, pool, sec];
        try {
          const r = await source(
            pool,
            "ohlcv/" +
              unit +
              "?aggregate=" +
              n +
              "&limit=500&currency=usd&token=" +
              mint +
              (before ? "&before_timestamp=" + before : ""),
            45000,
          );
          bars = r.data.attributes.ohlcv_list
            .filter(
              (v: any[]) =>
                v.length === 6 &&
                v.every(Number.isFinite) &&
                v[3] > 0 &&
                v[5] >= 0 &&
                v[0] <= now,
            )
            .map(([time, open, high, low, close, volume]: number[]) => ({
              time,
              open,
              high,
              low,
              close,
              volume,
            }))
            .reverse();
          if (sec === 604800) bars = aggregate(bars, sec);
        } catch {
          stale = true;
        }
        const old = await db.query(
          "select bar from aster.nexus_bars where mint=$1 and pool=$2 and frame=$3 and t<$4 order by t desc limit 500",
          [...args, before || Math.ceil(now)],
        );
        const all = new Map(old.rows.map((r) => [r.bar.time, r.bar]));
        bars = [...new Map(bars.map((b) => [b.time, b])).values()];
        const changed = bars.filter(
          (b) =>
            b.time + sec <= now &&
            (!all.has(b.time) ||
              ["high", "low", "close", "open", "volume"].some(
                (k) => all.get(b.time)[k] !== b[k],
              )),
        );
        if (changed.length) {
          await db.query(
            "insert into aster.nexus_bars select $1,$2,$3,(v->>'time')::bigint,v from jsonb_array_elements($4::jsonb) v on conflict(mint,pool,frame,t) do update set bar=excluded.bar",
            [...args, JSON.stringify(changed)],
          );
          await db.query(
            "delete from aster.nexus_bars where mint=$1 and pool=$2 and frame=$3 and t < (select t from aster.nexus_bars where mint=$1 and pool=$2 and frame=$3 order by t desc offset 1999 limit 1)",
            args,
          );
        }
        for (const b of bars) all.set(b.time, b);
        bars = [...all.values()].sort((a, b) => a.time - b.time).slice(-500);
      }
      const gaps = bars
        .filter((x, i) => i && x.time - bars[i - 1].time > sec)
        .map((b) => b.time);
      const last = bars.at(-1)?.time;
      return {
        frame,
        seconds: sec,
        source: "GeckoTerminal",
        mint,
        pool,
        asOf: Date.now(),
        gaps,
        status: !last
          ? "UNAVAILABLE"
          : stale || last + sec + Math.max(sec, 60) < now
            ? "DELAYED"
            : sec < 60 || gaps.length
              ? "PARTIAL"
              : "POLLING",
        bars: bars.map((b) => ({ ...b, finalized: b.time + sec <= now })),
      };
    },
  );
}
