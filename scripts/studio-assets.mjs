import { cpSync } from "node:fs";
const root = "node_modules/monaco-editor/";
cpSync(root + "min/vs", "build/studio-editor/vs", { recursive: true });
for (const name of ["LICENSE", "ThirdPartyNotices.txt"])
  cpSync(root + name, "build/studio-editor/" + name);
cpSync(
  "node_modules/esbuild-wasm/esbuild.wasm",
  "build/studio-editor/esbuild.wasm",
);
cpSync(
  "node_modules/esbuild-wasm/LICENSE.md",
  "build/studio-editor/esbuild-LICENSE.md",
);
cpSync(
  "node_modules/@mlc-ai/web-llm/LICENSE",
  "build/studio-editor/WebLLM-LICENSE.txt",
);
for (const asset of ["v86.wasm", "v86-fallback.wasm", "libv86.mjs"])
  cpSync("node_modules/v86/build/" + asset, "build/studio-editor/" + asset);
cpSync("node_modules/v86/LICENSE", "build/studio-editor/v86-LICENSE.txt");
