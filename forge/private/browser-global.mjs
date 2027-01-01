import { chromium } from "playwright";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import fs from "node:fs";
const base = process.env.SITE_ORIGIN;
if (
  !/^http:\/\/127\.0\.0\.1:\d+$/.test(base) ||
  new URL(process.env.DATABASE_URL).hostname !== "127.0.0.1"
)
  throw Error("Use an isolated local database and server");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const symbol = "T" + crypto.randomUUID().slice(0, 7).toUpperCase();
try {
  const sessions = await Promise.all(
    [390, 768, 1366].map(async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 860 } });
      await page.goto(base + "/app/staking");
      await page.locator(".tn .df-panel").first().waitFor({ timeout: 45000 });
      const endpoint = base + "/api/v1/global";
      const read = async () => (await page.request.get(endpoint)).json();
      const { wallet, account } = await read();
      assert.equal(+wallet.cash, 50000000000);
      assert.equal(+wallet.available, 10000);
      const post = async (data, key = crypto.randomUUID(), ok = true) => {
        const response = await page.request.post(endpoint, {
          headers: { origin: base, "Idempotency-Key": key },
          data: { account, ...data },
        });
        assert.equal(response.ok(), ok, await response.text());
      };
      return { read, post, page, account };
    }),
  );
  assert.equal(new Set(sessions.map((s) => s.account)).size, 3);
  const [c, b, a] = sessions;
  for (const [i, s] of [a, b, c].entries()) {
    const key = crypto.randomUUID();
    const stake = { action: "stake", amount: [100, 300, 600][i] };
    await Promise.all([s.post(stake, key), s.post(stake, key)]);
    assert.equal(+(await s.read()).wallet.stake, stake.amount);
  }
  const p = a.page;
  p.on("response", (r) => {
    if (r.url().includes("research/public"))
      console.log("research", r.status());
  });
  for (const [idea, one, two, expected] of [
    [
      "Booking calendar",
      ["Ada", "2027-01-02T10:00", "60"],
      ["John", "2027-01-02T10:30", "30"],
      "Time already booked",
    ],
    ["Crypto dashboard", ["SOL", "100", "4"], ["SOL", "125", "4"], "25.00%"],
    ["Inventory", ["Box", "6"], ["Box", "-3"], "Low stock"],
  ]) {
    await p.goto(base + "/app/forge/create?draft=" + crypto.randomUUID());
    await p.locator("#public-brief textarea").fill(idea);
    await p.locator("#public-brief button[type=submit]").click();
    const f = p.frameLocator('iframe[title="Isolated web application"]');
    await f.getByText("Logic check passed", { exact: false }).waitFor();
    if (idea === "Inventory") {
      const goal = p.locator('.desk form input[maxlength="2500"]');
      await goal.fill("Low stock below 4");
      await goal.press("Enter");
      await f
        .getByText("low stock below 4", { exact: false })
        .first()
        .waitFor();
    }
    for (const vals of [one, two]) {
      for (const [i, v] of vals.entries())
        await f.locator("input").nth(i).fill(v);
      await f.locator("form button").click();
    }
    assert.ok((await f.locator("body").innerText()).includes(expected));
    const d = p.waitForEvent("download");
    await p.locator(".desk .heading button").last().click();
    const files = unzipSync(fs.readFileSync(await (await d).path()));
    console.log(idea, expected, Object.keys(files));
    assert.ok(files["app.js"] && files["index.html"] && files["style.css"]);
  }
  await p.locator(".handoff a").click();
  await p.waitForURL(/launchpad/);
  assert.equal(await p.locator(".tn input").first().inputValue(), "Inventory");
  await a.post({ action: "launch", name: "Inventory", symbol });
  await c.page.waitForFunction(
    (sym) => document.body.innerText.includes(sym),
    symbol,
  );
  const token = async (s) =>
    (await s.read()).markets.find((t) => t.symbol === symbol);
  assert.equal(+(await token(a)).reserved, 100000000000);
  await b.post({ action: "buy", symbol, amount: 100000000 });
  assert.ok(+(await token(b)).balance > 0);
  await a.post({ action: "unstake", amount: 100 });
  assert.equal(+(await token(a)).pending, 10000000000);
  await a.post({ action: "claim", symbol });
  await a.post({ action: "claim", symbol }, crypto.randomUUID(), false);
  await b.post({ action: "all" });
  await c.post({ action: "all" });
  assert.equal(+(await token(c)).reserved, 0);
  console.log(
    "Three sessions, SSE, stake replay, GENESIS, trade, historical rewards, claims passed",
    symbol,
  );
} finally {
  await browser.close();
}
