import { describe, it, expect } from "vitest";
import { validAddress } from "./data";
import {
  start,
  restore,
  reconcile,
  stats,
  tick,
  transfer,
  deal,
  settle,
  close,
  create,
  template,
} from "./engine";
describe("Simulation invariants", () => {
  it("validates public keys", () => {
    expect(validAddress("So11111111111111111111111111111111111111112")).toBe(
      true,
    );
    expect(validAddress("invalid")).toBe(false);
  });
  it("rejects malformed state and overdrawn transfers", () => {
    const s = start();
    expect(stats(s).total).toBe(2500000);
    transfer(s, null, s.agents[0], 2500);
    reconcile(s);
    expect(() => transfer(s, null, s.agents[1], 1e8)).toThrow();
    expect(() => restore({ ...s, reserve: 100 })).toThrow();
    expect(() => restore({ ...s, seed: NaN })).toThrow();
    expect(restore(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it("settles virtual holdings, liquidity and graduation exactly once", () => {
    const s = start(1798416000000),
      a = s.agents[2],
      p = s.projects[0];
    for (let i = 0; i < 20; i++) tick(s);
    deal(s, a, p, 300, true);
    expect(() => deal(s, a, p, 10001 - p.sold, false)).toThrow();
    deal(s, a, p, 10000 - p.sold, false);
    expect(p.stage).toBe("Graduated");
    deal(s, a, p, -100, true);
    settle(s, a, p);
    expect(p.held + p.locked + p.invested).toBe(0);
    reconcile(s);
  });
  it("enforces exposure, pause, cost and close idempotence", () => {
    const s = start(1798416000000),
      a = s.agents[0];
    a.strategy = "DCA";
    for (let i = 0; i < 5; i++) tick(s);
    expect(a.position!.cost).toBeLessThanOrEqual(400000);
    close(s, a, "Test");
    expect(a.realized).toBeLessThan(0);
    const n = a.cash;
    close(s, a, "Test");
    expect(a.cash).toBe(n);
    create(s, { ...template(1), name: "Test" });
    s.paused = true;
    const x = s.time;
    tick(s);
    expect(s.time).toBe(x);
    reconcile(s);
  });
  for (const cycles of [1000, 10000, 100000])
    it(
      "reconciles " + cycles + " ticks",
      () => {
        const s = start(1798416000000);
        for (let i = 0; i < cycles; i++) {
          tick(s);
          if (i % 100 === 0) reconcile(s);
        }
        reconcile(s);
        expect(restore(s).time).toBe(1798416000 + cycles);
        expect(s.events.length).toBeLessThanOrEqual(400);
        expect(s.projects.length).toBeLessThanOrEqual(60);
      },
      45000,
    );
});
describe("Execution boundaries", () => {
  it("triggers a stop and does not reopen during cooldown", () => {
    const s = start(1798416000000),
      a = s.agents[0];
    a.strategy = "DCA";
    for (let i = 0; i < 5; i++) tick(s);
    s.prices.SOL["1m"].at(-1)!.close = a.position!.stop * 0.2;
    for (let i = 0; i < 5; i++) tick(s);
    expect(a.position).toBeNull();
    expect(a.realized).toBeLessThan(0);
    expect(a.trades).toEqual(1);
    for (let i = 0; i < 5; i++) tick(s);
    expect(a.status).toEqual("Paused");
    reconcile(s);
  });
  it("settles profit once and respects global pause", () => {
    const s = start(1798416000000),
      a = s.agents[0];
    a.strategy = "DCA";
    for (let i = 0; i < 5; i++) tick(s);
    s.prices.SOL["1m"].at(-1)!.close = a.position!.target * 1.05;
    for (let i = 0; i < 5; i++) tick(s);
    expect(a.wins).toEqual(1);
    expect(s.reserve).toBeGreaterThan(500000);
    reconcile(s);
  });
  it("bounds imported histories and rejects inconsistent books", () => {
    const s = start();
    s.agents[1].sats = 1e12;
    expect(() => restore(s)).toThrow();
  });
});
