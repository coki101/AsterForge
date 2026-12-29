import { cpSync } from "node:fs";
const root = "node_modules/monaco-editor/";
cpSync(root + "min/vs", "build/studio-editor/vs", { recursive: true });
for (const name of ["LICENSE", "ThirdPartyNotices.txt"])
  cpSync(root + name, "build/studio-editor/" + name);
