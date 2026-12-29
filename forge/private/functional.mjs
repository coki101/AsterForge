import { generateKeyPairSync, sign, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import bs58 from "bs58";
if (
  new URL(process.env.DATABASE_URL).hostname !== "127.0.0.1" ||
  process.env.ASTER_TEST_DB !== "1"
)
  throw Error("Disposable local database required");
const { serve } = await import("./service.mjs");
const server = createServer(serve);
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const root = "http://127.0.0.1:" + server.address().port + "/api/v1/";
let cookie = "";
async function api(
  path,
  body,
  method = body ? "POST" : "GET",
  expected = 200,
  key = randomUUID(),
) {
  const r = await fetch(root + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": key,
      origin: process.env.SITE_ORIGIN,
      cookie,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const b = await r.json();
  assert.equal(r.status, expected, path + " " + r.status + " " + b.error);
  cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
  return b;
}
try {
  assert.equal((await api("system")).configured, true);
  assert.equal((await api("agents")).length, 5);
  await api("auth/session", null, "GET", 401);
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const wallet = bs58.encode(
    publicKey.export({ format: "der", type: "spki" }).subarray(-32),
  );
  const ch = await api("auth/challenge", { wallet });
  const auth = {
    id: ch.id,
    signature: sign(null, Buffer.from(ch.message), privateKey).toString(
      "base64",
    ),
  };
  await api("auth/verify", auth);
  await api("auth/verify", auth, "POST", 401);
  assert.equal((await api("auth/session")).wallet, wallet);
  await api("auth/devices");
  await api("profiles");
  await api("organizations", { name: "Studio QA" });
  assert.equal((await api("organizations"))[0].role, "Owner");
  const project = await api("projects", { title: "Research" });
  assert.ok(project.id);
  await api(
    "profiles",
    {
      username: "qa_" + randomUUID().slice(0, 8),
      displayName: "QA",
      bio: "Local",
    },
    "PUT",
  );
  await api("forge/ideas", {
    project: project.id,
    problem: "Manual checks",
    audience: "Teams",
    solution: "Reports",
  });
  await api("staking/preferences", { enabled: false, pools: [] });
  await api("launchpad/allocations", {
    mint: wallet,
    allocations: [{ wallet, bps: 10000 }],
  });
  await api("security/repository", { repo: "invalid" }, "POST", 400);
  if (process.env.TEST_PUBLIC_MARKETS === "true") {
    await api("trading/quote", {
      mint: "So11111111111111111111111111111111111111112",
      quote: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      amount: "1000000000",
    });
    await api("security/repository", { repo: "coki101/AsterForge" });
  }
  const f = await api("files", {
    name: "draft.txt",
    mime: "text/plain",
    data: "YWJj",
  });
  const link = (await api("files/" + f.id)).url;
  assert.equal(await (await fetch(new URL(link, root))).text(), "abc");
  await api("files/" + f.id, null, "DELETE");
  const thread = await api("conversations", { title: "Agent" });
  const key = randomUUID();
  const body = {
    conversation: thread.id,
    prompt: "What is the capital of Spain?",
    steps: [{ agent: "prometheus", action: "chat" }],
  };
  const job = await api("runs", body, "POST", 200, key);
  assert.equal((await api("runs", body, "POST", 200, key)).id, job.id);
  await import("./core/worker.ts");
  for (let i = 0; i < 35; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const history = await api("runs");
    const row = history.find((r) => r.id === job.id);
    if (row?.status === "COMPLETED") {
      console.log("Generation:", row.output);
      assert.ok(row.output[0].text);
      break;
    }
    if (i === 34) throw Error(row?.status || "Missing job");
  }
  await api("auth/logout", {});
  await api("auth/session", null, "GET", 401);
  console.log("Functional checks passed");
  process.exit(0);
} catch (e) {
  console.error(e);
  process.exit(1);
}
