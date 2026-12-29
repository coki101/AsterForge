import { createHash } from "node:crypto";
import { z } from "zod";
import { type DB, fail, one } from "./db.ts";
// A declarative data service. No application SQL, JS or visitor identity is accepted.
export async function siteData(c: DB, site: string, input: unknown) {
  const { key, secret, op, value } = z
    .object({
      key: z.string().regex(/^[\w.-]{1,60}$/),
      secret: z.string().uuid(),
      op: z.enum(["get", "put", "remove"]),
      value: z.unknown().optional(),
    })
    .parse(input);
  const hash = createHash("sha256")
    .update(site + secret)
    .digest("hex");
  const args = [site, hash, key];
  await one(c, "select id from development_sites where id=$1 for update", [
    site,
  ]);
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
  const encoded = JSON.stringify(value);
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
  return { value: true };
}
