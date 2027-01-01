import { useSimulation } from "./store";
import { fetchSeries, fresh, type Series } from "./sol";
import { copyPhase } from "#/asterforge/demo/copyPhase";
import { useEffect, useState, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  createSeriesMarkers,
  ColorType,
  type UTCTimestamp,
} from "lightweight-charts";
import { SiSolana } from "react-icons/si";
import { periods, usd, type Period } from "./data";
import type { Asset, State } from "./schema";
import { last } from "./market";
export function Market({
  s,
  asset = "SOL",
  owner,
}: {
  s: State;
  asset?: Asset;
  owner?: number;
}) {
  const sync = useRef<(state: State, real?: Series["bars"]) => void>(() => {});
  const host = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState<Period>(
    owner === undefined ? "1h" : "1m",
  );
  const [tip, setTip] = useState("");
  const { now } = useSimulation();
  const [external, save] = useState<{ period: Period; data: Series }>();
  const spot = asset === "SOL" ? s.spot : undefined;
  const current = spot && fresh(spot.at, now);
  const bars =
    period === "1m"
      ? spot?.bars
      : external?.period === period
        ? external.data.bars
        : undefined;
  useEffect(() => {
    if (asset !== "SOL" || period === "1m") return undefined;
    let disposed = false;
    const load = () => {
      if (!document.hidden)
        void fetchSeries(period)
          .then((data) => {
            if (!disposed) save({ period, data });
          })
          .catch(() => {});
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [period, asset]);

  useEffect(() => {
    if (!host.current) return undefined;
    const line = { color: "#ffffff0d" };
    const chart = createChart(host.current, {
      autoSize: true,
      localization: { locale: "en-US" },
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#bebec9",
        fontSize: 11,
      },
      grid: { vertLines: line, horzLines: line },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        timeVisible: period !== "1D",
        borderVisible: false,
        barSpacing: 10,
      },
      handleScroll: { vertTouchDrag: false },
    });
    const up = "#26da89",
      down = "#ff786d";
    const series = chart.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      wickUpColor: up,
      wickDownColor: down,
      borderVisible: false,
    });
    series
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.14, bottom: 0.24 } });

    const volumes = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: "volume" },
    });
    volumes
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    const markers = createSeriesMarkers(series, []);
    let lines: ReturnType<typeof series.createPriceLine>[] = [];
    sync.current = (state, real) => {
      const source =
        asset !== "SOL" ? state.prices[asset][period] : (real ?? []);
      const data = source.map((b) => ({
        ...b,
        time: b.time as UTCTimestamp,
      }));
      if (asset === "SOL" && state.spot && data.length) {
        const latest = state.spot.bars.at(-1)!,
          c = data.at(-1)!;
        if (latest.time >= c.time && latest.time < c.time + periods[period]) {
          c.close = latest.close;
          c.high = Math.max(c.high, c.close);
          c.low = Math.min(c.low, c.close);
        }
      }
      series.setData(data);
      volumes.setData(
        data.map((c) => ({
          time: c.time,
          value: c.volume,
          color: (c.open < c.close ? up : down) + "77",
        })),
      );
      markers.setMarkers(
        (data.length ? state.events : [])
          .map((e) => ({
            ...e,
            at: asset === "SOL" ? (e.marketAt ?? 0) : e.at,
          }))
          .filter(
            (e) =>
              (owner === undefined || e.owner === owner) &&
              e.price &&
              e.asset === asset &&
              e.at >= data[0].time,
          )
          .reverse()
          .sort((a, b) => a.at - b.at)
          .map((e) => ({
            time: (e.at - (e.at % periods[period])) as UTCTimestamp,
            position: e.amount < 0 ? "belowBar" : "aboveBar",
            color: e.amount < 0 ? up : down,
            shape: e.amount < 0 ? "arrowUp" : "arrowDown",
            text: e.amount < 0 ? "B" : "S",
          })),
      );
      lines.forEach((l) => series.removePriceLine(l));
      lines = [];
      const pos = state.agents.find(
        (a) =>
          (owner === undefined || a.id === owner) &&
          a.asset === asset &&
          a.position,
      )?.position;
      if (pos && data.length && (asset !== "SOL" || state.spot))
        lines = [pos.entry, pos.stop, pos.target].map((price, i) =>
          series.createPriceLine({
            price,
            title: ["Entry", "SL", "TP"][i],
            color: ["#bc98ef", down, up][i],
            lineWidth: 1,
          }),
        );
    };
    chart.subscribeCrosshairMove((e) => {
      const c = e.seriesData.get(series);
      setTip(
        c && "open" in c
          ? [
              "O",
              c.open.toFixed(2),
              "H",
              c.high.toFixed(2),
              "L",
              c.low.toFixed(2),
              "C",
              c.close.toFixed(2),
            ].join(" ")
          : "",
      );
    });
    return () => chart.remove();
  }, [period, asset, owner]);
  useEffect(() => sync.current(s, bars), [s, asset, period, bars, owner]);
  return (
    <section className="df-panel df-market">
      <div className="df-row">
        <b>
          {asset === "SOL" && <SiSolana />}
          {asset}
          {copyPhase.uSDC}
          <em>{asset === "SOL" && !spot ? "—" : usd(last(s, asset))}</em>
        </b>
        <div>
          {(Object.keys(periods) as Period[]).map((k) => (
            <button
              key={k}
              aria-pressed={period === k}
              onClick={() => setPeriod(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      <div className="df-plot" ref={host} />
      <small>
        {tip ||
          (asset !== "SOL"
            ? copyPhase.syntheticMarketData
            : spot
              ? [
                  current ? copyPhase.spot : copyPhase.lastQuote,
                  spot.source,
                  new Date(spot.at).toISOString().slice(11, 19) + " UTC",
                  !bars
                    ? copyPhase.loadingBars
                    : period !== "1m" && external?.data.source !== spot.source
                      ? external?.data.source + copyPhase.candleSuffix
                      : "",
                ]
                  .filter(Boolean)
                  .join(" · ")
              : copyPhase.waitForSpot)}
      </small>
    </section>
  );
}
