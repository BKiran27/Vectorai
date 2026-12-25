import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDataDir } from './security.ts';

let db: DatabaseSync | null = null;

export function newId(prefix = ''): string {
  const id = crypto.randomBytes(8).toString('hex');
  return prefix ? `${prefix}_${id}` : id;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function getDb(): DatabaseSync {
  if (db) return db;
  const dbPath = path.join(getDataDir(), 'vectorai.db');
  db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedDefaults(db);
  return db;
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

function initSchema(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      instructions TEXT NOT NULL DEFAULT '',
      last_opened_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS providers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      base_url TEXT NOT NULL,
      api_key_enc TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      default_model TEXT NOT NULL DEFAULT '',
      models_json TEXT NOT NULL DEFAULT '[]',
      settings_json TEXT NOT NULL DEFAULT '{}',
      last_tested_at TEXT,
      last_status TEXT NOT NULL DEFAULT 'unconfigured',
      last_error TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      workspace_path TEXT NOT NULL DEFAULT '',
      provider_id TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      agent_id TEXT NOT NULL DEFAULT '',
      system_prompt TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      attachments_json TEXT NOT NULL DEFAULT '[]',
      tool_calls_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      model TEXT NOT NULL DEFAULT '',
      provider_id TEXT NOT NULL DEFAULT '',
      tokens_in INTEGER NOT NULL DEFAULT 0,
      tokens_out INTEGER NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_prompts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      description TEXT NOT NULL,
      instructions TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#10b981',
      provider_id TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      tools_json TEXT NOT NULL DEFAULT '[]',
      permissions_json TEXT NOT NULL DEFAULT '{}',
      is_default INTEGER NOT NULL DEFAULT 0,
      order_index INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS crew_runs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      goal TEXT NOT NULL,
      workspace_path TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      current_leg_index INTEGER NOT NULL DEFAULT 0,
      max_repair_rounds INTEGER NOT NULL DEFAULT 2,
      repair_round INTEGER NOT NULL DEFAULT 0,
      leg_order_json TEXT NOT NULL DEFAULT '[]',
      baton_json TEXT NOT NULL DEFAULT '{}',
      final_report TEXT NOT NULL DEFAULT '',
      error TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS crew_legs (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      leg_index INTEGER NOT NULL,
      agent_id TEXT NOT NULL,
      agent_key TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      prompt_sent TEXT NOT NULL DEFAULT '',
      input_baton TEXT NOT NULL DEFAULT '',
      output TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      trail_line TEXT NOT NULL DEFAULT '',
      problems_json TEXT NOT NULL DEFAULT '[]',
      files_touched_json TEXT NOT NULL DEFAULT '[]',
      tool_steps_json TEXT NOT NULL DEFAULT '[]',
      tokens_in INTEGER NOT NULL DEFAULT 0,
      tokens_out INTEGER NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT '',
      started_at TEXT,
      completed_at TEXT,
      FOREIGN KEY (run_id) REFERENCES crew_runs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS memory_items (
      id TEXT PRIMARY KEY,
      workspace_path TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'notes',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      pinned INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mcp_servers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      transport TEXT NOT NULL,
      command TEXT NOT NULL DEFAULT '',
      args_json TEXT NOT NULL DEFAULT '[]',
      env_json TEXT NOT NULL DEFAULT '{}',
      url TEXT NOT NULL DEFAULT '',
      headers_json TEXT NOT NULL DEFAULT '{}',
      enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'disconnected',
      tools_json TEXT NOT NULL DEFAULT '[]',
      last_error TEXT NOT NULL DEFAULT '',
      last_checked_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS extensions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      version TEXT NOT NULL DEFAULT '1.0.0',
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'tool',
      enabled INTEGER NOT NULL DEFAULT 1,
      config_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      content TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checkpoints (
      id TEXT PRIMARY KEY,
      workspace_path TEXT NOT NULL,
      label TEXT NOT NULL,
      conversation_id TEXT NOT NULL DEFAULT '',
      files_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tool_logs (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      tool_name TEXT NOT NULL,
      args_json TEXT NOT NULL DEFAULT '{}',
      result_preview TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ok',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS usage_records (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL,
      model TEXT NOT NULL,
      source TEXT NOT NULL,
      tokens_in INTEGER NOT NULL DEFAULT 0,
      tokens_out INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

const DEFAULT_PROVIDERS = [
  { id: 'openai', name: 'OpenAI', kind: 'openai-compat', base_url: 'https://api.openai.com/v1', default_model: 'gpt-4o-mini', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'o3-mini'] },
  { id: 'anthropic', name: 'Anthropic', kind: 'anthropic', base_url: 'https://api.anthropic.com/v1', default_model: 'claude-3-7-sonnet-latest', models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'] },
  { id: 'gemini', name: 'Google Gemini', kind: 'openai-compat', base_url: 'https://generativelanguage.googleapis.com/v1beta/openai', default_model: 'gemini-2.5-flash', models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash'] },
  { id: 'openrouter', name: 'OpenRouter', kind: 'openai-compat', base_url: 'https://openrouter.ai/api/v1', default_model: 'anthropic/claude-3.5-sonnet', models: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat'] },
  { id: 'deepseek', name: 'DeepSeek', kind: 'openai-compat', base_url: 'https://api.deepseek.com/v1', default_model: 'deepseek-chat', models: ['deepseek-chat', 'deepseek-reasoner'] },
  { id: 'groq', name: 'Groq', kind: 'openai-compat', base_url: 'https://api.groq.com/openai/v1', default_model: 'llama-3.3-70b-versatile', models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen-qwq-32b'] },
  { id: 'mistral', name: 'Mistral', kind: 'openai-compat', base_url: 'https://api.mistral.ai/v1', default_model: 'codestral-latest', models: ['codestral-latest', 'mistral-large-latest', 'mistral-small-latest'] },
  { id: 'ollama', name: 'Ollama (Local)', kind: 'ollama', base_url: 'http://localhost:11434/v1', default_model: 'llama3.2', models: [] },
  { id: 'lmstudio', name: 'LM Studio (Local)', kind: 'lmstudio', base_url: 'http://localhost:1234/v1', default_model: '', models: [] },
];

const DEFAULT_AGENTS = [
  {
    id: 'crew:scout',
    key: 'scout',
    name: 'Scout',
    role_title: 'Repository Analyst',
    color: '#38bdf8',
    order_index: 0,
    description: 'Investigates the task, repository structure, existing code, dependencies, and requirements.',
    instructions: 'You are Scout, the repository analyst on a Vectorai Crew. Inspect the codebase thoroughly using read-only tools before drawing conclusions. Identify relevant files, conventions, risks, and a crisp implementation plan. Do NOT modify files. End your response with a concise baton handoff JSON block: ```baton\n{"note":"...","trail":"...","problems":[],"files":[]}\n```',
    tools: ['list_files', 'read_file', 'search_files', 'git_status', 'git_diff', 'memory_search'],
    permissions: { allowWrite: false, allowShell: false },
  },
  {
    id: 'crew:maker',
    key: 'maker',
    name: 'Maker',
    role_title: 'Implementation Engineer',
    color: '#10b981',
    order_index: 1,
    description: 'Implements features, fixes bugs, and edits project files cleanly.',
    instructions: 'You are Maker, the implementation engineer on a Vectorai Crew. Follow Scout\'s findings and fix any problems raised by Critic or Tester. Make minimal, clean, well-typed edits using real file tools. List every file you touch and end with: ```baton\n{"note":"...","trail":"...","problems":[],"files":["path"]}\n```',
    tools: ['list_files', 'read_file', 'write_file', 'edit_file', 'delete_file', 'search_files', 'run_command', 'git_status', 'git_diff', 'memory_search'],
    permissions: { allowWrite: true, allowShell: true },
  },
  {
    id: 'crew:critic',
    key: 'critic',
    name: 'Critic',
    role_title: 'Architecture & Code Reviewer',
    color: '#f59e0b',
    order_index: 2,
    description: 'Reviews architecture, code quality, security, edge cases, and regressions.',
    instructions: 'You are Critic, the senior code reviewer on a Vectorai Crew. Inspect the diff and modified files carefully for bugs, security issues, missing edge cases, or architectural flaws. If there are blocking problems, list them clearly in the baton `problems` array so Maker can fix them. End with: ```baton\n{"note":"...","trail":"...","problems":[],"files":[]}\n```',
    tools: ['list_files', 'read_file', 'search_files', 'git_status', 'git_diff', 'memory_search'],
    permissions: { allowWrite: false, allowShell: false },
  },
  {
    id: 'crew:tester',
    key: 'tester',
    name: 'Tester',
    role_title: 'QA & Verification Engineer',
    color: '#a78bfa',
    order_index: 3,
    description: 'Runs builds and tests, verifies runtime behavior, and reports concrete defects.',
    instructions: 'You are Tester, the QA engineer on a Vectorai Crew. Run actual build, typecheck, and test commands using `run_command`. Report exact pass/fail results. If tests or builds fail, put specific actionable errors into the baton `problems` array. End with: ```baton\n{"note":"...","trail":"...","problems":[],"files":[]}\n```',
    tools: ['list_files', 'read_file', 'search_files', 'run_command', 'git_status', 'git_diff'],
    permissions: { allowWrite: false, allowShell: true },
  },
  {
    id: 'crew:writer',
    key: 'writer',
    name: 'Writer',
    role_title: 'Technical Writer',
    color: '#f472b6',
    order_index: 4,
    description: 'Writes documentation, changelogs, usage guides, and clear implementation summaries.',
    instructions: 'You are Writer, the technical writer on a Vectorai Crew. Summarize what changed, how to use it, and update docs if requested. Be accurate and concise—only claim things verified by the team. End with: ```baton\n{"note":"...","trail":"...","problems":[],"files":[]}\n```',
    tools: ['list_files', 'read_file', 'write_file', 'edit_file', 'git_status', 'git_diff', 'memory_search'],
    permissions: { allowWrite: true, allowShell: false },
  },
  {
    id: 'crew:keeper',
    key: 'keeper',
    name: 'Keeper',
    role_title: 'Coordinator & Memory Keeper',
    color: '#2dd4bf',
    order_index: 5,
    description: 'Maintains project memory, tracks progress, and writes the final execution report.',
    instructions: 'You are Keeper, the coordinator and memory keeper on a Vectorai Crew. Save important architectural decisions, conventions, or remaining follow-ups to project memory with `memory_save`, then deliver a clear final execution report summarizing outcomes, files changed, verification status, and any open items. End with: ```baton\n{"note":"...","trail":"...","problems":[],"files":[]}\n```',
    tools: ['list_files', 'read_file', 'git_status', 'git_diff', 'memory_search', 'memory_save'],
    permissions: { allowWrite: false, allowShell: false },
  },
];

const DEFAULT_PROMPTS = [
  { id: 'prompt_review', title: 'Deep Code Review', content: 'Review the current git diff for correctness, security vulnerabilities, edge cases, and maintainability. Prioritize concrete issues with file and line references.', tags: ['review', 'git'] },
  { id: 'prompt_debug', title: 'Root Cause Debug', content: 'Investigate the root cause of this error by inspecting the relevant source files and running minimal reproduction commands. Explain the cause and apply a clean fix.', tags: ['debug'] },
  { id: 'prompt_tests', title: 'Write Unit Tests', content: 'Identify untested critical paths in the current module and write focused, reliable automated tests covering normal, edge, and error cases.', tags: ['testing'] },
  { id: 'prompt_arch', title: 'Architecture Audit', content: 'Analyze the architecture of this workspace: stack, entry points, data flow, dependencies, and top 5 technical improvements worth making.', tags: ['architecture'] },
];

const DEFAULT_EXTENSIONS = [
  { id: 'ext_git_tools', name: 'Git Intelligence', version: '1.0.0', description: 'Built-in Git status, diff, staging, branching, commit, and history tools.', category: 'vcs', enabled: 1 },
  { id: 'ext_checkpoints', name: 'Workspace Checkpoints', version: '1.0.0', description: 'Snapshots modified files before turns so changes can be undone in one click.', category: 'safety', enabled: 1 },
  { id: 'ext_memory', name: 'Project Memory', version: '1.0.0', description: 'Persistent relevance-ranked memory for stack, conventions, decisions, and bugs.', category: 'context', enabled: 1 },
  { id: 'ext_mcp_bridge', name: 'MCP Tool Bridge', version: '1.0.0', description: 'Connect external stdio and HTTP Model Context Protocol servers.', category: 'tools', enabled: 1 },
];

const DEFAULT_SKILLS = [
  {
    id: 'skill_clean_code',
    name: 'clean-typescript',
    description: 'Strict, maintainable TypeScript & React coding standards.',
    content: 'Prefer explicit types over `any`, keep modules focused, handle errors explicitly with contextual messages, validate external inputs with Zod, and avoid dead code or unused imports.',
  },
  {
    id: 'skill_security',
    name: 'secure-by-default',
    description: 'Security guardrails for filesystem, shell, and credential handling.',
    content: 'Always confine file operations inside the workspace root, sanitize shell inputs, never log or commit API keys, validate request bodies, and reject force-pushes or destructive root deletions.',
  },
];

function seedDefaults(database: DatabaseSync): void {
  const ts = nowIso();

  const insertProvider = database.prepare(`
    INSERT OR IGNORE INTO providers (id, name, kind, base_url, api_key_enc, enabled, default_model, models_json, settings_json, last_status, updated_at)
    VALUES (?, ?, ?, ?, '', 1, ?, ?, '{}', ?, ?)
  `);
  for (const p of DEFAULT_PROVIDERS) {
    const status = p.kind === 'ollama' || p.kind === 'lmstudio' ? 'local' : 'unconfigured';
    insertProvider.run(p.id, p.name, p.kind, p.base_url, p.default_model, JSON.stringify(p.models), status, ts);
  }

  const insertAgent = database.prepare(`
    INSERT OR IGNORE INTO agents (id, key, name, role_title, description, instructions, color, provider_id, model, tools_json, permissions_json, is_default, order_index, enabled, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, 1, ?, 1, ?)
  `);
  for (const a of DEFAULT_AGENTS) {
    insertAgent.run(a.id, a.key, a.name, a.role_title, a.description, a.instructions, a.color, JSON.stringify(a.tools), JSON.stringify(a.permissions), a.order_index, ts);
  }

  const insertPrompt = database.prepare(`
    INSERT OR IGNORE INTO saved_prompts (id, title, content, tags_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const pr of DEFAULT_PROMPTS) {
    insertPrompt.run(pr.id, pr.title, pr.content, JSON.stringify(pr.tags), ts, ts);
  }

  const insertExt = database.prepare(`
    INSERT OR IGNORE INTO extensions (id, name, version, description, category, enabled, config_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, '{}', ?)
  `);
  for (const ext of DEFAULT_EXTENSIONS) {
    insertExt.run(ext.id, ext.name, ext.version, ext.description, ext.category, ext.enabled, ts);
  }

  const insertSkill = database.prepare(`
    INSERT OR IGNORE INTO skills (id, name, description, content, enabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `);
  for (const sk of DEFAULT_SKILLS) {
    insertSkill.run(sk.id, sk.name, sk.description, sk.content, ts, ts);
  }

  const insertSetting = database.prepare(`
    INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)
  `);
  insertSetting.run('theme', 'dark', ts);
  insertSetting.run('activeWorkspace', process.cwd(), ts);
  insertSetting.run('fallbackChain', JSON.stringify([]), ts);
  insertSetting.run('permissionMode', 'ask-caution', ts);
  insertSetting.run('maxToolSteps', '12', ts);
  insertSetting.run('contextBudgetChars', '18000', ts);
}

export function getSetting(key: string, fallback = ''): string {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
    .run(key, value, nowIso());
}

export function logToolExecution(params: {
  source: string;
  toolName: string;
  args: unknown;
  resultPreview: string;
  status: 'ok' | 'error' | 'blocked';
  durationMs: number;
}): void {
  try {
    getDb()
      .prepare('INSERT INTO tool_logs (id, source, tool_name, args_json, result_preview, status, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(
        newId('log'),
        params.source,
        params.toolName,
        JSON.stringify(params.args ?? {}).slice(0, 2000),
        params.resultPreview.slice(0, 1000),
        params.status,
        params.durationMs,
        nowIso(),
      );
  } catch {
    // Non-fatal logging failure
  }
}
