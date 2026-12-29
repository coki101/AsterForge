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
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(25000);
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
    if (path === "security")
      await page.getByText("Private agent tools", { exact: true }).click();
    await page.getByText("Sign out", { exact: true }).waitFor();
    if (path === "security")
      await page.getByText("Know the risks before you trade.").waitFor();
    else if (path !== "settings")
      await page.getByLabel("Operation", { exact: true }).waitFor();
  }
  await page.goto(base + "/app/studio");
  await page
    .getByRole("button", { name: "Import GitHub", exact: true })
    .click();
  await page.getByPlaceholder("owner/repository").waitFor();
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  await button("Files").click();
  await page.locator('.dev input[type=file]:not([accept=".bin"])').setInputFiles([
    {
      name: "main.ts",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "import {answer} from './math';document.body.textContent=String(answer)",
      ),
    },
    {
      name: "math.ts",
      mimeType: "text/plain",
      buffer: Buffer.from("export const answer:number=42"),
    },
  ]);
  page.on("dialog", (dialog) =>
    dialog.type() === "prompt" ? dialog.accept("main.ts") : dialog.accept(),
  );
  await page.getByText("Approve all (2)").click();
  await page.locator(".monaco-editor").first().waitFor();
  if (process.env.V86_CHECK) {
    await button("Terminal").click();
    if (process.env.V86_IMAGES) {
      await page.getByText("Offline boot", { exact: true }).click();
      await page
        .getByLabel("Verified boot images")
        .setInputFiles(
          ["seabios.bin", "vgabios.bin", "buildroot-bzimage68.bin"].map(
            (n) => process.env.V86_IMAGES + "/" + n,
          ),
        );
    } else await button("Start Linux").click();
    const command = page.getByLabel("Linux command");
    try {
      await command.fill("uname -s; echo $((6*7)); mount", { timeout: 90000 });
      await command.press("Enter");
      await page.waitForFunction(() =>
        document
          .querySelector('[aria-label="Linux output"]')
          ?.value.includes("Linux\n42"),
      );
    } finally {
      console.log(
        (await page.getByLabel("Linux output").inputValue()).slice(-800),
        await page.getByText(/Temporary browser VM/).innerText(),
      );
    }
    await button("Suspend").click();
    await button("Resume Linux").click();
    await button("Suspend").waitFor();
    await button("Power off").click();
  }
  await button("Deploy").click();
  await button("Build local JS / TS").click();
  await page
    .frameLocator('iframe[title="Isolated web application"]')
    .getByText("42", { exact: true })
    .waitFor();
  await button("Deploy").click();
  await button("Publish v2").click();
  const link = await page.getByText(/Open published v2/).getAttribute("href");
  const live = await page.context().newPage();
  await live.goto(base + link);
  const frame = live.frameLocator("iframe").locator("body");
  await frame.waitFor();
  await live.frameLocator("iframe").getByText("42", { exact: true }).waitFor();
  const value = await frame.evaluate(async () => {
    await window.asterDB.put("saved", 13);
    return window.asterDB.get("saved");
  });
  if (value !== 13) throw Error("Browser persistence failed");
  await live.close();
  await button("Unpublish").click();
  await page.getByText(/Open published v2/).waitFor({ state: "detached" });
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
