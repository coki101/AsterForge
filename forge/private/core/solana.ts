import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { z } from "zod";
import type { Pool } from "pg";
import { env, emit, tx, fail } from "./db.ts";
import { address } from "./auth.ts";
import { identity } from "../../../src/asterforge/public-config.ts";
export const network = z.enum(["mainnet-beta", "devnet", "testnet"]);
type Network = z.infer<typeof network>;
export const signature = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/);
const cache = new Map<string, { until: number; value: unknown }>();
const cooldown = new Map<string, number>();
let since = 0,
  count = 0;
export function endpoint(n: Network) {
  const explicit =
    n === "mainnet-beta"
      ? env.SOLANA_MAINNET_READ_RPC_URL
      : n === (env.SOLANA_NETWORK || "devnet")
        ? env.SOLANA_RPC_URL
        : null;
  return (
    explicit ||
    (env.HELIUS_API_KEY && n !== "testnet"
      ? "https://" +
        (n === "devnet" ? "devnet" : "mainnet") +
        ".helius-rpc.com/?api-key=" +
        encodeURIComponent(env.HELIUS_API_KEY)
      : "https://api." + n + ".solana.com")
  );
}
const reading = new Map<string, Promise<any>>();
export function rpc(
  n: Network,
  method: string,
  params: unknown[] | Record<string, unknown>,
  ttl = 10000,
  maxBytes = 0,
): Promise<any> {
  if (!method.startsWith("get") || method === "getLatestBlockhash")
    return readOnce(n, method, params, ttl, maxBytes);
  const key = JSON.stringify([n, method, params, ttl, maxBytes]);
  const pending = reading.get(key);
  if (pending) return pending;
  const work = readOnce(n, method, params, ttl, maxBytes).finally(() =>
    reading.delete(key),
  );
  reading.set(key, work);
  return work;
}
async function readOnce(
  n: Network,
  method: string,
  params: unknown[] | Record<string, unknown>,
  ttl = 10000,
  maxBytes = 0,
): Promise<any> {
  const key = JSON.stringify([n, method, params, maxBytes]),
    hit = cache.get(key);
  if (ttl && hit && hit.until > Date.now()) return hit.value;
  const lane = n + ":" + method;
  if ((cooldown.get(lane) || 0) > Date.now()) fail(429, "RPC cooldown");
  for (let i = 0; i < 2; i++) {
    if (Date.now() - since > 1000) {
      since = Date.now();
      count = 0;
    }
    if (i) await new Promise((resolve) => setTimeout(resolve, 300));
    if (++count > 12) fail(429, "RPC limit");
    try {
      const res = await fetch(endpoint(n), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(
          n === "mainnet-beta" &&
            [
              "getSignaturesForAddress",
              "getProgramAccounts",
              "getTransaction",
              "getAccountInfo",
            ].includes(method)
            ? 12000
            : 6000,
        ),
        redirect: "error",
      });
      if (res.status === 429 || res.status === 403) {
        const delay = Math.max(
          Number(res.headers.get("retry-after")) || 30,
          10,
        );
        cooldown.set(lane, Date.now() + delay * 1000);
        await res.body?.cancel();
        fail(429, "RPC method limited");
      }
      if (!res.ok) throw Error();
      let payload = "";
      if ((maxBytes || method.startsWith("get")) && res.body) {
        const reader = res.body.getReader(),
          chunks: Uint8Array[] = [];
        let bytes = 0;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > (maxBytes || 4_000_000)) {
            await reader.cancel();
            fail(413, "RPC response exceeds memory budget");
          }
          chunks.push(value);
        }
        payload = Buffer.concat(chunks).toString("utf8");
      } else payload = await res.text();
      const json = JSON.parse(payload, ((
        _: string,
        v: unknown,
        ctx: { source?: string },
      ) =>
        typeof v === "number" && !Number.isSafeInteger(v)
          ? ctx.source
          : v) as any);
      if ([429, 403, -32005].includes(json.error?.code)) {
        cooldown.set(lane, Date.now() + 30000);
        fail(429, "RPC quota reached");
      }
      if (json.error) fail(503, "RPC rejected request");
      if (cache.size >= 128) cache.delete(cache.keys().next().value!);
      if (ttl && payload.length < 260000)
        cache.set(key, { value: json.result, until: Date.now() + ttl });
      return json.result;
    } catch (e: any) {
      if (e.status === 413 || e.status === 429 || e.status === 503) throw e;
      if (i) fail(503, "RPC unavailable");
    }
  }
}
export const subscribe = (
  n: Network,
  wallet: string,
  fn: Parameters<Connection["onAccountChange"]>[1],
) => {
  const c = new Connection(endpoint(n), "confirmed"),
    id = c.onAccountChange(new PublicKey(address.parse(wallet)), fn);
  return () => c.removeAccountChangeListener(id);
};
export async function read(n: Network, kind: string, key: string) {
  if (kind === "transaction")
    return rpc(n, "getTransaction", [
      signature.parse(key),
      { maxSupportedTransactionVersion: 0 },
    ]);
  address.parse(key);
  switch (kind) {
    case "balance":
      return rpc(n, "getBalance", [key]);
    case "tokens":
      return Promise.all(
        [
          "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
          "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
        ].map((programId) =>
          rpc(n, "getTokenAccountsByOwner", [
            key,
            { programId },
            { encoding: "jsonParsed" },
          ]),
        ),
      );
    case "account":
      return rpc(n, "getAccountInfo", [key, { encoding: "jsonParsed" }]);
    case "largest":
      return rpc(n, "getTokenLargestAccounts", [key]);
    case "metadata":
      return rpc(n, "getAsset", { id: key });
    default:
      fail(404);
  }
}
export async function access(wallet: string, roles: string[]) {
  const result = await rpc(
    "mainnet-beta",
    "getTokenAccountsByOwner",
    [
      wallet,
      { mint: identity.ca },
      { encoding: "jsonParsed", commitment: "confirmed" },
    ],
    20000,
  );
  let amount = 0n,
    decimals: number | undefined;
  for (const account of result.value) {
    const info = account.account.data.parsed.info;
    if (info.mint !== identity.ca || info.owner !== wallet)
      fail(503, "Token mismatch");
    amount += BigInt(info.tokenAmount.amount);
    decimals = info.tokenAmount.decimals;
  }
  const min = env.AFORGE_MIN_RAW;
  const levels = ["PUBLIC", "AUTHENTICATED"];
  if (env.AFORGE_STAKING_POOL) {
    const { stakes } = await import("./protocols.ts");
    const position = await stakes(
      wallet,
      "mainnet-beta",
      env.AFORGE_STAKING_POOL,
    );
    if (BigInt(position.total) > 0n) levels.push("STAKER");
  }
  if (roles.includes("Creator")) levels.push("CREATOR");
  if (min && /^[1-9]\d*$/.test(min) && amount >= BigInt(min))
    levels.push("HOLDER");
  return {
    wallet,
    mint: identity.ca,
    amount: String(amount),
    decimals,
    levels,
  };
}
export async function prepare(wallet: string, input: unknown) {
  const { cluster, to, raw } = z
    .object({
      cluster: z.enum(["devnet", "testnet"]),
      to: address,
      raw: z.string().regex(/^[1-9]\d{0,18}$/),
    })
    .parse(input);
  const { value } = await rpc(cluster, "getLatestBlockhash", [], 0);
  const fromPubkey = new PublicKey(wallet);
  const transaction = new Transaction({
    feePayer: fromPubkey,
    blockhash: value.blockhash,
    lastValidBlockHeight: value.lastValidBlockHeight,
  }).add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey: new PublicKey(to),
      lamports: BigInt(raw),
    }),
  );
  return {
    cluster,
    unsigned: transaction
      .serialize({ requireAllSignatures: false })
      .toString("base64"),
    ...value,
  };
}
export async function syncPending(db: Pool) {
  const rows = (
    await db.query(
      "select * from aster.transactions where status='pending' order by random() limit 10",
    )
  ).rows;
  for (const r of rows) {
    const s = (
      await rpc(
        r.network,
        "getSignatureStatuses",
        [[r.signature], { searchTransactionHistory: true }],
        0,
      )
    ).value[0];
    if (
      !s ||
      (!s.err && !["confirmed", "finalized"].includes(s.confirmationStatus))
    )
      continue;
    await tx(db, async (c) => {
      const status = s.err ? "failed" : "confirmed";
      if (
        (
          await c.query(
            "update transactions set slot=$2,status=$3 where id=$1 and status='pending'",
            [r.id, s.slot, status],
          )
        ).rowCount
      )
        await emit(c, r.owner, "transaction." + status, {
          signature: r.signature,
          network: r.network,
        });
    });
  }
}
