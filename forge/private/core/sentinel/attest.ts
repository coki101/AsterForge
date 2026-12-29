import { createHash } from "node:crypto";
import { external } from "./sources.ts";
import { fail } from "../db.ts";
import { web, compile } from "../../../../src/asterforge/development/build.ts";

const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export function matches(files: Record<string, string>, tree: any) {
  if (!tree || tree.truncated !== false || !Array.isArray(tree.tree))
    return null;
  const blobs = new Map(
    tree.tree
      .filter(
        (v: any) => v.type === "blob" && ["100644", "100755"].includes(v.mode),
      )
      .map((v: any) => [v.path, v.sha]),
  );
  const names = Object.keys(files);
  return (
    names.length > 0 &&
    names.every(
      (k) =>
        blobs.get(k) ===
        createHash("sha1")
          .update("blob " + Buffer.byteLength(files[k]) + "\0")
          .update(files[k])
          .digest("hex"),
    )
  );
}
let compiling = false;
export async function attest(x: any, origin: string, repo: string, input: any) {
  const commit = String(input.commit || "").toLowerCase(),
    entry = String(input.entry || "");
  const slug = repo.replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "");
  if (
    commit &&
    (!/^[a-f0-9]{40}$/.test(commit) ||
      !/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(slug) ||
      [".", ".."].includes(slug.split("/")[1]))
  )
    fail(400, "Expected repository and full commit SHA");
  if (entry && (!Object.hasOwn(x.files, entry) || !/\.[jt]sx?$/.test(entry)))
    fail(400, "Unknown build entry");
  const liveHtml = x.site
    ? await fetch(origin + "/api/v1/sites/" + x.site, {
        signal: AbortSignal.timeout(5500),
        redirect: "error",
      })
        .then(async (r) => (r.ok ? (await r.json()).html : null))
        .catch(() => null)
    : null;
  const live = typeof liveHtml === "string" && liveHtml === x.html;
  let rebuilt: string | null = null;
  if (live && x.published === x.revision) {
    if (!entry) rebuilt = web(x.files);
    else if (
      !compiling &&
      Buffer.byteLength(JSON.stringify(x.files)) <= 1000000
    ) {
      compiling = true;
      try {
        rebuilt = await compile(await import("esbuild-wasm"), x.files, entry);
      } catch {
      } finally {
        compiling = false;
      }
    }
  }
  const buildConfirmed =
    rebuilt === null
      ? null
      : rebuilt === liveHtml &&
        (!x.handler || x.files["backend.js"] === x.handler);
  let inputsMatch: boolean | null = null,
    gitTree: string | null = null,
    branchHead: string | null = null;
  const branch = String(input.branch || "").trim();
  if (
    branch &&
    (!commit ||
      !/^[-a-zA-Z0-9_./]{1,120}$/.test(branch) ||
      branch
        .split("/")
        .some((v) => !v || v.startsWith(".") || v.includes("..")))
  )
    fail(400, "Enter a branch and complete commit");
  const manifest = Object.keys(x.files)
    .sort()
    .map((path) => ({
      path,
      bytes: Buffer.byteLength(x.files[path]),
      sha256: digest(x.files[path]),
    }));
  const runtime = process.version;
  const compiler = entry
    ? "esbuild-wasm " + (await import("esbuild-wasm")).version
    : "Studio HTML";
  const buildId =
    rebuilt === null
      ? null
      : digest(
          JSON.stringify([manifest, runtime, compiler, entry, digest(rebuilt)]),
        );
  if (commit) {
    const base = "https://api.github.com/repos/" + slug + "/git/";
    const [git, ref] = await Promise.all([
      external(base + "commits/" + commit).catch(() => null),
      branch
        ? external(base + "ref/heads/" + branch, {}, 15000).catch(() => null)
        : null,
    ]);
    branchHead = ref?.object?.sha ?? null;
    if (git?.sha === commit && /^[a-f0-9]{40}$/.test(git.tree?.sha)) {
      gitTree = git.tree.sha;
      const tree = await external(
        base + "trees/" + git.tree.sha + "?recursive=1",
      ).catch(() => null);
      if (tree?.sha === git.tree.sha) inputsMatch = matches(x.files, tree);
    }
  }
  return {
    live,
    repository: slug || null,
    branch: branch || null,
    branchHead,
    branchAtCommit: branchHead ? branchHead === commit : null,
    gitTree,
    manifest,
    runtime,
    compiler,
    buildId,
    deploymentId: x.site ? x.site + "@" + x.publication : null,
    hostRenderCommit: process.env.RENDER_GIT_COMMIT ?? null,
    stages: [
      ...(gitTree ? ["SOURCE_IDENTIFIED"] : []),
      ...(inputsMatch ? ["SOURCE_MATCHED"] : []),
      ...(buildId ? ["BUILD_RECORDED"] : []),
      ...(buildConfirmed ? ["ARTIFACT_MATCHED"] : []),
    ],
    status:
      inputsMatch === false ||
      buildConfirmed === false ||
      (liveHtml != null && !live)
        ? "MISMATCH"
        : inputsMatch && buildConfirmed
          ? "DEPLOYMENT_CONFIRMED"
          : gitTree || buildConfirmed || live
            ? "PARTIALLY_VERIFIED"
            : "UNVERIFIED",
    commit: commit || null,
    entry: entry || "index.html",
    inputsMatch,
    buildConfirmed,
    commitMatchesDeployment:
      inputsMatch === null || buildConfirmed === null
        ? null
        : inputsMatch && buildConfirmed,
    sha256: live ? digest(liveHtml) : null,
    rebuiltSha256: rebuilt === null ? null : digest(rebuilt),
    handlerSha256: x.handler ? digest(x.handler) : null,
    scope:
      "Studio HTML and any stored handler. The Render commit identifies the host only. Branch is current, not historical. Extra Git files excluded. No authorship, external resources or CI lineage asserted.",
  };
}
