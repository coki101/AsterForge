// Render the original vector emblem with extruded geometry, without external assets.
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdir } from "node:fs/promises";
const vite = await createServer({
  root: "forge/web",
  server: { host: "127.0.0.1", port: 4493, strictPort: true, hmr: false },
});
await vite.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    bypassCSP: true,
    viewport: { width: 4096, height: 4096 },
    reducedMotion: "reduce",
  });

  await page.goto("http://127.0.0.1:4493/");
  await page.waitForSelector(".brand");
  await page.evaluate(async () => {
    const { renderModels } = await import("/models.js");
    const { SVGLoader } =
      await import("/node_modules/three/examples/jsm/loaders/SVGLoader.js");
    const loader = new SVGLoader();
    const shapes = loader
      .parse(document.querySelector(".brand svg").outerHTML)
      .paths.flatMap((p) => SVGLoader.createShapes(p));
    document.head.replaceChildren();
    document.body.replaceChildren();
    const style = document.createElement("style");
    style.textContent = "body{margin:0}canvas{display:block}";
    document.head.append(style);
    renderModels([document.body], 4096, shapes);
  });
  await mkdir("identity", { recursive: true });
  await page
    .locator("canvas")
    .screenshot({
      path: "identity/asterforge-3d-4096.png",
      omitBackground: true,
    });
} finally {
  await browser.close();
  await vite.close();
}
