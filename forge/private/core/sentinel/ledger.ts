import bs58 from "bs58";
import { swaps } from "./launch.ts";
import { address } from "../auth.ts";
import { fail } from "../db.ts";
import { signature } from "../solana.ts";
import { chain, cached, now } from "./sources.ts";
import { parseTransaction } from "./activity.ts";

import { USDC, WSOL } from "../../../../src/asterforge/sentinel/fifo.ts";
const venues = new Set([
  "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK",
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8",
  "whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc",
  "LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo",
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P",
  "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA",
  "cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG",
]);
const pump = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
function discriminator(ix: any) {
  if (ix.programId !== pump || !ix.data) return "";
  return Buffer.from(bs58.decode(ix.data)).subarray(0, 8).toString("hex");
}
// A native SOL flow must reconcile with the signed wallet balance, excluding the network fee.
// Ignore multi-action instructions, ATA rent, tips, wrapping and account closures.
function directSol(tx: any, owner: string, asset: any, fee: number) {
  const msg = tx.transaction.message;
  const instructions = msg.instructions.filter(
    (x: any) => x.programId !== "ComputeBudget111111111111111111111111111111",
  );
  if (
    instructions.length !== 1 ||
    instructions[0].accounts?.[6] !== owner ||
    instructions[0].accounts?.[2] !== asset.mint
  )
    return null;
  const tag = discriminator(instructions[0]);
  if (
    !(
      BigInt(asset.raw) > 0n
        ? ["66063d1201daebea", "38fc74089edfcd5f"]
        : ["33e685a4017f83ad"]
    ).includes(tag)
  )
    return null;
  const index = msg.accountKeys.findIndex((x: any) => x.pubkey === owner);
  if (
    index < 0 ||
    tx.meta.preBalances?.[index] == null ||
    tx.meta.postBalances?.[index] == null
  )
    return null;
  const raw =
    BigInt(tx.meta.postBalances[index]) -
    BigInt(tx.meta.preBalances[index]) +
    BigInt(fee);
  return { mint: "SOL", raw: String(raw), decimals: 9 };
}
export function ledgerRow(t: any, owner: string) {
  const x = parseTransaction(t);
  const mine = x.deltas.filter((d) => d.owner === owner);
  const msg = t.transaction.message;
  const instructions = [
    ...msg.instructions,
    ...(t.meta.innerInstructions || []).flatMap((a: any) => a.instructions),
  ];
  const venue = instructions.find((i) => venues.has(i.programId))?.programId;
  const asset = mine.find((d) => ![USDC, WSOL].includes(d.mint));
  const tokenQuote = mine.find((d) => [USDC, WSOL].includes(d.mint));
  const fee = msg.accountKeys[0].pubkey === owner ? t.meta.fee : 0;
  const quote =
    tokenQuote ??
    (asset && mine.length === 1 ? directSol(t, owner, asset, fee) : null);
  const pay = quote?.raw;
  const valid = !!(
    venue &&
    asset &&
    quote &&
    mine.length === (tokenQuote ? 2 : 1) &&
    x.signers.includes(owner) &&
    BigInt(asset.raw) * BigInt(pay) < 0n
  );
  return {
    signature: x.signature,
    time: x.time,
    slot: x.slot,
    initializations: x.initializations,
    migrations: instructions
      .filter((i) => discriminator(i) === "9beae792ec9ea21e" && i.accounts?.[9])
      .map((i) => ({
        mint: i.accounts[2],
        curve: i.accounts[3],
        pool: i.accounts[9],
        slot: x.slot,
        signature: x.signature,
      })),
    mintChanges: x.deltas.filter((d) => d.mint === owner),
    transfers: x.transfers.filter(
      (t) => t.from === owner || t.to === owner || t.mint === owner,
    ),
    acquisitions: swaps([x], owner),
    signers: x.signers,
    feeLamports: fee,
    venue,
    mine,
    trade: valid
      ? {
          mint: asset.mint,
          raw: asset.raw,
          baseDecimals: asset.decimals,
          quote: quote.mint,
          payment: pay,
          quoteDecimals: quote.decimals,
        }
      : null,
  };
}
export async function page(key: string, before: string | null, fast = false) {
  address.parse(key);
  if (before) signature.parse(before);
  const limit = fast ? 1000 : 10;
  return cached(
    "ledger:" + key + ":" + before + ":" + limit,
    before ? 60000 : 30000,
    async () => {
      const sigs = await chain("getSignaturesForAddress", [
        key,
        { limit, commitment: "finalized", ...(before ? { before } : {}) },
      ]);
      let limited = false;
      const rows: any[] = [];
      const selected =
        fast && sigs.length === limit ? [] : fast ? sigs.slice(-6) : sigs;
      for (let i = 0; i < selected.length; i += 2) {
        const part = await Promise.all(
          selected.slice(i, i + 2).map(async (s: any) => {
            if (s.err)
              return { signature: s.signature, failed: true, slot: s.slot };
            const tx = await chain(
              "getTransaction",
              [
                s.signature,
                {
                  commitment: "finalized",
                  encoding: "jsonParsed",
                  maxSupportedTransactionVersion: 0,
                },
              ],
              60000,
            ).catch((e) => {
              if (e.status === 429) limited = true;
              return null;
            });
            if (
              !tx?.meta ||
              tx.meta.err ||
              tx.transaction?.signatures?.[0] !== s.signature ||
              tx.slot !== s.slot
            )
              return {
                signature: s.signature,
                slot: s.slot,
                unavailable: true,
              };
            return ledgerRow(tx, key);
          }),
        );
        rows.push(...part);
      }
      return {
        key,
        observedAt: now(),
        status: limited
          ? "RATE_LIMITED"
          : rows.some((x) => x.unavailable)
            ? "PARTIAL"
            : sigs.length === limit
              ? "BACKFILLING"
              : sigs.length
                ? "PARTIAL"
                : "ARCHIVE_UNAVAILABLE",
        count: sigs.length,
        before,
        next: sigs.length === limit ? sigs.at(-1).signature : null,
        oldest: sigs.at(-1)?.blockTime,
        rows,
        launches: rows.flatMap((x) => x.initializations || []),
        scope:
          "Address references retained by the RPC only. End of pagination does not prove complete chain history.",
      };
    },
  );
}
let next = 0;
export async function bundleEvidence(mint: string, id: string) {
  address.parse(mint);
  if (!/^[a-f0-9]{64}$/.test(id)) fail(400, "Expected a Jito bundle ID");
  return cached("bundle:" + mint + id, 30000, async () => {
    if (Date.now() < next) fail(429, "Jito quota");
    next = Date.now() + 1100;
    const resp = await fetch(
      "https://mainnet.block-engine.jito.wtf/api/v1/bundles",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getBundleStatuses",
          params: [[id]],
        }),
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      },
    );
    const item = resp.ok ? (await resp.json()).result?.value?.[0] : null;
    const evidence: any = {
      id,
      mint,
      status: "INSUFFICIENT_DATA",
      observedAt: now(),
      source: "Jito getBundleStatuses + finalized Solana transactions",
    };
    if (
      !item ||
      !Number.isSafeInteger(item.slot) ||
      item.bundle_id !== id ||
      item.confirmation_status !== "finalized" ||
      !(item.err === null || item.err?.Ok === null) ||
      !Array.isArray(item.transactions) ||
      !item.transactions.length ||
      new Set(item.transactions).size !== item.transactions.length ||
      item.transactions.length > 5
    )
      return evidence;
    const signatures = [...new Set<string>(item.transactions)];
    Object.assign(evidence, {
      status: "PROVIDER_REPORTED_BUNDLE",
      slot: item.slot,
      signatures,
      coverage: 0,
    });
    const rows = [];
    for (const s of signatures) {
      const t = await chain("getTransaction", [
        signature.parse(s),
        {
          encoding: "jsonParsed",
          commitment: "finalized",
          maxSupportedTransactionVersion: 0,
        },
      ]).catch(() => null);
      if (
        !t?.meta ||
        t.meta.err ||
        t.slot !== item.slot ||
        t.transaction.signatures[0] !== s
      )
        return evidence;
      evidence.coverage = (rows.length + 1) / signatures.length;
      const x = parseTransaction(t);
      rows.push({
        signature: s,
        slot: t.slot,
        mintFlow: x.deltas.some((d) => d.mint === mint),
        signers: x.signers,
      });
    }
    return {
      ...evidence,
      rows,
      status: "PROVIDER_REPORTED_BUNDLE",
      mintFlow: rows.some((t) => t.mintFlow),
      finalizedTransactionsVerified: true,
      note: "Solana confirms finalized signatures and slot. Only Jito attests bundle membership.",
    };
  });
}
