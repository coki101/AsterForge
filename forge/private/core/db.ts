import { Pool, type PoolClient } from "pg";
import {
  pgSchema,
  uuid,
  text,
  jsonb,
  integer,
  numeric,
} from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import { z } from "zod";
export const env = process.env;
export type DB = PoolClient;
export function pool(migration = false) {
  const u = new URL(
    (migration && env.DATABASE_DIRECT_URL) || env.DATABASE_URL!,
  );
  u.search = "";
  if (u.hostname.endsWith(".neon.tech"))
    u.hostname = u.hostname.replace("-pooler.", ".");
  const db = new Pool({
    connectionString: u.href,
    ssl: ["localhost", "127.0.0.1"].includes(u.hostname)
      ? false
      : { rejectUnauthorized: true },
    options: "-c search_path=studio",
    max: 5,
    connectionTimeoutMillis: 10000,
    statement_timeout: 10000,
  });
  db.on("error", () =>
    console.error(JSON.stringify({ error: "database_connection" })),
  );
  return db;
}
export async function tx<T>(db: Pool, fn: (c: DB) => Promise<T>) {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL search_path=aster");
    const value = await fn(c);
    await c.query("COMMIT");
    return value;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export function fail(status = 400, message = "Invalid request"): never {
  throw Object.assign(new Error(message), { status });
}
export async function one(
  c: DB,
  q: string,
  args: unknown[] = [],
  status = 404,
) {
  return (
    (await c.query(q, args)).rows[0] ??
    fail(status, status === 401 ? "Sign in required" : "Resource unavailable")
  );
}
const schema = pgSchema("aster");
export const profile = z
  .object({
    username: z.string().regex(/^[A-Za-z0-9_]{3,30}$/),
    displayName: z.string().max(80),
    bio: z.string().max(500),
    avatar: z.string().uuid().optional(),
    x: z
      .string()
      .regex(/^https:\/\/x\.com\/\w{1,15}$/)
      .optional(),
    github: z
      .string()
      .regex(/^https:\/\/github\.com\/[\w-]+$/)
      .optional(),
    public: z.boolean().default(false),
  })
  .strict();
export const users = schema.table("users", {
  id: uuid().primaryKey(),
  wallet: text().notNull(),
  roles: text().array(),
  profile: jsonb().$type<Partial<z.infer<typeof profile>>>(),
  preferences: jsonb(),
});
export const updateProfile = (c: DB, id: string, value: unknown) =>
  drizzle(c)
    .update(users)
    .set({ profile: profile.parse(value) })
    .where(eq(users.id, id))
    .returning();
export const records = schema.table("records", {
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid()
    .notNull()
    .references(() => users.id),
  project: uuid(),
  parent: uuid(),
  key: text().notNull(),
  kind: text().notNull(),
  version: integer().default(1),
  body: jsonb().notNull(),
  network: text(),
  mint: text(),
  amount: numeric({ precision: 78, scale: 0 }),
  tx: uuid(),
});
export async function emit(
  c: DB,
  owner: string,
  type: string,
  data: Record<string, unknown>,
  project?: string,
  correlation?: string,
) {
  // Serialize allocations per subscriber so committed cursors cannot skip a late commit.
  await c.query("select pg_advisory_xact_lock(hashtextextended($1,0))", [
    owner,
  ]);
  await c.query(
    "insert into events(owner,type,data,project,correlation) values($1,$2,$3,$4,coalesce($5,gen_random_uuid()))",
    [owner, type, data, project, correlation],
  );
}
