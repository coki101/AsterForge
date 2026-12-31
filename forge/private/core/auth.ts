import { randomBytes, randomUUID, verify, createHmac } from "node:crypto";
import bs58 from "bs58";
import { z } from "zod";
import { emit, one, fail, env, type DB } from "./db.ts";
export const id = z.string().uuid();
export const address = z
  .string()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
  .refine((a) => bs58.decode(a).length === 32);
function digest(token: string) {
  if ((env.SESSION_SECRET?.length || 0) < 32)
    fail(503, "Session configuration missing");
  return createHmac("sha256", env.SESSION_SECRET!).update(token).digest("hex");
}
export async function challenge(c: DB, origin: string, input: unknown) {
  const wallet = address.parse(input),
    nonce = randomBytes(24).toString("hex"),
    key = randomUUID();
  const expires = new Date(Date.now() + 300000);
  const issuedAt = new Date().toISOString();
  const statement = "Sign in to AsterForge. No transaction or transfer.";
  const chainId = "solana:testnet";
  const message = [
    new URL(origin).host + " wants you to sign in with your Solana account:",
    wallet,
    "",
    statement,
    "",
    "URI: " + origin,
    "Version: 1",
    "Chain ID: " + chainId,
    "Nonce: " + nonce,
    "Issued At: " + issuedAt,
    "Expiration Time: " + expires.toISOString(),
  ].join("\n");
  await c.query("insert into challenges values($1,$2,$3,$4,$5)", [
    key,
    wallet,
    origin,
    message,
    expires,
  ]);
  return {
    id: key,
    message,
    input: {
      domain: new URL(origin).host,
      address: wallet,
      statement,
      uri: origin,
      version: "1",
      chainId,
      nonce,
      issuedAt,
      expirationTime: expires.toISOString(),
    },
  };
}
export const cookieName =
  env.NODE_ENV === "production" ? "__Host-aster" : "aster";
export const cookie = (value = "") =>
  cookieName +
  "=" +
  value +
  "; Path=/; HttpOnly; SameSite=" +
  (env.CROSS_SITE_COOKIE === "true"
    ? "None; Secure"
    : "Lax" + (env.NODE_ENV === "production" ? "; Secure" : "")) +
  "; Max-Age=" +
  (value ? 604800 : 0);
export async function login(
  c: DB,
  origin: string,
  input: unknown,
  device: string,
  previous: string,
) {
  const b = z
    .object({ id, signature: z.string().regex(/^[A-Za-z0-9+/]{86}==$/) })
    .parse(input);
  const ch = await one(
    c,
    "delete from challenges where id=$1 and origin=$2 and expires>now() returning *",
    [b.id, origin],
    401,
  );
  const key = Buffer.concat([
    Buffer.from("302a300506032b6570032100", "hex"),
    bs58.decode(ch.wallet),
  ]);
  if (
    !verify(
      null,
      Buffer.from(ch.message),
      { key, format: "der", type: "spki" },
      Buffer.from(b.signature, "base64"),
    )
  )
    fail(401, "Signature rejected");
  const user = await one(
    c,
    "insert into users(wallet) values($1) on conflict(wallet) do update set active=now() returning *, (xmax=0) as fresh",
    [ch.wallet],
  );
  const token = randomBytes(32).toString("hex");
  if (previous)
    await c.query("delete from sessions where digest=$1", [digest(previous)]);
  const deviceRow = await one(
    c,
    "insert into sessions(owner,digest,device,expires) values($1,$2,$3,now()+interval '7 days') returning id",
    [user.id, digest(token), device.slice(0, 160)],
  );
  if (user.fresh) await emit(c, user.id, "user.created", {});
  await emit(c, user.id, "wallet.connected", {});
  return { user: { ...user, device: deviceRow.id }, token };
}
export async function session(c: DB, token: string) {
  if (!token) fail(401, "Sign in required");
  return one(
    c,
    "select u.*,s.id as device from sessions s join users u on u.id=s.owner where s.digest=$1 and expires>now()",
    [digest(token)],
    401,
  );
}
export function requireRole(user: { roles: string[] }, ...roles: string[]) {
  if (!user.roles.some((r) => roles.includes(r) || r === "Administrator"))
    fail(403, "Permission denied");
}
