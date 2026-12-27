import type { ExecutionRecord as Run } from "./execution-history";
export const periods = { "24H": 24, "7D": 7, "30D": 30, "90D": 90 };
export type Period = keyof typeof periods;
export const outcomes = ["Completed", "Failed", "Cancelled"] as const;

export function summarize(runs: Run[]) {
  const [completed, failed, cancelled] = outcomes.map(
    (s) => runs.filter((r) => r.status === s).length,
  );
  const durations = runs
    .filter((r) => r.status === "Completed" && r.finishedAt)
    .map((r) => Date.parse(r.finishedAt!) - Date.parse(r.startedAt))
    .filter((d) => Number.isFinite(d) && d >= 0);
  return {
    total: runs.length,
    counts: [completed, failed, cancelled],
    rate: completed + failed ? (100 * completed) / (completed + failed) : null,
    seconds: durations.length
      ? durations.reduce((a, b) => a + b, 0) / durations.length / 1000
      : null,
  };
}

// Calendar days follow the viewer's time zone, including DST. 24H is elapsed time.
export function analytics(records: Run[], period: Period, now: number) {
  const n = periods[period];
  if (!Object.hasOwn(periods, period)) throw new RangeError("Invalid period");
  const hourly = period === "24H";
  const edge = (offset: number) => {
    if (hourly) return now + offset * 3600000;
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offset + 1);
    return d.getTime();
  };
  const history = Array.from(new Map(records.map((r) => [r.id, r])).values())
    .filter((r) => r.id && Date.parse(r.startedAt) <= now)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const range = (from: number, to: number) =>
    history.filter(
      (r) => Date.parse(r.startedAt) >= from && Date.parse(r.startedAt) < to,
    );
  const start = edge(-n),
    prior = edge(-2 * n);
  const runs = range(start, now + 1);
  const buckets = Array.from({ length: n }, (_, i) => {
    const time = edge(i - n);
    return { time, ...summarize(range(time, edge(i - n + 1))) };
  });
  return {
    history,
    runs,
    buckets,
    current: summarize(runs),
    previous: summarize(range(prior, start)),
    start,
  };
}
