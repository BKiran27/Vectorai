import { spawn, type ChildProcess } from 'node:child_process';
import { getDb, logToolExecution, newId, nowIso } from './db.ts';
import { sanitizeErrorMessage } from './security.ts';

export interface McpToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpServerRecord {
  id: string;
  name: string;
  transport: 'stdio' | 'http';
  command: string;
  args: string[];
  env: Record<string, string>;
  url: string;
  headers: Record<string, string>;
  enabled: boolean;
  status: string;
  tools: McpToolSpec[];
  lastError: string;
  lastCheckedAt: string | null;
}

interface ActiveStdioClient {
  proc: ChildProcess;
  pending: Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>;
  nextId: number;
  buffer: string;
}

const stdioClients = new Map<string, ActiveStdioClient>();

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapServer(r: Record<string, unknown>): McpServerRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    transport: r.transport === 'http' ? 'http' : 'stdio',
    command: String(r.command || ''),
    args: safeJson<string[]>(String(r.args_json || '[]'), []),
    env: safeJson<Record<string, string>>(String(r.env_json || '{}'), {}),
    url: String(r.url || ''),
    headers: safeJson<Record<string, string>>(String(r.headers_json || '{}'), {}),
    enabled: Boolean(r.enabled),
    status: String(r.status || 'disconnected'),
    tools: safeJson<McpToolSpec[]>(String(r.tools_json || '[]'), []),
    lastError: String(r.last_error || ''),
    lastCheckedAt: r.last_checked_at ? String(r.last_checked_at) : null,
  };
}

export function listMcpServers(): McpServerRecord[] {
  const rows = getDb().prepare('SELECT * FROM mcp_servers ORDER BY created_at DESC').all() as Array<Record<string, unknown>>;
  return rows.map(mapServer);
}

export function createMcpServer(input: {
  name: string;
  transport: 'stdio' | 'http';
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  headers?: Record<string, string>;
}): McpServerRecord {
  const id = newId('mcp');
  const ts = nowIso();
  getDb()
    .prepare(
      `INSERT INTO mcp_servers (id, name, transport, command, args_json, env_json, url, headers_json, enabled, status, tools_json, last_error, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'disconnected', '[]', '', ?, ?)`,
    )
    .run(
      id,
      input.name.trim(),
      input.transport,
      input.command ?? '',
      JSON.stringify(input.args ?? []),
      JSON.stringify(input.env ?? {}),
      input.url ?? '',
      JSON.stringify(input.headers ?? {}),
      ts,
      ts,
    );
  const row = getDb().prepare('SELECT * FROM mcp_servers WHERE id = ?').get(id) as Record<string, unknown>;
  return mapServer(row);
}

export function deleteMcpServer(id: string): boolean {
  disconnectStdio(id);
  const res = getDb().prepare('DELETE FROM mcp_servers WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function toggleMcpServer(id: string, enabled: boolean): McpServerRecord | null {
  if (!enabled) disconnectStdio(id);
  getDb().prepare('UPDATE mcp_servers SET enabled = ?, updated_at = ? WHERE id = ?').run(enabled ? 1 : 0, nowIso(), id);
  const row = getDb().prepare('SELECT * FROM mcp_servers WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapServer(row) : null;
}

function disconnectStdio(id: string): void {
  const client = stdioClients.get(id);
  if (!client) return;
  for (const [, p] of client.pending) p.reject(new Error('MCP server disconnected'));
  try {
    client.proc.kill('SIGTERM');
  } catch {
    // ignore
  }
  stdioClients.delete(id);
}

async function ensureStdioClient(server: McpServerRecord): Promise<ActiveStdioClient> {
  const existing = stdioClients.get(server.id);
  if (existing && !existing.proc.killed) return existing;

  if (!server.command) throw new Error('stdio MCP server requires a command');
  const proc = spawn(server.command, server.args, {
    env: { ...process.env, ...server.env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const client: ActiveStdioClient = { proc, pending: new Map(), nextId: 1, buffer: '' };

  proc.stdout?.on('data', (chunk: Buffer) => {
    client.buffer += chunk.toString('utf8');
    const lines = client.buffer.split(/\r?\n/);
    client.buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const msg = JSON.parse(trimmed) as { id?: number; result?: unknown; error?: { message?: string } };
        if (typeof msg.id === 'number' && client.pending.has(msg.id)) {
          const entry = client.pending.get(msg.id)!;
          client.pending.delete(msg.id);
          if (msg.error) entry.reject(new Error(msg.error.message || 'MCP error'));
          else entry.resolve(msg.result);
        }
      } catch {
        // ignore non-JSON stdout noise
      }
    }
  });

  proc.on('exit', () => {
    for (const [, p] of client.pending) p.reject(new Error('MCP stdio process exited'));
    stdioClients.delete(server.id);
  });

  stdioClients.set(server.id, client);

  await sendStdioRpc(client, 'initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'vectorai', version: '1.0.0' },
  });
  return client;
}

function sendStdioRpc(client: ActiveStdioClient, method: string, params: Record<string, unknown>, timeoutMs = 10_000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const id = client.nextId++;
    const timer = setTimeout(() => {
      client.pending.delete(id);
      reject(new Error(`MCP RPC "${method}" timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    client.pending.set(id, {
      resolve: (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    client.proc.stdin?.write(`${payload}\n`);
  });
}

async function sendHttpRpc(server: McpServerRecord, method: string, params: Record<string, unknown>): Promise<unknown> {
  if (!server.url) throw new Error('HTTP MCP server requires a URL');
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(server.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        ...server.headers,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from MCP endpoint`);
    const text = await res.text();
    let jsonText = text;
    if (text.includes('data:')) {
      const dataLine = text.split(/\r?\n/).find((l) => l.startsWith('data:'));
      if (dataLine) jsonText = dataLine.slice(5).trim();
    }
    const parsed = JSON.parse(jsonText) as { result?: unknown; error?: { message?: string } };
    if (parsed.error) throw new Error(parsed.error.message || 'MCP error');
    return parsed.result;
  } finally {
    clearTimeout(t);
  }
}

export async function connectAndDiscoverMcp(id: string): Promise<{ ok: boolean; status: string; tools: McpToolSpec[]; error?: string }> {
  const row = getDb().prepare('SELECT * FROM mcp_servers WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) throw new Error('MCP server not found');
  const server = mapServer(row);
  const ts = nowIso();

  try {
    let result: unknown;
    if (server.transport === 'stdio') {
      const client = await ensureStdioClient(server);
      result = await sendStdioRpc(client, 'tools/list', {});
    } else {
      await sendHttpRpc(server, 'initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'vectorai', version: '1.0.0' },
      });
      result = await sendHttpRpc(server, 'tools/list', {});
    }
    const toolList = ((result as { tools?: McpToolSpec[] })?.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description || '',
      inputSchema: t.inputSchema || { type: 'object', properties: {} },
    }));
    getDb()
      .prepare('UPDATE mcp_servers SET status = ?, tools_json = ?, last_error = \'\', last_checked_at = ?, updated_at = ? WHERE id = ?')
      .run('connected', JSON.stringify(toolList), ts, ts, id);
    return { ok: true, status: 'connected', tools: toolList };
  } catch (err) {
    const message = sanitizeErrorMessage(err);
    getDb()
      .prepare('UPDATE mcp_servers SET status = ?, last_error = ?, last_checked_at = ?, updated_at = ? WHERE id = ?')
      .run('error', message, ts, ts, id);
    return { ok: false, status: 'error', tools: [], error: message };
  }
}

export async function callMcpTool(serverId: string, toolName: string, args: Record<string, unknown>): Promise<string> {
  const start = Date.now();
  const row = getDb().prepare('SELECT * FROM mcp_servers WHERE id = ?').get(serverId) as Record<string, unknown> | undefined;
  if (!row) throw new Error('MCP server not found');
  const server = mapServer(row);
  if (!server.enabled) throw new Error(`MCP server "${server.name}" is disabled`);

  try {
    let result: unknown;
    if (server.transport === 'stdio') {
      const client = await ensureStdioClient(server);
      result = await sendStdioRpc(client, 'tools/call', { name: toolName, arguments: args }, 30_000);
    } else {
      result = await sendHttpRpc(server, 'tools/call', { name: toolName, arguments: args });
    }
    const output = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
    logToolExecution({ source: `mcp:${server.name}`, toolName, args, resultPreview: output, status: 'ok', durationMs: Date.now() - start });
    return output;
  } catch (err) {
    const msg = sanitizeErrorMessage(err);
    logToolExecution({ source: `mcp:${server.name}`, toolName, args, resultPreview: msg, status: 'error', durationMs: Date.now() - start });
    throw err;
  }
}

export function getConnectedMcpToolDefinitions(): Array<{ serverId: string; serverName: string; tool: McpToolSpec }> {
  const servers = listMcpServers().filter((s) => s.enabled && s.status === 'connected');
  const out: Array<{ serverId: string; serverName: string; tool: McpToolSpec }> = [];
  for (const s of servers) {
    for (const tool of s.tools) out.push({ serverId: s.id, serverName: s.name, tool });
  }
  return out;
}

export function listExtensions(): Array<Record<string, unknown>> {
  return getDb().prepare('SELECT * FROM extensions ORDER BY name ASC').all() as Array<Record<string, unknown>>;
}

export function toggleExtension(id: string, enabled: boolean): void {
  getDb().prepare('UPDATE extensions SET enabled = ? WHERE id = ?').run(enabled ? 1 : 0, id);
}

export function listSkills(): Array<Record<string, unknown>> {
  return getDb().prepare('SELECT * FROM skills ORDER BY name ASC').all() as Array<Record<string, unknown>>;
}

export function createSkill(input: { name: string; description: string; content: string }): Record<string, unknown> {
  const id = newId('skill');
  const ts = nowIso();
  getDb()
    .prepare('INSERT INTO skills (id, name, description, content, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
    .run(id, input.name.trim(), input.description.trim(), input.content.trim(), ts, ts);
  return getDb().prepare('SELECT * FROM skills WHERE id = ?').get(id) as Record<string, unknown>;
}

export function deleteSkill(id: string): boolean {
  const res = getDb().prepare('DELETE FROM skills WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

export function toggleSkill(id: string, enabled: boolean): void {
  getDb().prepare('UPDATE skills SET enabled = ?, updated_at = ? WHERE id = ?').run(enabled ? 1 : 0, nowIso(), id);
}
