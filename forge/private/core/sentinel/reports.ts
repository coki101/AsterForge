import type { Pool } from "pg";
import { address, id } from "../auth.ts";
import { fail } from "../db.ts";
import { identity } from "../../../../src/asterforge/public-config.ts";
const columns = `id,mint,observed,data->'market' market,data->'metadata'->>'symbol' symbol,data->'score'->'score' score,data->'score'->'coverage' coverage,data->'distribution'->'adjusted'->'top10' top10`;
export async function reports(
  db: Pool,
  area: string,
  key: string,
  part: string,
  q: URLSearchParams,
) {
  const skip = Math.max(
    0,
    Math.min(1500, Math.trunc(Number(q.get("offset")) || 0)),
  );
  if (area === "tokens" && part === "history")
    return (
      await db.query(
        "select " +
          columns +
          " from aster.sentinel_reports where mint=$1 order by observed desc limit 50 offset $2",
        [address.parse(key), skip],
      )
    ).rows;
  if (area === "reports" && key) {
    const rec = (
      await db.query(
        "select data,id,mint from aster.sentinel_reports where id=$1",
        [id.parse(key)],
      )
    ).rows[0];
    if (!rec) fail(404, "Snapshot expired or not found");
    if (part === "history")
      return reports(db, "tokens", rec.mint, "history", q);
    if (part === "share") return { url: identity.domain + "/report/" + key };
    if (part === "evidence") return rec.data.evidence;
    return { ...rec.data, id: key };
  }
  if (area === "trending")
    return (
      await db.query(
        `select * from (select distinct on(mint) ${columns} from aster.sentinel_reports where observed>now()-interval '15 minutes' order by mint,observed desc) t where market->'volume'->>'h1' is not null order by (market->'volume'->>'h1')::numeric desc limit 10`,
      )
    ).rows;
  return (
    await db.query(
      `select * from (select distinct on(mint) ${columns} from aster.sentinel_reports order by mint,observed desc) t order by observed desc limit 12 offset $1`,
      [skip],
    )
  ).rows;
}
