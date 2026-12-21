import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { start } from "./service.mjs";

test("replay, quota, schedule, private events and recovery after restart", async (t) => {
  if (new URL(process.env.DATABASE_URL).hostname !== "127.0.0.1")
    throw Error("local test database only");
  let app = await start(0);
  t.after(() => app?.close());
  const call = async (path, data, token, status = 200) => {
    const r = await fetch("http://127.0.0.1:" + app.port + path, {
      method: data ? "POST" : "GET",
      headers: {
        origin: app.origin,
        "content-type": "application/json",
        authorization: "Bearer " + token,
      },
      body: data && JSON.stringify(data),
    });
    assert.equal(r.status, status, path);
    return r.headers.get("content-type").includes("event-stream")
      ? r.text()
      : r.json();
  };
  const a = { name: "qa" + randomUUID().slice(0, 8), password: randomUUID() };
  const u = (await call("/register", a)).token;
  const v = (await call("/register", { ...a, name: a.name + "b" })).token;
  const agent = randomUUID();
  await call(
    "/agents",
    {
      id: agent,
      name: "Review",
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
    },
    u,
  );
  const req = { agent, version: 1, key: randomUUID() };
  const plan = { ...req, hour: 11, zone: "Europe/Madrid", paused: false };
  await Promise.all([call("/plans", plan, u), call("/plans", plan, u)]);
  assert.equal((await call("/plans", null, u)).length, 1);
  const [first, second] = await Promise.all([
    call("/runs", req, u),
    call("/runs", req, u),
  ]);
  assert.equal(first.id, second.id);
  const path = "/runs/" + first.id;
  await call(path + "/events", null, v, 404);
  await call(path + "/cancel", {}, v, 404);
  await call(path + "/cancel", {}, u);
  const stream = await call(path + "/events", null, u);
  assert.match(stream, /cancelled/);
  const cursor = [...stream.matchAll(/^id: (\d+)/gm)].at(-1)[1];
  assert.equal(await call(path + "/events?after=" + cursor, null, u), "");
  for (let i = 1; i < 10; i++) {
    const j = await call("/runs", { ...req, key: randomUUID() }, u);
    await call("/runs/" + j.id + "/cancel", {}, u);
  }
  await call("/runs", { ...req, key: randomUUID() }, u, 429);
  assert.equal((await call("/runs", req, u)).id, first.id);
  await app.close();
  app = await start(0);
  const w = (await call("/login", a)).token;
  assert.equal((await call("/runs", null, w)).length, 10);
  assert.equal((await call(path, null, w)).status, "cancelled");
  assert.equal((await call("/health")).database, "ready");
  await call("/delete", {}, w);
  await call("/delete", {}, v);
});
