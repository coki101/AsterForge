import { PublicKey } from "@solana/web3.js";
import { createHash } from "node:crypto";
import { rpc } from "../solana.ts";
import { address } from "../auth.ts";
import { cached, chain, now } from "./sources.ts";
import { fail } from "../db.ts";
const pump = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA",
  ray = "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C";
const disc = (n: string) =>
  createHash("sha256")
    .update("account:" + n)
    .digest()
    .subarray(0, 8);
export function poolMints(program: string, data: Buffer) {
  if (program !== pump && program !== ray) return null;
  const isPump = program === pump;
  if (
    !data.subarray(0, 8).equals(disc(isPump ? "Pool" : "PoolState")) ||
    data.length < (isPump ? 211 : 341)
  )
    return null;
  const pk = (i: number) => new PublicKey(data.subarray(i, i + 32)).toBase58();
  return {
    protocol: isPump ? "PumpSwap" : "Raydium CPMM",
    lpMint: pk(isPump ? 107 : 136),
    tokens: isPump ? [pk(43), pk(75)] : [pk(168), pk(200)],
    vaults: isPump ? [pk(139), pk(171)] : [pk(72), pk(104)],
  };
}
async function custody(mint: string) {
  const largest = await chain("getTokenLargestAccounts", [mint]);
  if (!largest.value.length) return [];
  const accounts = await chain("getMultipleAccounts", [
    largest.value.map((x: any) => x.address),
    { encoding: "jsonParsed", minContextSlot: largest.context.slot },
  ]);
  return accounts.value.flatMap((x: any, i: number) => {
    const a = x?.data?.parsed?.info;
    if (!a || a.mint !== mint || a.tokenAmount.amount === "0") return [];
    return [
      {
        tokenAccount: largest.value[i].address,
        owner: a.owner,
        raw: a.tokenAmount.amount,
        state: a.state,
        delegate: a.delegate,
        slot: accounts.context.slot,
      },
    ];
  });
}
export async function inspectPool(mint: string, pool: string, offset: number) {
  address.parse(mint);
  address.parse(pool);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 10000) fail();
  return cached("lp:" + mint + pool + ":" + offset, 60000, async () => {
    const x = await chain("getAccountInfo", [pool, { encoding: "base64" }]);
    if (!x.value) fail(404, "Pool unavailable");
    const program = x.value.owner,
      data = Buffer.from(x.value.data[0], "base64");
    const evidence = {
      pool,
      program,
      observedAt: now(),
      slot: x.context.slot,
      url: "https://solscan.io/account/" + pool,
    };
    if (program === "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P") {
      const expected = PublicKey.findProgramAddressSync(
        [Buffer.from("bonding-curve"), new PublicKey(mint).toBuffer()],
        new PublicKey(program),
      )[0];
      if (
        expected.toBase58() !== pool ||
        data.length < 49 ||
        !data.subarray(0, 8).equals(disc("BondingCurve"))
      )
        fail(400, "Invalid bonding curve");
      return {
        ...evidence,
        protocol: "Pump.fun",
        complete: !!data[48],
        realTokenReserves: String(data.readBigUInt64LE(24)),
        realSolReservesLamports: String(data.readBigUInt64LE(32)),
        lock: "NOT_APPLICABLE",
        scope:
          "Bonding curve, no LP shares. Check the migrated pool separately.",
      };
    }
    const fungible = poolMints(program, data);
    if (fungible) {
      if (!fungible.tokens.includes(mint))
        fail(400, "Pool does not contain mint");
      const snapshot = await chain("getAccountInfo", [
        fungible.lpMint,
        { encoding: "jsonParsed" },
      ]).catch(() => null);
      const tally =
        snapshot?.value?.data?.parsed?.type === "mint"
          ? await (
              await import("./owners.ts")
            )
              .census({
                mint: fungible.lpMint,
                standard: snapshot.value.data.program,
                program: snapshot.value.owner,
                slot: snapshot.context.slot,
              })
              .catch(() => null)
          : null;
      const [supply, owners] = await Promise.all([
        chain("getTokenSupply", [fungible.lpMint]).catch(() => null),
        tally
          ? tally.rows
              .slice(offset, offset + 50)
              .map(([owner, raw]) => ({
                owner,
                raw: String(raw),
                slot: tally.slot,
              }))
          : custody(fungible.lpMint).catch(() => null),
      ]);
      return {
        ...evidence,
        ...fungible,
        supply: supply?.value?.amount ?? null,
        owners,
        ownerCount: tally?.rows.length ?? null,
        next: tally && offset + 50 < tally.rows.length ? offset + 50 : null,
        lock: "UNKNOWN",
        scope:
          (tally ? "Program census. " : "Largest LP accounts only. ") +
          "Custody, frozen accounts and low supply alone do not prove a lock.",
      };
    }
    const { cpAmmCoder, CP_AMM_PROGRAM_ID, positionByPoolFilter } =
      await import("@meteora-ag/cp-amm-sdk");
    if (program !== CP_AMM_PROGRAM_ID.toBase58())
      return {
        ...evidence,
        lock: "UNKNOWN",
        scope: "No verified decoder for this program",
      };
    const state = cpAmmCoder.accounts.decode("Pool", data);
    if (
      ![String(state.token_a_mint), String(state.token_b_mint)].includes(mint)
    )
      fail(400, "Pool does not contain mint");
    const base = {
      ...evidence,
      protocol: "Meteora DAMM v2",
      liquidityRaw: String(state.liquidity),
      permanentlyLockedRaw: String(state.permanent_lock_liquidity),
      activationUnit: state.activation_type === 0 ? "slot" : "timestamp",
    };
    const rows = await cached("positions:" + pool, 60000, async () => {
      const data = await rpc(
        "mainnet-beta",
        "getProgramAccounts",
        [
          program,
          {
            encoding: "base64",
            withContext: true,
            filters: [positionByPoolFilter(new PublicKey(pool))],
          },
        ],
        0,
        3000000,
      );
      return data.value
        .flatMap((p: any) => {
          const bytes = Buffer.from(p.account.data[0], "base64");
          if (!bytes.subarray(0, 8).equals(disc("Position"))) return [];
          const a = cpAmmCoder.accounts.decode("Position", bytes);
          if (String(a.pool) !== pool) return [];
          const v = a.inner_vesting;
          return [
            {
              address: p.pubkey,
              slot: data.context.slot,
              nft: String(a.nft_mint),
              permanent: String(a.permanent_locked_liquidity),
              free: String(a.unlocked_liquidity),
              vested: String(a.vested_liquidity),
              cliff: String(v.cliff_point),
              periods: v.number_of_period,
              frequency: String(v.period_frequency),
              lastReleasePoint: v.cliff_point.isZero()
                ? null
                : String(
                    BigInt(v.cliff_point.toString()) +
                      BigInt(v.number_of_period) *
                        BigInt(v.period_frequency.toString()),
                  ),
            },
          ];
        })
        .sort((a: any, b: any) => a.address.localeCompare(b.address));
    }).catch(() => null);
    if (!rows)
      return { ...base, scope: "Position scan unavailable. Pool totals only." };
    const positions = [];
    for (const p of rows.slice(offset, offset + 4)) {
      const accounts = await custody(p.nft).catch(() => null);
      positions.push({
        ...p,
        nftCustody:
          accounts?.length === 1 && accounts[0].raw === "1"
            ? accounts[0]
            : null,
      });
    }
    return {
      ...base,
      positions,
      totalPositions: rows.length,
      next: offset + 4 < rows.length ? offset + 4 : null,
      scope:
        "Protocol liquidity units. NFT custody is not proof of beneficial ownership. Inner vesting schedule only.",
    };
  });
}
