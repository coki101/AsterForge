import { test } from "node:test";
import assert from "node:assert/strict";
import { assess } from "./core/nexus/global.ts";
import { candles } from "../../src/asterforge/global-bars.ts";
import { splitSource, checkSource } from "../../src/asterforge/forge/source.ts";
import { web } from "../../src/asterforge/development/build.ts";
const now = Date.UTC(2027, 0, 1);
const ticks = Array.from({ length: 41 }, (_, i) => ({
  price: String(0.0105 + i * 0.00001 + (i % 2 ? 0 : 0.00005)),
  usd: "-10000000",
  action: "buy",
  created: new Date(now - (40 - i) * 60000).toISOString(),
}));
test("SENTINEL rejects missing, stale and shallow pools", () => {
  for (const data of [
    assess([], 1e10, now),
    assess(ticks, 1e10, now + 121000),
    assess(ticks, 1e9, now),
  ])
    assert.equal(data.state, "BLOCKED");
});
test("NEXUS follows trade pressure and chart volume", () => {
  assert.equal(assess(ticks, 1e10, now).state, "BUY");
  assert.equal(
    assess(
      ticks.map((t) => ({ ...t, usd: "10000000", action: "sell" })),
      1e10,
      now,
    ).state,
    "SELL",
  );
  assert.equal(candles(ticks, 300)[0].volume, 50);
});
test("Forge separates local assets, checks references and bundles edits", () => {
  const files = splitSource(
    "<style>p{color:red}</style><main></main><script>let n=1</script>",
  );
  checkSource(files);
  assert.equal(Object.keys(files).length, 3);
  assert.match(web({ ...files, "app.js": "let n=2" }), /let n=2/);
  assert.throws(() => checkSource({ ...files, "app.js": "" }));
});
test("NEXUS refuses discontinuous history and inconsistent flow", () => {
  const gap = ticks.filter((_, i) => i !== 22);
  assert.equal(assess(gap, 1e10, now).state, "BLOCKED");
  assert.equal(
    assess([...ticks, { ...ticks.at(-1), usd: "10" }], 1e10, now).state,
    "BLOCKED",
  );
  assert.equal(assess(ticks, 1e10, now).frames[300], null);
});
test("Forge rejects path traversal and oversized projects", () => {
  const files = { "index.html": "<main>Project</main>" };
  assert.throws(() => checkSource({ ...files, "../app.js": "x" }));
  assert.throws(() => checkSource({ ...files, "app.js": "x".repeat(550001) }));
});
