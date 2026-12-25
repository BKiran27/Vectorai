import { getDb, getSetting, newId, nowIso } from './db.ts';
import { decryptSecret, encryptSecret, maskSecret, sanitizeErrorMessage } from './security.ts';

export interface ProviderRecord {
  id: string;
  name: string;
  kind: 'openai-compat' | 'anthropic' | 'ollama' | 'lmstudio';
  baseUrl: string;
  hasKey: boolean;
  maskedKey: string;
  enabled: boolean;
  defaultModel: string;
  models: string[];
  settings: Record<string, unknown>;
  lastTestedAt: string | null;
  lastStatus: string;
  lastError: string;
  updatedAt: string;
}

interface RawProviderRow {
  id: string;
  name: string;
  kind: string;
  base_url: string;
  api_key_enc: string;
  enabled: number;
  default_model: string;
  models_json: string;
  settings_json: string;
  last_tested_at: string | null;
  last_status: string;
  last_error: string;
  updated_at: string;
}

const ENV_KEY_MAP: Record<string, string> = {
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  gemini: 'GEMINI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  groq: 'GROQ_API_KEY',
  mistral: 'MISTRAL_API_KEY',
};

// Approximate USD per 1M tokens [input, output]
const PRICING_TABLE: Record<string, [number, number]> = {
  'gpt-4o': [2.5, 10],
  'gpt-4o-mini': [0.15, 0.6],
  'gpt-4.1': [2, 8],
  'gpt-4.1-mini': [0.4, 1.6],
  'o3-mini': [1.1, 4.4],
  'claude-sonnet-4-20250514': [3, 15],
  'claude-3-7-sonnet-latest': [3, 15],
  'claude-3-5-haiku-latest': [0.8, 4],
  'gemini-2.5-pro': [1.25, 10],
  'gemini-2.5-flash': [0.15, 0.6],
  'gemini-2.0-flash': [0.1, 0.4],
  'deepseek-chat': [0.27, 1.1],
  'deepseek-reasoner': [0.55, 2.19],
  'llama-3.3-70b-versatile': [0.59, 0.79],
  'codestral-latest': [0.3, 0.9],
};

export function estimateCostUsd(model: string, tokensIn: number, tokensOut: number): number {
  const rate = PRICING_TABLE[model];
  if (!rate) return 0;
  return Number(((tokensIn / 1_000_000) * rate[0] + (tokensOut / 1_000_000) * rate[1]).toFixed(6));
}

function getEffectiveApiKey(row: RawProviderRow): string {
  if (row.api_key_enc) {
    try {
      return decryptSecret(row.api_key_enc);
    } catch {
      return '';
    }
  }
  const envName = ENV_KEY_MAP[row.id];
  if (envName && process.env[envName]) return process.env[envName]!;
  return '';
}

function mapProvider(row: RawProviderRow): ProviderRecord {
  const key = getEffectiveApiKey(row);
  let models: string[] = [];
  let settings: Record<string, unknown> = {};
  try {
    models = JSON.parse(row.models_json || '[]');
  } catch {
    models = [];
  }
  try {
    settings = JSON.parse(row.settings_json || '{}');
  } catch {
    settings = {};
  }
  return {
    id: row.id,
    name: row.name,
    kind: row.kind as ProviderRecord['kind'],
    baseUrl: row.base_url,
    hasKey: Boolean(key),
    maskedKey: maskSecret(key),
    enabled: Boolean(row.enabled),
    defaultModel: row.default_model,
    models,
    settings,
    lastTestedAt: row.last_tested_at,
    lastStatus: key && row.last_status === 'unconfigured' ? 'configured' : row.last_status,
    lastError: row.last_error,
    updatedAt: row.updated_at,
  };
}

export function listProviders(): ProviderRecord[] {
  const rows = getDb().prepare('SELECT * FROM providers ORDER BY rowid ASC').all() as unknown as RawProviderRow[];
  return rows.map(mapProvider);
}

export function getProviderRow(id: string): RawProviderRow | undefined {
  return getDb().prepare('SELECT * FROM providers WHERE id = ?').get(id) as unknown as RawProviderRow | undefined;
}

export function updateProvider(
  id: string,
  patch: {
    baseUrl?: string;
    apiKey?: string;
    clearApiKey?: boolean;
    enabled?: boolean;
    defaultModel?: string;
    models?: string[];
    settings?: Record<string, unknown>;
  },
): ProviderRecord | null {
  const row = getProviderRow(id);
  if (!row) return null;
  let apiKeyEnc = row.api_key_enc;
  let lastStatus = row.last_status;
  if (patch.clearApiKey) {
    apiKeyEnc = '';
    lastStatus = row.kind === 'ollama' || row.kind === 'lmstudio' ? 'local' : 'unconfigured';
  } else if (patch.apiKey !== undefined && patch.apiKey.trim() !== '') {
    apiKeyEnc = encryptSecret(patch.apiKey.trim());
    lastStatus = 'configured';
  }
  getDb()
    .prepare(
      'UPDATE providers SET base_url = ?, api_key_enc = ?, enabled = ?, default_model = ?, models_json = ?, settings_json = ?, last_status = ?, updated_at = ? WHERE id = ?',
    )
    .run(
      (patch.baseUrl ?? row.base_url).replace(/\/+$/, ''),
      apiKeyEnc,
      patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : row.enabled,
      patch.defaultModel ?? row.default_model,
      patch.models ? JSON.stringify(patch.models) : row.models_json,
      patch.settings ? JSON.stringify(patch.settings) : row.settings_json,
      lastStatus,
      nowIso(),
      id,
    );
  return mapProvider(getProviderRow(id)!);
}

export function recordUsage(params: {
  providerId: string;
  model: string;
  source: string;
  tokensIn: number;
  tokensOut: number;
}): void {
  try {
    const cost = estimateCostUsd(params.model, params.tokensIn, params.tokensOut);
    getDb()
      .prepare(
        'INSERT INTO usage_records (id, provider_id, model, source, tokens_in, tokens_out, estimated_cost_usd, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(newId('use'), params.providerId, params.model, params.source, params.tokensIn, params.tokensOut, cost, nowIso());
  } catch {
    // non-fatal
  }
}

export function getUsageSummary(): {
  totalTokensIn: number;
  totalTokensOut: number;
  totalCostUsd: number;
  byProvider: Array<{ providerId: string; tokensIn: number; tokensOut: number; costUsd: number; calls: number }>;
  recent: Array<Record<string, unknown>>;
} {
  const db = getDb();
  const totals = db
    .prepare('SELECT COALESCE(SUM(tokens_in),0) as tin, COALESCE(SUM(tokens_out),0) as tout, COALESCE(SUM(estimated_cost_usd),0) as cost FROM usage_records')
    .get() as { tin: number; tout: number; cost: number };
  const byProvider = db
    .prepare(
      'SELECT provider_id as providerId, SUM(tokens_in) as tokensIn, SUM(tokens_out) as tokensOut, SUM(estimated_cost_usd) as costUsd, COUNT(*) as calls FROM usage_records GROUP BY provider_id ORDER BY tokensIn + tokensOut DESC',
    )
    .all() as Array<{ providerId: string; tokensIn: number; tokensOut: number; costUsd: number; calls: number }>;
  const recent = db
    .prepare('SELECT * FROM usage_records ORDER BY created_at DESC LIMIT 30')
    .all() as Array<Record<string, unknown>>;
  return {
    totalTokensIn: Number(totals.tin || 0),
    totalTokensOut: Number(totals.tout || 0),
    totalCostUsd: Number((totals.cost || 0).toFixed(6)),
    byProvider,
    recent,
  };
}

export async function discoverModels(providerId: string): Promise<string[]> {
  const row = getProviderRow(providerId);
  if (!row) throw new Error(`Unknown provider: ${providerId}`);
  const apiKey = getEffectiveApiKey(row);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    let models: string[] = [];
    if (row.kind === 'ollama') {
      const rootUrl = row.base_url.replace(/\/v1\/?$/, '');
      const res = await fetch(`${rootUrl}/api/tags`, { signal: controller.signal });
      if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}`);
      const data = (await res.json()) as { models?: Array<{ name: string }> };
      models = (data.models ?? []).map((m) => m.name);
    } else if (row.kind === 'anthropic') {
      const res = await fetch(`${row.base_url}/models`, {
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Anthropic returned HTTP ${res.status}`);
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      models = (data.data ?? []).map((m) => m.id);
    } else {
      const headers: Record<string, string> = {};
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
      const res = await fetch(`${row.base_url}/models`, { headers, signal: controller.signal });
      if (!res.ok) throw new Error(`${row.name} returned HTTP ${res.status}`);
      const data = (await res.json()) as { data?: Array<{ id: string }> };
      models = (data.data ?? []).map((m) => m.id).slice(0, 100);
    }

    if (models.length > 0) {
      getDb()
        .prepare('UPDATE providers SET models_json = ?, default_model = COALESCE(NULLIF(default_model, \'\'), ?), updated_at = ? WHERE id = ?')
        .run(JSON.stringify(models), models[0], nowIso(), providerId);
    }
    return models;
  } finally {
    clearTimeout(timer);
  }
}

export async function testProviderConnection(providerId: string): Promise<{ ok: boolean; status: string; models: string[]; error?: string }> {
  const row = getProviderRow(providerId);
  if (!row) throw new Error(`Unknown provider: ${providerId}`);
  const ts = nowIso();
  try {
    const apiKey = getEffectiveApiKey(row);
    if (!apiKey && row.kind !== 'ollama' && row.kind !== 'lmstudio') {
      throw new Error(`No API key configured for ${row.name}. Add one in Settings or set ${ENV_KEY_MAP[row.id] ?? 'API key'}.`);
    }
    const models = await discoverModels(providerId);
    getDb()
      .prepare('UPDATE providers SET last_status = ?, last_error = \'\', last_tested_at = ?, updated_at = ? WHERE id = ?')
      .run('ok', ts, ts, providerId);
    return { ok: true, status: 'ok', models };
  } catch (err) {
    const message = sanitizeErrorMessage(err);
    getDb()
      .prepare('UPDATE providers SET last_status = ?, last_error = ?, last_tested_at = ?, updated_at = ? WHERE id = ?')
      .run('error', message, ts, ts, providerId);
    return { ok: false, status: 'error', models: [], error: message };
  }
}

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{ id: string; type: 'function'; function: { name: string; arguments: string } }>;
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface CompletionResult {
  content: string;
  toolCalls: Array<{ id: string; name: string; arguments: string }>;
  tokensIn: number;
  tokensOut: number;
  providerId: string;
  model: string;
}

export function resolveProviderCandidate(preferredProviderId?: string, preferredModel?: string): { providerId: string; model: string }[] {
  const providers = listProviders().filter((p) => p.enabled);
  const candidates: Array<{ providerId: string; model: string }> = [];

  if (preferredProviderId) {
    const found = providers.find((p) => p.id === preferredProviderId);
    if (found) {
      candidates.push({ providerId: found.id, model: preferredModel || found.defaultModel || found.models[0] || '' });
    }
  }

  // Configured fallback chain
  try {
    const chain = JSON.parse(getSetting('fallbackChain', '[]')) as Array<{ providerId: string; model?: string }>;
    if (Array.isArray(chain)) {
      for (const entry of chain) {
        const p = providers.find((x) => x.id === entry.providerId);
        if (p && !candidates.some((c) => c.providerId === p.id)) {
          candidates.push({ providerId: p.id, model: entry.model || p.defaultModel || p.models[0] || '' });
        }
      }
    }
  } catch {
    // ignore malformed fallback chain
  }

  // Any provider with an API key configured
  for (const p of providers) {
    if (p.hasKey && !candidates.some((c) => c.providerId === p.id)) {
      candidates.push({ providerId: p.id, model: p.defaultModel || p.models[0] || '' });
    }
  }

  // Local providers last if no cloud key is set
  for (const p of providers) {
    if ((p.kind === 'ollama' || p.kind === 'lmstudio') && !candidates.some((c) => c.providerId === p.id)) {
      candidates.push({ providerId: p.id, model: p.defaultModel || p.models[0] || 'llama3.2' });
    }
  }

  return candidates;
}

function approximateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export async function streamChatCompletion(params: {
  providerId?: string;
  model?: string;
  messages: ChatMessageInput[];
  tools?: ToolDefinition[];
  signal?: AbortSignal;
  source?: string;
  onToken?: (delta: string) => void;
}): Promise<CompletionResult> {
  const candidates = resolveProviderCandidate(params.providerId, params.model);
  if (candidates.length === 0) {
    throw new Error('No AI provider is configured. Add an API key in Settings or start Ollama/LM Studio locally.');
  }

  const errors: string[] = [];
  for (const candidate of candidates) {
    const row = getProviderRow(candidate.providerId);
    if (!row) continue;
    const apiKey = getEffectiveApiKey(row);
    if (!apiKey && row.kind !== 'ollama' && row.kind !== 'lmstudio') {
      errors.push(`${row.name}: no API key configured`);
      continue;
    }
    const model = candidate.model || row.default_model;
    if (!model) {
      errors.push(`${row.name}: no model selected`);
      continue;
    }

    // Retry up to 2 times for transient network/5xx errors
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result =
          row.kind === 'anthropic'
            ? await callAnthropicStream(row, apiKey, model, params)
            : await callOpenAICompatStream(row, apiKey, model, params);

        recordUsage({
          providerId: row.id,
          model,
          source: params.source ?? 'chat',
          tokensIn: result.tokensIn,
          tokensOut: result.tokensOut,
        });
        return { ...result, providerId: row.id, model };
      } catch (err) {
        if (params.signal?.aborted) throw err;
        const msg = sanitizeErrorMessage(err);
        if (attempt === 0 && /429|500|502|503|504|timeout|ECONNRESET/i.test(msg)) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        errors.push(`${row.name} (${model}): ${msg}`);
        break;
      }
    }
  }

  throw new Error(`All AI providers failed:\n${errors.map((e) => `- ${e}`).join('\n')}`);
}

async function callOpenAICompatStream(
  row: RawProviderRow,
  apiKey: string,
  model: string,
  params: {
    messages: ChatMessageInput[];
    tools?: ToolDefinition[];
    signal?: AbortSignal;
    onToken?: (delta: string) => void;
  },
): Promise<{ content: string; toolCalls: Array<{ id: string; name: string; arguments: string }>; tokensIn: number; tokensOut: number }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
  if (row.id === 'openrouter') {
    headers['HTTP-Referer'] = 'https://github.com/BKiran27/Vectorai';
    headers['X-Title'] = 'Vectorai';
  }

  const body: Record<string, unknown> = {
    model,
    messages: params.messages,
    stream: true,
  };
  if (params.tools && params.tools.length > 0) {
    body.tools = params.tools;
  }

  const res = await fetch(`${row.base_url}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: params.signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${sanitizeErrorMessage(errText.slice(0, 300))}`);
  }

  if (!res.body) throw new Error('Empty response body from provider');

  let content = '';
  let tokensIn = approximateTokens(JSON.stringify(params.messages));
  let tokensOut = 0;
  const toolCallAccum: Record<number, { id: string; name: string; arguments: string }> = {};

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          usage?: { prompt_tokens?: number; completion_tokens?: number };
          choices?: Array<{
            delta?: {
              content?: string;
              tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }>;
            };
          }>;
        };
        if (parsed.usage) {
          tokensIn = parsed.usage.prompt_tokens ?? tokensIn;
          tokensOut = parsed.usage.completion_tokens ?? tokensOut;
        }
        const delta = parsed.choices?.[0]?.delta;
        if (delta?.content) {
          content += delta.content;
          params.onToken?.(delta.content);
        }
        if (delta?.tool_calls) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index ?? 0;
            if (!toolCallAccum[idx]) {
              toolCallAccum[idx] = { id: tc.id || newId('tc'), name: '', arguments: '' };
            }
            if (tc.id) toolCallAccum[idx].id = tc.id;
            if (tc.function?.name) toolCallAccum[idx].name += tc.function.name;
            if (tc.function?.arguments) toolCallAccum[idx].arguments += tc.function.arguments;
          }
        }
      } catch {
        // ignore partial SSE chunks
      }
    }
  }

  if (tokensOut === 0) tokensOut = approximateTokens(content);
  return {
    content,
    toolCalls: Object.values(toolCallAccum).filter((t) => t.name),
    tokensIn,
    tokensOut,
  };
}

async function callAnthropicStream(
  row: RawProviderRow,
  apiKey: string,
  model: string,
  params: {
    messages: ChatMessageInput[];
    tools?: ToolDefinition[];
    signal?: AbortSignal;
    onToken?: (delta: string) => void;
  },
): Promise<{ content: string; toolCalls: Array<{ id: string; name: string; arguments: string }>; tokensIn: number; tokensOut: number }> {
  const systemParts: string[] = [];
  const anthropicMessages: Array<{ role: 'user' | 'assistant'; content: unknown }> = [];

  for (const m of params.messages) {
    if (m.role === 'system') {
      systemParts.push(typeof m.content === 'string' ? m.content : m.content.map((c) => (c.type === 'text' ? c.text : '')).join('\n'));
    } else if (m.role === 'tool') {
      anthropicMessages.push({
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: m.tool_call_id || 'tool', content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) }],
      });
    } else if (m.role === 'assistant' && m.tool_calls?.length) {
      const blocks: Array<Record<string, unknown>> = [];
      if (typeof m.content === 'string' && m.content) blocks.push({ type: 'text', text: m.content });
      for (const tc of m.tool_calls) {
        let input = {};
        try {
          input = JSON.parse(tc.function.arguments || '{}');
        } catch {
          input = {};
        }
        blocks.push({ type: 'tool_use', id: tc.id, name: tc.function.name, input });
      }
      anthropicMessages.push({ role: 'assistant', content: blocks });
    } else {
      anthropicMessages.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
    }
  }

  const body: Record<string, unknown> = {
    model,
    max_tokens: 4096,
    stream: true,
    messages: anthropicMessages,
  };
  if (systemParts.length > 0) body.system = systemParts.join('\n\n');
  if (params.tools && params.tools.length > 0) {
    body.tools = params.tools.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters,
    }));
  }

  const res = await fetch(`${row.base_url}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
    signal: params.signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${sanitizeErrorMessage(errText.slice(0, 300))}`);
  }
  if (!res.body) throw new Error('Empty response body from Anthropic');

  let content = '';
  let tokensIn = 0;
  let tokensOut = 0;
  const toolCalls: Array<{ id: string; name: string; arguments: string }> = [];
  let activeTool: { id: string; name: string; arguments: string } | null = null;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const evt = JSON.parse(payload) as {
          type: string;
          message?: { usage?: { input_tokens?: number } };
          usage?: { output_tokens?: number };
          content_block?: { type: string; id?: string; name?: string };
          delta?: { type: string; text?: string; partial_json?: string };
        };
        if (evt.type === 'message_start' && evt.message?.usage?.input_tokens) {
          tokensIn = evt.message.usage.input_tokens;
        } else if (evt.type === 'message_delta' && evt.usage?.output_tokens) {
          tokensOut = evt.usage.output_tokens;
        } else if (evt.type === 'content_block_start' && evt.content_block?.type === 'tool_use') {
          activeTool = { id: evt.content_block.id || newId('tc'), name: evt.content_block.name || '', arguments: '' };
        } else if (evt.type === 'content_block_delta') {
          if (evt.delta?.type === 'text_delta' && evt.delta.text) {
            content += evt.delta.text;
            params.onToken?.(evt.delta.text);
          } else if (evt.delta?.type === 'input_json_delta' && evt.delta.partial_json && activeTool) {
            activeTool.arguments += evt.delta.partial_json;
          }
        } else if (evt.type === 'content_block_stop' && activeTool) {
          toolCalls.push(activeTool);
          activeTool = null;
        }
      } catch {
        // ignore partial chunk
      }
    }
  }

  return {
    content,
    toolCalls,
    tokensIn: tokensIn || approximateTokens(JSON.stringify(params.messages)),
    tokensOut: tokensOut || approximateTokens(content),
  };
}
