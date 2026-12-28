import { periods, type Period } from "./data";
import type { Bar, State } from "./schema";
export type Series = { bars: Bar[]; source: "Binance" | "Kraken"; at: number };
export const fresh = (at: number, now = Date.now()) =>
  at > 0 && now >= at && now - at < 45000;
export function parseSeries(
  raw: unknown,
  period: Period,
  source: "Binance" | "Kraken",
  now = Date.now(),
): Series {
  if (!Array.isArray(raw)) throw Error("Invalid response");
  const step = periods[period],
    end = Math.floor(now / 1000 / step) * step;
  const bars = raw.slice(-240).map((r): Bar => ({
    time: Number(r[0]) / (source === "Kraken" ? 1 : 1000),
    open: Number(r[1]),
    high: Number(r[2]),
    low: Number(r[3]),
    close: Number(r[4]),
    volume: Number(r[source === "Kraken" ? 6 : 5]),
  }));
  const last = bars.at(-1);
  if (
    !last ||
    bars.length < 60 ||
    last.time !== end ||
    !bars.every(
      (b, i) =>
        Number.isSafeInteger(b.time) &&
        (!i || b.time - bars[i - 1].time === step) &&
        b.low > 0.01 &&
        b.high < 1e6 &&
        Math.min(b.open, b.close) >= b.low &&
        Math.max(b.open, b.close) <= b.high &&
        Number.isFinite(b.volume) &&
        b.volume >= 0,
    )
  )
    throw Error("Incomplete SOL/USDC candles");
  return { bars, source, at: now };
}
async function request(url: string, init?: RequestInit) {
  const r = await fetch(url, {
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(7500),
    ...init,
  });
  if (!r.ok) throw Error("Market unavailable");
  return r.json();
}
export async function fetchSeries(p: Period): Promise<Series> {
  const q =
    "/api/v3/klines?symbol=SOLUSDC&interval=" + p.toLowerCase() + "&limit=240";
  try {
    return parseSeries(
      await request("https://data-api.binance.vision" + q),
      p,
      "Binance",
    );
  } catch {
    const raw = await request(
      "https://api.kraken.com/0/public/OHLC?pair=SOLUSDC&interval=" +
        periods[p] / 60,
    );
    return parseSeries(raw?.result?.SOLUSDC, p, "Kraken");
  }
}
export async function testnetSlot() {
  const r = await request("https://api.testnet.solana.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getSlot",
      params: [{ commitment: "confirmed" }],
    }),
  });
  if (!Number.isSafeInteger(r?.result) || r.result <= 0)
    throw Error("RPC unavailable");
  return r.result as number;
}
export function applySpot(state: State, series: Series) {
  if (!fresh(series.at) || series.at <= (state.spot?.at ?? 0)) return;
  const price = series.bars.at(-1)!.close;
  // On the first real quote only, preserve the old virtual position's value and risk distances.
  if (!state.spot) {
    const ratio = price / state.prices.SOL["1m"].at(-1)!.close;
    for (const a of state.agents)
      if (a.asset === "SOL" && a.position) {
        const pos = a.position;
        pos.units /= ratio;
        pos.entry *= ratio;
        pos.stop *= ratio;
        pos.target *= ratio;
        pos.peak *= ratio;
      }
    for (const e of state.events)
      if (e.asset === "SOL" && e.price)
        e.title = "Legacy · " + e.title.slice(0, 160);
  }
  state.spot = series;
  for (const a of state.agents)
    if (
      a.asset === "SOL" &&
      a.role === "Trading" &&
      a.task === "Waiting for SOL/USDC"
    )
      a.task = a.position ? "Monitoring SOL" : "Scanning SOL";
}
export async function testnetBalance(address: string) {
  const r = await request("https://api.testnet.solana.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "getBalance",
      params: [address, { commitment: "confirmed" }],
    }),
  });
  const n = r?.result?.value;
  if (!Number.isSafeInteger(n) || n < 0) throw Error("Balance unavailable");
  return n / 1e9;
}
