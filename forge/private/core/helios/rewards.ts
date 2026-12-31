import { keccak_256 } from "@noble/hashes/sha3";
import {
  PublicKey,
  TransactionInstruction,
  Transaction,
  SystemProgram,
  type Connection,
} from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync as ata,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAccount,
} from "@solana/spl-token";
import { one, fail, type DB, emit } from "../db.ts";
import { connect, operation } from "../genesis/chain.ts";
import { allocation, unsigned } from "../protocols.ts";
import { weighted, log, pool, enabled } from "./staking.ts";
const rewards = new PublicKey("REWArDioXgQJ2fZKkfu9LCLjQfRwYWVVfsvcsR5hoXi");
const squads = new PublicKey("SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf");
const env = process.env;
const pda = (program: PublicKey, ...args: (string | Buffer | PublicKey)[]) =>
  PublicKey.findProgramAddressSync(
    args.map((x) => (x instanceof PublicKey ? x.toBuffer() : Buffer.from(x))),
    program,
  );
export async function authority(c: Connection) {
  if (
    !env.HELIOS_MULTISIG_DEVNET ||
    env.GENESIS_HELIOS_PROGRAM_DEVNET !== String(squads) ||
    env.HELIOS_REWARDS_PROGRAM_DEVNET !== String(rewards)
  )
    fail(409, "Distribution programs not configured");
  const m = new PublicKey(env.HELIOS_MULTISIG_DEVNET);
  const [s, r, a] = await c.getMultipleAccountsInfo(
    [squads, rewards, m],
    "finalized",
  );
  if (
    !s?.executable ||
    !r?.executable ||
    !a?.owner.equals(squads) ||
    !a.data
      .subarray(0, 8)
      .equals(Buffer.from([224, 116, 121, 186, 68, 161, 79, 236])) ||
    a.data.readUInt16LE(72) < 2 ||
    !a.data.subarray(40, 72).equals(Buffer.alloc(32)) ||
    !pda(squads, "multisig", "multisig", a.data.subarray(8, 40))[0].equals(m)
  )
    fail(409, "Independent Squads v4 multisig required");
  const signer = pda(squads, "multisig", m, "vault", Buffer.of(0))[0];
  if (String(signer) !== env.GENESIS_HELIOS_RESERVE_AUTHORITY)
    fail(409, "Wrong reserve PDA");
  return signer;
}
const le = (v: string | number) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(v));
  return b;
};
const hash = (...bytes: Buffer[]) =>
  Buffer.from(keccak_256(Buffer.concat(bytes)));
const pair = (a: Buffer, b: Buffer) =>
  a.compare(b) < 0 ? hash(a, b) : hash(b, a);
type Share = { wallet: string; raw: string };
const leaf = (x: Share, s: Buffer) =>
  hash(Buffer.of(0), hash(new PublicKey(x.wallet).toBuffer(), le(x.raw), s));
// Solana Foundation Rewards v1, sorted pairs, odd node propagated unchanged.
export function manifest(
  items: Share[],
  start: number,
  end: number,
  cliff = start,
) {
  if (cliff < start || cliff > end) fail(409, "Invalid unlock window");
  const mode =
    end === start
      ? "Immediate"
      : cliff === end
        ? "Cliff"
        : cliff === start
          ? "Linear"
          : "CliffLinear";
  const schedule =
    mode === "Immediate"
      ? Buffer.of(0)
      : mode === "Cliff"
        ? Buffer.concat([Buffer.of(2), le(cliff)])
        : mode === "Linear"
          ? Buffer.concat([Buffer.of(1), le(start), le(end)])
          : Buffer.concat([Buffer.of(3), le(start), le(cliff), le(end)]);
  const shares = items
    .filter((x) => BigInt(x.raw) > 0n)
    .map((x) => ({ ...x, proof: [] as string[] }));
  if (!shares.length) fail(409);
  let nodes = shares.map((x) => ({ value: leaf(x, schedule), rows: [x] }));
  while (nodes.length > 1) {
    const next: typeof nodes = [];
    for (let i = 0; i < nodes.length; i += 2) {
      const a = nodes[i],
        b = nodes[i + 1];
      if (!b) {
        next.push(a);
        continue;
      }
      a.rows.forEach((x) => x.proof.push(b.value.toString("hex")));
      b.rows.forEach((x) => x.proof.push(a.value.toString("hex")));
      next.push({ value: pair(a.value, b.value), rows: a.rows.concat(b.rows) });
    }
    nodes = next;
  }
  return {
    root: nodes[0].value.toString("hex"),
    mode,
    cliff,
    schedule: schedule.toString("hex"),
    shares,
    start,
    end,
  };
}
export async function close(c: DB, id: string) {
  if (!pool) fail(409, "Pool unavailable");
  const row = await one(
    c,
    "select l.*,u.wallet from genesis_launches l join users u on l.owner=u.id where l.id=$1 for update of l",
    [id],
  );
  const a = row.chain;
  if (
    !a ||
    a.network !== "devnet" ||
    a.reserve !== "FUNDED" ||
    !a.graduatedPool
  )
    fail(409, "No finalized reserve");
  const existing = (
    await c.query("select root from helios_epochs where launch=$1", [id])
  ).rows[0];
  if (existing) return existing;
  const rec = await one(
    c,
    "select * from genesis_receipts where network='devnet' and launch=$1 and signature=$2",
    [id, a.receipt],
  );
  const v: any = await operation(c, row, row.wallet, "recheck", {
    signature: a.receipt,
  });
  if (
    !v.blockTime ||
    v.mint !== rec.mint ||
    v.vault !== rec.vault ||
    String(v.slot) !== String(rec.slot) ||
    v.delta !== rec.amount
  )
    fail(409, "Unreconciled receipt");
  const end = Number(v.blockTime),
    start = end - 86400;
  const rows = (
    await c.query(
      "select * from helios_snapshots where pool=$1 and observed between $2 and $3 order by slot",
      [pool, start - 180, end + 180],
    )
  ).rows;
  let first=rows.length-1;
  while(first>=0 && +rows[first].observed>start)first--;
  const last = rows.findIndex((x) => +x.observed >= end);
  if (first < 0 || last <= first) fail(409, "24h coverage required");
  const span = rows.slice(first, last + 1),
    withdrawals=(await c.query(`select data from helios_log where kind='finalized' and data->>'action'='withdraw' and data->>'network'='devnet' and data->>'pool'=$1 and (data->>'slot')::bigint between $2 and $3 and data ? 'receipt'`,[pool,span[0].slot,span.at(-1).slot])).rows.map(r=>r.data),
    weights = weighted(span, start, end, withdrawals);
  const plan = allocation(weights, rec.amount);
  const m = manifest(
    plan.allocations,
    end,
    end + (row.draft.rewardDays ?? 30) * 86400,
    end + (row.draft.rewardCliff ?? 0) * 86400,
  );
  const ctx = await connect("devnet"),
    auth = await authority(ctx.c);
  const seed = auth,
    mint = new PublicKey(rec.mint);
  const [distribution, bump] = pda(
    rewards,
    "merkle_distribution",
    mint,
    auth,
    seed,
  );
  const vault = ata(mint, distribution, true);
  const data = {
    ...m,
    network: "devnet",
    program: String(rewards),
    mint: rec.mint,
    authority: String(auth),
    distribution: String(distribution),
    vault: String(vault),
    bump,
    source: rec.vault,
    seed: String(seed),
    decimals: row.draft.decimals,
  };
  await c.query(
    "insert into helios_epochs values($1,'devnet',$2,$3,'observed-24h-v1',$4,$5,$6,$7,$8,$9,$10,$11,now())",
    [
      id,
      a.receipt,
      pool,
      start,
      end,
      span[0].slot,
      span.at(-1).slot,
      rec.amount,
      String([...weights.values()].reduce((s, w) => s + w, 0n)),
      m.root,
      data,
    ],
  );
  await c.query(
    "select pg_advisory_xact_lock(hashtextextended(id::text,0)) from users where id=$1 or wallet=any($2::text[]) order by id",
    [row.owner, m.shares.map((x) => x.wallet)],
  );
  await c.query(
    `insert into events(owner,type,data,correlation)
     select u.id,'helios.allocation.recorded',jsonb_build_object('launch',$1::uuid,'root',$2::text,'status','PROPOSAL_ONLY'),$1::uuid
     from users u where u.wallet=any($3::text[]) order by u.id`,
    [id, m.root, m.shares.map((x) => x.wallet)],
  );
  await emit(c, row.owner, "helios.snapshot.closed", {
    launch: id,
    root: m.root,
    status: "PROPOSAL_ONLY",
  });
  return { root: m.root, participants: m.shares.length, execution: false };
}
const event = pda(rewards, "event_authority")[0];
function instruction(
  keys: PublicKey[],
  signers: number[],
  write: number[],
  data: Buffer,
) {
  return new TransactionInstruction({
    programId: rewards,
    data,
    keys: keys.map((pubkey, i) => ({
      pubkey,
      isSigner: signers.includes(i),
      isWritable: write.includes(i),
    })),
  });
}
export async function inspect(c: DB, u: any, id: string, mode: string) {
  const e = await one(
    c,
    "select * from helios_epochs where launch=$1 and network='devnet'",
    [id],
  );
  const m = e.manifest,
    ctx = await connect("devnet"),
    auth = await authority(ctx.c);
  const mint = new PublicKey(m.mint),
    wallet = new PublicKey(u.wallet);
  const [distribution, bump] = pda(
    rewards,
    "merkle_distribution",
    mint,
    auth,
    auth,
  );
  const vault = ata(mint, distribution, true);
  if (
    String(distribution) !== m.distribution ||
    String(vault) !== m.vault ||
    String(auth) !== m.authority ||
    m.program !== String(rewards) ||
    e.root !== m.root
  )
    fail(409);
  const root = Buffer.from(e.root, "hex");
  if (mode === "proposal") {
    const source = ata(mint, auth, true);
    if (
      String(source) !== m.source ||
      (await getAccount(ctx.c, source, "finalized")).amount < BigInt(e.total)
    )
      fail(409);
    const ix = instruction(
      [
        auth,
        auth,
        auth,
        distribution,
        mint,
        vault,
        source,
        SystemProgram.programId,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
        event,
        rewards,
      ],
      [0, 1, 2],
      [0, 3, 5, 6],
      Buffer.concat([
        Buffer.of(5, bump, 0),
        le(e.total),
        root,
        le(e.total),
        le(m.end + 31536000),
      ]),
    );
    return {
      requiresSquadsApproval: true,
      execution: false,
      program: String(rewards),
      keys: ix.keys,
      data: ix.data.toString("base64"),
    };
  }
  const x = m.shares.find((a: Share) => a.wallet === u.wallet) ?? fail(403);
  const schedule = Buffer.from(m.schedule, "hex"),
    proof = x.proof.map((h: string) => Buffer.from(h, "hex"));
  if (!proof.reduce(pair, leaf(x, schedule)).equals(root))
    fail(409, "Invalid proof");
  const [claim, nonce] = pda(rewards, "merkle_claim", distribution, wallet);
  const revoke = pda(rewards, "revocation", distribution, wallet)[0];
  const [d, r, rev] = await ctx.c.getMultipleAccountsInfo(
    [distribution, claim, revoke],
    "finalized",
  );
  if (!d) return { status: "AWAITING_DISTRIBUTION", claimable: null };
  const h = d.data;
  if (
    rev ||
    !d.owner.equals(rewards) ||
    h.length !== 162 ||
    h[0] !== 2 ||
    h[1] !== 1 ||
    h[2] !== bump ||
    h[3] !== 0 ||
    !h.subarray(10, 42).equals(auth.toBuffer()) ||
    !h.subarray(42, 74).equals(mint.toBuffer()) ||
    !h.subarray(74, 106).equals(auth.toBuffer()) ||
    !h.subarray(106, 138).equals(root) ||
    h.readBigUInt64LE(138) !== BigInt(e.total)
  )
    fail(409, "Distribution mismatch or revocation");
  if (
    r &&
    (!r.owner.equals(rewards) ||
      r.data.length !== 18 ||
      r.data[0] !== 3 ||
      r.data[1] !== 1 ||
      r.data[2] !== nonce)
  )
    fail(409);
  const balance = await getAccount(ctx.c, vault, "finalized");
  if (
    !balance.owner.equals(distribution) ||
    !balance.mint.equals(mint) ||
    balance.isFrozen ||
    balance.delegate || balance.closeAuthority || h.readBigUInt64LE(146)>BigInt(e.total) ||
    balance.amount + h.readBigUInt64LE(146) < BigInt(e.total)
  )
    fail(409);
  const now = await ctx.c.getBlockTime(await ctx.c.getSlot("finalized"));
  if (!now || BigInt(now) >= h.readBigInt64LE(154)) fail(409);
  const paid = r ? r.data.readBigUInt64LE(10) : 0n,
    vested =
      now < (m.cliff ?? m.start)
        ? 0n
        : now >= m.end
          ? BigInt(x.raw)
          : (BigInt(x.raw) *
              BigInt(Math.max(0, Math.min(now, m.end) - m.start))) /
            BigInt(m.end - m.start);
  if (paid > h.readBigUInt64LE(146) || paid > vested) fail(409);
  const result = {
    launch: id,
    network: "devnet",
    mint: m.mint,
    claimed: String(paid),
    unlocked: String(vested),
    locked: String(BigInt(x.raw) - vested),
    claimable: String(vested - paid),
    observed: now,
    claim: String(claim),
    status: "RECONCILED",
  };
  if (mode === "reconcile") {
    await log(
      c,
      u.id,
      "claim.observed",
      String(claim) + ":" + paid + ":" + vested,
      result,
      id,
    );
    return result;
  }
  if (
    !enabled ||
    env.HELIOS_DEVNET_CUSTODY_VERIFIED !== "true" ||
    paid === vested
  )
    fail(409, "No unlocked amount or preparation disabled");
  const dest = ata(mint, wallet);
  const count = Buffer.alloc(4);
  count.writeUInt32LE(proof.length);
  const ix = instruction(
    [
      wallet,
      wallet,
      distribution,
      claim,
      revoke,
      mint,
      vault,
      dest,
      SystemProgram.programId,
      TOKEN_PROGRAM_ID,
      event,
      rewards,
    ],
    [0, 1],
    [0, 2, 3, 6, 7],
    Buffer.concat([
      Buffer.of(6, nonce),
      le(x.raw),
      le(0),
      schedule,
      count,
      ...proof,
    ]),
  );
  const prepared = await unsigned(
    ctx.c,
    wallet,
    new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(
        wallet,
        dest,
        wallet,
        mint,
      ),
      ix,
    ),
  );
  const msg = Transaction.from(
    Buffer.from(prepared.transaction, "base64"),
  ).compileMessage();
  const [fee, destInfo, rentATA, rentClaim] = await Promise.all([
    ctx.c.getFeeForMessage(msg),
    ctx.c.getAccountInfo(dest, "finalized"),
    ctx.c.getMinimumBalanceForRentExemption(165),
    ctx.c.getMinimumBalanceForRentExemption(18),
  ]);
  return {
    ...prepared,
    launch: id,
    signers: [u.wallet],
    createATA: !destInfo,
    estimatedRentLamports: (destInfo ? 0 : rentATA) + (r ? 0 : rentClaim),
    networkFeeLamports: fee.value,
  };
}
