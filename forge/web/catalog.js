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
    "Define your mission",
    "Choose a template and describe the question you need answered. Pick a brief, checklist or report.",
  ],
  [
    "Configure your agent",
    "Select a specialty, set a target and save your draft locally or to your private account.",
  ],
  [
    "Connect tools",
    "Authorize a read of one public GitHub repository, code change or Solana address.",
  ],
  [
    "Execute",
    "Sign in and confirm the target. A fixed check reads public evidence. Generate a separate draft on the server or with local OpenHands.",
  ],
  [
    "Monitor",
    "Follow events in Runs, cancel active checks or reopen an earlier report.",
  ],
  [
    "Review results",
    "Inspect original sources, download the report or preview a redacted link before sharing.",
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
    "QuickJS",
    "Evaluate isolated JavaScript",
    "Run standalone JavaScript in the editor. Remote project commands are blocked.",
  ],
  [
    "Solana",
    "Read public RPC data",
    "Provide a public address only. Finalized Mainnet snapshot. No signing.",
  ],
  [
    "Local Canvas",
    "Open upstream tools locally",
    "Run npm run dev in the fork. Open localhost on port 8000 after setup.",
  ],
  [
    "OpenHands",
    "Send mission context",
    "Use the local OpenHands companion from the editor.",
  ],
  [
    "Scheduler",
    "Start recurring jobs",
    "Sign in and choose daily checks in Automations. Free hosting can delay runs.",
  ],
];
tools.push(
  [
    "PostgreSQL",
    "Private accounts, versions and reports",
    "Sign in to save remotely. Guest drafts use this browser.",
  ],
  [
    "Qwen",
    "Optional local AI model",
    "Install the OpenHands companion with Ollama and Qwen 2.5 3B. Hosted drafts use SmolLM2 instead.",
  ],
);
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
  [
    "How do I run a mission?",
    "Choose a public target, allow the read, sign in and review the check. Open Runs to see the result.",
  ],
  [
    "Which AI models can I use?",
    "Signed-in users can generate short drafts with hosted SmolLM2 135M. Local generation uses OpenHands with Qwen 2.5 3B via Ollama. Hosted evidence checks do not call a model.",
  ],
  [
    "Can I automate a check?",
    "Save your private agent, then choose a daily time and time zone in Automations. Checks can start late while the service sleeps.",
  ],
  [
    "Do I need a wallet?",
    "No. Phantom is optional and read-only. You can draft, sign in and run public checks without connecting it.",
  ],
  [
    "What are the current limits?",
    "Public checks use fixed rules. Remote writes, arbitrary websites and repository test execution are unavailable. QuickJS runs standalone JavaScript in the browser or a disposable server process.",
  ],
];
