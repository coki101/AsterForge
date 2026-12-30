import { flow, ingest, aggregate } from "./sample";
import { technical } from "../../../forge/private/core/nexus/technical";
// Display only. Never post browser observations to the trading API.
export async function supplement(x: any) {
  const m = x.market,
    f = x.feed,
    sec = f.seconds;
  const read = async (path: string) => {
    const r = await fetch(
      "https://api.geckoterminal.com/api/v2/networks/solana/pools/" +
        m.poolAddress +
        "/" +
        path,
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!r.ok) throw Error();
    return r.json();
  };
  const [trades, base] = await Promise.all([
    !x.flow || sec < 60
      ? read("trades")
          .then((d) => ingest(m, d))
          .catch(() => [])
      : [],
    sec >= 60 && ["UNAVAILABLE", "DELAYED"].includes(f.status)
      ? read(
          "ohlcv/" +
            (sec >= 86400 ? "day" : sec >= 3600 ? "hour" : "minute") +
            "?aggregate=" +
            (sec >= 86400 ? 1 : sec >= 3600 ? sec / 3600 : sec / 60) +
            "&limit=500&currency=usd&token=" +
            m.mint,
        ).catch(() => null)
      : null,
  ]);
  let bars =
    sec < 60
      ? aggregate(trades, sec)
      : (base?.data?.attributes?.ohlcv_list || [])
          .filter(
            (v: any[]) =>
              v.length === 6 &&
              v.every(Number.isFinite) &&
              v[3] > 0 &&
              v[5] >= 0,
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
  if (bars.length && bars.at(-1).time >= (f.bars.at(-1)?.time || 0)) {
    f.bars = bars.map((b: any) => ({
      ...b,
      finalized: b.time + sec <= Date.now() / 1000,
    }));
    f.gaps = bars
      .filter((b: any, i: number) => i && b.time - bars[i - 1].time > sec)
      .map((b: any) => b.time);
    f.status =
      bars.at(-1).time + sec + 60 < Date.now() / 1000 ? "DELAYED" : "PARTIAL";
    x.ta = technical(f.bars);
    x.direct = true;
  }
  if (trades.length) {
    x.flow = flow(trades, 420, x.ta);
    x.direct = true;
  }
  return x;
}
