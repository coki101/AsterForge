import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
} from "lightweight-charts";
export default function Chart({ data }: any) {
  const ref = useRef<HTMLDivElement>(null),
    series = useRef<any>(null);
  useEffect(() => {
    const chart = createChart(ref.current!, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "#0b101e" },
        textColor: "#a5b4ce",
      },
      grid: {
        vertLines: { color: "#192134" },
        horzLines: { color: "#192134" },
      },
      timeScale: { timeVisible: true, secondsVisible: true },
    });
    const price = chart.addSeries(CandlestickSeries, {
      priceFormat: { type: "price", precision: 9, minMove: 1e-9 },
    });
    price
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.08, bottom: 0.24 } });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: "vol",
      priceFormat: { type: "volume" },
    });
    volume
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    series.current = {
      chart,
      price,
      volume,
      ma: chart.addSeries(LineSeries, { color: "#bca0ff", lineWidth: 1 }),
      lines: [],
    };
    return () => chart.remove();
  }, []);
  useEffect(() => {
    const { price, volume, ma, chart, lines } = series.current;
    const bars = data?.feed?.bars || [];
    price.setData(bars);
    volume.setData(
      bars
        .filter((b: any) => b.volume != null)
        .map((b: any) => ({
          time: b.time,
          value: b.volume,
          color: b.close >= b.open ? "#207763" : "#924756",
        })),
    );
    ma.setData(
      bars.slice(19).map((b: any, i: number) => ({
        time: b.time,
        value:
          bars.slice(i, i + 20).reduce((n: number, x: any) => n + x.close, 0) /
          20,
      })),
    );
    for (const line of lines) price.removePriceLine(line);
    series.current.lines = [];
    for (const [title, level, color] of [
      ["Support", data?.ta?.support, "#3ec9a6"],
      ["Resistance", data?.ta?.resistance, "#ff7b99"],
    ])
      if (level)
        series.current.lines.push(
          price.createPriceLine({ price: level, color, title, lineWidth: 1 }),
        );
    const key = data?.feed?.pool + data?.feed?.frame;
    if (bars.length && key !== series.current.key) {
      chart.timeScale().fitContent();
      series.current.key = key;
    }
  }, [data]);
  return (
    <>
      <div ref={ref} style={{ height: 350 }} />
      <small>
        OHLCV · SMA 20 ·{" "}
        <a href="https://www.tradingview.com/" target="_blank" rel="noreferrer">
          Lightweight Charts™ by TradingView
        </a>
      </small>
    </>
  );
}
