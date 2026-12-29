import { rpc } from "../solana.ts";
import { address } from "../auth.ts";
import { env, fail } from "../db.ts";
import { PublicKey } from "@solana/web3.js";
const cache = new Map<string, { until: number; promise: Promise<any> }>();
export const now = () => new Date().toISOString();
export const ttl = (name: string, seconds: number) =>
  Math.max(1, Number(env["SENTINEL_" + name + "_CACHE_SECONDS"]) || seconds) *
  1000;
export async function cached(key: string, ms: number, get: () => Promise<any>) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.promise;
  if (cache.size >= 64)
    for (const [k, v] of cache) if (v.until <= Date.now()) cache.delete(k);
  if (cache.size >= 96) cache.delete(cache.keys().next().value!);
  const promise = get().catch((e) => {
    if (cache.get(key)?.promise === promise) cache.delete(key);
    throw e;
  });
  cache.set(key, { until: Date.now() + ms, promise });
  return promise;
}
export const chain = (method: string, params: any, ms = 10000) =>
  rpc("mainnet-beta", method, params, ms);
export async function external(url: string, headers = {}, ms = 30000) {
  return cached(url, ms, async () => {
    const r = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(5500),
      redirect: "error",
    });
    if (!r.ok) fail(503, "Source unavailable");
    if (!r.body) fail(503, "Missing response");
    const reader = r.body!.getReader(),
      chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > 2_000_000) {
        await reader.cancel();
        fail(413, "Source too large");
      }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return Object.assign(body, { receivedAt: now() });
  });
}
export async function resolve(input: string) {
  let key = input.trim(),
    pool = false;
  if (key.startsWith("https://")) {
    const u = new URL(key),
      path = u.pathname.split("/").filter(Boolean);
    if (
      !/^(www\.)?(pump\.fun|dexscreener\.com|jup\.ag|solscan\.io)$/.test(
        u.hostname,
      )
    )
      fail(400, "Unsupported URL");
    pool = u.hostname.endsWith("dexscreener.com");
    key = path.at(-1)?.split(/[-_]/).at(-1) || "";
  }
  address.parse(key);
  const pair = () =>
    external("https://api.dexscreener.com/latest/dex/pairs/solana/" + key)
      .then(
        (x) =>
          x.pairs?.find(
            (p: any) => p.pairAddress === key && p.chainId === "solana",
          )?.baseToken.address,
      )
      .catch(() => null);
  if (pool) {
    const mint = await pair();
    if (mint) return address.parse(mint);
  }
  return key;
}
export async function collect(input: string, progress: Function) {
  let mint = await resolve(input);
  const account = () =>
    chain("getAccountInfo", [mint, { encoding: "jsonParsed" }], 0).catch(
      () => null,
    );
  let a = await account();
  if (a && a.value?.data?.parsed?.type !== "mint") {
    const pool = await resolve("https://dexscreener.com/solana/" + mint);
    if (pool === mint)
      fail(
        400,
        "Not a supported mint or pool. For wallets use Wallet Intelligence.",
      );
    mint = pool;
    a = await account();
  }
  const token = a?.value?.data;
  if (
    a &&
    (!["spl-token", "spl-token-2022"].includes(token?.program) ||
      token?.parsed?.type !== "mint")
  )
    fail(400, "SPL mint required");
  const observedAt = now();
  progress("Solana RPC", a ? "AVAILABLE" : "UNAVAILABLE");
  const [dex, das] = await Promise.all([
    external(
      "https://api.dexscreener.com/tokens/v1/solana/" + mint,
      {},
      ttl("MARKET", 30),
    ).catch(() => null),
    env.HELIUS_API_KEY || env.SOLANA_MAINNET_READ_RPC_URL
      ? cached("das:" + mint, ttl("METADATA", 21600), async () => ({
          asset: await chain("getAsset", { id: mint }, 0),
          receivedAt: now(),
        })).catch(() => null)
      : null,
  ]);
  const asset = das?.asset;
  const pools = (Array.isArray(dex) ? dex : [])
    .filter((p: any) => p.chainId === "solana" && p.baseToken?.address === mint)
    .sort(
      (a: any, b: any) => (b.liquidity?.usd ?? -1) - (a.liquidity?.usd ?? -1),
    )
    .slice(0, 20);
  const p = pools[0];
  if (!a && !p && asset?.token_info == null)
    fail(503, "No mint evidence available. Check address or retry later.");
  progress("DexScreener", p ? "AVAILABLE" : "UNAVAILABLE");
  const pump = new PublicKey("6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P");
  const curve = PublicKey.findProgramAddressSync(
    [Buffer.from("bonding-curve"), new PublicKey(mint).toBuffer()],
    pump,
  )[0].toBase58();
  const info = (
    await chain("getAccountInfo", [curve, { encoding: "base64" }], 10000).catch(
      () => null,
    )
  )?.value;
  const raw =
    info?.owner === pump.toBase58()
      ? Buffer.from(info.data[0], "base64")
      : null;
  const launch =
    raw &&
    raw.length >= 49 &&
    raw.subarray(0, 8).equals(Buffer.from([23, 183, 248, 55, 96, 216, 172, 96]))
      ? {
          curve,
          complete: !!raw[48],
          realTokenReserves: String(raw.readBigUInt64LE(24)),
          curveCreator:
            raw.length >= 81
              ? new PublicKey(raw.subarray(49, 81)).toBase58()
              : null,
        }
      : null;
  const meta = asset?.content?.metadata;
  return {
    mint,
    observedAt,
    slot: a?.context.slot ?? null,
    program: a?.value?.owner ?? null,
    standard: token?.program ?? null,
    info: token?.parsed?.info ?? null,
    launch,
    metadata: {
      name: meta?.name ?? p?.baseToken.name ?? null,
      symbol: meta?.symbol ?? p?.baseToken.symbol ?? null,
      image: p?.info?.imageUrl ?? null,
      links: [...(p?.info?.websites || []), ...(p?.info?.socials || [])],
      assetAuthorities: asset?.authorities ?? null,
    },
    market: {
      price: p?.priceUsd ?? null,
      marketCap: p?.marketCap ?? null,
      fdv: p?.fdv ?? null,
      liquidity: p?.liquidity?.usd ?? null,
      volume: p?.volume ?? null,
      change: p?.priceChange ?? null,
      transactions: p?.txns ?? null,
      pair: p?.pairAddress ?? null,
    },
    pools: pools.map(
      ({
        dexId,
        pairAddress,
        quoteToken,
        liquidity,
        volume,
        pairCreatedAt,
        url,
      }: any) => ({
        dexId,
        pairAddress,
        quoteToken,
        liquidity,
        volume,
        pairCreatedAt,
        url,
      }),
    ),
    evidence: [
      {
        source: "Solana RPC",
        url: "https://solscan.io/token/" + mint,
        slot: a?.context.slot,
        status: a ? "AVAILABLE" : "UNAVAILABLE",
        observedAt,
      },
      {
        source: "DexScreener · highest reported liquidity base pair",
        url: p?.url,
        status: p ? "AVAILABLE" : "UNAVAILABLE",
        observedAt: dex?.receivedAt ?? observedAt,
      },
      {
        source: "DAS",
        status: asset ? "AVAILABLE" : "UNAVAILABLE",
        observedAt: das?.receivedAt ?? observedAt,
      },
      {
        source: "Pump.fun curve",
        url: "https://solscan.io/account/" + curve,
        status: launch ? "AVAILABLE" : "UNAVAILABLE",
        observedAt,
      },
    ],
  };
}

async function metaplex(key: string) {
  const program = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
  const mint = new PublicKey(key);
  const pda = PublicKey.findProgramAddressSync(
    [Buffer.from("metadata"), program.toBuffer(), mint.toBuffer()],
    program,
  )[0].toBase58();
  const x = await chain("getAccountInfo", [pda, { encoding: "base64" }], 0);
  if (x?.value?.owner !== program.toBase58()) return null;
  const buf = Buffer.from(x.value.data[0], "base64");
  if (buf[0] !== 4 || !buf.subarray(33, 65).equals(mint.toBuffer()))
    return null;
  let pos = 65;
  const str = () => {
    const length = buf.readUInt32LE(pos);
    pos += 4;
    if (length > 512 || pos + length > buf.length) throw Error();
    const v = buf
      .toString("utf8", pos, pos + length)
      .replaceAll("\0", "")
      .trim();
    pos += length;
    return v;
  };
  const name = str(),
    symbol = str(),
    uri = str();
  pos += 2;
  if (buf[pos++] === 1) pos += 4 + buf.readUInt32LE(pos) * 34;
  if (pos + 1 >= buf.length) return null;
  return {
    name,
    symbol,
    uri,
    pda,
    slot: x.context.slot,
    authority: new PublicKey(buf.subarray(1, 33)).toBase58(),
    mutable: !!buf[pos + 1],
  };
}
export async function supplement(r: any) {
  const mint = r.mint;
  const [metadata, rug, bird] = await Promise.all([
    metaplex(mint).catch(() => null),
    env.FEATURE_SENTINEL_RUGCHECK === "true"
      ? external(
          "https://api.rugcheck.xyz/v1/tokens/" + mint + "/report/summary",
          env.RUGCHECK_API_KEY
            ? { Authorization: "Bearer " + env.RUGCHECK_API_KEY }
            : {},
          300000,
        ).catch(() => null)
      : null,
    env.FEATURE_SENTINEL_BIRDEYE === "true" && env.BIRDEYE_API_KEY
      ? external(
          "https://public-api.birdeye.so/defi/token_overview?address=" + mint,
          { "x-chain": "solana", "X-API-KEY": env.BIRDEYE_API_KEY },
        ).catch(() => null)
      : null,
  ]);
  if (metadata) {
    r.metadata.metaplex = metadata;
    r.metadata.name ??= metadata.name;
    r.metadata.symbol ??= metadata.symbol;
    r.evidence.push({
      source: "Metaplex",
      slot: metadata.slot,
      status: "AVAILABLE",
      observedAt: now(),
      url: "https://solscan.io/account/" + metadata.pda,
    });
  }
  if (rug?.mint === mint)
    r.evidence.push({
      source: "RugCheck · external opinion only",
      status: "PARTIAL",
      risks: rug.risks?.slice(0, 12),
      url: "https://rugcheck.xyz/tokens/" + mint,
      observedAt: rug.receivedAt,
    });
  if (bird?.data?.address === mint)
    r.evidence.push({
      source: "Birdeye",
      status: "PARTIAL",
      price: bird.data.price,
      observedAt: bird.receivedAt,
    });
}
