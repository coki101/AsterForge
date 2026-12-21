// Local integration only. Never change the tracked config or follow a purchase link.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { start } from "./private/service.mjs";
import { links } from "./web/config.ts";

const origin = "http://127.0.0.1:4411";
assert.equal(new URL(process.env.DATABASE_URL).hostname, "127.0.0.1");
assert.equal(process.env.SITE_ORIGIN, origin);
assert.equal(process.env.VITE_API_ORIGIN, "http://127.0.0.1:4181");
const api = await start(4181);
let vite, browser;
try {
  vite = await createServer({
    root: "forge/web",
    server: { host: "127.0.0.1", port: 4411, strictPort: true, hmr: false },
  });
  await vite.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROME });
  for (const mint of [
    "",
    "invalid",
    "So11111111111111111111111111111111111111112",
  ]) {
    links.mint = mint;
    const page = await browser.newPage({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const requests = [];
    page.on("request", (r) => requests.push(r.url()));
    await page.goto(origin);
    await page.waitForSelector("#phantom");
    // Same application modules, temporary test configuration, live API and RPC.
    if (mint)
      await page.evaluate(async (address) => {
        const { links } = await import("/config.ts");
        const { wallet } = await import("/remote.js");
        links.mint = address;
        wallet();
      }, mint);
    if (!mint || mint === "invalid") {
      if (mint) await page.getByText(/Mint unverified/).waitFor();
      assert.equal(await page.locator("#mint a").count(), 0);
    } else {
      const buy = page.getByText("BUY-IN", { exact: true });
      await buy.waitFor();
      assert.equal(
        await buy.getAttribute("href"),
        "https://pump.fun/coin/" + mint,
      );
      await page.getByText("Copy CA", { exact: true }).click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        mint,
      );
      assert(requests.includes(process.env.VITE_API_ORIGIN + "/mint"));
    }
    assert(!requests.some((r) => r.startsWith("https://pump.fun/")));
    console.log(
      !mint
        ? "Absent OK"
        : mint === "invalid"
          ? "Invalid OK"
          : "Finalized Mainnet mint, exact clipboard and BUY-IN link OK",
    );
    await page.close();
  }
} finally {
  await browser?.close();
  await vite?.close();
  await api.close();
}
