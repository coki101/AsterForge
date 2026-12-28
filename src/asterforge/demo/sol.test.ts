import { it, expect } from "vitest";
import { parseSeries, applySpot, fresh } from "./sol";
import { restore, start, tick, stats, warmStart } from "./engine";
import { last } from "./market";
import { identity, suggestion } from "./identities";
function prices(now: number) {
  return Array.from({ length: 100 }, (_, i) => [
    (Math.floor(now / 60000) - 99 + i) * 60000,
    "61",
    "63",
    "60",
    "62.15",
    "120",
  ]);
}
it("validates complete, current SOL candles from both providers", () => {
  const now = Date.now(),
    rows = prices(now);
  expect(parseSeries(rows, "1m", "Binance", now).bars.at(-1)?.close).toBe(
    62.15,
  );
  expect(
    parseSeries(
      rows.map((r) => [Number(r[0]) / 1000, ...r.slice(1), 5]),
      "1m",
      "Kraken",
      now,
    ).bars.at(-1)?.volume,
  ).toBe(5);
  expect(() => parseSeries(rows, "1m", "Binance", now + 60000)).toThrow();
  rows[50][2] = "0";
  expect(() => parseSeries(rows, "1m", "Binance", now)).toThrow();
  expect(fresh(now, now + 45000)).toBe(false);
});
it("does not trade SOL without market data or generate prices at 10x", () => {
  const s = warmStart(),
    a = s.agents[0];
  a.strategy = "DCA";
  for (let i = 0; i < 60; i++) tick(s, "waiting");
  expect(a.position).toBeNull();
  applySpot(s, parseSeries(prices(Date.now()), "1m", "Binance"));
  for (let i = 0; i < 10; i++) tick(s, "live");
  expect(a.position?.entry).toBeCloseTo(62.15 * 1.0005);
  expect(last(restore(s), "SOL")).toBe(62.15);
  expect(s.events.find((e) => e.price)?.marketAt).toBeTruthy();
});
it("does not create fictitious gains on old positions", () => {
  const s = start();
  s.agents[0].strategy = "DCA";
  for (let i = 0; i < 5; i++) tick(s);
  const before = stats(s).total;
  applySpot(s, parseSeries(prices(Date.now()), "1m", "Binance"));
  expect(stats(restore(s)).total).toBe(before);
});
it("generates recognizable names without serial numbers or duplicate symbols", () => {
  const list = Array.from({ length: 132 }, (_, i) => identity(i));
  expect(new Set(list.map((c) => c.symbol)).size).toBe(list.length);
  expect(list.every((c) => !/[0-9]/.test(c.name + c.symbol))).toBe(true);
  expect(suggestion(start()).name).toBe("Harbor Vault");
});
