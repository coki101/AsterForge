import test from "node:test";
import assert from "node:assert/strict";
import { collect } from "./evidence.mjs";

test("isolated RPC outage discloses only status and emits no report", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("internal details", { status: 503 }),
  );
  const actions = [];
  await assert.rejects(
    collect(
      {
        role: "Solana Analyst",
        access: [5],
        target: "So11111111111111111111111111111111111111112",
      },
      new AbortController().signal,
      async (action) => actions.push(action),
    ),
    { message: "Public source HTTP 503" },
  );
  assert.deepEqual(actions, ["Reading Solana Mainnet"]);
});
