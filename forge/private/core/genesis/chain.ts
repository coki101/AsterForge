import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import {
  getMint,
  getAccount,
  NATIVE_MINT,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import * as dbc from "@meteora-ag/dynamic-bonding-curve-sdk";
import bs58 from "bs58";
import { z } from "zod";
import type { Pool } from "pg";
import { fail, emit, tx, one, type DB } from "../db.ts";
import { endpoint, signature } from "../solana.ts";
import { address } from "../auth.ts";
import { unsigned, genesis } from "../protocols.ts";
import { calculate, review } from "./economy.ts";
import { record } from "./api.ts";

const key = (x: unknown) => new PublicKey(address.parse(x));
const networks = {
  "mainnet-beta": "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
  devnet: "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
};
export async function connect(cluster: unknown) {
  const network = z.enum(["devnet", "mainnet-beta"]).parse(cluster);
  const c = new Connection(endpoint(network), {
    commitment: "finalized",
    disableRetryOnRateLimit: true,
    fetch: (url, opts) =>
      fetch(url, { ...opts, signal: AbortSignal.timeout(6000) }),
  });
  if ((await c.getGenesisHash()) !== networks[network])
    fail(409, "Cluster mismatch");
  return {
    network,
    c,
    client: new dbc.DynamicBondingCurveClient(c, "finalized"),
  };
}
type Context = Awaited<ReturnType<typeof connect>>;
async function snapshot({ c, client, network }: Context, pool: PublicKey) {
  const s =
    (await client.state.getPool(pool))?.poolState ??
    fail(404, "Pool unavailable");
  const a =
    (await client.state.getPoolConfig(s.config)) ??
    fail(404, "Configuration unavailable");
  if (!pool.equals(dbc.deriveDbcPoolAddress(a.quoteMint, s.baseMint, s.config)))
    fail(422, "Unexpected DBC pool");
  const owners = await c.getMultipleAccountsInfo([pool, s.config]);
  if (!owners.every((x) => x?.owner.equals(client.program.programId)))
    fail(422, "Unexpected program");
  const migrated = !!s.isMigrated;
  const fee = await client.state.getPoolFeeMetrics(pool);
  const fees = Object.fromEntries(
    Object.entries({
      ...fee.total,
      ...fee.current,
      protocolBaseFee: s.protocolBaseFee,
      protocolQuoteFee: s.protocolQuoteFee,
    }).map(([k, v]) => [k, v.toString()]),
  );
  let graduatedPool: string | null = null;
  const target = dbc.DAMM_V2_MIGRATION_FEE_ADDRESS[a.migrationFeeOption];
  if (migrated && a.migrationOption === 1 && target) {
    const dest = dbc.deriveDammV2PoolAddress(target, s.baseMint, a.quoteMint);
    const { CpAmm } = await import("@meteora-ag/cp-amm-sdk");
    const pair = await new CpAmm(c).fetchPoolState(dest).catch(() => null);
    if (
      pair &&
      [pair.tokenAMint, pair.tokenBMint].map(String).sort().join() ===
        [s.baseMint, a.quoteMint].map(String).sort().join()
    )
      graduatedPool = String(dest);
  }
  return {
    network,
    pool: String(pool),
    config: String(s.config),
    mint: String(s.baseMint),
    creator: String(s.creator),
    quote: String(a.quoteMint),
    baseVault: String(s.baseVault),
    receiver: String(a.leftoverReceiver),
    fixed: a.fixedTokenSupplyFlag,
    decimals: a.tokenDecimal,
    pre: String(a.preMigrationTokenSupply),
    post: String(a.postMigrationTokenSupply),
    threshold: String(a.migrationQuoteThreshold),
    quoteRaw: String(s.quoteReserve),
    baseRaw: String(s.baseReserve),
    progressBps: a.migrationQuoteThreshold.isZero()
      ? null
      : String(
          (BigInt(String(s.quoteReserve)) * 10000n) /
            BigInt(String(a.migrationQuoteThreshold)),
        ),
    withdrawn: !!s.isWithdrawLeftover,
    migrated,
    graduatedPool,
    fees,
    state: migrated
      ? graduatedPool
        ? "MIGRATED"
        : "MIGRATION_UNVERIFIED"
      : s.quoteReserve.gte(a.migrationQuoteThreshold)
        ? "PENDING_MIGRATION"
        : "BONDING",
    observed: new Date().toISOString(),
  };
}
const cache = new Map<string, { until: number; value: Promise<any> }>();
export async function inspect(b: any) {
  const pool = key(b.pool),
    id = z.enum(["mainnet-beta", "devnet"]).parse(b.network) + pool.toBase58();
  const prior = cache.get(id);
  if (prior && prior.until > Date.now()) return prior.value;
  if (cache.size >= 80) cache.delete(cache.keys().next().value!);
  const value = connect(b.network).then((x) => snapshot(x, pool));
  cache.set(id, { until: Date.now() + 30000, value });
  return value;
}
async function evidence(
  ctx: Context,
  sig: string,
  name: string,
  bindings: Record<string, string>,
  data?: Buffer,
) {
  const t = await ctx.c.getParsedTransaction(signature.parse(sig), {
    commitment: "finalized",
    maxSupportedTransactionVersion: 0,
  });
  if (!t?.meta || t.meta.err || t.transaction.signatures[0] !== sig)
    fail(409, "Successful finalized signature required");
  const idl = ctx.client.program.idl.instructions.find((x) => x.name === name);
  if (!idl) fail(503, "SDK instruction unavailable");
  const matches = t.transaction.message.instructions.filter((ix) => {
    if (
      !ix.programId.equals(ctx.client.program.programId) ||
      !("accounts" in ix)
    )
      return false;
    const bytes = Buffer.from(bs58.decode(ix.data));
    return (
      bytes.subarray(0, 8).equals(Buffer.from(idl.discriminator)) &&
      (!data || bytes.equals(data)) &&
      Object.entries(bindings).every(
        ([k, v]) =>
          String(ix.accounts[idl.accounts.findIndex((a) => a.name === k)]) ===
          v,
      )
    );
  });
  if (matches.length !== 1)
    fail(422, "Signature does not match the required DBC instruction");
  return t;
}
async function receiver(ctx: Context) {
  if(ctx.network!=="devnet") fail(409)
  return (await import("../helios/rewards.ts")).authority(ctx.c)
}
async function build(
  ctx: Context,
  row: any,
  payer: PublicKey,
  config: PublicKey,
) {
  const a = calculate(row.draft);
  if (
    !("config" in a) ||
    a.model.differenceRaw !== "0" ||
    a.model.lockedRaw !== a.allocations.team
  )
    fail(422, "Insufficient evidence for planned ten percent");
  const leftoverReceiver = await receiver(ctx);
  const args = {
    ...a.config,
    config,
    feeClaimer: payer,
    payer,
    leftoverReceiver,
    quoteMint: NATIVE_MINT,
    transferFeeParameters: null,
  };
  dbc.validateConfigParameters(args);
  return ctx.client.partner.createConfig2(args);
}
export async function operation(
  c: DB,
  row: any,
  wallet: string,
  op: string,
  b: any,
) {
  const ctx = await connect(row.chain?.network || b.network || "devnet"),
    { network, client } = ctx;
  const payer = key(wallet),
    p = row.draft,
    expected = review(p);
  if (op === "prepare") {
    if (
      network !== "devnet" ||
      row.chain ||
      !p.name ||
      !p.symbol ||
      !p.uri ||
      !b.acceptRounding
    )
      fail(409, "Confirm SDK amounts, metadata and Devnet");
    const config = key(b.config);
    if (!PublicKey.isOnCurve(config.toBytes()) || config.equals(payer))
      fail(422);
    const tx = await build(ctx, row, payer, config);
    let result;
    if (b.stage === "config") {
      if (await ctx.c.getAccountInfo(config))
        fail(409, "Config address in use");
      result = {
        ...(await unsigned(ctx.c, payer, tx)),
        signers: [wallet, b.config],
      };
    } else {
      const ix =
        tx.instructions.find((v) =>
          v.programId.equals(client.program.programId),
        ) ?? fail(422);
      await evidence(
        ctx,
        b.configSignature,
        "createConfig2",
        {
          config: b.config,
          payer: wallet,
          leftoverReceiver: String(await receiver(ctx)),
          feeClaimer: wallet,
        },
        ix.data,
      );
      result = await genesis(wallet, {
        ...p,
        network,
        config: b.config,
        mint: b.mint,
      });
    }
    if (!("transaction" in result))
      fail(422, "Unsigned instructions unavailable");
    const msg = Transaction.from(
      Buffer.from(result.transaction, "base64"),
    ).compileMessage();
    const fee = await ctx.c.getFeeForMessage(msg);
    await record(c, row.id, row.owner, "prepared", {
      stage: b.stage,
      config: b.config,
      revision: row.revision,
      lastValidBlockHeight: result.lastValidBlockHeight,
      signers: result.signers,
    });
    return { ...result, networkFeeLamports: fee.value, rentIncluded: false };
  }
  if (op === "verify"||op==="recheck") {
    const a = row.chain;
    if (!a?.graduatedPool || !a.withdrawn || a.network !== "devnet")
      fail(409, "Refresh a migrated pool with a recorded withdrawal first");
    const auth = await receiver(ctx),
      mint = key(a.mint),
      ata = getAssociatedTokenAddressSync(mint, auth, true);
    if (
      String(auth) !== a.receiver ||
      a.pre !== expected.total ||
      a.post !== expected.total ||
      !a.fixed
    )
      fail(409, "Receiver or fixed supply mismatch");
    const [account, token] = await Promise.all([
      getAccount(ctx.c, ata, "finalized"),getMint(ctx.c,mint,"finalized")
    ]);
    if(!token.isInitialized||token.mintAuthority||token.freezeAuthority||token.decimals!==p.decimals||String(token.supply)!==expected.total)
      fail(409,"Finalized mint no longer matches launch");
    if (
      !account.owner.equals(auth) ||
      !account.mint.equals(mint) ||
      account.delegate ||
      account.isFrozen ||
      account.closeAuthority
    )
      fail(409, "Unsafe reserve account");
    const t = await evidence(ctx, b.signature, "withdrawLeftover", {
      virtualPool: a.pool,
      baseMint: a.mint,
      baseVault: a.baseVault,
      tokenBaseAccount: String(ata),
      leftoverReceiver: a.receiver,
      config: a.config,
    });
    const idx = t.transaction.message.accountKeys.findIndex((x) =>
      x.pubkey.equals(ata),
    );
    const before = t.meta!.preTokenBalances,
      after = t.meta!.postTokenBalances;
    if (!before || !after || idx < 0) fail(409, "Missing balance evidence");
    const post = after.find(
      (x) =>
        x.accountIndex === idx && x.mint === a.mint && x.owner === a.receiver,
    );
    const prior=before.find(x=>x.accountIndex===idx);
    if (!post || post.uiTokenAmount.decimals!==p.decimals ||
        (prior && (prior.mint!==a.mint||prior.owner!==a.receiver||prior.uiTokenAmount.decimals!==p.decimals)))
      fail(409,"Inconsistent vault identity or decimals");
    const delta =
      BigInt(post.uiTokenAmount.amount) -
      BigInt(
        prior?.uiTokenAmount.amount || "0",
      );
    if (delta <= 0n || t.transaction.message.instructions.length !== 1)
      fail(409, "Isolated withdrawal balance required");
    if(account.amount<delta)fail(409,"Vault amount below verified withdrawal");
    if(op==="recheck"){
      if(delta!==BigInt(expected.allocations.helios))fail(409,"Balance mismatch")
      return {delta:String(delta),slot:t.slot,blockTime:t.blockTime,vault:String(ata),mint:a.mint}
    }
    if (
      (
        await c.query("select 1 from genesis_receipts where launch=$1", [
          row.id,
        ])
      ).rowCount
    )
      fail(409, "Receipt already recorded");
    await c.query(
      "insert into genesis_receipts(network,signature,launch,mint,vault,amount,slot) values($1,$2,$3,$4,$5,$6,$7)",
      [
        network,
        b.signature,
        row.id,
        a.mint,
        String(ata),
        String(delta),
        t.slot,
      ],
    );
    const target = BigInt(expected.allocations.helios);
    const reserve =
      delta === target
        ? "FUNDED"
        : delta < target
          ? "PARTIALLY_FUNDED"
          : "MISMATCH";
    const chain = {
      ...a,
      receipt: b.signature,
      receivedRaw: String(delta),
      reserve,
      vault: String(ata),
    };
    await c.query("update genesis_launches set chain=$2 where id=$1", [
      row.id,
      chain,
    ]);
    await record(c, row.id, row.owner, "receipt", chain);
    await emit(
      c,
      row.owner,
      reserve === "FUNDED"
        ? "genesis.helios.reserve.funded"
        : "genesis.helios.reserve.mismatch",
      { ...chain, launch: row.id, distributionEnabled: false },
    );
    return chain;
  }
  const a = await snapshot(ctx, key(row.chain?.pool || b.pool));
  if (row.chain) return refresh(c, row, a);
  if (
    a.creator !== wallet ||
    a.decimals !== p.decimals ||
    a.pre !== expected.total ||
    a.post !== expected.total ||
    a.quote !== String(NATIVE_MINT) ||
    !a.fixed
  )
    fail(409, "Creator, supply or quote mismatch");
  const mint = await getMint(ctx.c, key(a.mint), "finalized");
  if (
    mint.decimals!==p.decimals ||
    mint.mintAuthority ||
    mint.freezeAuthority ||
    String(mint.supply) !== expected.total
  )
    fail(409, "Authority or supply mismatch");
  const instruction = await client.creator
    .createPool({
      payer,
      poolCreator: payer,
      baseMint: key(a.mint),
      config: key(a.config),
      name: p.name,
      symbol: p.symbol,
      uri: p.uri,
    })
    .catch(() => null);
  const data = instruction?.instructions.find((x) =>
    x.programId.equals(client.program.programId),
  )?.data;
  if (!data) fail(409, "Cannot verify metadata");
  const t = await evidence(
    ctx,
    b.signature,
    "initializeVirtualPoolWithSplToken",
    { creator: wallet, pool: a.pool, baseMint: a.mint, config: a.config },
    data,
  );
  if (
    !t.transaction.message.accountKeys.some(
      (k) => k.signer && k.pubkey.equals(payer),
    )
  )
    fail(409);
  const chain = {
    ...a,
    signature: b.signature,
    slot: t.slot,
    reserve: "UNVERIFIED",
    official: false,
  };
  await c.query(
    "update genesis_launches set chain=$2,synced=now(),published=null,published_at=null,revision=revision+1 where id=$1",
    [row.id, chain],
  );
  await record(c, row.id, row.owner, "issued", chain);
  if (network === "mainnet-beta") {
    await emit(c, row.owner, "genesis.sentinel.review.requested", {
      mint: a.mint,
      launch: row.id,
    });
    await notifyMarket(c, row, chain);
  }
  return chain;
}
async function notifyMarket(c: DB, row: any, a: any) {
  if (a.network !== "mainnet-beta" || (a.migrated && !a.graduatedPool)) return;
  await emit(c, row.owner, "genesis.nexus.market.available", {
    launch: row.id,
    mint: a.mint,
    pool: a.graduatedPool || a.pool,
    network: a.network,
    signature: a.signature,
    execution: false,
  });
}
async function refresh(c: DB, row: any, a: any) {
  const old = row.chain;
  if (
    ["mint", "pool", "network", "config", "receiver", "creator"].some(
      (k) => a[k] !== old[k],
    ) ||
    (old.graduatedPool && !a.graduatedPool)
  )
    fail(409, "Chain state changed");
  const chain = { ...old, ...a };
  await c.query(
    "update genesis_launches set chain=$2,synced=now() where id=$1",
    [row.id, chain],
  );
  if (!old.graduatedPool && a.graduatedPool) {
    await record(c, row.id, row.owner, "migrated", chain);
    await notifyMarket(c, row, chain);
  }
  return chain;
}
export async function sync(db: Pool) {
  const r = await tx(
    db,
    async (c) =>
      (
        await c.query(
          `update genesis_launches set synced=now() where id=(select id from genesis_launches where chain is not null and published is not null and not hidden and synced<now()-interval '10 minutes' and chain->>'graduatedPool' is null order by synced limit 1 for update skip locked) returning *`,
        )
      ).rows[0],
  );
  if (!r) return;
  const a = await inspect(r.chain);
  await tx(db, async (c) =>
    refresh(
      c,
      await one(c, "select * from genesis_launches where id=$1 for update", [
        r.id,
      ]),
      a,
    ),
  );
}
