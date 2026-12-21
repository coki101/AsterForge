import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const root = "forge/web/dist/";
const read = (p) => readFileSync(root + p, "utf8");
let html = read("index.html").replace("script-src 'self' 'wasm-unsafe-eval'; ", "");
for (const name of readdirSync(root + "assets")) {
  const path = "assets/" + name;
  const data = read(path);
  if (name.endsWith(".svg")) {
    html = html.replaceAll(
      "/" + path,
      "data:image/svg+xml;base64," + Buffer.from(data).toString("base64"),
    );
  }
}
for (const ext of ["css", "js"]) {
  const re =
    ext === "js"
      ? /<script [^>]*src="\/([^"]+)"><\/script>/
      : /<link rel="stylesheet" [^>]*href="\/([^"]+)">/;
  const source = read(html.match(re)[1]).replace(
    /\/assets\/[^"']+\.svg/g,
    (path) =>
      "data:image/svg+xml;base64," +
      Buffer.from(read(path.slice(1))).toString("base64"),
  );
  const digest = createHash("sha256").update(source).digest("base64");
  const type = ext === "js" ? "script" : "style";
  html = html
    .replace(re, () =>
      ext === "js"
        ? '<script type="module">' + source + "</script>"
        : "<style>" + source + "</style>",
    )
    .replace("connect-src", type + "-src 'sha256-" + digest + "'" + (type === "script" ? " 'wasm-unsafe-eval'" : "") + "; connect-src");
}
writeFileSync(
  "forge/web/dist/AsterForge.html",
  html + "\n<!--\n" + read("LICENSE.txt").replaceAll("--", "—") + "\n-->",
);
