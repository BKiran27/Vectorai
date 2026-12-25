export type NavSection = 'home' | 'chat' | 'crew' | 'projects' | 'memory' | 'extensions' | 'settings';
export type BottomTab = 'terminal' | 'git' | 'preview' | 'logs';
export type RightPanelTab = 'review' | 'files' | 'browser' | 'tasks';

export interface Provider {
  id: string;
  name: string;
  kind: 'openai-compat' | 'anthropic' | 'ollama' | 'lmstudio';
  baseUrl: string;
  hasKey: boolean;
  maskedKey: string;
  enabled: boolean;
  defaultModel: string;
  models: string[];
  lastTestedAt: string | null;
  lastStatus: string;
  lastError: string;
}

export interface Conversation {
  id: string;
  title: string;
  workspacePath: string;
  providerId: string;
  model: string;
  pinned: boolean;
  agentId: string;
  systemPrompt: string;
  createdAt: string;
  updatedAt: string;
}

export interface ToolStep {
  id: string;
  name: string;
  args: string;
  output: string;
  ok: boolean;
}

export interface ChatAttachment {
  name: string;
  type: string;
  content: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments: ChatAttachment[];
  steps: ToolStep[];
  model: string;
  providerId: string;
  tokensIn: number;
  tokensOut: number;
  error: string;
  createdAt: string;
}

export interface AgentProfile {
  id: string;
  key: string;
  name: string;
  roleTitle: string;
  description: string;
  instructions: string;
  color: string;
  providerId: string;
  model: string;
  tools: string[];
  permissions: { allowWrite?: boolean; allowShell?: boolean };
  isDefault: boolean;
  orderIndex: number;
  enabled: boolean;
}

export interface CrewLeg {
  id: string;
  runId: string;
  legIndex: number;
  agentId: string;
  agentKey: string;
  agentName: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  inputBaton: string;
  output: string;
  note: string;
  trailLine: string;
  problems: string[];
  filesTouched: string[];
  toolSteps: Array<{ name: string; ok: boolean; output: string }>;
  tokensIn: number;
  tokensOut: number;
  error: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface CrewRun {
  id: string;
  title: string;
  goal: string;
  workspacePath: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  currentLegIndex: number;
  maxRepairRounds: number;
  repairRound: number;
  legOrder: string[];
  baton: {
    goal: string;
    lastNote: string;
    lastFrom: string;
    trail: string[];
    problems: string[];
    filesTouched: string[];
  };
  finalReport: string;
  error: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  legs?: CrewLeg[];
}

export interface FileNode {
  name: string;
  path: string;
  relativePath: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
}

export interface MemoryItem {
  id: string;
  workspacePath: string;
  category: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  source: string;
  createdAt: string;
  updatedAt: string;
  score?: number;
}

export interface McpServer {
  id: string;
  name: string;
  transport: 'stdio' | 'http';
  command: string;
  args: string[];
  url: string;
  enabled: boolean;
  status: string;
  tools: Array<{ name: string; description: string }>;
  lastError: string;
  lastCheckedAt: string | null;
}

export interface GitStatus {
  isRepo: boolean;
  branch: string;
  ahead: number;
  behind: number;
  files: Array<{ path: string; indexStatus: string; worktreeStatus: string; staged: boolean }>;
  conflicts: string[];
}

export interface Checkpoint {
  id: string;
  workspacePath: string;
  label: string;
  files: Array<{ relativePath: string; existed: boolean; size: number }>;
  createdAt: string;
}

export interface SavedPrompt {
  id: string;
  title: string;
  content: string;
  tags_json: string;
}

export interface UsageSummary {
  totalTokensIn: number;
  totalTokensOut: number;
  totalCostUsd: number;
  byProvider: Array<{ providerId: string; tokensIn: number; tokensOut: number; costUsd: number; calls: number }>;
}

declare global {
  interface Window {
    vectoraiDesktop?: {
      isDesktop: boolean;
      openFolder: () => Promise<string | null>;
      getInfo: () => Promise<{ name: string; version: string; platform: string; serverPort: number }>;
    };
  }
}
