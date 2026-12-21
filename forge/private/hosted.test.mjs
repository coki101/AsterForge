import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { hosted } from "./hosted.mjs";

test("isolated server sessions, permissions, deadlines and recovery", async (t) => {
  const before = process.env.FORGE_HOSTED_MODEL;
  process.env.FORGE_HOSTED_MODEL = "0";
  t.after(() => {
    if (before === undefined) delete process.env.FORGE_HOSTED_MODEL;
    else process.env.FORGE_HOSTED_MODEL = before;
  });
  const h = hosted();
  t.after(() => h.close());
  for (let n = 0; n < 100 && !h.state.sandbox; n++) await delay(100);
  assert.equal(h.state.sandbox, true);
  const run = async (code) =>
    (await h.execute("execute", { code }, new EventEmitter())).result;
  assert.equal(await run("globalThis.value=9"), "9");
  assert.equal(
    await run(
      "[typeof value,typeof require,typeof fetch,typeof process,typeof WebAssembly].join(',')",
    ),
    Array(5).fill("undefined").join(","),
  );
  await assert.rejects(run("while(true){}"), /limit|timed out/);
  assert.equal(await run("21*2"), "42");
});
