import { z } from "zod";
import { address } from "../auth.ts";
import { marketOne } from "./market.ts";
import { latest, blocked } from "./risk.ts";
import type { Pool } from "pg";
const request = z.object({
  mint: address,
  origin: z.enum(["genesis", "helios"]),
  pool: address.optional(),
});
// A supplied mint is a lookup only. The calling module must prove issuance or claim ownership.
export async function handoff(db: Pool, b: any) {
  const input = request.parse(b);
  const market = await marketOne(input.mint);
  const a = await latest(db, input.mint);
  const mismatch = !!input.pool && input.pool !== market.poolAddress;
  return {
    origin: input.origin,
    mint: input.mint,
    pool: market.poolAddress,
    observed: market.timestamp,
    priceUsd: market.priceUsd,
    liquidityUsd: market.liquidityUsd,
    dex: market.dex,
    poolChanged: mismatch,
    reportId: a?.reportId,
    reason: mismatch ? "Verify pool migration" : blocked(a, input.mint),
    execution: false,
    terminal: "/app/trading?mint=" + input.mint,
  };
}
