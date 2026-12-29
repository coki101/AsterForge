import { createHash } from "node:crypto";
import { z } from "zod";
import { type DB, fail, one } from "./db.ts";
// Published JS runs only in the separate WASM guest. Visitors cannot submit code.
export async function siteData(c: DB, site: string, input: unknown) {
  const { key, secret, op, value } = z
    .object({
      key: z.string().regex(/^[\w.-]{1,60}$/),
      secret: z.string().uuid(),
      op: z.enum(["get", "put", "remove", "call"]),
      value: z.unknown().optional(),
    })
    .parse(input);
  const hash = createHash("sha256")
    .update(site + secret)
    .digest("hex");
  const args = [site, hash, op === "call" ? "@state" : key];
  const { handler } = await one(
    c,
    "select handler from development_sites where id=$1 for update",
    [site],
  );
  if (op === "get")
    return {
      value:
        (
          await c.query(
            "select value from development_data where site=$1 and visitor=$2 and name=$3",
            args,
          )
        ).rows[0]?.value ?? null,
    };
  if (op === "remove") {
    await c.query(
      "delete from development_data where site=$1 and visitor=$2 and name=$3",
      args,
    );
    return { value: true };
  }
  let next = value,
    reply: unknown = true;
  if (op === "call") {
    if (!handler) fail(404, "No published handler");
    const state =
      (
        await c.query(
          "select value from development_data where site=$1 and visitor=$2 and name=$3",
          args,
        )
      ).rows[0]?.value ?? null;
    const result = await (
      await import("./backend.ts")
    ).executeHandler(handler, value ?? null, state);
    if (result.state === undefined) return { value: result.response };
    next = result.state;
    reply = result.response;
  }
  const encoded = JSON.stringify(next);
  if (!encoded || Buffer.byteLength(encoded) > 15000)
    fail(413, "Maximum 15 KB per key");
  const counts = await one(
    c,
    "select count(*) total,count(*) filter(where visitor=$2) personal from development_data where site=$1 and not (visitor=$2 and name=$3)",
    args,
  );
  if (counts.total >= 256 || counts.personal >= 32)
    fail(429, "Application storage limit reached");
  await c.query(
    "insert into development_data(site,visitor,name,value) values($1,$2,$3,$4) on conflict(site,visitor,name) do update set value=excluded.value,updated=now()",
    [...args, encoded],
  );
  return { value: reply };
}
