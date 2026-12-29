import { test } from "node:test";
import assert from "node:assert/strict";
import { risk } from "./core/sentinel/risk.ts";
import { poolMints } from "./core/sentinel/locks.ts";
import { matches } from "./core/sentinel/attest.ts";
import { realized, WSOL } from "../../src/asterforge/sentinel/fifo.ts";
import { createHash } from "node:crypto";
function evaluate(changes = {}) {
  const r = {
    mint: "fixture",
    observedAt: new Date().toISOString(),
    market: { liquidity: 250000, marketCap: 100000, volume: { h24: 50000 } },
    liquidity: {},
    volume: { quality: "BROAD_PARTICIPATION", volumeToCap: 0.5 },
    authorities: [{ status: "PASS" }, { status: "PASS" }],
    info: { mintAuthority: null, freezeAuthority: null },
    distribution: { adjusted: { top10: 25 }, covered: 100 },
    clusters: [],
    creator: {
      observedPosition: { percent: 1 },
      previouslyObservedCurves: [{}],
    },
    "early-buyers": { trades: [1, 2, 3], pattern: "NO_SIGNIFICANT_PATTERN" },
    ...changes,
  };
  risk(r);
  return r.assessment;
}
test("coverage gates, critical override and reduced concentration credit", () => {
  const ref = evaluate();
  assert.equal(ref.score, 85);
  assert.equal(ref.unknownWeight, 15);
  assert.equal(evaluate({ distribution: null }).score, null);
  assert.equal(
    evaluate({ distribution: { adjusted: { top10: 25 }, covered: 9 } }).score,
    null,
  );
  assert.equal(
    evaluate({ distribution: { adjusted: { top10: 70 }, covered: 100 } }).score,
    70,
  );
  assert.equal(
    evaluate({ liquidity: { deltaPct: -50 } }).executionPolicy,
    "BLOCKED",
  );
  assert.equal(
    evaluate({ market: { liquidity: 9999 } }).classification,
    "CRITICAL FLAGS",
  );
  assert.equal(
    evaluate({ authorities: [{ status: "CRITICAL" }, { status: "PASS" }] })
      .executionPolicy,
    "BLOCKED",
  );
  assert.equal(
    evaluate({
      authorities: [
        { status: "PASS" },
        { status: "PASS" },
        { status: "UNKNOWN" },
      ],
    }).executionPolicy,
    "RESTRICTED",
  );
});
test("stronger correlation must not increase score", () => {
  const score = (pattern) =>
    evaluate({ "early-buyers": { pattern, trades: [1, 2, 3] } }).score;
  assert.ok(score("MODERATE_CORRELATION") < score("LOW_CORRELATION"));
  assert.ok(score("LOW_CORRELATION") < score("NO_SIGNIFICANT_PATTERN"));
});
test("FIFO partial fills, costs, gaps, ambiguous order", () => {
  const tx = (slot, raw, payment) => ({
    trade: { mint: "coin", raw, payment, quote: WSOL },
    mine: [{ mint: "coin" }],
    feeLamports: 2,
    slot,
    signature: String(slot),
  });
  const buy = tx(1, 10, -100),
    sale = tx(3, -5, 75);
  assert.equal(realized([sale, buy]).closed[0].netRaw, "22");
  assert.equal(realized([sale, { unavailable: true }, buy]).closed.length, 0);
  assert.equal(
    realized([sale, { mine: [{ mint: "coin" }] }, buy]).closed.length,
    0,
  );
  assert.equal(realized([sale, { ...buy, slot: 3 }]).closed.length, 0);
  assert.equal(realized([sale]).closed.length, 0);
});
test("Git blobs require exact bytes and complete tree", () => {
  const tree = {
    truncated: false,
    tree: [
      {
        type: "blob",
        mode: "100644",
        path: "a",
        sha: "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391",
      },
    ],
  };
  assert.equal(matches({ a: "" }, tree), true);
  assert.equal(matches({ a: "x" }, tree), false);
  assert.equal(matches({ a: "" }, { ...tree, truncated: true }), null);
});
test("AMM program and discriminator guard", () => {
  const b = Buffer.alloc(211),
    id = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA";
  assert.equal(poolMints(id, b), null);
  createHash("sha256").update("account:Pool").digest().copy(b, 0, 0, 8);
  assert.equal(poolMints(id, b).protocol, "PumpSwap");
  assert.equal(poolMints("other", b), null);
});
test("FIFO conserves quantities, costs and lamports across partial closes", () => {
  const tx = (slot, raw, payment) => ({
    trade: { mint: "coin", raw, payment, quote: WSOL },
    mine: [{ mint: "coin" }],
    feeLamports: 3,
    slot,
    signature: String(slot),
  });
  const buy = tx(1, 9, -101),
    sell = tx(2, -4, 64);
  const r = realized([sell, sell, buy], {
    coin: {
      quote: WSOL,
      paymentRaw: "10",
      quantityRaw: "1",
      asOf: "2026-12-29",
    },
  });
  assert.equal(r.closed.length, 1);
  assert.equal(r.open[0].quantityRaw, "5");
  assert.equal(BigInt(r.open[0].costRaw) + BigInt(r.closed[0].costRaw), 101n);
  assert.equal(
    BigInt(r.open[0].feesLamports) + BigInt(r.closed[0].feesLamports),
    6n,
  );
  assert.equal(r.open[0].unrealizedGrossRaw, "-7");
});
test("Pump exact input, migration and unrelated instructions", async () => {
  const { ledgerRow } = await import("./core/sentinel/ledger.ts");
  const { default: base58 } = await import("bs58");
  const instruction = {
    programId: "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P",
    data: base58.encode(Buffer.from([56, 252, 116, 8, 158, 223, 205, 95])),
    accounts: ["a", "b", "mint", "curve", "c", "d", "owner", "s", "a", "pool"],
  };
  const tx = {
    transaction: {
      signatures: ["fixture"],
      message: {
        accountKeys: [{ signer: true, pubkey: "owner" }, { pubkey: "ata" }],
        instructions: [instruction],
      },
    },
    meta: {
      preBalances: [1000],
      postBalances: [700],
      fee: 5,
      postTokenBalances: [
        {
          accountIndex: 1,
          mint: "mint",
          owner: "owner",
          uiTokenAmount: { amount: "100", decimals: 6 },
        },
      ],
    },
  };
  assert.equal(ledgerRow(tx, "owner").trade.payment, "-295");
  tx.transaction.message.instructions.push(instruction);
  assert.equal(ledgerRow(tx, "owner").trade, null);
  tx.transaction.message.instructions.pop();
  instruction.data = base58.encode(
    Buffer.from([155, 234, 231, 146, 236, 158, 162, 30]),
  );
  assert.equal(ledgerRow(tx, "owner").migrations[0].pool, "pool");
  assert.equal(ledgerRow(tx, "owner").trade, null);
});
