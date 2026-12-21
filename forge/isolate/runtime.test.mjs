import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "./runtime.mjs";

test("runs assertions with no host or wallet APIs", async () => {
  const code = `
    function total(items) {return items.reduce((x,y)=>x+y,0)}
    if(total([1, 2, 3])!==6) throw Error("wrong sum");
    [typeof process,typeof fetch,typeof window,typeof require,typeof phantom,typeof WebAssembly].join(",")
  `;
  assert.equal(await evaluate(code), Array(6).fill("undefined").join(","));
  await assert.rejects(evaluate("throw Error('test failed')"), /test failed/);
});
test("isolates runs and enforces limits", async () => {
  await evaluate("globalThis.secret = 42");
  assert.equal(await evaluate("typeof secret"), "undefined");
  await assert.rejects(evaluate("for(;;){}"), /interrupt|limit/i);
  await assert.rejects(
    evaluate("new ArrayBuffer(64000000)"),
    /memory|allocation/i,
  );
  await assert.rejects(evaluate("x".repeat(33000)), /32/);
});
