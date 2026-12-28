import { readFile, readdir, writeFile } from "node:fs/promises";
import { pool } from "./db.ts";
import { createHash } from "node:crypto";
const root = new URL("../", import.meta.url);
if (process.argv[2] === "generate") {
  const name = process.argv[3] || "";
  if (!/^[a-z][a-z0-9-]+$/.test(name)) throw Error("Provide migration name");
  const n =
    Math.max(
      ...(await readdir(root))
        .filter((f) => /^\d+.*\.sql$/.test(f))
        .map((f) => parseInt(f)),
    ) + 1;
  await writeFile(
    new URL(String(n).padStart(3, "0") + "-" + name + ".sql", root),
    "SET LOCAL search_path=aster;\n",
    { flag: "wx" },
  );
} else {
  const db = pool(true),
    c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("select pg_advisory_xact_lock(834001)");
    await c.query(
      "create schema if not exists aster; create table if not exists aster.migrations(name text primary key, digest text not null)",
    );
    for (const file of (await readdir(root))
      .filter((f) => /^\d+.*\.sql$/.test(f) && parseInt(f) >= 4)
      .sort()) {
      const sql = await readFile(new URL(file, root), "utf8"),
        digest = createHash("sha256").update(sql).digest("hex");
      const [prior] = (
        await c.query("select digest from aster.migrations where name=$1", [
          file,
        ])
      ).rows;
      if (prior && prior.digest !== digest)
        throw Error("Migration changed: " + file);
      if (!prior) {
        await c.query(sql);
        await c.query("insert into aster.migrations values($1,$2)", [
          file,
          digest,
        ]);
      }
    }
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
    await db.end();
  }
}
