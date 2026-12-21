import { Pool } from "pg";
import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./service.mjs";
import { randomUUID } from "node:crypto";
test("command ownership, activity, read receipts and retirement", async (t) => {
  if (!process.env.DATABASE_URL?.includes("@127.0.0.1:"))
    throw Error("Use disposable local PostgreSQL");
  const app = await start(0);
  t.after(() => app.close());
  const call = async (path, data, token, expected = 200) => {
    const r = await fetch("http://127.0.0.1:" + app.port + path, {
      method: data ? "POST" : "GET",
      headers: {
        origin: app.origin,
        "content-type": "application/json",
        authorization: "Bearer " + token,
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    const out = await r.json();
    assert.equal(r.status, expected, JSON.stringify(out.error));
    return out;
  };
  await call("/generate", { goal: "test" }, null, 401);
  await call("/execute", { code: "1" }, null, 401);
  const credentials = () => ({
    name: "test" + randomUUID().slice(0, 8),
    password: randomUUID(),
  });
  const a = credentials(),
    u = (await call("/register", a)).token,
    v = (await call("/register", credentials())).token;
  const agent = {
    name: "Review",
    id: randomUUID(),
    role: "Researcher",
    goal: "Check public activity",
    format: "Brief",
    access: [2],
    cap: 0,
    minutes: 1,
    memory: "",
    tone: "Short",
    archived: false,
    target: "octocat/Hello-World",
  };
  await call("/agents", agent, u);
  await call("/command", null, null, 401);
  const desk = (path, data = {}, token = u, status = 200) =>
    call("/command/" + path, data, token, status);
  const ref = { agent: agent.id, version: 1 };
  assert.equal((await call("/command", null, u)).totals.agents, 1);
  assert.equal((await desk("agents"))[0].config.name, agent.name);
  assert.equal((await desk("search", { q: "Review", kind: "" })).length, 1);
  assert.equal((await desk("search", { q: "Review", kind: "" }, v)).length, 0);
  await desk("delete", ref, v, 409);
  await desk("validate", agent);
  await desk("validate", { ...agent, role: "Sentinel" }, u, 400);
  await desk("preferences", { compact: true, muted: ["Security"] });
  assert.equal((await call("/command", null, u)).totals.unread, 1);
  const event = (await desk("inbox"))[0];
  await desk("read", { seq: event.seq }, v);
  assert.equal((await desk("inbox"))[0].seen, false);
  await desk("read", { seq: "all" });
  assert.equal((await call("/command", null, u)).totals.unread, 0);
  const job = await call("/runs", { ...ref, key: randomUUID() }, u);
  await call("/runs/" + job.id + "/cancel", {}, u);
  assert.equal(
    (
      await desk("activity", {
        start: Date.now() - 60000,
        end: Date.now() + 10000,
      })
    )[0].n,
    1,
  );
  assert.equal((await desk("versions", ref, v)).length, 0);
  await desk("delete", ref);
  assert.equal((await call("/agents", null, u)).length, 0);
  await call("/runs", { ...ref, key: randomUUID() }, u, 404);
  await call("/runs/" + job.id, null, u);
  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await db.query(
      "update studio.sessions set expires=now()-interval '1 minute' where owner=(select id from studio.accounts where name=$1)",
      [a.name],
    );
    await call("/command", null, u, 401);
    const again = await call("/login", a);
    await call("/delete", {}, again.token);
    await call("/command", null, again.token, 401);
  } finally {
    await db.end();
  }
  await call("/delete", {}, v);
});
