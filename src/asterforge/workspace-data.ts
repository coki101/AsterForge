import { Activity, BrainCircuit, Bot, Cpu, Database } from "#/asterforge/icons";

export type AgentStatus = "Draft" | "Ready" | "Paused";
export type AgentRecord = {
  id: string;
  name: string;
  description: string;
  category: string;
  icon?: string;
  temperature?: number;
  model: string;
  tools: string[];
  objective: string;
  instructions: string;
  status: AgentStatus;
  modified: string;
  demo?: boolean;
};
export type FlowRecord = {
  id: string;
  name: string;
  description: string;
  category: string;
  status: "Draft" | "Active";
  steps: number;
  modified: string;
  demo?: boolean;
};
export type LibraryRecord = {
  id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  modified: string;
  demo?: boolean;
};
export type AgentRecordFilter = "All" | AgentStatus;
export type FlowFilter = "All" | "Draft" | "Active";

export const agentsSeed: AgentRecord[] = [
  {
    id: "AG-DEMO-001",
    name: "Research Analyst",
    description:
      "A research-oriented agent definition for gathering and structuring information.",
    category: "Research",
    model: "Model to be selected",
    tools: ["Web research"],
    objective: "Collect information and produce a structured research brief.",
    instructions:
      "Example system instructions. Replace these with the behaviour required for your agent.",
    status: "Draft",
    modified: "Example template",
    demo: true,
  },
  {
    id: "AG-DEMO-002",
    name: "Code Reviewer",
    description:
      "A review-focused definition for examining changes and surfacing potential risks.",
    category: "Development",
    model: "Model to be selected",
    tools: ["Code analysis"],
    objective:
      "Review code changes for correctness, clarity and maintainability.",
    instructions:
      "Example system instructions. No code execution is available in this phase.",
    status: "Draft",
    modified: "Example template",
    demo: true,
  },
  {
    id: "AG-DEMO-003",
    name: "Knowledge Curator",
    description:
      "A template for organising reusable knowledge and reference material.",
    category: "Knowledge",
    model: "Model to be selected",
    tools: ["Knowledge library"],
    objective: "Organise and summarise knowledge resources.",
    instructions:
      "Example system instructions. Storage and indexing are not connected.",
    status: "Draft",
    modified: "Example template",
    demo: true,
  },
];
export const flowsSeed: FlowRecord[] = [
  {
    id: "WF-DEMO-001",
    name: "Research to Brief",
    description:
      "An example sequence for research, synthesis and a final brief.",
    category: "Research",
    status: "Draft",
    steps: 4,
    modified: "Example template",
    demo: true,
  },
  {
    id: "WF-DEMO-002",
    name: "Document Intake",
    description:
      "An example intake workflow for classifying incoming documents.",
    category: "Knowledge",
    status: "Draft",
    steps: 3,
    modified: "Example template",
    demo: true,
  },
  {
    id: "WF-DEMO-003",
    name: "Code Quality Review",
    description: "An example review process with checks and a summary step.",
    category: "Development",
    status: "Draft",
    steps: 5,
    modified: "Example template",
    demo: true,
  },
];
export const librarySeed: LibraryRecord[] = [
  {
    id: "LIB-DEMO-001",
    name: "Agent system prompt guide",
    category: "Prompts",
    description:
      "Example guidance for structuring clear and maintainable agent instructions.",
    tags: ["agents", "guide"],
    modified: "Example resource",
    demo: true,
  },
  {
    id: "LIB-DEMO-002",
    name: "Research agent template",
    category: "Agent Templates",
    description:
      "A sample definition to use as a starting point for research tasks.",
    tags: ["research", "template"],
    modified: "Example resource",
    demo: true,
  },
  {
    id: "LIB-DEMO-003",
    name: "Workflow design principles",
    category: "Knowledge",
    description:
      "Example notes for breaking a complex process into observable steps.",
    tags: ["workflows", "design"],
    modified: "Example resource",
    demo: true,
  },
  {
    id: "LIB-DEMO-004",
    name: "Project brief sample",
    category: "Documents",
    description:
      "A sample project brief shown for layout and category exploration.",
    tags: ["document", "sample"],
    modified: "Example resource",
    demo: true,
  },
  {
    id: "LIB-DEMO-005",
    name: "Automation starter",
    category: "Workflow Templates",
    description:
      "A sample workflow template. It does not contain an executable workflow.",
    tags: ["automation", "template"],
    modified: "Example resource",
    demo: true,
  },
  {
    id: "LIB-DEMO-006",
    name: "Reference asset",
    category: "Files",
    description:
      "A placeholder item demonstrating file metadata before storage is connected.",
    tags: ["file", "placeholder"],
    modified: "Example resource",
    demo: true,
  },
];
export const services = [
  {
    name: "Ollama",
    kind: "Local model provider",
    detail: "Model discovery and generation endpoint",
    icon: BrainCircuit,
  },
  {
    name: "OpenHands",
    kind: "Agent execution",
    detail: "Agent Canvas and task orchestration",
    icon: Bot,
  },
  {
    name: "Database",
    kind: "Persistence",
    detail: "Workspace metadata and resources",
    icon: Database,
  },
  {
    name: "AI Runtime",
    kind: "Execution environment",
    detail: "Model and agent runtime services",
    icon: Cpu,
  },
  {
    name: "Background Services",
    kind: "Worker processes",
    detail: "Queues and scheduled operations",
    icon: Activity,
  },
];

export type AgentDemo = {
  id: string;
  name: string;
  status: "Running" | "Idle" | "Error";
  kind: string;
  last: string;
  tasks: number;
  description: string;
};
export const agentMonitor: AgentDemo[] = [
  {
    id: "AG-EX-014",
    name: "Research Assistant",
    status: "Running",
    kind: "Research",
    last: "Sample · 2 min ago",
    tasks: 3,
    description: "Illustrative monitoring record. No agent is executing.",
  },
  {
    id: "AG-EX-009",
    name: "Code Reviewer",
    status: "Idle",
    kind: "Development",
    last: "Sample · 1 hour ago",
    tasks: 0,
    description: "Illustrative monitoring record. No agent is executing.",
  },
  {
    id: "AG-EX-021",
    name: "Knowledge Curator",
    status: "Error",
    kind: "Knowledge",
    last: "Sample · yesterday",
    tasks: 1,
    description: "Illustrative error state for interface review only.",
  },
  {
    id: "AG-EX-006",
    name: "Workflow Planner",
    status: "Running",
    kind: "Automation",
    last: "Sample · 5 min ago",
    tasks: 2,
    description: "Illustrative monitoring record. No agent is executing.",
  },
];
export type TaskDemo = {
  id: string;
  name: string;
  agent: string;
  status: "Running" | "Queued" | "Failed" | "Completed";
  priority: "High" | "Normal" | "Low";
  created: string;
  duration: string;
};
export const taskMonitor: TaskDemo[] = [
  {
    id: "TK-2041",
    name: "Summarise research notes",
    agent: "Research Assistant",
    status: "Running",
    priority: "High",
    created: "Sample · 09:42",
    duration: "—",
  },
  {
    id: "TK-2039",
    name: "Review component changes",
    agent: "Code Reviewer",
    status: "Queued",
    priority: "Normal",
    created: "Sample · 09:31",
    duration: "—",
  },
  {
    id: "TK-2035",
    name: "Index knowledge sources",
    agent: "Knowledge Curator",
    status: "Failed",
    priority: "High",
    created: "Sample · 08:55",
    duration: "—",
  },
  {
    id: "TK-2028",
    name: "Map workflow requirements",
    agent: "Workflow Planner",
    status: "Completed",
    priority: "Low",
    created: "Sample · 08:12",
    duration: "—",
  },
];

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "draft";
  text: string;
  time: string;
};
export type Conversation = {
  id: string;
  title: string;
  demo: boolean;
  model?: string;
  createdAt?: string;
  updatedAt?: string;
  messages: ChatMessage[];
};
export const initialConversations: Conversation[] = [
  {
    id: "CHAT-DEMO-01",
    title: "Planning an AI workspace",
    demo: true,
    messages: [
      {
        id: "m1",
        role: "user",
        text: "What should I consider when planning an AI workspace?",
        time: "Example · 10:12",
      },
      {
        id: "m2",
        role: "assistant",
        text: "This is a demonstration transcript used to preview the message layout. Neural Chat is not connected to a model yet.",
        time: "Example · 10:12",
      },
    ],
  },
  {
    id: "CHAT-DEMO-02",
    title: "Workflow architecture notes",
    demo: true,
    messages: [
      {
        id: "m3",
        role: "user",
        text: "How might a workflow be organised?",
        time: "Example · yesterday",
      },
      {
        id: "m4",
        role: "assistant",
        text: "This example illustrates a saved transcript only. No model generated this content during this session.",
        time: "Example · yesterday",
      },
    ],
  },
];
