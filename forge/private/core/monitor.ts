import type { Pool } from "pg";
import { tx, one, emit, type DB, fail } from "./db.ts";
import { models } from "./models.ts";
import { append } from "./domain.ts";
import { market } from "./engines.ts";
export const units = (amount: string) => {
  const [whole, fraction = ""] = amount.split(".");
  if (
    !/^\d+(\.\d+)?$/.test(amount) ||
    whole.length > 78 ||
    fraction.length > 30
  )
    fail(400, "Invalid decimal");
  return BigInt(whole + fraction.padEnd(30, "0"));
};
export async function alert(c: DB, owner: string, b: any) {
  const settings = models.price_alerts.parse({ ...b, network: "mainnet-beta" });
  if (!units(settings.threshold)) fail();
  await one(c, "select id from users where id=$1 for update", [owner]);
  const { n } = await one(
    c,
    "select count(*) n from alerts where owner=$1 and active",
    [owner],
  );
  if (Number(n) >= 10) fail(429);
  const row = await append(c, owner, {
    kind: "price_alerts",
    key: settings.mint,
    body: settings,
  });
  return one(c, "insert into alerts(id,owner) values($1,$2) returning *", [
    row.id,
    owner,
  ]);
}
export async function monitor(db: Pool) {
  const due = (
    await db.query(`with batch as (select id from aster.alerts where active and due<=now() order by due for update skip locked limit 12)
 update aster.alerts a set due=now()+interval '1 minute' from aster.records r where a.id=r.id and a.id in(select id from batch) returning a.id,a.owner,r.body`)
  ).rows;
  const prices = new Map<string, string>();
  for (const { id, owner, body } of due) {
    try {
      const price =
        prices.get(body.mint) ?? (await market(body.mint)).snapshot.price;
      prices.set(body.mint, price);
      const hit =
        body.direction === "above"
          ? units(price) >= units(body.threshold)
          : units(price) <= units(body.threshold);
      await tx(db, async (c) => {
        const saved = await c.query(
          "update alerts set active=not $2,checked=now(),price=$3,error=null where id=$1 and active",
          [id, hit, price],
        );
        if (saved.rowCount && hit)
          await emit(c, owner, "signal.generated", { id, price, ...body });
      });
    } catch {
      await db.query(
        "update aster.alerts set error='Market unavailable',due=now()+interval '5 minutes' where id=$1",
        [id],
      );
    }
  }
}
