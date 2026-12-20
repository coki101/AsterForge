// No URL, headers, credential or command can be supplied by a mission.
const rpc = "https://api.mainnet-beta.solana.com";
const github = "https://api.github.com/repos/";
const repository = /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i;
const change =
  /^([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})\/(pull\/[1-9]\d{0,8}|commit\/[a-f0-9]{40})$/i;
const mintOwners = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
];
export class Issue extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function targetFor(d) {
  const target = (d.target || "")
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/\/$/, "");
  if (target.split("/").some((part) => [".", ".."].includes(part)))
    throw new Issue("Invalid path");
  if (d.access.includes(4))
    throw new Issue(
      "Test execution blocked. No isolated sandbox is connected.",
      503,
    );
  if (d.role === "Solana Analyst") {
    if (!d.access.includes(5) || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(target))
      throw new Issue("Allow Solana reads and enter a public address.");
  } else if (
    !d.access.includes(2) ||
    !(d.role === "Developer" ? change : repository).test(target)
  )
    throw new Issue(
      "Allow GitHub reads and check the repository or change URL.",
    );
  return target;
}
async function request(url, signal, options = {}) {
  const response = await fetch(url, {
    ...options,
    signal,
    redirect: "error",
    headers: { "user-agent": "forge-readonly", ...options.headers },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Issue("Public source HTTP " + response.status, 502);
  }
  let size = 0;
  const chunks = [];
  for await (const part of response.body) {
    size += part.length;
    if (size > 600000) throw new Issue("Source exceeds 600 KB limit", 413);
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function collect(d, signal, notify = async () => {}) {
  const target = targetFor(d),
    sources = [];
  const read = async (url, options) => {
    await notify(
      url.startsWith(github) ? "Reading GitHub" : "Reading Solana Mainnet",
    );
    const data = await request(url, signal, options);
    sources.push({ url, at: new Date().toISOString() });
    return JSON.parse(data);
  };
  if (d.role === "Solana Analyst") {
    const query = async (method, options) => {
      const reply = await read(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params: [target, options],
        }),
      });
      if (reply.error)
        throw new Issue("RPC unavailable or invalid address", 502);
      return reply.result;
    };
    const info = await query("getAccountInfo", {
      commitment: "finalized",
      encoding: "jsonParsed",
    });
    const account = info.value;
    if (!account) throw new Issue("Account not found on Mainnet", 404);
    const mint =
      mintOwners.includes(account.owner) &&
      account.data?.parsed?.type === "mint" &&
      account.data.parsed.info.isInitialized === true;
    const { supply, decimals, mintAuthority, freezeAuthority } = mint
      ? account.data.parsed.info
      : {};
    const report = {
      network: "Solana Mainnet",
      address: target,
      slot: info.context.slot,
      owner: account.owner,
      lamports: account.lamports,
      mint,
      supply,
      decimals,
      mintAuthority,
      freezeAuthority,
      sources,
      coverage:
        "One finalized snapshot. No ownership attribution or price data.",
    };
    if (d.activity) {
      const items = await query("getSignaturesForAddress", {
        limit: 10,
        commitment: "finalized",
      });
      report.activity = items.map(({ signature, blockTime, slot }) => ({
        signature,
        blockTime,
        slot,
      }));
      report.coverage +=
        " Latest ten signatures at most, not decoded transfers.";
    }
    return report;
  }
  if (d.role === "Researcher") {
    const base = github + target;
    const metadata = await read(base);
    const commits = await read(base + "/commits?per_page=3");
    const doc = await read(base + "/readme");
    const content = Buffer.from(doc.content || "", "base64").toString("utf8");
    const branches = [...content.matchAll(/\/tree\/([\w.-]+)/g)]
      .map((x) => x[1])
      .slice(0, 40);
    return {
      repository: target,
      documentation: doc.html_url,
      defaultBranch: metadata.default_branch,
      archived: metadata.archived,
      recent: commits.map((c) => ({
        date: c.commit.committer.date,
        url: c.html_url,
      })),
      review: branches.some((b) => b !== metadata.default_branch)
        ? "README references other branches. Verify which version applies."
        : "No alternative branch reference detected in the sampled README links.",
      pending:
        "Release claims and accuracy of documentation require manual confirmation.",
      sources,
    };
  }
  const [, repo, ref] = change.exec(target);
  const url =
    github +
    repo +
    "/" +
    ref.replace("pull/", "pulls/").replace("commit/", "commits/");
  const meta = await read(url);
  const sha = meta.head?.sha || meta.sha;
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Issue("Revision unavailable");
  const patchUrl = meta.head
    ? github + repo + "/compare/" + meta.base.sha + "..." + sha
    : url;
  await notify("Checking public diff");
  const diff = await request(patchUrl, signal, {
    headers: { accept: "application/vnd.github.diff" },
  });
  if (!diff.startsWith("diff --git "))
    throw new Issue("No supported patch for this revision");
  sources.push({ url: patchUrl, at: new Date().toISOString() });
  const added = diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"));
  return {
    revision: sha,
    change: meta.html_url,
    files: (diff.match(/^diff --git /gm) || []).length,
    added: added.length,
    trailingWhitespace: added.filter((l) => /[ \t]$/.test(l)).length,
    conflictMarkers: added.filter((l) => /^\+(<<<<<<<|=======|>>>>>>>)/.test(l))
      .length,
    coverage:
      "Static checks only. Original public patch. No project code executed or written.",
    sources,
    diff,
  };
}
