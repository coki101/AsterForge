import { labels } from "#/asterforge/demo/labels";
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
import { candles, periods, usd, type Period } from "./data";
export function Market() {
  const host = useRef<HTMLDivElement>(null);
  const [period, setPeriod] = useState<Period>("1h");
  const [tip, setTip] = useState("");
  useEffect(() => {
    if (!host.current) return undefined;
    const data = candles(period).map((c) => ({
      ...c,
      time: c.time as UTCTimestamp,
    }));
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
    series.setData(data);
    const volumes = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: "volume" },
    });
    volumes
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    volumes.setData(
      data.map((c) => ({
        time: c.time,
        value: c.volume,
        color: (c.open < c.close ? up : down) + "77",
      })),
    );
    createSeriesMarkers(series, [
      {
        time: data[177].time,
        position: "belowBar",
        color: up,
        shape: "arrowUp",
        text: "B",
      },
      {
        time: data[193].time,
        position: "aboveBar",
        color: down,
        shape: "arrowDown",
        text: "S",
      },
    ]);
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
  }, [period]);
  return (
    <section className="df-panel df-market">
      <div className="df-row">
        <b>
          <SiSolana />
          {labels.sOLUSDC}
          <em>{usd(candles(period)[209].close)}</em>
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
      <small>{tip}</small>
    </section>
  );
}
