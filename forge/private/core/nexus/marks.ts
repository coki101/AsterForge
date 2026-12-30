import type { Pool } from "pg";
import { cached } from "../sentinel/sources.ts";
// Negative frame keeps indicative marks out of historical execution and OHLCV.
export function marks(db: Pool, m: any) {
  const t = Math.floor(m.timestamp / 60000) * 60,
    p = +m.priceUsd;
  return cached("marks:" + m.mint + ":" + m.poolAddress, 15000, async () => {
    const keys = [m.mint, m.poolAddress];
    await db.query(
      `insert into aster.nexus_bars as n values($1,$2,-60,$3,$4)
on conflict(mint,pool,frame,t) do update set bar=n.bar||jsonb_build_object(
'high', greatest((n.bar->>'high')::float8,$5::float8),
'low',least((n.bar->>'low')::float8,$5::float8),
'close',case when (n.bar->>'asOf')::bigint<$6::bigint then $5::float8 else (n.bar->>'close')::float8 end,
'asOf',greatest((n.bar->>'asOf')::bigint,$6::bigint))`,
      [
        ...keys,
        t,
        { time: t, open: p, high: p, low: p, close: p, asOf: m.timestamp },
        p,
        m.timestamp,
      ],
    );
    return (
      await db.query(
        "select bar from aster.nexus_bars where mint=$1 and pool=$2 and frame=-60 and t>=$3 order by t",
        [...keys, t - 86400],
      )
    ).rows.map((x) => x.bar);
  });
}
