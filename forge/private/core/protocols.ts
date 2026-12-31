import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import {
  getAccount,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
} from "@solana/spl-token";
import { z } from "zod";
import { fail } from "./db.ts";
import { address } from "./auth.ts";
import { endpoint, network } from "./solana.ts";
import { identity } from "../../../src/asterforge/public-config.ts";
const pk = (v: unknown) => new PublicKey(address.parse(v));
const raw = z
  .string()
  .regex(/^[1-9]\d{0,19}$/)
  .refine((n) => BigInt(n) < 2n ** 64n);
export async function unsigned(c: Connection, owner: PublicKey, tx: Transaction) {
  // Reject misconfigured RPC endpoints even when the network label is devnet.
  if (
    (await c.getGenesisHash()) !==
    "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG"
  )
    fail(403, "Devnet required");
  const { blockhash, lastValidBlockHeight } =
    await c.getLatestBlockhash("confirmed");
  tx.feePayer = owner;
  tx.recentBlockhash = blockhash;
  return {
    network: "devnet",
    state: "unsigned",
    lastValidBlockHeight,
    transaction: tx
      .serialize({ requireAllSignatures: false })
      .toString("base64"),
  };
}
export async function genesis(wallet: string, b: any) {
  const { DynamicBondingCurveClient } =
    await import("@meteora-ag/dynamic-bonding-curve-sdk");
  const cluster = network.parse(b.network || "devnet");
  const c = new Connection(endpoint(cluster), "confirmed"),
    client = new DynamicBondingCurveClient(c, "confirmed");
  if (b.pool) {
    const pool = pk(b.pool),
      info = await client.state.getPool(pool);
    if (!info) fail(404, "Pool missing");
    return {
      network: cluster,
      pool: b.pool,
      baseMint: info.poolState.baseMint.toBase58(),
      config: info.poolState.config.toBase58(),
      migrated: Boolean(info.poolState.isMigrated),
      curveProgress: await client.state.getPoolQuoteTokenCurveProgress(pool),
      thresholdRaw: (
        await client.state.getPoolMigrationQuoteThreshold(pool)
      ).toString(),
    };
  }
  if (cluster !== "devnet") fail(403);
  const config = pk(b.config),
    baseMint = pk(b.mint),
    payer = pk(wallet);
  if (
    !PublicKey.isOnCurve(baseMint.toBytes()) ||
    baseMint.equals(payer) ||
    (await c.getAccountInfo(baseMint))
  )
    fail(409, "Provide a fresh mint public key");
  if (!(await client.state.getPoolConfig(config)))
    fail(404, "Missing DBC configuration");
  const args = {
    name: z.string().trim().min(1).max(32).parse(b.name),
    symbol: z
      .string()
      .regex(/^[A-Z0-9]{1,10}$/)
      .parse(b.symbol),
    uri: z.string().url().startsWith("https://").max(200).parse(b.uri),
  };
  const tx = await client.creator.createPool({
    ...args,
    payer,
    poolCreator: payer,
    config,
    baseMint,
  });
  return {
    ...(await unsigned(c, payer, tx)),
    signers: [wallet, b.mint],
    launch: {
      ...args,
      mint: b.mint,
      config: b.config,
      network: cluster,
      creator: wallet,
    },
  };
}
export async function stakingPool(cluster: "mainnet-beta" | "devnet", pool: string) {
  const [sdkModule, anchorModule] = await Promise.all([
    import("@mithraic-labs/token-staking"),
    import("stake-anchor"),
  ]);
  const sdk = sdkModule.default ?? sdkModule,
    anchor = anchorModule.default ?? anchorModule;
  const connection = new Connection(endpoint(cluster), {commitment:"finalized",disableRetryOnRateLimit:true}),
    key = pk(pool);
  const program = new anchor.Program(
    sdk.SplTokenStakingIDL,
    new PublicKey(sdk.SPL_TOKEN_STAKING_ID),
    { connection },
  );
  if(await connection.getGenesisHash()!==(cluster==="devnet"?"EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG":"5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"))fail(409,"Unexpected network")
  const [executable,state]=await connection.getMultipleAccountsInfo([program.programId,key],"finalized")
  if(!executable?.executable||!state?.owner.equals(program.programId))fail(409,"Unverified staking program")
  const info = await program.account.stakePool.fetch(key,"finalized");
  const derive=(...seeds:Buffer[])=>PublicKey.findProgramAddressSync(seeds,program.programId)[0]
  if(!derive(Buffer.from([info.nonce]),info.mint.toBuffer(),info.creator.toBuffer(),Buffer.from("stakePool")).equals(key)||!derive(key.toBuffer(),Buffer.from("vault")).equals(info.vault)||!derive(key.toBuffer(),Buffer.from("stakeMint")).equals(info.stakeMint))fail(409,"Pool derivation mismatch")
  const vault=await getAccount(connection,info.vault,"finalized")
  if(!vault.owner.equals(key)||!vault.mint.equals(info.mint)||vault.delegate||vault.closeAuthority||vault.isFrozen)fail(409,"Invalid stake vault")
  if(cluster==="devnet"&&(pool!==process.env.HELIOS_STAKING_POOL_DEVNET||String(info.mint)!==process.env.HELIOS_STAKING_MINT_DEVNET))fail(409,"Devnet pool mismatch")
  return { sdk, anchor, program, info, key, connection,vault };
}
export async function stakes(
  wallet: string,
  cluster: "mainnet-beta" | "devnet",
  pool: string,
) {
  const { program, info, key } = await stakingPool(cluster, pool);
  if (cluster === "mainnet-beta" && info.mint.toBase58() !== identity.ca)
    fail(409, "Wrong staking mint");
  const rows = await program.account.stakeDepositReceipt.all([
    { memcmp: { offset: 8, bytes: wallet } },
    { memcmp: { offset: 72, bytes: key.toBase58() } },
  ]);
  const positions = rows.map(({ account: a, publicKey }) => ({
    receipt: publicKey.toBase58(),
    raw: a.depositAmount.toString(),
    effective: a.effectiveStake.toString(),
    unlockSeconds: a.depositTimestamp.add(a.lockupDuration).toString(),
    claimed: a.claimedAmounts.map((n) => n.toString()),
  }));
  return {
    pool,
    network: cluster,
    mint: info.mint.toBase58(),
    wallet,
    positions,
    total: positions.reduce((n, r) => n + BigInt(r.raw), 0n).toString(),
  };
}
export async function stakeOperation(wallet: string, b: any) {
  if(process.env.HELIOS_ENABLE_DEVNET_PREPARATION!=="true")fail(409,"Devnet preparation disabled")
  const owner = pk(wallet),
    pool = address.parse(b.pool);
  const {
    sdk,
    anchor,
    program,
    info,
    key,
    connection: c,
  } = await stakingPool("devnet", pool);
  const from = getAssociatedTokenAddressSync(info.mint, owner),
    stakeMintAccount = getAssociatedTokenAddressSync(info.stakeMint, owner);
  const vaults = sdk.getRewardPoolPublicKeys(info.rewardPools);
  const tx = new Transaction();
  if (b.action === "deposit") {
    const amount = new anchor.BN(raw.parse(b.amount)),
      duration = new anchor.BN(raw.parse(b.seconds));
    if (duration.lt(info.minDuration) || duration.gt(info.maxDuration))
      fail(400, "Duration outside pool limits");
    const balance=await getAccount(c,from,"finalized")
    if(info.flags&4||balance.amount<BigInt(b.amount)||balance.isFrozen)fail(409,"Deposit unavailable")
    const nonce = await sdk.getNextUnusedStakeReceiptNonce(
      c,
      program.programId,
      owner,
      key,
    );
    tx.add(
      createAssociatedTokenAccountIdempotentInstruction(
        owner,
        stakeMintAccount,
        owner,
        info.stakeMint,
      ),
      await sdk.createStakeInstruction(
        program,
        owner,
        owner,
        key,
        from,
        stakeMintAccount,
        amount,
        duration,
        nonce,
        vaults,
      ),
    );
  } else {
    const receipt = pk(b.receipt),
      r = await program.account.stakeDepositReceipt.fetch(receipt);
    if (!r.owner.equals(owner) || !r.stakePool.equals(key)) fail(403);
    const claimBase = {
      owner,
      stakePool: key,
      stakeDepositReceipt: receipt,
      tokenProgram: TOKEN_PROGRAM_ID,
    };
    const mints = await Promise.all(
      vaults.map(async (v) => (await getAccount(c, v)).mint),
    );
    for (const mint of mints)
      tx.add(
        createAssociatedTokenAccountIdempotentInstruction(
          owner,
          getAssociatedTokenAddressSync(mint, owner),
          owner,
          mint,
        ),
      );
    const accounts = sdk.getRemainingAccountsForClaimOrWithdraw(
      info.rewardPools,
      mints,
      owner,
    );
    if (b.action === "claim")
      tx.add(
        await program.methods
          .claimAll()
          .accounts({ claimBase })
          .remainingAccounts(accounts)
          .instruction(),
      );
    else if (b.action === "withdraw") {
      if (
        BigInt(r.depositTimestamp.add(r.lockupDuration).toString()) >
        BigInt(Math.floor(Date.now() / 1000))
      )
        fail(409, "Still locked");
      tx.add(
        await program.methods
          .withdraw()
          .accounts({
            claimBase,
            vault: info.vault,
            stakeMint: info.stakeMint,
            from: stakeMintAccount,
            destination: from,
          })
          .remainingAccounts(accounts)
          .instruction(),
      );
    } else fail();
  }
  return unsigned(c, owner, tx);
}
export function allocation(weights:Map<string,bigint>,value:unknown){
  const total=BigInt(raw.parse(value))
  const sum = [...weights.values()].reduce((a, b) => a + b, 0n);
  if (!sum) fail(409, "No stake weight");
  const shares = [...weights]
    .map(([wallet, w]) => ({
      wallet,
      n: (total * w) / sum,
      remainder: (total * w) % sum,
    }))
    .sort((a, b) =>
      a.remainder === b.remainder
        ? a.wallet<b.wallet?-1:1
        : a.remainder > b.remainder
          ? -1
          : 1,
    );
  let left = total - shares.reduce((n, s) => n + s.n, 0n);
  return {
    total: String(total),
    observed: new Date().toISOString(),
    allocations: shares.map((s) => ({
      wallet: s.wallet,
      raw: String(s.n + (left-- > 0n ? 1n : 0n)),
    })),
  };
}

export async function liquidity(wallet: string, b: any) {
  const { CpAmm, getCurrentPoint, getTokenProgram } =
    await import("@meteora-ag/cp-amm-sdk");
  const anchor = await import("@coral-xyz/anchor");
  const { BN } = anchor.default ?? anchor;
  const c = new Connection(endpoint("devnet"), "confirmed"),
    client = new CpAmm(c),
    owner = pk(wallet);
  const pool = pk(b.pool),
    state = await client.fetchPoolState(pool);
  const positions = (await client.getPositionsByUser(owner)).filter((p) =>
    p.positionState.pool.equals(pool),
  );
  if (!b.position)
    return {
      pool: b.pool,
      network: "devnet",
      tokenA: state.tokenAMint.toBase58(),
      tokenB: state.tokenBMint.toBase58(),
      positions: positions.map((p) => p.position.toBase58()),
    };
  const position = pk(b.position);
  const match = positions.find((p) => p.position.equals(position));
  if (!match) fail(403, "Position not owned by wallet");
  const params = {
    owner,
    pool,
    position,
    positionNftAccount: match.positionNftAccount,
    tokenAMint: state.tokenAMint,
    tokenBMint: state.tokenBMint,
    tokenAVault: state.tokenAVault,
    tokenBVault: state.tokenBVault,
    tokenAProgram: getTokenProgram(state.tokenAFlag),
    tokenBProgram: getTokenProgram(state.tokenBFlag),
    liquidityDelta: new BN(
      z
        .string()
        .regex(/^[1-9]\d{0,38}$/)
        .parse(b.liquidity),
    ),
    tokenAAmountThreshold: new BN(raw.parse(b.limitA)),
    tokenBAmountThreshold: new BN(raw.parse(b.limitB)),
  };
  if (b.operation === "add")
    return unsigned(
      c,
      owner,
      await client.addLiquidity({
        ...params,
        maxAmountTokenA: params.tokenAAmountThreshold,
        maxAmountTokenB: params.tokenBAmountThreshold,
      }),
    );
  if (b.operation !== "remove") fail();
  const vestings = (await client.getAllVestingsByPosition(position)).map(
    (v) => ({ account: v.publicKey, vestingState: v.account }),
  );
  return unsigned(
    c,
    owner,
    await client.removeLiquidity({
      ...params,
      vestings,
      currentPoint: await getCurrentPoint(c, state.activationType),
    }),
  );
}
