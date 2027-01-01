function loaderFor(path: string) {
  const ext = path.split(".").pop();
  switch (ext) {
    case "js":
    case "jsx":
    case "ts":
    case "tsx":
    case "json":
    case "css":
      return ext;
    case "cjs":
    case "mjs":
      return "js";
    default:
      throw Error("Unsupported file: " + path);
  }
}
type Files = Record<string, string>;
export function web(files: Files) {
  const local = (url: string) => url.replace(/^\.?\//, "").split(/[?#]/)[0];
  return (files["index.html"] || "")
    .replace(
      /<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
      (tag, a, url, b) =>
        Object.hasOwn(files, local(url))
          ? "<script " +
            a +
            b +
            ">" +
            files[local(url)].replace(/<\/script/gi, "<\\/script") +
            "</script>"
          : tag,
    )
    .replace(/<link\b[^>]*?href=["']([^"']+)["'][^>]*>/gi, (tag, url) =>
      local(url).endsWith(".css") && Object.hasOwn(files, local(url))
        ? "<style>" + files[local(url)] + "</style>"
        : tag,
    );
}
export async function compile(
  es: typeof import("esbuild-wasm"),
  files: Files,
  entry: string,
) {
  const build = await es.build({
    entryPoints: [entry],
    write: false,
    bundle: true,
    format: "iife",
    platform: "browser",
    outfile: "app.js",
    target: "es2022",
    plugins: [
      {
        name: "project",
        setup(build) {
          build.onResolve({ filter: /.*/ }, ({ path, importer, kind }) => {
            if (
              kind !== "entry-point" &&
              !path.startsWith(".") &&
              !path.startsWith("/")
            )
              throw Error(
                "Only local imports are bundled. Vendor the dependency: " +
                  path,
              );
            const folder = importer.split("/").slice(0, -1).join("/");
            const p = new URL(
              path,
              "https://project.invalid/" + (folder ? folder + "/" : ""),
            ).pathname.slice(1);
            const resolved = [
              p,
              ...[".ts", ".js", ".tsx", ".jsx", ".json", ".css"].flatMap(
                (x) => [p + x, p + "/index" + x],
              ),
            ].find((k) => Object.hasOwn(files, k));
            if (!resolved) throw Error("Missing local file " + path);
            return { path: resolved, namespace: "studio" };
          });
          build.onLoad({ filter: /.*/, namespace: "studio" }, ({ path }) => ({
            contents: files[path],
            loader: loaderFor(path),
          }));
        },
      },
    ],
  });
  const js = build.outputFiles.find((f) => f.path.endsWith(".js"))?.text;
  if (!js) throw Error("No JavaScript output");
  const css = build.outputFiles.find((f) => f.path.endsWith(".css"))?.text;
  const html = (files["index.html"] || '<main id="root"></main>').replace(
    /<script\b[^>]*\bsrc=["'][^"']+["'][^>]*>\s*<\/script>/gi,
    "",
  );
  return web({
    ...files,
    "index.html":
      html +
      (css ? "<style>" + css + "</style>" : "") +
      "<script>" +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  });
}
