import { chromium } from "playwright";
import { generateKeyPairSync, sign } from "node:crypto";
import bs58 from "bs58";
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const key = bs58.encode(
  publicKey.export({ format: "der", type: "spki" }).subarray(-32),
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(13000);
  page.on("pageerror", (e) => console.error(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("/api/v1/"))
      console.log(r.status(), new URL(r.url()).pathname);
  });
  await page.exposeFunction("testSign", (data) =>
    Array.from(sign(null, Buffer.from(data), privateKey)),
  );
  await page.addInitScript((key) => {
    window.phantom = {
      solana: {
        isPhantom: true,
        isConnected: false,
        publicKey: null,
        on() {},
        removeListener() {},
        async connect() {
          this.publicKey = key;
          return this;
        },
        async signMessage(data) {
          return {
            signature: new Uint8Array(await window.testSign([...data])),
          };
        },
      },
    };
  }, key);
  const base = "http://127.0.0.1:8787";
  await page.goto(base);
  await page.locator("code").first().waitFor();
  await page.goto(base + "/app/prometheus");
  await page.locator(".df-wallet").click();
  await page.getByText("Signed in to Aster Core").first().waitFor();
  await page.keyboard.press("Escape");
  await page.getByText("Development Studio · JavaScript").click();
  await page.getByLabel("JavaScript source").fill("6*7");
  await page.getByText("Run in isolation").click();
  await page.getByText("42", { exact: true }).waitFor();
  for (const path of [
    "launchpad",
    "security",
    "trading",
    "mining",
    "settings",
  ]) {
    await page.goto(base + "/app/" + path);
    await page.getByText("Sign out", { exact: true }).waitFor();
    if (path !== "settings")
      await page.getByLabel("Operation", { exact: true }).waitFor();
  }
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
