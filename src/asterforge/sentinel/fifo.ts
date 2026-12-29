export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  WSOL = "So11111111111111111111111111111111111111112";
export function realized(rows: any[]) {
  const lots = new Map<string, any[]>(),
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
      for (const d of x.mine || []) lots.delete(d.mint);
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
      netRaw: t.quote === WSOL ? String(profit - fees) : null,
    });
  }
  const totals = [USDC, WSOL]
    .map((quote) => {
      const all = closed.filter((c) => c.quote === quote);
      if (!all.length) return null;
      const sum = (k: string) => all.reduce((a, x) => a + BigInt(x[k]), 0n);
      return {
        quote,
        closed: all.length,
        winsBeforeNetworkFees: all.filter(
          (x) => BigInt(x.realizedGrossRaw) > 0n,
        ).length,
        costRaw: String(sum("costRaw")),
        grossRaw: String(sum("realizedGrossRaw")),
        feeLamports: String(sum("feesLamports")),
        netRaw: quote === WSOL ? String(sum("netRaw")) : null,
      };
    })
    .filter(Boolean);
  return {
    closed,
    totals,
    ignored,
    scope:
      "Matched FIFO estimates only. Signed two-asset venue flows in USDC or wrapped SOL. Missing records, ambiguous slots and unpriced movements interrupt matching. Fees in lamports, no invented FX or all-time returns.",
  };
}
