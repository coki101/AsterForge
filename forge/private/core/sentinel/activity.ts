import { chain, cached, now, ttl } from "./sources.ts";
import { read } from "../solana.ts";
import { address } from "../auth.ts";
import { fail } from "../db.ts";
export function parseTransaction(t: any) {
  const msg = t.transaction.message,
    meta = t.meta,
    signature = t.transaction.signatures[0];
  const point = { signature, time: t.blockTime, slot: t.slot };
  const accounts = new Map(),
    deltas = new Map<string, any>();
  for (const [sign, balances] of [
    [-1, meta.preTokenBalances],
    [1, meta.postTokenBalances],
  ] as const) {
    for (const b of balances || []) {
      if (!b.owner) continue;
      accounts.set(msg.accountKeys[b.accountIndex]?.pubkey, b);
      const id = b.owner + ":" + b.mint;
      const prev = deltas.get(id)?.raw ?? "0";
      deltas.set(id, {
        owner: b.owner,
        mint: b.mint,
        raw: String(
          BigInt(prev) + BigInt(sign) * BigInt(b.uiTokenAmount.amount),
        ),
        decimals: b.uiTokenAmount.decimals,
      });
    }
  }
  const transfers = [],
    initializations = [];
  for (const x of [
    ...msg.instructions,
    ...(meta.innerInstructions || []).flatMap((a: any) => a.instructions),
  ]) {
    const i = x.parsed?.info,
      type = x.parsed?.type;
    if (!i) continue;
    const token = ["spl-token", "spl-token-2022"].includes(x.program);
    if (token && ["initializeMint", "initializeMint2"].includes(type))
      initializations.push({
        mint: i.mint,
        initialAuthority: i.mintAuthority,
        payer: msg.accountKeys[0].pubkey,
        ...point,
      });
    if (
      !["transfer", "transferChecked", "transferCheckedWithFee"].includes(type)
    )
      continue;
    if (token) {
      const a = accounts.get(i.source),
        b = accounts.get(i.destination);
      if (a && b && a.mint === b.mint && a.owner !== b.owner)
        transfers.push({
          from: a.owner,
          to: b.owner,
          mint: a.mint,
          raw: String(i.tokenAmount?.amount ?? i.amount),
          ...point,
        });
    } else if (x.program === "system" && i.source && i.destination)
      transfers.push({
        from: i.source,
        to: i.destination,
        mint: "SOL",
        raw: String(i.lamports),
        ...point,
      });
  }
  return {
    ...point,
    signers: msg.accountKeys
      .filter((k: any) => k.signer)
      .map((k: any) => k.pubkey),
    transfers: transfers.slice(0, 40),
    initializations,
    deltas: [...deltas.values()].filter((x) => x.raw !== "0").slice(0, 60),
  };
}
export function references(key: string) {
  return chain(
    "getSignaturesForAddress",
    [key, { limit: 250, commitment: "finalized" }],
    60000,
  );
}
export async function activity(key: string, limit = 10) {
  address.parse(key);
  return cached("history:" + key + ":" + limit, ttl("GRAPH", 900), async () => {
    const signatures = (await references(key)).slice(0, 30);
    const sample = signatures.filter((x: any) => !x.err).slice(0, limit);
    const transactions = [];
    for (let i = 0; i < sample.length; i += 2) {
      const rows = await Promise.all(
        sample
          .slice(i, i + 2)
          .map((x: any) =>
            chain(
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
            ).catch(() => null),
          ),
      );
      for (const t of rows)
        if (t?.meta && !t.meta.err) transactions.push(parseTransaction(t));
    }
    return {
      observedAt: now(),
      signatures: signatures.map(
        ({ signature, slot, blockTime, err }: any) => ({
          signature,
          slot,
          blockTime,
          success: !err,
        }),
      ),
      transactions,
    };
  });
}
export async function wallet(key: string) {
  address.parse(key);
  const [balance, tokens, sample, account] = await Promise.all(
    ["balance", "tokens"]
      .map((k) => read("mainnet-beta", k, key).catch(() => null))
      .concat([
        activity(key).catch(() => null),
        read("mainnet-beta", "account", key).catch(() => null),
      ]),
  );
  if (!balance && !sample && !tokens) fail(503, "Wallet data unavailable");
  const positions = new Map();
  for (const a of tokens || [])
    for (const row of a.value) {
      const i = row.account.data.parsed?.info;
      if (!i?.tokenAmount) continue;
      const raw = String(
        BigInt(positions.get(i.mint)?.raw || 0) + BigInt(i.tokenAmount.amount),
      );
      positions.set(i.mint, {
        mint: i.mint,
        raw,
        decimals: i.tokenAmount.decimals,
      });
    }
  const tx = sample?.transactions || [];
  const relationships = tx
    .flatMap((t: any) => t.transfers)
    .filter((x: any) => x.from === key || x.to === key);
  return {
    address: key,
    observedAt: now(),
    lamports: balance?.value ?? null,
    role: account?.value?.executable ? "PROGRAM_ACCOUNT" : "UNKNOWN",
    positions: tokens
      ? [...positions.values()].filter((x) => x.raw !== "0").slice(0, 100)
      : null,
    activity: sample?.signatures,
    counterparties: [
      ...new Set(
        relationships.map((e: any) => (e.from === key ? e.to : e.from)),
      ),
    ]
      .map((other) => ({
        other,
        count: relationships.filter(
          (e: any) => e.from === other || e.to === other,
        ).length,
      }))
      .sort((a, b) => b.count - a.count),
    oldestSampleTime: sample?.signatures.at(-1)?.blockTime,
    changes: tx.flatMap((t: any) =>
      t.deltas
        .filter((x: any) => x.owner === key)
        .map((x: any) => ({ ...x, signature: t.signature })),
    ),
    relationships,
    initializations: tx.flatMap((t: any) => t.initializations),
    coverage:
      "Up to 30 signatures, ten successful transactions and 100 nonzero positions. Changes are not necessarily trades.",
  };
}
export async function graph(
  r: any,
  h: Awaited<ReturnType<typeof activity>> | null,
) {
  r.activity = h;
  const edges =
    h?.transactions
      .flatMap((t: any) => t.transfers)
      .filter((e: any) => e.mint === r.mint || e.mint === "SOL") || [];
  r.relationships = edges;
  const known = new Set([
    r.launch?.curve,
    ...r.pools.map((x: any) => x.pairAddress),
  ]);
  const components = new Map<string, Set<string>>();
  for (const { from, to } of edges) {
    if (known.has(from) || known.has(to)) continue;
    const group = new Set([
      from,
      to,
      ...(components.get(from) || []),
      ...(components.get(to) || []),
    ]);
    for (const k of group) components.set(k, group);
  }
  r.clusters = [...new Set(components.values())].map((g) => ({
    members: [...g],
    samplePercent:
      r.holders
        ?.filter((x: any) => g.has(x.owner))
        .reduce((a: number, x: any) => a + x.percent, 0) ?? null,
  }));
  r.evidence.push({
    source:
      "RPC · direct transfers, up to 10 recent mint transactions. Connections do not imply shared ownership.",
    observedAt: h?.observedAt,
    status: h?.transactions.length ? "PARTIAL" : "UNAVAILABLE",
  });
}
