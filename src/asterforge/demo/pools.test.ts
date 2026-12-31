import { it, expect } from "vitest";
import {
  start,
  warmStart,
  restore,
  tick,
  reconcile,
  settle,
  stats,
} from "./engine";
import {
  community,
  issue,
  available,
  claim,
  distribute,
  reserve,
  weights,
  stake,
  validatePools,
  sum,
  sellRewards,
  active,
  listing,
} from "./pools";
import { preset, token } from "./economy-schema";
const now = 1798416000000;
it("starts from a replay and locks ten percent once", () => {
  const s = warmStart(now);
  expect(s.economy.pools.filter(active)).toHaveLength(4);
  expect(s.economy.pools.filter((p) => !p.opened)).toHaveLength(2);
  const c = preset("MIRA");
  expect(token.safeParse({ ...c, public: 71 }).success).toBe(false);
  const p = issue(s, s.agents[2], c);
  expect(reserve(p) / 1000).toBe(c.supply / 10);
  expect(() => issue(s, s.agents[2], c)).toThrow();
  expect(() => stake(s, 999999)).toThrow();
  expect(restore(s).economy.people).toEqual(s.economy.people);
});
it("accrues by second without retroactive rewards, freezes empty pools, releases exact remainders", () => {
  const s = start(now),
    p = issue(s, s.agents[2], {
      ...preset("MIRA"),
      duration: 10,
      frequency: 5,
      cliff: 20,
      supply: 10000,
    });
  stake(s, 10000);
  distribute(s, p, [0, 0]);
  expect(p.elapsed).toBe(0);
  for (let i = 0; i < 5; i++) distribute(s, p, [0, 100]);
  expect(p.earned[0]).toBe(0);
  for (let i = 0; i < 5; i++) distribute(s, p, [25, 75]);
  expect(p.earned[0]).toBe(125000);
  expect(p.issued).toBe(reserve(p));
  expect(available(s, p)).toBe(0);
  s.time += 20;
  stake(s, -10000);
  claim(s, p);
  expect(() => claim(s, p)).toThrow();
  validatePools(s);
  p.claimed[0]++;
  expect(() => validatePools(s)).toThrow();
});
it("executes authorized reward sales only after presale graduation", () => {
  const s = start(now),
    p = issue(s, s.agents[2], {
      ...preset("MIRA"),
      type: "Presale",
      duration: 10,
    });
  stake(s, 10000);
  for (let i = 0; i < 10; i++) distribute(s, p, [1]);
  claim(s, p);
  expect(sellRewards(s, p)).toBe(false);
  s.economy.reinvest = 20;
  s.economy.sell = 30;
  expect(sellRewards(s, p)).toBe(false);
  p.graduated = true;
  listing(s, p).stage = "Graduated";
  expect(sellRewards(s, p)).toBe(true);
  expect(p.sold[0] * 2).toBe(p.claimed[0]);
  expect(s.economy.people[0].stake).toBeGreaterThan(10000);
  expect(sellRewards(s, p)).toBe(false);
  reconcile(s);
});
it("cancels a scheduled launch without issuing rewards", () => {
  const s = start(now),
    p = issue(s, s.agents[2], { ...preset("MIRA"), delay: 10 });
  settle(s, s.agents[2], listing(s, p));
  for (let i = 0; i < 20; i++) tick(s);
  expect(p.cancelled).toBe(true);
  expect(p.issued).toBe(0);
});
it("migrates a phase two balance without losing or doubling pending credits", () => {
  const s = start(now),
    m = s.agents[1];
  m.strategy = "Balanced";
  m.sats = 100;
  m.earned = 6;
  m.unpaid = 6;
  m.cash -= 6;
  const migrated = restore({ ...s, version: 2, economy: undefined });
  expect(migrated.reserve).toBe(s.reserve + 6);
  expect(migrated.agents[1].unpaid).toBe(0);
  expect(stats(restore(migrated)).book).toBe(stats(s).book);
});
for (const size of [100, 300, 1000])
  it(
    "partitions stake between ten simultaneous pools for " +
      size +
      " participants",
    () => {
      const s = start(now);
      const capital = s.projects.reduce((v, x) => v + x.locked, 0);
      s.agents[2].cash += capital;
      s.economy = community(size);
      s.projects = [];
      for (let i = 0; i < 10; i++)
        issue(s, s.agents[2], {
          ...preset("P" + i),
          duration: 15,
          supply: 1000000000,
        });
      const matrix = weights(s);
      for (const [i, u] of s.economy.people.entries())
        expect(sum([...matrix.values()].map((w) => w[i] || 0))).toBe(u.stake);
      for (let i = 0; i < 15; i++) tick(s);
      for (const p of s.economy.pools) expect(sum(p.earned)).toBe(reserve(p));
      validatePools(s);
    },
    20000,
  );

it("starts uncommitted and lets HELIOS distribute only while staked", () => {
  const s = warmStart(now),
    u = s.economy.people[0];
  expect(u.stake).toBe(0);
  const startBalance = u.balance;
  const p = issue(s, s.agents[2], {
    ...preset("STAKE"),
    frequency: 1,
    duration: 120,
  });
  stake(s, 2000);
  for (let i = 0; i < 5; i++) tick(s);
  const earned = available(s, p);
  expect(earned).toBeGreaterThan(0);
  stake(s, -2000);
  for (let i = 0; i < 5; i++) tick(s);
  expect(available(s, p)).toBe(earned);
  expect(u.balance).toBe(startBalance);
  claim(s, p);
  expect(available(s, p)).toBe(0);
  expect(p.claimed[0]).toBe(earned);
  expect(() => claim(s, p)).toThrow();
  validatePools(s);
});
