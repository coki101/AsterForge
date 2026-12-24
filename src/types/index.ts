export interface Agent {
  id: string;
  name: string;
  type: 'openhands' | 'claude' | 'codex' | 'gemini' | 'pi' | 'opencode';
  status: 'active' | 'idle' | 'error' | 'offline';
  model: string;
  backend: string;
  lastActive: string;
  avatar?: string;
}

export interface Conversation {
  id: string;
  title: string;
  agent: Agent;
  messages: Message[];
  status: 'active' | 'completed' | 'paused';
  createdAt: string;
  updatedAt: string;
  workspace: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  actions?: MessageAction[];
}

export interface MessageAction {
  type: 'run_command' | 'edit_file' | 'create_file' | 'browse' | 'think';
  label: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
}

export interface Automation {
  id: string;
  name: string;
  description: string;
  trigger: 'schedule' | 'webhook' | 'event';
  schedule?: string;
  agent: Agent;
  status: 'active' | 'paused' | 'error';
  lastRun?: string;
  nextRun?: string;
  runs: number;
  successRate: number;
}

export interface Backend {
  id: string;
  name: string;
  type: 'local' | 'docker' | 'vm' | 'cloud';
  url: string;
  status: 'connected' | 'disconnected' | 'error';
  agents: number;
  lastHealthCheck: string;
}

export interface LLMProfile {
  id: string;
  name: string;
  provider: string;
  model: string;
  isDefault: boolean;
}

export interface DashboardStats {
  totalConversations: number;
  activeAgents: number;
  automationsRun: number;
  successRate: number;
  conversationsHistory: { date: string; count: number }[];
  agentUsage: { name: string; value: number; color: string }[];
}
