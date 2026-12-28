import { it, expect } from "vitest";
import { start, restore, reconcile, deal, settle } from "./engine";
import { findPool } from "./pools";
import { eligible, review, scan, inspect } from "./screening";

function market() {
  const s = start(1798416000000),
    a = s.agents[0],
    g = s.agents[2],
    x = s.projects[0],
    p = findPool(s, x.id);
  deal(s, g, x, 2000, false);
  review(s, true);
  return { s, a, g, x, p };
}
it("requires a fresh review and rejects critical fees immediately", () => {
  const { s, p, a } = market();
  expect(eligible(s, p)).toBe(true);
  s.time += 11;
  expect(eligible(s, p)).toBe(false);
  review(s, true);
  p.c.sell = 9;
  expect(inspect(s, p).verdict).toBe("Blocked");
  scan(s, a);
  expect(s.desk.positions).toHaveLength(0);
});
it("pauses entries but allows risk exits and preserves accounting", () => {
  const { s, p, a, x, g } = market();
  s.desk.enabled = false;
  scan(s, a);
  expect(s.desk.positions).toHaveLength(0);
  s.desk.enabled = true;
  scan(s, a);
  expect(s.desk.positions).toHaveLength(1);
  const lots = p.bids[0];
  deal(s, g, x, -100, false);
  expect(p.bids[0]).toBe(lots);
  reconcile(s);
  expect(restore(s).desk.positions).toHaveLength(1);
  s.desk.enabled = false;
  p.c.sell = 9;
  scan(s, a);
  expect(s.desk.positions).toHaveLength(0);
  expect(p.bids[0]).toBe(0);
  reconcile(s);
});
it("releases lots on settlement and respects secondary-only mode", () => {
  const { s, a, x, g } = market();
  s.desk.priority = false;
  scan(s, a);
  expect(s.desk.positions).toHaveLength(0);
  s.desk.priority = true;
  scan(s, a);
  expect(s.desk.positions).toHaveLength(1);
  settle(s, g, x);
  expect(s.desk.positions).toHaveLength(0);
  reconcile(s);
});
it("loads older saves without a desk", () => {
  expect(restore({ ...start(), desk: undefined }).desk.minimum).toBe(80);
});
