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
const ticks = new Map<string, any[]>();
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
    if (requests.length >= 26 || blocked > now || active >= 2)
      fail(429, "Feed busy");
    requests.push(now);
    active++;
    try {
      return await external(url, {}, ms);
    } catch (e) {
      blocked = Date.now() + 5000;
      throw e;
    } finally {
      active--;
    }
  });
}
export async function tape(m: any) {
  const pool = m.poolAddress;
  const data = await source(pool, "trades", 16000);
  const map = new Map((ticks.get(pool) || []).map((t) => [t.id, t]));
  for (const { id, attributes: a } of data.data) {
    const buy = a.to_token_address === m.mint;
    if (!buy && a.from_token_address !== m.mint) continue;
    const price = Number(buy ? a.price_to_in_usd : a.price_from_in_usd),
      volume = Number(a.volume_in_usd),
      time = Date.parse(a.block_timestamp) / 1000;
    if (
      id &&
      time > 0 &&
      time <= Date.now() / 1000 &&
      price > 0 &&
      volume > 0 &&
      Number.isFinite(price + volume)
    )
      map.set(id, {
        id,
        time,
        price,
        volume,
        buy,
        wallet: a.tx_from_address,
        signature: a.tx_hash,
        slot: a.block_number,
      });
  }
  const rows = [...map.values()]
    .sort(
      (a, b) => a.time - b.time || a.slot - b.slot || a.id.localeCompare(b.id),
    )
    .slice(-3000);
  if (ticks.size >= 40 && !ticks.has(pool))
    ticks.delete(ticks.keys().next().value!);
  ticks.set(pool, rows);
  return rows;
}
function aggregate(rows: any[], seconds: number) {
  const map = new Map<number, any>();
  for (const t of rows) {
    const time =
      seconds === 604800
        ? Math.floor((t.time + 259200) / seconds) * seconds - 259200
        : Math.floor(t.time / seconds) * seconds;
    const bar = map.get(time) || {
      time,
      open: t.open ?? t.price,
      low: Infinity,
      high: 0,
      volume: 0,
      ...(seconds < 60 ? { trades: 0, buyVolume: 0, sellVolume: 0 } : {}),
    };
    bar.low = Math.min(bar.low, t.low ?? t.price);
    bar.high = Math.max(bar.high, t.high ?? t.price);
    bar.close = t.close ?? t.price;
    bar.volume += t.volume;
    if (seconds < 60) {
      bar.trades++;
      bar[t.buy ? "buyVolume" : "sellVolume"] += t.volume;
    }
    map.set(time, bar);
  }
  return [...map.values()];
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
      if (sec < 60) bars = aggregate(await tape(m), sec);
      else {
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
        const changed = bars.filter(
          (b) =>
            b.time + sec <= now &&
            (!all.has(b.time) ||
              ["high", "low", "close", "open", "volume"].some(
                (k) => all.get(b.time)[k] !== b[k],
              )),
        );
        if (changed.length)
          await db.query(
            "insert into aster.nexus_bars select $1,$2,$3,(v->>'time')::bigint,v from jsonb_array_elements($4::jsonb) v on conflict(mint,pool,frame,t) do update set bar=excluded.bar",
            [...args, JSON.stringify(changed)],
          );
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
