import { rpc } from "../solana.ts";
import { PublicKey } from "@solana/web3.js";
import { chain, cached, now, ttl } from "./sources.ts";
export function checks(r: any) {
  const i = r.info;
  const rows: any[] = [];
  function add(
    name: string,
    status: string,
    reason: string,
    authority?: string,
  ) {
    rows.push({
      name,
      status,
      reason,
      authority,
      observedAt: r.observedAt,
      slot: r.slot,
    });
  }
  for (const [k, why] of [
    ["mintAuthority", "Can increase supply"],
    ["freezeAuthority", "Can freeze individual accounts"],
  ]) {
    add(
      k,
      !i || !(k in i) ? "UNKNOWN" : i[k] ? "CRITICAL" : "PASS",
      !i || !(k in i) ? "No evidence" : i[k] ? why : "Revoked",
      i?.[k],
    );
  }
  if (i)
    add(
      "Initialized",
      i.isInitialized ? "PASS" : "HIGH",
      String(i.isInitialized),
    );
  for (const { extension: k, state: s = {} } of i?.extensions || []) {
    const x = s || {};
    switch (k) {
      case "permanentDelegate":
        add(
          k,
          x.delegate ? "CRITICAL" : "INFO",
          "Delegate can transfer or burn balances",
          x.delegate,
        );
        break;
      case "transferHook":
        add(
          k,
          x.programId ? "HIGH" : "INFO",
          "External transfer logic",
          x.programId,
        );
        break;
      case "nonTransferable":
        add(k, "CRITICAL", "Transfers disabled");
        break;
      case "defaultAccountState":
        add(
          k,
          String(x.state).toLowerCase() === "frozen" ? "HIGH" : "INFO",
          "New accounts: " + x.state,
        );
        break;
      case "pausableConfig":
      case "pausable":
        add(
          k,
          x.paused ? "CRITICAL" : x.authority ? "HIGH" : "INFO",
          x.paused ? "Transfers paused" : "Pause configuration",
          x.authority,
        );
        break;
      case "transferFeeConfig": {
        const rates = [x.newerTransferFee, x.olderTransferFee]
          .filter((f) => f && BigInt(f.maximumFee ?? 0) > 0n)
          .map((f) => Number(f.transferFeeBasisPoints));
        const bp = Math.max(0, ...rates);
        add(
          k,
          bp >= 2000 ? "CRITICAL" : bp ? "WARNING" : "INFO",
          "Maximum configured rate " +
            bp +
            " bps before caps. See extensions for epochs.",
          x.transferFeeConfigAuthority,
        );
        break;
      }
      case "mintCloseAuthority":
        add(k, "INFO", "Closure requires zero supply", x.closeAuthority);
        break;
      case "tokenMetadata":
        add(
          k,
          x.updateAuthority ? "WARNING" : "INFO",
          "Token metadata control",
          x.updateAuthority,
        );
        break;
      default:
        add(k, "UNKNOWN", "Inspect extension configuration");
    }
  }
  const meta = r.metadata.metaplex;
  if (meta)
    add(
      "Metaplex authority",
      meta.mutable ? "WARNING" : "INFO",
      meta.mutable ? "Metadata may change" : "Immutable metadata",
      meta.authority,
    );
  if (!meta && !rows.some((x) => x.name === "tokenMetadata"))
    add(
      "Metadata update authority",
      "UNKNOWN",
      "Asset authority alone does not establish update rights",
    );
  return rows;
}
export async function owners(r: any, refresh: boolean) {
  r.authorities = checks(r);
  r.extensions = r.info ? r.info.extensions || [] : null;
  if (!r.info || !BigInt(r.info.supply)) return;
  const sample = await cached(
    "owners:" + r.mint + (refresh ? ":refresh" : ""),
    refresh ? 10000 : ttl("HOLDER", 300),
    async () => {
      const extended = await census(r).catch(() => null);
      if (extended?.rows.length) return extended;
      const largest = await chain("getTokenLargestAccounts", [r.mint], 0);
      const keys = largest.value.map((x: any) => x.address);
      if (!keys.length) return null;
      const accounts = await chain(
        "getMultipleAccounts",
        [
          keys,
          { encoding: "jsonParsed", minContextSlot: largest.context.slot },
        ],
        0,
      );
      const byOwner = new Map<string, bigint>();
      for (const a of accounts.value) {
        const i = a?.data?.parsed?.info;
        if (i?.mint !== r.mint || !i.owner) continue;
        byOwner.set(
          i.owner,
          (byOwner.get(i.owner) || 0n) + BigInt(i.tokenAmount.amount),
        );
      }
      return {
        observedAt: now(),
        slot: accounts.context.slot,
        accounts: keys.length,
        rows: [...byOwner]
          .filter((x) => x[1] > 0n)
          .sort((a, b) => (a[1] > b[1] ? -1 : 1)),
      };
    },
  ).catch(() => null);
  if (!sample?.rows.length) return;
  const supply = BigInt(r.info.supply);
  const pct = (n: bigint, d = supply) => Number((n * 100000000n) / d) / 1e6;
  const holders = sample.rows.map(([owner, raw]: [string, bigint]) => {
    const role =
      owner === r.launch?.curve
        ? "Pump curve"
        : r.pools.some((p: any) => p.pairAddress === owner)
          ? "Pool"
          : PublicKey.isOnCurve(owner)
            ? "Unknown"
            : "Off-curve";
    return {
      owner,
      raw: String(raw),
      percent: pct(raw),
      role,
      infrastructure: ["Pump curve", "Pool"].includes(role),
    };
  });
  const sum = (xs: any[]) => xs.reduce((a, x) => a + BigInt(x.raw), 0n);
  const total = sum(holders);
  if (total > supply) return;
  const adjusted = holders.filter((x: any) => !x.infrastructure);
  const top = (xs: any[]) =>
    Object.fromEntries(
      [1, 5, 10, 20, 50, 100].map((n) => [
        "top" + n,
        xs.length >= n || (sample.full && total === supply)
          ? pct(sum(xs.slice(0, n)))
          : null,
      ]),
    );
  const fractions = holders.map((x: any) => pct(BigInt(x.raw), total) / 100);
  r.holders = holders.slice(0, 100);
  let running = 0n;
  const cumulative = r.holders.map((h: any) => pct((running += BigInt(h.raw))));
  const bins = [0, 0.01, 0.1, 1, 5, 10, 101];
  r.distribution = {
    sample: sample.full
      ? "All returned positive balances aggregated by owner. Display limited to top 100."
      : "Largest accounts only; aggregated by owner. Adjusted excludes confirmed curves and pools.",
    source: sample.full ? "getProgramAccounts" : "getTokenLargestAccounts",
    coveredRaw: String(total),
    supplyRaw: String(supply),
    reconciled: !!sample.full && supply === total,
    cumulative,
    histogram: bins.slice(1).map((max, i) => ({
      min: bins[i],
      below: max,
      count: holders.filter((h: any) => h.percent >= bins[i] && h.percent < max)
        .length,
    })),
    slot: sample.slot,
    observedAt: sample.observedAt,
    accounts: sample.accounts,
    owners: holders.length,
    covered: pct(total),
    raw: top(holders),
    adjusted: top(adjusted),
    sampleHHI: fractions.reduce((a: number, b: number) => a + b * b, 0),
    sampleGini: fractions.reduce(
      (a: number, b: number, i: number) =>
        a + (b * (holders.length - 1 - 2 * i)) / holders.length,
      0,
    ),
  };
  r.evidence.push({
    source: sample.full
      ? "getProgramAccounts · mint filter"
      : "getTokenLargestAccounts → getMultipleAccounts",
    slot: sample.slot,
    observedAt: sample.observedAt,
    status: sample.full && total === supply ? "AVAILABLE" : "PARTIAL",
    url: "https://solscan.io/token/" + r.mint + "#holders",
  });
}
export async function census(r: any) {
  const filters: any[] = [{ memcmp: { offset: 0, bytes: r.mint } }];
  if (r.standard === "spl-token") filters.push({ dataSize: 165 });
  // Include the account state and validate initialized/frozen; Token-2022 mints
  // with extensions cannot be mistaken for token accounts via the account marker.
  const extended = r.standard === "spl-token-2022";
  const response = await rpc(
    "mainnet-beta",
    "getProgramAccounts",
    [
      r.program,
      {
        encoding: "base64",
        withContext: true,
        filters,
        dataSlice: { offset: 32, length: extended ? 134 : 77 },
        minContextSlot: r.slot,
      },
    ],
    0,
    5_000_000,
  );
  const rows = new Map<string, bigint>();
  let accounts = 0;
  for (const { account } of response.value) {
    const b = Buffer.from(account.data[0], "base64");
    if (
      b.length < 77 ||
      ![1, 2].includes(b[76]) ||
      (extended && b.length !== 133 && b[133] !== 2)
    )
      continue;
    const key = new PublicKey(b.subarray(0, 32)).toBase58(),
      amount = b.readBigUInt64LE(32);
    if (amount > 0n) {
      rows.set(key, (rows.get(key) || 0n) + amount);
      accounts++;
    }
  }
  return {
    full: true,
    observedAt: now(),
    accounts,
    slot: response.context.slot,
    rows: [...rows].sort((a, b) =>
      a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] > b[1] ? -1 : 1,
    ),
  };
}
