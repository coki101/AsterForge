import test from "node:test";
import assert from "node:assert/strict";
import { start } from "./service.mjs";
import { randomUUID } from "node:crypto";
test("private versions, idempotency, events and owner checks", async (t) => {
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
  await call(
    "/generate",
    { role: "Developer", goal: "password=secret", format: "Brief" },
    u,
    400,
  );
  await call("/execute", { code: "1".repeat(8193) }, u, 400);
  assert.equal((await call("/agents", null, v)).length, 0);
  const req = { agent: agent.id, version: 1, key: randomUUID() };
  await call("/runs", req, v, 404);
  const job = await call("/runs", req, u);
  assert.equal((await call("/runs", req, u)).id, job.id);
  await call("/runs/" + job.id, null, v, 404);
  await call("/runs/" + job.id + "/generate", {}, v, 404);
  await call("/runs/" + job.id + "/cancel", {}, v, 404);
  await call("/runs/" + job.id + "/cancel", {}, u);
  assert.equal((await call("/runs/" + job.id, null, u)).status, "cancelled");
  await call("/agents", { ...agent, version: 1, name: "New version" }, u);
  await call("/agents", { ...agent, version: 1 }, u, 409);
  const schedule = await call(
    "/plans",
    { ...req, version: 2, zone: "Europe/Madrid", hour: 9, paused: false },
    u,
  );
  assert.ok(schedule.due);
  await call(
    "/plans",
    { ...req, version: 2, zone: "Europe/Madrid", hour: 9, paused: true },
    u,
  );
  if (process.env.LIVE_EVIDENCE === "1") {
    let prior;
    for (const [role, target] of [
      ["Researcher", "octocat/Hello-World"],
      [
        "Developer",
        "coki101/AsterForge/commit/4cdf30c67aa16448113ba43b54cb988192aa2dd1",
      ],
      ["Solana Analyst", "So11111111111111111111111111111111111111112"],
    ]) {
      const d = await call(
        "/agents",
        { ...agent, role, target, id: randomUUID(), access: [2, 5] },
        u,
      );
      const run = await call(
        "/runs",
        {
          agent: d.id,
          version: 1,
          key: randomUUID(),
          previous: role === "Developer" ? prior : null,
        },
        u,
      );
      let r;
      for (let i = 0; i < 70; i++) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        r = await call("/runs/" + run.id, null, u);
        if (!["queued", "running"].includes(r.status)) break;
      }
      assert.equal(r.status, "completed", JSON.stringify(r.report?.error));
      assert.ok(r.report.sources.length);
      if (role === "Researcher") prior = run.id;
      if (role === "Developer")
        assert.ok(r.report.diff && r.report.priorSources.length);
      if (role === "Solana Analyst") assert.equal(r.report.mint, true);
      const note = { text: "private note " + randomUUID() };
      await call("/runs/" + run.id + "/analysis", note, v, 404);
      await call("/runs/" + run.id + "/analysis", note, u);
      assert.equal(
        (await call("/runs/" + run.id, null, u)).analysis,
        note.text,
      );
      const link = await call(
        "/runs/" + run.id + "/share",
        { confirm: true },
        u,
      );
      assert.deepEqual(await call("/public/" + link.share), r.preview);
      assert.ok(!JSON.stringify(r.preview).includes(note.text));
      await call("/runs/" + run.id + "/revoke", {}, u);
      await call("/public/" + link.share, null, u, 404);
      console.log(role, "OK", r.report.sources.length);
    }
  }
  await call("/logout", {}, u);
  await call("/agents", null, u, 401);
  const w = (await call("/login", a)).token;
  assert.equal((await call("/runs", null, w))[0].version, 1);
  await call("/delete", {}, w);
  await call("/delete", {}, v);
});
