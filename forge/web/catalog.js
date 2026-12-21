export const missions = [
  [
    "Research a project",
    0,
    "Project URL",
    "Identify the maintainers, latest release and open questions. Cite dated sources.",
    "Report",
  ],
  [
    "Review a code change",
    1,
    "Public pull request URL",
    "Review the diff for regressions. List affected files and targeted tests.",
    "Checklist",
  ],
  [
    "Check a Solana mint",
    2,
    "Public mint address",
    "Report supply, decimals and authorities with slot and source.",
    "Report",
  ],
  [
    "Verify an announcement",
    0,
    "Announcement and repository URLs",
    "Compare each claim with tags and commits. Separate confirmed and missing evidence.",
    "Brief",
  ],
  [
    "Run a test suite",
    1,
    "Repository URL and revision",
    "Inspect the test instructions. Run the suite in isolation and report failures and exit status.",
    "Checklist",
  ],
  [
    "Trace a public address",
    2,
    "Public address and time range",
    "List transfers in time order with signatures and timestamps. Do not infer identity.",
    "Brief",
  ],
];
export const steps = [
  [
    "Mission",
    "Describe the question, supply public inputs and choose the output format.",
  ],
  ["Plan", "Break the request into checks with a clear stopping condition."],
  ["Tools", "Review requested access before any tool can run."],
  ["Run", "An isolated worker would carry out the plan within your limits."],
  [
    "Verify",
    "Check findings against the original links, commits or transaction signatures.",
  ],
  [
    "Report",
    "Separate evidence from conclusions and flag anything still uncertain.",
  ],
];
export const tools = [
  [
    "JSON",
    "Download a mission file",
    "Choose Export JSON in the editor. The file contains your mission, role and format.",
  ],
  [
    "Storage",
    "Read and write local drafts",
    "Use Save draft. Allow site storage in your browser.",
  ],
  [
    "GitHub",
    "Read public repositories",
    "Add a public repository URL. No account is connected.",
  ],
  [
    "Web",
    "Read public pages",
    "Include source URLs in the mission. Web access requires a worker.",
  ],
  [
    "Tests",
    "Execute isolated commands",
    "Run standalone JavaScript in the editor. Remote project commands are blocked.",
  ],
  [
    "Solana",
    "Read public RPC data",
    "Provide a public address only. Finalized Mainnet snapshot. No signing.",
  ],
  [
    "Canvas",
    "Open upstream tools locally",
    "Run npm run dev in the fork. Open localhost on port 8000 after setup.",
  ],
  [
    "Model",
    "Send mission context",
    "Use the local OpenHands companion from the editor.",
  ],
  [
    "Scheduler",
    "Start recurring jobs",
    "Sign in and choose daily checks in Automations. Free hosting can delay runs.",
  ],
];
export const faq = [
  [
    "How do I create an agent?",
    "Pick a template, replace its input prompts and choose Save draft. Use Agents to reopen it.",
  ],
  [
    "What can an agent access?",
    "Allow a public GitHub or Mainnet read to run a fixed check. Remote writes and project test execution are disabled.",
  ],
  [
    "Does drafting cost anything?",
    "Editing a local draft makes no model calls. No billing service is connected.",
  ],
  [
    "Are my drafts private?",
    "Guest drafts stay in this browser. Signed-in saves create private server versions. Deleting your account removes them. Never put secrets in drafts.",
  ],
  [
    "Can I cancel a run?",
    "Open Runs and choose Cancel while a check is active. Completed checks remain in your history.",
  ],
];
