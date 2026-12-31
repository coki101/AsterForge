import {
  PublicKey,
  Transaction,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  MINT_SIZE,
  ACCOUNT_SIZE,
  createInitializeMint2Instruction,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  unpackMint,
  unpackAccount,
} from "@solana/spl-token";
import { z } from "zod";
import { type DB, fail } from "../db.ts";
import { requireRole, address } from "../auth.ts";
import { connect } from "../genesis/chain.ts";
import { unsigned } from "../protocols.ts";
import { authority } from "./rewards.ts";
import { log } from "./staking.ts";

const input = z
  .object({
    authority: address,
    nonce: z.number().int().min(0).max(255),
    decimals: z.number().int().min(0).max(9),
    minDays: z.number().int().min(0).max(3650),
    maxDays: z.number().int().min(1).max(3650),
    weight: z.number().int().min(1).max(10),
  })
  .strict()
  .refine((b) => b.minDays < b.maxDays);
export async function inspectSetup(db: DB, u: any, body: unknown) {
  requireRole(u, "Administrator");
  const b = input.parse(body);
  const { c } = await connect("devnet");
  const [lib, anc] = await Promise.all([
    import("@mithraic-labs/token-staking"),
    import("stake-anchor"),
  ]);
  const sdk = lib.default ?? lib,
    A = anc.default ?? anc;
  const program = new A.Program(
    sdk.SplTokenStakingIDL,
    new PublicKey(sdk.SPL_TOKEN_STAKING_ID),
    { connection: c },
  );
  const payer = new PublicKey(u.wallet),
    owner = new PublicKey(b.authority);
  const seed = "AFORGE-devnet-" + b.nonce;
  const mint = await PublicKey.createWithSeed(payer, seed, TOKEN_PROGRAM_ID);
  const derive = (...seeds: Buffer[]) =>
    PublicKey.findProgramAddressSync(seeds, program.programId)[0];
  const stakePool = derive(
    Buffer.of(b.nonce),
    mint.toBuffer(),
    owner.toBuffer(),
    Buffer.from("stakePool"),
  );
  const stakeMint = derive(stakePool.toBuffer(), Buffer.from("stakeMint")),
    vault = derive(stakePool.toBuffer(), Buffer.from("vault"));
  const ata = getAssociatedTokenAddressSync(mint, payer);
  const addresses = {
    payer,
    mint,
    authority: owner,
    stakePool,
    stakeMint,
    vault,
    ata,
    program: program.programId,
  };
  const {
    context,
    value: [prog, m, p, s, v, a],
  } = await c.getMultipleAccountsInfoAndContext(
    [program.programId, mint, stakePool, stakeMint, vault, ata],
    "finalized",
  );
  const resources = {
    program: !!prog?.executable,
    mint: !!m,
    pool: !!p,
    stakeMint: !!s,
    vault: !!v,
    ata: !!a,
  };
  const [mintRent, tokenRent, poolRent] = await Promise.all(
    [MINT_SIZE, ACCOUNT_SIZE, program.account.stakePool.size].map((n) =>
      c.getMinimumBalanceForRentExemption(n),
    ),
  );
  const maxWeight = new A.BN(String(sdk.SCALE_FACTOR_BASE)).muln(b.weight);
  const minDuration = new A.BN(b.minDays * 86400),
    maxDuration = new A.BN(b.maxDays * 86400);
  const tx = new Transaction();
  if (m) {
    const token = unpackMint(mint, m);
    if (
      !token.isInitialized ||
      token.decimals !== b.decimals ||
      token.freezeAuthority ||
      !token.mintAuthority?.equals(owner)
    )
      fail(409, "Unexpected mint configuration");
  } else
    tx.add(
      SystemProgram.createAccountWithSeed({
        fromPubkey: payer,
        basePubkey: payer,
        seed,
        newAccountPubkey: mint,
        programId: TOKEN_PROGRAM_ID,
        lamports: mintRent,
        space: MINT_SIZE,
      }),
      createInitializeMint2Instruction(mint, b.decimals, owner, null),
    );
  if (a) {
    const account = unpackAccount(ata, a);
    if (
      !account.owner.equals(payer) ||
      !account.mint.equals(mint) ||
      account.isFrozen ||
      account.delegate ||
      account.closeAuthority
    )
      fail(409, "Unexpected associated account");
  } else
    tx.add(
      createAssociatedTokenAccountIdempotentInstruction(
        payer,
        ata,
        payer,
        mint,
      ),
    );
  if (p) {
    if (!m || !p.owner.equals(program.programId) || !v || !s)
      fail(409, "Incomplete pool");
    const state = program.coder.accounts.decode("stakePool", p.data);
    const vaultData = unpackAccount(vault, v),
      receipt = unpackMint(stakeMint, s);
    if (
      !state.authority.equals(owner) ||
      !state.creator.equals(owner) ||
      !state.mint.equals(mint) ||
      !state.vault.equals(vault) ||
      !state.stakeMint.equals(stakeMint) ||
      state.nonce !== b.nonce ||
      !state.minDuration.eq(minDuration) ||
      !state.maxDuration.eq(maxDuration) ||
      !state.maxWeight.eq(maxWeight) ||
      !vaultData.owner.equals(stakePool) ||
      !vaultData.mint.equals(mint) ||
      vaultData.delegate ||
      vaultData.isFrozen ||
      vaultData.closeAuthority ||
      !receipt.mintAuthority?.equals(stakePool)
    )
      fail(409, "Pool parameters or authority mismatch");
  } else if (v || s) fail(409, "Unexpected pool accounts");
  else
    tx.add(
      await program.methods
        .initializeStakePool(b.nonce, maxWeight, minDuration, maxDuration)
        .accounts({
          payer,
          authority: owner,
          mint,
          stakePool,
          stakeMint,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: SYSVAR_RENT_PUBKEY,
          systemProgram: SystemProgram.programId,
        })
        .instruction(),
    );
  const rentLamports =
    (m ? 0 : mintRent) +
    (a ? 0 : tokenRent) +
    (p ? 0 : poolRent + mintRent + tokenRent);
  const base = {
    network: "devnet",
    addresses,
    resources,
    rentLamports,
    slot: context.slot,
    parameters: b,
  };
  if (!prog?.executable) return { ...base, status: "PROGRAM_UNAVAILABLE" };
  const multisig = await authority(c).catch(() => null);
  if (!multisig?.equals(owner))
    return { ...base, status: "VERIFIED_SQUADS_VAULT_REQUIRED" };
  if (!tx.instructions.length) {
    await log(db, u.id, "setup.verified", String(stakePool), base);
    return { ...base, status: "VERIFIED" };
  }
  const plan = await unsigned(c, payer, tx);
  const [fee, balance] = await Promise.all([
    c.getFeeForMessage(tx.compileMessage()),
    c.getBalance(payer, "finalized"),
  ]);
  const shortfallLamports =
    fee.value === null ? null : Math.max(0, rentLamports + fee.value - balance);
  return {
    ...base,
    status: "UNSIGNED",
    feeLamports: fee.value,
    shortfallLamports,
    plan: process.env.HELIOS_ENABLE_DEVNET_PREPARATION === "true" ? plan : null,
  };
}
