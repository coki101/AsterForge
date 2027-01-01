import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Pool } from "pg";
import { z } from "zod";
import { session } from "./auth.ts";
import { fail, one, type DB } from "./db.ts";

export function workerStatus() {
  if (process.env.WORKER_ENABLED !== "true") return "disabled";
  if (process.env.WORKER_MODE !== "embedded") return "external";
  return Date.now() - Number(process.env.ASTER_LAST_CYCLE || 0) < 120000
    ? "active"
    : "waiting";
}
const key = z.string().uuid();
const symbol = z.string().regex(/^[A-Z][A-Z0-9]{1,9}$/);
const input = z
  .object({
    action: z.enum([
      "stake",
      "unstake",
      "claim",
      "all",
      "buy",
      "sell",
      "launch",
      "enable",
      "disable",
    ]),
    symbol: symbol.optional(),
    name: z.string().trim().min(2).max(32).optional(),
    amount: z.number().int().positive().max(1e12).default(1),
    account: z.string(),
  })
  .strict();
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export async function account(
  c: DB,
  req: IncomingMessage,
  res: ServerResponse,
  token: string,
  create: boolean,
) {
  if (token) return "user:" + (await session(c, token)).id;
  let guest = req.headers.cookie?.match(
    /(?:^|;\s*)__Host-tn=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  if (!guest) {
    if (!create) fail(401, "Refresh your account");
    guest = randomBytes(32).toString("hex");
    res.setHeader(
      "Set-Cookie",
      "__Host-tn=" +
        guest +
        "; Secure; HttpOnly; Path=/; SameSite=Strict; Max-Age=31536000",
    );
  }
  return "guest:" + hash(guest);
}
export async function apply(
  c: DB,
  owner: string,
  command: unknown,
  body: unknown,
) {
  const k = key.parse(command),
    v = input.parse(body);
  if (v.account !== hash(owner)) fail(403, "Account changed");
  if (v.action === "all") {
    await c.query("select pg_advisory_xact_lock(834023)");
    if (
      (
        await c.query("select 1 from tn_events where owner=$1 and command=$2", [
          owner,
          k,
        ])
      ).rowCount
    )
      return;
    const { rows } = await c.query(
      "select t.symbol from tn_tokens t left join tn_positions p on t.symbol=p.symbol and p.owner=$1 where tn_reward($1,t)>coalesce(p.claimed,0) order by t.id limit 101",
      [owner],
    );

    if (!rows.length) fail(422, "No pending rewards");
    for (const [i, t] of rows.slice(0, 100).entries())
      await c.query(
        "select tn_apply($1,coalesce($2::uuid,gen_random_uuid()),'claim',$3,1,null)",
        [owner, i ? null : k, t.symbol],
      );
    return { more: rows.length > 100 };
  }
  if (!["stake", "unstake"].includes(v.action) && !v.symbol) fail();
  if (v.action === "launch" && !v.name) fail();
  await c.query("select tn_apply($1,$2,$3,$4,$5,$6)", [
    owner,
    k,
    v.action,
    v.symbol,
    v.amount,
    v.name,
  ]);
}
const columns = "id,action,symbol,quantity,usd,price,fee,agent,created";
export async function snapshot(
  c: DB,
  owner: string,
  q: URLSearchParams,
  onGuestCreated: () => void,
) {
  const insert = await c.query(
    "insert into tn_accounts(owner) values($1) on conflict do nothing",
    [owner],
  );
  if (insert.rowCount && owner.startsWith("guest:")) onGuestCreated();
  const wallet = await one(
    c,
    "select cash,available,a.stake,t.stake as total,revision from tn_accounts a cross join tn_total t where owner=$1",
    [owner],
  );
  const offset = z.coerce.number().int().min(0).max(1000000);
  const page = offset.parse(q.get("page")),
    history = offset.parse(q.get("history"));
  const markets = (
    await c.query(
      `select t.id,t.symbol,name,contract,t.usd,t.units,reserved,signal,due,
 p.units as balance,p.cost,p.realized,p.auto,tn_reward($1,t)-coalesce(p.claimed,0) as pending
 from tn_tokens t left join tn_positions p on p.symbol=t.symbol and p.owner=$1 order by t.id desc limit 30 offset $2`,
      [owner, page * 30],
    )
  ).rows;
  const tape = markets.some((t) => t.symbol === q.get("symbol"))
    ? symbol.parse(q.get("symbol"))
    : markets[0]?.symbol;
  const trades = (
    await c.query(
      "select " +
        columns +
        " from tn_events where symbol=$1 and price is not null order by id desc limit 1000",
      [tape],
    )
  ).rows.reverse();
  const events = (
    await c.query(
      "select " +
        columns +
        " from tn_events where price is not null or action='launch' order by id desc limit 25 offset $1",
      [history * 25],
    )
  ).rows;
  const mine = (
    await c.query(
      "select " +
        columns +
        " from tn_events where owner=$1 order by id desc limit 25 offset $2",
      [owner, history * 25],
    )
  ).rows;
  return {
    worker: workerStatus(),
    wallet,
    account: hash(owner),
    guest: owner.startsWith("guest:"),
    markets,
    tape,
    trades,
    events,
    mine,
  };
}
// A single cursor probe per process, independent of subscriber count. Never send private payloads.
export function stream(db: Pool, res: ServerResponse) {
  if (clients.size >= 200) fail(429);
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
    "X-Accel-Buffering": "no",
  });
  res.write("retry: 3000\ndata: connect\n\n");
  clients.add(res);
  res.on("close", () => clients.delete(res));
  if (timer) return;
  let busy = false,
    previous = "",
    last = 0;
  timer = setInterval(async () => {
    if (!clients.size) {
      clearInterval(timer);
      timer = undefined;
      return;
    }
    if (busy) return;
    busy = true;
    try {
      const { revision } = (
        await db.query("select revision from aster.tn_total")
      ).rows[0];
      if (previous === revision && Date.now() - last < 20000) return;
      for (const client of clients)
        if (
          !client.write(
            previous === revision
              ? ": ping\n\n"
              : "id: " + revision + "\ndata: " + revision + "\n\n",
          )
        )
          client.end();
      previous = revision;
      last = Date.now();
    } catch {
      for (const client of clients) client.end();
    } finally {
      busy = false;
    }
  }, 2000);
  timer.unref();
}
const clients = new Set<ServerResponse>();
let timer: ReturnType<typeof setInterval> | undefined;
