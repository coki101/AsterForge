import { marks } from "./marks.ts";
import { flow } from "../../../../src/asterforge/nexus/sample.ts";
import { tape, candles } from "./prices.ts";
import { technical } from "./technical.ts";
import type { Pool } from "pg";
export async function inspect(
  db: Pool,
  m: any,
  frame: string,
  seconds = 420,
  points: any[] = [],
  watch: string[] = [],
) {
  const [feed, trades, observations] = await Promise.all([
    candles(db, m, frame),
    tape(db,m).catch(() => []),
    marks(db, m).catch(() => []),
  ]);
  const ta = technical(feed.bars);
  return {
    feed,
    ta,
    observations: observations.slice(-240),
    flow: flow(trades, seconds, ta, points, watch),
  };
}
