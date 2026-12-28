import { describe, it, expect } from "vitest";
import { validAddress, sample, periods, candles, type Period } from "./data";
describe("AsterForge preview", () => {
  it("checks decoded key size before exposing purchase controls", () => {
    expect(validAddress("So11111111111111111111111111111111111111112")).toBe(
      true,
    );
    for (const invalid of [
      "",
      "0".repeat(32),
      "1".repeat(33),
      "z".repeat(44),
      "https://example.org",
    ])
      expect(validAddress(invalid)).toBe(false);
  });
  it("keeps all chart series ordered, finite and reproducible", () => {
    for (const period of Object.keys(periods) as Period[]) {
      const data = candles(period);
      expect(data).toEqual(candles(period));
      expect(
        data.every(
          (bar, i) =>
            bar.low <= Math.min(bar.open, bar.close) &&
            bar.high >= Math.max(bar.open, bar.close) &&
            bar.volume > 0 &&
            (!i || bar.time - data[i - 1].time === periods[period]),
        ),
      ).toBe(true);
    }
  });
  it("keeps positions and reserves consistent with the overview", () => {
    expect(sample.positions[0].quantity * candles("1h")[209].close).toBeCloseTo(
      sample.treasury.assets,
    );
    expect(sample.launch.pools.reduce((sum, p) => sum + p.tvl, 0)).toEqual(
      sample.treasury.reserved,
    );
  });
});
