export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  WSOL = "So11111111111111111111111111111111111111112";
type Mark = {
  quote: string;
  paymentRaw: string;
  quantityRaw: string;
  asOf: string;
};
export function realized(input: any[], marks: Record<string, Mark> = {}) {
  const seen = new Set<string>();
  const rows = input.filter((x) => {
    if (!x.signature) return true;
    if (seen.has(x.signature)) return false;
    seen.add(x.signature);
    return true;
  });
  const unknownCostBasis: any[] = [],
    external: any[] = [];
  const ratio = (n: bigint, d: bigint) =>
    d ? Number((n * 1000000n) / d) / 1000000 : null;
  const lots = new Map<
      string,
      {
        raw: bigint;
        cost: bigint;
        fee: bigint;
        quote: string;
        signature: string;
        time: number;
      }[]
    >(),
    closed: any[] = [],
    ignored: any[] = [];
  const slots = new Map<number, number>();
  for (const x of rows)
    if (x.trade) slots.set(x.slot, (slots.get(x.slot) || 0) + 1);
  for (const x of [...rows].reverse()) {
    const t = x.trade;
    if (x.unavailable) {
      lots.clear();
      ignored.push(x.signature);
      continue;
    }
    if (!t || slots.get(x.slot)! > 1) {
      for (const d of x.mine || []) {
        lots.delete(d.mint);
        if (d.raw) {
          const movement = {
            ...d,
            signature: x.signature,
            direction: BigInt(d.raw) > 0n ? "IN" : "OUT",
          };
          external.push(movement);
          if (BigInt(d.raw) > 0n) unknownCostBasis.push(movement);
        }
      }
      if (x.mine?.length) ignored.push(x.signature);
      continue;
    }
    const a = BigInt(t.raw),
      p = BigInt(t.payment),
      q = lots.get(t.mint) || [];
    if (q.length && q[0].quote !== t.quote) q.length = 0;
    if (a > 0n) {
      q.push({
        raw: a,
        cost: -p,
        fee: BigInt(x.feeLamports),
        quote: t.quote,
        signature: x.signature,
        time: x.time,
      });
      lots.set(t.mint, q);
      continue;
    }
    let left = -a,
      cost = 0n,
      fees = BigInt(x.feeLamports);
    const entries = [];
    while (left && q.length) {
      const lot = q[0],
        n = left < lot.raw ? left : lot.raw;
      const paid = (lot.cost * n) / lot.raw,
        fee = (lot.fee * n) / lot.raw;
      cost += paid;
      fees += fee;
      left -= n;
      lot.cost -= paid;
      lot.fee -= fee;
      lot.raw -= n;
      entries.push({
        signature: lot.signature,
        raw: String(n),
        heldSeconds: x.time && lot.time ? x.time - lot.time : null,
      });
      if (!lot.raw) q.shift();
    }
    if (left || !cost) {
      unknownCostBasis.push({
        mint: t.mint,
        signature: x.signature,
        unmatchedRaw: String(left),
      });
      ignored.push(x.signature);
      continue;
    }
    const profit = p - cost;
    closed.push({
      mint: t.mint,
      signature: x.signature,
      entries,
      quote: t.quote,
      quoteDecimals: t.quoteDecimals,
      costRaw: String(cost),
      proceedsRaw: String(p),
      realizedGrossRaw: String(profit),
      grossReturnPct: Number((profit * 1000000n) / cost) / 10000,
      feesLamports: String(fees),
      netRaw: t.quote !== USDC ? String(profit - fees) : null,
    });
  }
  const totals = [USDC, WSOL, "SOL"]
    .map((quote) => {
      const all = closed.filter((c) => c.quote === quote);
      if (!all.length) return null;
      const sum = (k: string) => all.reduce((a, x) => a + BigInt(x[k]), 0n);
      let gains = 0n,
        losses = 0n,
        balance = 0n,
        peak = 0n,
        drawdown = 0n;
      const durations: number[] = [];
      for (const row of all) {
        const gross = BigInt(row.realizedGrossRaw);
        if (gross > 0n) gains += gross;
        else losses -= gross;
        balance += gross;
        if (balance > peak) peak = balance;
        if (peak - balance > drawdown) drawdown = peak - balance;
        for (const lot of row.entries)
          if (lot.heldSeconds != null && lot.heldSeconds >= 0)
            durations.push(lot.heldSeconds);
      }
      return {
        quote,
        grossProfitFactor: ratio(gains, losses),
        grossWinRate:
          all.filter((x) => BigInt(x.realizedGrossRaw) > 0n).length /
          all.length,
        grossROI: ratio(balance, sum("costRaw")),
        maxClosedGrossDrawdownRaw: String(drawdown),
        meanMatchedLotSeconds: durations.length
          ? durations.reduce((a, b) => a + b, 0) / durations.length
          : null,
        closed: all.length,
        winsBeforeNetworkFees: all.filter(
          (x) => BigInt(x.realizedGrossRaw) > 0n,
        ).length,
        costRaw: String(sum("costRaw")),
        grossRaw: String(sum("realizedGrossRaw")),
        feeLamports: String(sum("feesLamports")),
        netRaw: quote !== USDC ? String(sum("netRaw")) : null,
      };
    })
    .filter(Boolean);
  const open = Array.from(lots).flatMap(([mint, q]) =>
    q.map((lot) => {
      const mark = Object.hasOwn(marks, mint) ? marks[mint] : null;
      const valid =
        mark &&
        mark.quote === lot.quote &&
        BigInt(mark.quantityRaw) > 0n &&
        BigInt(mark.paymentRaw) >= 0n;
      return {
        mint,
        entry: lot.signature,
        quote: lot.quote,
        quantityRaw: String(lot.raw),
        costRaw: String(lot.cost),
        feesLamports: String(lot.fee),
        unrealizedGrossRaw: valid
          ? String(
              (lot.raw * BigInt(mark.paymentRaw)) / BigInt(mark.quantityRaw) -
                lot.cost,
            )
          : null,
        markedAt: valid ? mark.asOf : null,
      };
    }),
  );
  return {
    coverage: {
      uniqueRows: rows.length,
      missing: rows.filter((x) => x.unavailable).length,
      failed: rows.filter((x) => x.failed).length,
      first: rows.at(-1)?.time,
      last: rows[0]?.time,
      scope: "Loaded address pages only",
    },
    open,
    external,
    unknownCostBasis,
    closed,
    totals,
    ignored,
    scope:
      "Matched FIFO estimates only. Signed two-asset venue flows in USDC, wrapped SOL or single-instruction Pump SOL. Missing records, ambiguous slots and unpriced movements interrupt matching. Fees in lamports, no invented FX or all-time returns.",
  };
}
