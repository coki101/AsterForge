import { test } from "node:test";
import assert from "node:assert/strict";
import { analytics, summarize } from "../../src/asterforge/analytics.ts";
const now = Date.parse("2026-03-30T12:00:00Z");
const at = (hours) => new Date(now - hours * 3600000).toISOString();
const run = (id, status, age = 1) => ({
  id,
  status,
  startedAt: at(age),
  finishedAt: at(age - 1),
});
test("unique runs, terminal outcomes and reliable durations only", () => {
  const data = analytics(
    [
      run("a", "Running"),
      run("a", "Completed"),
      run("b", "Failed"),
      run("c", "Cancelled"),
      run("d", "Session started"),
      run("e", "Running"),
      run("f", "Interrupted"),
    ],
    "24H",
    now,
  );
  assert.deepEqual(data.current, {
    total: 6,
    counts: [1, 1, 1],
    rate: 50,
    seconds: 3600,
  });
  assert.equal(
    summarize([{ ...run("z", "Completed"), finishedAt: at(2) }]).seconds,
    null,
  );
  assert.equal(summarize([run("y", "Cancelled")]).rate, null);
});
test("windows are disjoint, skip invalid or future starts and reject invalid periods", () => {
  const input = [
    run("1", "Completed", 24),
    run("2", "Completed", 48),
    run("3", "Completed", -1),
    { id: "4", startedAt: "bad" },
  ];
  const data = analytics(input, "24H", now);
  assert.equal(data.previous.total, 1);
  assert.equal(data.current.total, 1);
  assert.equal(data.buckets[0].total, 1);
  assert.throws(() => analytics(input, "365D", now));
});
test("calendar windows cover daylight saving and count every run once", () => {
  for (const period of ["7D", "30D", "90D"]) {
    const data = analytics(
      Array.from({ length: 240 }, (_, i) => run(String(i), "Completed", i)),
      period,
      now,
    );
    assert.equal(data.buckets.length, parseInt(period));
    assert.equal(new Date(data.start).getHours(), 0);
    assert.equal(
      data.buckets.reduce((n, x) => n + x.total, 0),
      data.current.total,
    );
  }
});
