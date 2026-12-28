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
export function Market({ s, asset = "SOL" }: { s: State; asset?: Asset }) {
  const sync = useRef<(state: State) => void>(() => {});
  const host = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState<Period>("1h");
  const [tip, setTip] = useState("");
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
    sync.current = (state) => {
      const data = state.prices[asset][period].map((b) => ({
        ...b,
        time: b.time as UTCTimestamp,
      }));
      series.setData(data);
      volumes.setData(
        data.map((c) => ({
          time: c.time,
          value: c.volume,
          color: (c.open < c.close ? up : down) + "77",
        })),
      );
      markers.setMarkers(
        state.events
          .filter((e) => e.price && e.asset === asset && e.at >= data[0].time)
          .reverse()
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
        (a) => a.asset === asset && a.position,
      )?.position;
      if (pos)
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
  }, [period, asset]);
  useEffect(() => sync.current(s), [s, asset, period]);
  return (
    <section className="df-panel df-market">
      <div className="df-row">
        <b>
          {asset === "SOL" && <SiSolana />}
          {asset}
          {copyPhase.uSDC}
          <em>{usd(last(s, asset))}</em>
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
      <small>{tip || copyPhase.syntheticMarketData}</small>
    </section>
  );
}
