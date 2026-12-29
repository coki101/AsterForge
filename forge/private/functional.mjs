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
const originForRequests = process.env.SITE_ORIGIN;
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
      origin: originForRequests,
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
  const setup = await api("studio/register", { begin: true });
  assert.equal(
    setup.manifest.redirect_url,
    process.env.SITE_ORIGIN + "/app/studio/register",
  );
  await api("studio/register", { state: "invalid" }, "POST", 403);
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
  const dev = { project: project.id, revision: 1 };
  await api("forge/dev/open", dev);
  const files = {
    "main.ts": "import {sum} from './math'; export const answer=sum(6,7)",
    "math.ts": "export function sum(x:number,y:number){return x+y}",
    "backend.js":
      "function handle({request,state}) { const n=(state||0)+request;return {response:n,state:n} }",
  };
  await api("forge/dev/save", { ...dev, label: "First", files });
  await api("forge/dev/save", { ...dev, label: "Stale", files }, "POST", 409);
  const state = await api("forge/dev/state?project=" + project.id);
  assert.equal(state.revision, 2);
  assert.equal(state.symbols["main.ts"].parser, "babel");
  assert.deepEqual(state.symbols["main.ts"].links, ["math.ts"]);
  assert.deepEqual(state.symbols["math.ts"].symbols, ["sum"]);
  dev.revision = 2;
  await api(
    "forge/dev/shell",
    { ...dev, command: "pwd", approved: true },
    "POST",
    403,
  );
  const live = await api("forge/dev/publish", {
    ...dev,
    html: "<main>App</main>",
    includeBackend: true,
    approved: true,
  });
  if (process.env.FEATURE_SENTINEL === "true") {
    const initialOrigin = process.env.SITE_ORIGIN;
    process.env.SITE_ORIGIN = new URL(root).origin;
    const proof = "security/verification/" + project.id;
    assert.equal(
      (await api(proof, { entry: "main.ts" })).buildConfirmed,
      false,
    );
    const { compile } =
      await import("../../src/asterforge/development/build.ts");
    const html = await compile(await import("esbuild-wasm"), files, "main.ts");
    await api("forge/dev/publish", {
      ...dev,
      html,
      approved: true,
      includeBackend: true,
    });
    await api(proof, null, "GET", 409);
    assert.equal((await api(proof, { entry: "main.ts" })).buildConfirmed, true);
    assert.equal((await api(proof)).commitMatchesDeployment, null);
    await api(proof, null, "DELETE");
    const alerts = "security/alerts";
    const w = await api(alerts, {
      rule: "Supply",
      target: wallet,
      minutes: 15,
      threshold: 0,
    });
    const item = alerts + "/" + w.id;
    assert.equal((await api(item + "/pause", {})).paused, true);
    assert.equal((await api(item + "/resume", {})).paused, false);
    assert.deepEqual(await api(item + "/history"), []);
    await api(item, null, "DELETE");
    assert.ok((await api("security/policies/outcomes")).matchedMints >= 0);

    process.env.SITE_ORIGIN = initialOrigin;
    console.log("PASS private Sentinel and reproducible Studio builds");
  }
  const path = "sites/" + live.id + "/data",
    keyName = "test",
    secret = randomUUID();
  await api(path, { op: "put", key: keyName, value: { answer: 42 }, secret });
  assert.equal(
    (await api(path, { op: "get", key: keyName, secret })).value.answer,
    42,
  );
  assert.equal(
    (await api(path, { op: "get", key: keyName, secret: randomUUID() })).value,
    null,
  );
  await api(path, { op: "remove", key: keyName, secret });
  const call = { key: keyName, secret, op: "call", value: 21 };
  assert.equal((await api(path, call)).value, 21);
  assert.equal((await api(path, call)).value, 42);
  assert.equal(
    (await api(path, { op: "get", key: keyName, secret })).value,
    null,
  );
  await api("forge/dev/unpublish", dev);
  await api(path, { op: "get", key: keyName, secret }, "POST", 404);
  const codeJob = await api("forge/dev/generate", {
    ...dev,
    target: "math.ts",
    instruction: "Write a TypeScript function sum that adds two numbers.",
  });
  console.log("Studio checks passed");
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
  for (let i = 0; i < 95; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const history = await api("runs");
    const row = history.find((r) => r.id === job.id);
    if (row?.status === "COMPLETED") {
      console.log("Generation:", row.output);
      assert.ok(row.output[0].text);
      break;
    }
    if (i === 94) throw Error(row?.status || "Missing job");
  }
  const jobs = await api("forge/dev/jobs?project=" + project.id);
  assert.ok(
    jobs.find(
      (j) =>
        j.id === codeJob.id &&
        j.status === "COMPLETED" &&
        j.engine === "pi" &&
        j.answer,
    ),
  );
  await api("auth/logout", {});
  await api("auth/session", null, "GET", 401);
  if (process.env.FEATURE_SENTINEL === "true")
    await api("security/alerts", null, "GET", 401);
  console.log("Functional checks passed");
  process.exit(0);
} catch (e) {
  console.error(e);
  process.exit(1);
}
