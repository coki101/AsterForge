import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { start, hash } from "./api.ts";
test("private missions, ownership and execution gate", async (t) => {
  const { db, server } = await start(0);
  t.after(async () => {
    server.close();
    await db.end();
  });
  await once(server, "listening");
  const address = server.address() as { port: number };
  const a = randomBytes(32).toString("hex"),
    b = randomBytes(32).toString("hex");
  const ids = (
    await db.query(
      "INSERT INTO forge_users(digest) VALUES ($1),($2) RETURNING id",
      [hash(a), hash(b)],
    )
  ).rows;
  const call = (token: string, path: string, body?: object) =>
    fetch("http://127.0.0.1:" + address.port + path, {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  try {
    assert.equal((await call("bad", "/me")).status, 401);
    assert.deepEqual(await (await call(a, "/me")).json(), ids[0]);
    assert.equal((await call(a, "/agents", {})).status, 400);
    const agent = await (
      await call(a, "/agents", {
        role: "Developer",
        format: "Brief",
        goal: "Check tests",
      })
    ).json();
    assert.deepEqual(await (await call(a, "/agents")).json(), [agent]);
    assert.deepEqual(await (await call(b, "/agents")).json(), []);
    assert.equal((await call(b, "/runs", { agent_id: agent.id })).status, 404);
    assert.equal((await call(a, "/runs", { agent_id: agent.id })).status, 503);
    assert.deepEqual(await (await call(a, "/runs")).json(), []);
  } finally {
    await db.query("DELETE FROM forge_users WHERE digest IN ($1,$2)", [
      hash(a),
      hash(b),
    ]);
  }
});
