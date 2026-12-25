import { getDb, getSetting, newId, nowIso } from './db.ts';
import { listSkills } from './mcp.ts';
import { formatMemoryForPrompt } from './memory.ts';
import { streamChatCompletion, type ChatMessageInput } from './providers.ts';
import { sanitizeErrorMessage } from './security.ts';
import { executeTool, getAvailableToolDefinitions } from './tools.ts';
import { buildFileTree } from './workspace.ts';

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

export interface ChatAttachment {
  name: string;
  type: string;
  content: string; // text content or data URL for images
}

export interface ToolStep {
  id: string;
  name: string;
  args: string;
  output: string;
  ok: boolean;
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

const activeAborts = new Map<string, AbortController>();

function safeJson<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

function mapConv(r: Record<string, unknown>): Conversation {
  return {
    id: String(r.id),
    title: String(r.title),
    workspacePath: String(r.workspace_path || ''),
    providerId: String(r.provider_id || ''),
    model: String(r.model || ''),
    pinned: Boolean(r.pinned),
    agentId: String(r.agent_id || ''),
    systemPrompt: String(r.system_prompt || ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapMsg(r: Record<string, unknown>): Message {
  return {
    id: String(r.id),
    conversationId: String(r.conversation_id),
    role: String(r.role) as Message['role'],
    content: String(r.content || ''),
    attachments: safeJson<ChatAttachment[]>(String(r.attachments_json || '[]'), []),
    steps: safeJson<ToolStep[]>(String(r.steps_json || '[]'), []),
    model: String(r.model || ''),
    providerId: String(r.provider_id || ''),
    tokensIn: Number(r.tokens_in || 0),
    tokensOut: Number(r.tokens_out || 0),
    error: String(r.error || ''),
    createdAt: String(r.created_at),
  };
}

export function listConversations(search?: string): Conversation[] {
  const db = getDb();
  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    const rows = db
      .prepare(
        `SELECT DISTINCT c.* FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
         WHERE c.title LIKE ? OR m.content LIKE ?
         ORDER BY c.pinned DESC, c.updated_at DESC`,
      )
      .all(q, q) as Array<Record<string, unknown>>;
    return rows.map(mapConv);
  }
  const rows = db.prepare('SELECT * FROM conversations ORDER BY pinned DESC, updated_at DESC').all() as Array<Record<string, unknown>>;
  return rows.map(mapConv);
}

export function getConversation(id: string): Conversation | null {
  const row = getDb().prepare('SELECT * FROM conversations WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapConv(row) : null;
}

export function createConversation(input: {
  title?: string;
  workspacePath?: string;
  providerId?: string;
  model?: string;
  agentId?: string;
  systemPrompt?: string;
}): Conversation {
  const id = newId('conv');
  const ts = nowIso();
  const ws = input.workspacePath ?? getSetting('activeWorkspace', process.cwd());
  getDb()
    .prepare(
      `INSERT INTO conversations (id, title, workspace_path, provider_id, model, pinned, agent_id, system_prompt, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    )
    .run(id, input.title?.trim() || 'New Chat', ws, input.providerId ?? '', input.model ?? '', input.agentId ?? '', input.systemPrompt ?? '', ts, ts);
  return getConversation(id)!;
}

export function updateConversation(
  id: string,
  patch: Partial<{ title: string; pinned: boolean; providerId: string; model: string; workspacePath: string; systemPrompt: string }>,
): Conversation | null {
  const cur = getConversation(id);
  if (!cur) return null;
  getDb()
    .prepare(
      'UPDATE conversations SET title = ?, pinned = ?, provider_id = ?, model = ?, workspace_path = ?, system_prompt = ?, updated_at = ? WHERE id = ?',
    )
    .run(
      patch.title ?? cur.title,
      patch.pinned !== undefined ? (patch.pinned ? 1 : 0) : cur.pinned ? 1 : 0,
      patch.providerId ?? cur.providerId,
      patch.model ?? cur.model,
      patch.workspacePath ?? cur.workspacePath,
      patch.systemPrompt ?? cur.systemPrompt,
      nowIso(),
      id,
    );
  return getConversation(id);
}

export function deleteConversation(id: string): boolean {
  abortConversation(id);
  const res = getDb().prepare('DELETE FROM conversations WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function listMessages(conversationId: string): Message[] {
  const rows = getDb()
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
    .all(conversationId) as Array<Record<string, unknown>>;
  return rows.map(mapMsg);
}

export function abortConversation(conversationId: string): boolean {
  const ctrl = activeAborts.get(conversationId);
  if (!ctrl) return false;
  ctrl.abort();
  activeAborts.delete(conversationId);
  return true;
}

export function exportConversationMarkdown(id: string): string {
  const conv = getConversation(id);
  if (!conv) throw new Error('Conversation not found');
  const msgs = listMessages(id);
  const lines = [`# ${conv.title}`, '', `- Exported: ${nowIso()}`, `- Workspace: ${conv.workspacePath || 'None'}`, ''];
  for (const m of msgs) {
    lines.push(`## ${m.role === 'user' ? 'User' : 'Assistant'}${m.model ? ` (${m.model})` : ''}`, '', m.content, '');
    if (m.steps.length > 0) {
      lines.push('**Tool Steps:**');
      for (const s of m.steps) lines.push(`- \`${s.name}\` (${s.ok ? 'ok' : 'error'})`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

function buildSystemPrompt(conv: Conversation, userQuery: string): string {
  const parts: string[] = [
    conv.systemPrompt ||
      'You are Vectorai, an expert AI coding assistant inside a developer workspace. You have real tools to inspect, edit, search, and run commands in the active project workspace. Be concise, accurate, and verify changes whenever possible.',
  ];

  if (conv.workspacePath) {
    parts.push(`Active workspace: \`${conv.workspacePath}\``);
    try {
      const tree = buildFileTree(conv.workspacePath, 2, 80);
      const flat: string[] = [];
      const walk = (nodes: typeof tree) => {
        for (const n of nodes) {
          flat.push(n.type === 'directory' ? `${n.relativePath}/` : n.relativePath);
          if (n.children) walk(n.children);
        }
      };
      walk(tree);
      if (flat.length > 0) {
        parts.push(`Workspace overview (top files):\n\`\`\`\n${flat.slice(0, 60).join('\n')}\n\`\`\``);
      }
    } catch {
      // ignore
    }

    const memBlock = formatMemoryForPrompt(userQuery, conv.workspacePath, 2000);
    if (memBlock) parts.push(memBlock);
  }

  const enabledSkills = listSkills().filter((s) => Boolean(s.enabled));
  if (enabledSkills.length > 0) {
    parts.push(
      '## Active Skills\n' + enabledSkills.map((s) => `- **${s.name}**: ${s.content}`).join('\n'),
    );
  }

  return parts.join('\n\n');
}

function buildUserApiContent(content: string, attachments: ChatAttachment[]): ChatMessageInput['content'] {
  const images = attachments.filter((a) => a.type.startsWith('image/') && a.content.startsWith('data:image/'));
  const texts = attachments.filter((a) => !a.type.startsWith('image/'));
  let combined = content;
  if (texts.length > 0) {
    combined +=
      '\n\n' +
      texts
        .map((a) => `--- Attachment: ${a.name} ---\n${a.content.slice(0, 12_000)}`)
        .join('\n\n');
  }
  if (images.length === 0) return combined;
  return [
    { type: 'text', text: combined },
    ...images.map((img) => ({ type: 'image_url' as const, image_url: { url: img.content } })),
  ];
}

export type StreamEventHandler = (event: Record<string, unknown>) => void;

export async function runChatTurn(params: {
  conversationId: string;
  content?: string;
  attachments?: ChatAttachment[];
  providerId?: string;
  model?: string;
  regenerate?: boolean;
  onEvent: StreamEventHandler;
}): Promise<Message> {
  const conv = getConversation(params.conversationId);
  if (!conv) throw new Error('Conversation not found');

  // Save/update preferred provider or model
  if (params.providerId || params.model) {
    updateConversation(conv.id, { providerId: params.providerId ?? conv.providerId, model: params.model ?? conv.model });
  }

  const db = getDb();
  let existingMessages = listMessages(conv.id);

  if (params.regenerate) {
    const lastMsg = existingMessages[existingMessages.length - 1];
    if (lastMsg && lastMsg.role === 'assistant') {
      db.prepare('DELETE FROM messages WHERE id = ?').run(lastMsg.id);
      existingMessages = existingMessages.slice(0, -1);
    }
  } else if (params.content && params.content.trim()) {
    const userMsgId = newId('msg');
    const ts = nowIso();
    const attachments = params.attachments ?? [];
    db.prepare(
      `INSERT INTO messages (id, conversation_id, role, content, attachments_json, tool_calls_json, steps_json, model, provider_id, tokens_in, tokens_out, error, created_at)
       VALUES (?, ?, 'user', ?, ?, '[]', '[]', '', '', 0, 0, '', ?)`,
    ).run(userMsgId, conv.id, params.content.trim(), JSON.stringify(attachments), ts);

    // Auto-title on first user message
    if (existingMessages.length === 0 && (conv.title === 'New Chat' || !conv.title)) {
      const autoTitle = params.content.trim().replace(/\s+/g, ' ').slice(0, 60);
      updateConversation(conv.id, { title: autoTitle });
    }
    params.onEvent({ type: 'user_message', message: mapMsg(db.prepare('SELECT * FROM messages WHERE id = ?').get(userMsgId) as Record<string, unknown>) });
    existingMessages = listMessages(conv.id);
  }

  const latestUser = [...existingMessages].reverse().find((m) => m.role === 'user');
  const systemPrompt = buildSystemPrompt(conv, latestUser?.content ?? '');

  // Budget conversation history to avoid overflowing context
  const budgetChars = Number(getSetting('contextBudgetChars', '18000')) || 18_000;
  const recentHistory: ChatMessageInput[] = [];
  let used = 0;
  for (let i = existingMessages.length - 1; i >= 0; i--) {
    const m = existingMessages[i];
    if (m.error && !m.content) continue;
    const len = m.content.length;
    if (used + len > budgetChars && recentHistory.length > 0) break;
    used += len;
    recentHistory.unshift({
      role: m.role,
      content: m.role === 'user' ? buildUserApiContent(m.content, m.attachments) : m.content,
    });
  }

  const llmMessages: ChatMessageInput[] = [{ role: 'system', content: systemPrompt }, ...recentHistory];
  const tools = getAvailableToolDefinitions(undefined, true);
  const maxSteps = Math.min(20, Math.max(1, Number(getSetting('maxToolSteps', '12')) || 12));

  const abortCtrl = new AbortController();
  activeAborts.set(conv.id, abortCtrl);

  const steps: ToolStep[] = [];
  let finalText = '';
  let totalIn = 0;
  let totalOut = 0;
  let usedModel = params.model || conv.model;
  let usedProvider = params.providerId || conv.providerId;
  let errorText = '';

  params.onEvent({ type: 'start', conversationId: conv.id });

  try {
    for (let step = 0; step < maxSteps; step++) {
      if (abortCtrl.signal.aborted) break;
      const result = await streamChatCompletion({
        providerId: params.providerId || conv.providerId || undefined,
        model: params.model || conv.model || undefined,
        messages: llmMessages,
        tools,
        signal: abortCtrl.signal,
        source: 'chat',
        onToken: (delta) => {
          params.onEvent({ type: 'delta', text: delta });
        },
      });
      totalIn += result.tokensIn;
      totalOut += result.tokensOut;
      usedModel = result.model;
      usedProvider = result.providerId;
      if (result.content) finalText += (finalText ? '\n\n' : '') + result.content;

      if (!result.toolCalls.length) break;

      llmMessages.push({
        role: 'assistant',
        content: result.content,
        tool_calls: result.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.name, arguments: tc.arguments },
        })),
      });

      for (const tc of result.toolCalls) {
        if (abortCtrl.signal.aborted) break;
        params.onEvent({ type: 'tool_start', id: tc.id, name: tc.name, args: tc.arguments });
        const exec = await executeTool(tc.name, tc.arguments, {
          workspacePath: conv.workspacePath || process.cwd(),
          source: 'chat',
          conversationId: conv.id,
          allowWrite: true,
          allowShell: true,
        });
        const stepRecord: ToolStep = { id: tc.id, name: tc.name, args: tc.arguments, output: exec.output.slice(0, 2000), ok: exec.ok };
        steps.push(stepRecord);
        params.onEvent({ type: 'tool_end', step: stepRecord });
        llmMessages.push({ role: 'tool', tool_call_id: tc.id, content: exec.output });
      }
    }
  } catch (err) {
    if (abortCtrl.signal.aborted) {
      errorText = 'Generation stopped by user.';
    } else {
      errorText = sanitizeErrorMessage(err);
      params.onEvent({ type: 'error', error: errorText });
    }
  } finally {
    activeAborts.delete(conv.id);
  }

  const assistantId = newId('msg');
  const ts = nowIso();
  db.prepare(
    `INSERT INTO messages (id, conversation_id, role, content, attachments_json, tool_calls_json, steps_json, model, provider_id, tokens_in, tokens_out, error, created_at)
     VALUES (?, ?, 'assistant', ?, '[]', '[]', ?, ?, ?, ?, ?, ?, ?)`,
  ).run(assistantId, conv.id, finalText, JSON.stringify(steps), usedModel, usedProvider, totalIn, totalOut, errorText, ts);
  db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(ts, conv.id);

  const saved = mapMsg(db.prepare('SELECT * FROM messages WHERE id = ?').get(assistantId) as Record<string, unknown>);
  params.onEvent({ type: 'done', message: saved });
  return saved;
}
