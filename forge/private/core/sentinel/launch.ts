import { chain, cached, ttl, now } from "./sources.ts";
import { parseTransaction, references } from "./activity.ts";
import type { Pool } from "pg";
export function swaps(tx: any[], mint: string) {
  return tx.flatMap((t) =>
    t.deltas
      .filter((x: any) => x.mint === mint && t.signers?.includes(x.owner))
      .flatMap((x: any) => {
        const quote = t.deltas.find(
          (y: any) =>
            y.owner === x.owner &&
            y.mint !== mint &&
            [
              "So11111111111111111111111111111111111111112",
              "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
            ].includes(y.mint),
        );
        const sol = t.transfers
          .filter(
            (y: any) =>
              y.mint === "SOL" && (y.from === x.owner || y.to === x.owner),
          )
          .reduce(
            (n: bigint, y: any) =>
              n + BigInt(y.raw) * (y.from === x.owner ? -1n : 1n),
            0n,
          );
        const payment = quote ? BigInt(quote.raw) : sol;
        if (payment * BigInt(x.raw) >= 0n) return [];
        return [
          {
            ...x,
            side: BigInt(x.raw) > 0n ? "buy" : "sell",
            payment: String(payment),
            asset: quote?.mint || "SOL",
            signature: t.signature,
            slot: t.slot,
            time: t.time,
          },
        ];
      }),
  );
}
async function earliest(mint: string) {
  return cached("early:" + mint, ttl("CREATOR", 3600), async () => {
    const list = await references(mint);
    if (!list.length || list.length >= 250) return null;
    const first = [...list]
      .reverse()
      .filter((a: any) => !a.err)
      .slice(0, 5);
    const rows = [];
    for (const x of first) {
      const t = await chain(
        "getTransaction",
        [
          x.signature,
          {
            commitment: "finalized",
            encoding: "jsonParsed",
            maxSupportedTransactionVersion: 0,
          },
        ],
        60000,
      ).catch(() => null);
      if (t?.meta && !t.meta.err) rows.push(parseTransaction(t));
    }
    return rows;
  });
}
export async function launches(db: Pool, key: string) {
  return (
    await db.query(
      "select distinct on (mint) mint,observed,data->'launch' as curve,data->'creator'->'initialization' as initialization from aster.sentinel_reports where data->'launch'->>'curveCreator'=$1 order by mint,observed desc limit 50",
      [key],
    )
  ).rows;
}
export async function launchHistory(db: Pool, r: any) {
  const reported = r.launch?.curveCreator;
  const history = reported ? await launches(db, reported) : null;
  const tx = r.activity?.transactions || [];
  const initial = tx.some((t: any) =>
    t.initializations.some((x: any) => x.mint === r.mint),
  )
    ? tx
    : await earliest(r.mint).catch(() => null);
  const init = initial
    ?.flatMap((t: any) => t.initializations)
    .find((x: any) => x.mint === r.mint);
  r.creator = {
    curveCreator: reported ?? null,
    initialization: init ?? null,
    observedPosition: r.holders?.find((x: any) => x.owner === reported) ?? null,
    previouslyObservedCurves: history
      ?.filter((x: any) => x.mint !== r.mint)
      .slice(0, 10),
    note: "Curve creator field is not proof of mint creation. Initial authority and fee payer are separate roles. History covers retained reports only.",
  };
  if (!init) return;
  const trades = swaps(initial, r.mint).filter(
    (x) => x.side === "buy" && x.slot >= init.slot,
  );
  const slots = [...new Set(trades.map((x) => x.slot))].map((slot) => ({
    slot,
    owners: [
      ...new Set(trades.filter((x) => x.slot === slot).map((x) => x.owner)),
    ],
  }));
  const grouped = slots.filter((x) => x.owners.length >= 2);
  const windows = Object.fromEntries(
    [5, 15, 30, 60, 300, 900].map((seconds) => [
      seconds,
      init.time == null
        ? null
        : trades.filter(
            (x) =>
              x.time != null &&
              x.time >= init.time &&
              x.time - init.time <= seconds,
          ).length,
    ]),
  );
  const senders = new Map<string, Set<string>>();
  const buyers = new Set(trades.map((x) => x.owner));
  for (const t of initial)
    for (const e of t.transfers) {
      if (
        e.mint !== "SOL" ||
        !buyers.has(e.to) ||
        e.from === r.launch?.curve ||
        r.pools.some((p: any) => p.pairAddress === e.from)
      )
        continue;
      if (!senders.has(e.from)) senders.set(e.from, new Set());
      senders.get(e.from)!.add(e.to);
    }
  const commonSenders = [...senders]
    .filter(([, owners]) => owners.size >= 2)
    .map(([from, owners]) => ({
      from,
      owners: [...owners],
      evidence: initial
        .flatMap((t: any) => t.transfers)
        .filter(
          (x: any) => x.from === from && owners.has(x.to) && x.mint === "SOL",
        ),
    }));
  r["early-buyers"] = {
    commonSenders,
    sameSlot: trades.filter((t) => t.slot === init.slot).length,
    sampledNow: [...buyers]
      .map((owner) => r.holders?.find((h: any) => h.owner === owner))
      .filter(Boolean),
    trades,
    slots,
    windows,
    initialDistribution: initial
      .find((t: any) => t.signature === init.signature)
      ?.deltas.filter((x: any) => x.mint === r.mint),
    pattern:
      grouped.length &&
      commonSenders.some((s) =>
        grouped.some(
          (g) => g.owners.filter((o) => s.owners.includes(o)).length >= 2,
        ),
      )
        ? "MODERATE_CORRELATION"
        : grouped.length
          ? "LOW_CORRELATION"
          : trades.length >= 3
            ? "NO_SIGNIFICANT_PATTERN"
            : "INSUFFICIENT_DATA",
    scope:
      "Sample only. Opposing signed token and quote flows suggest purchases. Same slot does not prove a bundle. Within-slot order unknown.",
  };
  const early = r["early-buyers"];
  early.coordination =
    (
      {
        MODERATE_CORRELATION: "STRONG_CORRELATION",
        LOW_CORRELATION: "POSSIBLE_COORDINATION",
      } as Record<string, string>
    )[early.pattern] ?? early.pattern;
  r.evidence.push({
    source: "Mint initialization",
    observedAt: now(),
    url: "https://solscan.io/tx/" + init.signature,
    status: "PARTIAL",
    slot: init.slot,
  });
}
