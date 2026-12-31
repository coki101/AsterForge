import {
  getMint,
  getAssociatedTokenAddressSync,
  getAccount,
} from "@solana/spl-token";
import { PublicKey, Transaction } from "@solana/web3.js";
import { z } from "zod";
import bs58 from "bs58";
import { randomUUID } from "node:crypto";
import {
  stakingPool,
  stakeOperation,
  stakes,
  allocation,
} from "../protocols.ts";
import { fail, one, emit, type DB } from "../db.ts";
import { address } from "../auth.ts";
import { signature, access } from "../solana.ts";
export const pool = process.env.HELIOS_STAKING_POOL_DEVNET;
export const configured = !!(pool && process.env.HELIOS_STAKING_MINT_DEVNET);
export const enabled =
  configured && process.env.HELIOS_ENABLE_DEVNET_PREPARATION === "true";
export async function log(
  c: DB,
  owner: string,
  kind: string,
  ref: string,
  data: any,
  launch?: string,
) {
  const a = await c.query(
    "insert into helios_log(owner,launch,kind,reference,data) values($1,$2,$3,$4,$5) on conflict do nothing returning id",
    [owner, launch, kind, ref, data],
  );
  if (a.rowCount)
    await emit(c, owner, "helios." + kind, { id: a.rows[0].id, launch });
}
async function open() {
  if (!configured) fail(409, "Devnet staking pool not configured");
  return stakingPool("devnet", pool!);
}
export async function overview(wallet?: string) {
  const base = {
    network: "devnet",
    configured,
    preparation: enabled,
    claimPreparation: enabled && process.env.HELIOS_DEVNET_CUSTODY_VERIFIED === "true",
    execution: false,
  };
  if (!configured) return base;
  const { program, info, vault, connection, key, sdk, anchor } = await open();
  const mint = await getMint(connection, info.mint, "finalized");
  const periods = [0, 7, 30, 90, 180, 365].map((days) => {
    const d = new anchor.BN(days * 86400);
    return {
      days,
      weight:
        d.gte(info.minDuration) && d.lte(info.maxDuration)
          ? sdk
              .calculateStakeWeight(
                info.minDuration,
                info.maxDuration,
                info.baseWeight,
                info.maxWeight,
                d,
              )
              .toString()
          : null,
    };
  });
  const summary = {
    ...base,
    pool,
    program: String(program.programId),
    mint: String(info.mint),
    decimals: mint.decimals,
    totalRaw: String(vault.amount),
    totalEffective: String(info.totalWeightedStake),
    minSeconds: String(info.minDuration),
    maxSeconds: String(info.maxDuration),
    periods,
    flags: info.flags,
  };
  if (!wallet) return summary;
  const ata = getAssociatedTokenAddressSync(info.mint, new PublicKey(wallet));
  const balance = (await connection.getAccountInfo(ata))
    ? (await getAccount(connection, ata, "finalized")).amount
    : 0n;
  const data = await stakes(wallet, "devnet", String(key));
  const effective = data.positions.reduce(
    (s: bigint, x: any) => s + BigInt(x.effective),
    0n,
  );
  return {
    ...summary,
    ...data,
    balance: String(balance),
    effective: String(effective),
    shareBps: info.totalWeightedStake.isZero()
      ? null
      : String((effective * 10000n) / BigInt(String(info.totalWeightedStake))),
  };
}
export async function capture(c: DB) {
  const { program, connection, key, sdk } = await open();
  const result = await connection.getProgramAccounts(program.programId, {
    commitment: "finalized",
    withContext: true,
    filters: [
      {
        memcmp: {
          offset: 0,
          bytes: bs58.encode(
            Uint8Array.from(sdk.STAKE_DEPOSIT_RECEIPT_DISCRIMINATOR),
          ),
        },
      },
      { memcmp: { offset: 72, bytes: String(key) } },
    ],
  });
  if (result.value.length > 3000) fail(503, "Snapshot capacity exceeded");
  const slot = result.context.slot,
    observed = await connection.getBlockTime(slot);
  if (!observed) fail(503);
  const positions: Record<string, any> = {};
  for (const x of result.value) {
    const a = program.coder.accounts.decode(
      "stakeDepositReceipt",
      x.account.data,
    );
    if (
      !a.stakePool.equals(key) ||
      positions[String(x.pubkey)] ||
      a.depositTimestamp.toNumber() > observed
    )
      fail(409);
    positions[String(x.pubkey)] = {
      wallet: String(a.owner),
      since: a.depositTimestamp.toNumber(),
      weight: String(a.effectiveStake),
      amount: String(a.depositAmount),
    };
  }
  await c.query(
    "insert into helios_snapshots(pool,slot,observed,positions) values($1,$2,$3,$4) on conflict do nothing",
    [pool, slot, observed, positions],
  );
}
type Withdrawal={receipt:string;wallet:string;slot:number;blockTime:number};
export function weighted(rows: any[], start: number, end: number, withdrawals:Withdrawal[] = []) {
  const closures=new Map<string,Withdrawal[]>();
  for(const x of withdrawals) {
    const group=closures.get(x.receipt)??[];
    group.push(x);closures.set(x.receipt,group)
  }
  if (
    rows.length < 2 ||
    +rows[0].observed > start ||
    +rows.at(-1).observed < end ||
    end <= start
  )
    fail(409, "Incomplete snapshot coverage");
  const weights = new Map<string, bigint>();
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i],
      dt = b.observed - a.observed;
    if (dt > 180 || dt <= 0) fail(409, "Unreliable observation interval");
    for (const [id, v] of Object.entries<any>(a.positions)) {
      const next = b.positions[id];
      let until=+b.observed;
      if(!next){
        const matches=closures.get(id)?.filter(x=>x.wallet===v.wallet&&x.slot>+a.slot&&x.slot<=+b.slot&&Number.isSafeInteger(x.blockTime)&&x.blockTime>=+a.observed&&x.blockTime<=+b.observed);
        if(matches?.length!==1)fail(409,"Missing or ambiguous finalized withdrawal");
        until=matches[0].blockTime;
      }else if (
        v.wallet !== next.wallet ||
        v.since !== next.since ||
        v.weight !== next.weight ||
        v.amount !== next.amount
      )
        fail(409, "Position changed without exact timing");
      const duration = Math.max(
        0,
        Math.min(end, until) - Math.max(start, +a.observed, v.since),
      );
      if (duration)
        weights.set(
          v.wallet,
          (weights.get(v.wallet) || 0n) + BigInt(v.weight) * BigInt(duration),
        );
    }
    for (const [id, v] of Object.entries<any>(b.positions))
      if (!a.positions[id]) {
        if (v.since < +a.observed) fail(409, "Missing deposit interval");
        const duration = Math.max(
          0,
          Math.min(end, +b.observed) - Math.max(start, v.since),
        );
        if (duration)
          weights.set(
            v.wallet,
            (weights.get(v.wallet) || 0n) + BigInt(v.weight) * BigInt(duration),
          );
      }
  }
  return weights;
}
export const raw = z
  .string()
  .regex(/^[1-9]\d{0,19}$/)
  .refine((x) => BigInt(x) < 2n ** 64n);
export function estimate(b: any) {
  const mine = BigInt(raw.parse(b.mine)) * BigInt(raw.parse(b.seconds)),
    others = BigInt(
      z
        .string()
        .regex(/^\d{1,40}$/)
        .parse(b.others),
    );
  const weights = new Map([["participant", mine]]);
  if (others) weights.set("other", others);
  const result = allocation(weights, b.total);
  return {
    estimate: true,
    shareBps: String((mine * 10000n) / (mine + others)),
    raw: result.allocations.find((x) => x.wallet === "participant")!.raw,
  };
}
export async function staking(
  c: DB,
  u: any,
  path: string,
  method: string,
  b: any,
) {
  const [, part, id] = path.split("/");
  if (method === "GET") {
    if (part === "balance") return access(u.wallet, u.roles);
    if (part === "history")
      return (
        await c.query(
          "select kind,created,reference,data-'message' as data from helios_log where owner=$1 order by created desc limit 100",
          [u.id],
        )
      ).rows;
    if (part === "pool") return overview();
    const data: any = await overview(u.wallet);
    if (id && part === "positions")
      return (
        data.positions?.find((p: any) => p.receipt === address.parse(id)) ??
        fail(404)
      );
    return data;
  }
  if (method !== "POST" || !configured) fail(409, "Pool unavailable");
  if (part === "reconcile") {
    const ref = z.string().uuid().parse(b.id);
    const prepared = (
      await one(
        c,
        "select data from helios_log where kind='prepared' and owner=$1 and reference=$2",
        [u.id, ref],
      )
    ).data;
    const { connection } = await open(),
      sig = signature.parse(b.signature);
    const t = await connection.getTransaction(sig, { commitment: "finalized" });
    if (
      !t?.meta ||
      t.meta.err ||
      String(t.transaction.message.accountKeys[0]) !== u.wallet ||
      t.transaction.message.serialize().toString("base64") !==
        prepared.message ||
      prepared.pool !== pool
    )
      fail(409, "Finalized transaction mismatch");
    if(prepared.action==="withdraw"){
      const index=t.transaction.message.accountKeys.findIndex(k=>String(k)===prepared.receipt);
      if(index<0||!t.blockTime||!(t.meta.preBalances[index]>0)||t.meta.postBalances[index]!==0)
        fail(409,"Receipt closure not confirmed");
    }
    const data = {
      receipt:prepared.receipt, wallet:u.wallet, blockTime:t.blockTime,
      id: ref,
      signature: sig,
      slot: t.slot,
      action: prepared.action,
      network: "devnet",
      pool,
      balances: t.meta.postTokenBalances?.filter((x) => x.owner === u.wallet),
    };
    await log(c, u.id, "finalized", sig, data);
    return data;
  }
  if (
    !enabled ||
    id !== "prepare" ||
    !["deposit", "withdraw", "claim"].includes(part)
  )
    fail(409, "Preparation disabled");
  const tx = await stakeOperation(u.wallet, { ...b, pool, action: part });
  const ref = randomUUID(),
    message = Transaction.from(Buffer.from(tx.transaction, "base64"))
      .serializeMessage()
      .toString("base64");
  await log(c, u.id, "prepared", ref, {
    pool,
    action: part,
    amount: b.amount,
    receipt: b.receipt,
    seconds: b.seconds,
    message,
    lastValidBlockHeight: tx.lastValidBlockHeight,
  });
  return { ...tx, id: ref };
}
