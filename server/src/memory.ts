import { getDb, newId, nowIso } from './db.ts';

export type MemoryCategory =
  | 'architecture'
  | 'stack'
  | 'files'
  | 'conventions'
  | 'instructions'
  | 'decisions'
  | 'bugs'
  | 'tasks'
  | 'handoff'
  | 'notes';

export interface MemoryItem {
  id: string;
  workspacePath: string;
  category: MemoryCategory;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  source: string;
  createdAt: string;
  updatedAt: string;
}

interface RawMemoryRow {
  id: string;
  workspace_path: string;
  category: string;
  title: string;
  content: string;
  tags_json: string;
  pinned: number;
  source: string;
  created_at: string;
  updated_at: string;
}

function mapRow(r: RawMemoryRow): MemoryItem {
  return {
    id: r.id,
    workspacePath: r.workspace_path,
    category: r.category as MemoryCategory,
    title: r.title,
    content: r.content,
    tags: safeJsonArray(r.tags_json),
    pinned: Boolean(r.pinned),
    source: r.source,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function safeJsonArray(s: string): string[] {
  try {
    const parsed = JSON.parse(s);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function listMemory(workspacePath?: string, category?: string): MemoryItem[] {
  const db = getDb();
  let sql = 'SELECT * FROM memory_items WHERE 1=1';
  const args: string[] = [];
  if (workspacePath) {
    sql += ' AND (workspace_path = ? OR workspace_path = \'\')';
    args.push(workspacePath);
  }
  if (category && category !== 'all') {
    sql += ' AND category = ?';
    args.push(category);
  }
  sql += ' ORDER BY pinned DESC, updated_at DESC';
  const rows = db.prepare(sql).all(...args) as unknown as RawMemoryRow[];
  return rows.map(mapRow);
}

export function createMemory(input: {
  workspacePath?: string;
  category?: MemoryCategory;
  title: string;
  content: string;
  tags?: string[];
  pinned?: boolean;
  source?: string;
}): MemoryItem {
  const id = newId('mem');
  const ts = nowIso();
  getDb()
    .prepare(
      'INSERT INTO memory_items (id, workspace_path, category, title, content, tags_json, pinned, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run(
      id,
      input.workspacePath ?? '',
      input.category ?? 'notes',
      input.title.trim(),
      input.content.trim(),
      JSON.stringify(input.tags ?? []),
      input.pinned ? 1 : 0,
      input.source ?? 'user',
      ts,
      ts,
    );
  const row = getDb().prepare('SELECT * FROM memory_items WHERE id = ?').get(id) as unknown as RawMemoryRow;
  return mapRow(row);
}

export function updateMemory(
  id: string,
  patch: Partial<{ title: string; content: string; category: MemoryCategory; tags: string[]; pinned: boolean }>,
): MemoryItem | null {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM memory_items WHERE id = ?').get(id) as unknown as RawMemoryRow | undefined;
  if (!existing) return null;
  const ts = nowIso();
  db.prepare(
    'UPDATE memory_items SET title = ?, content = ?, category = ?, tags_json = ?, pinned = ?, updated_at = ? WHERE id = ?',
  ).run(
    patch.title ?? existing.title,
    patch.content ?? existing.content,
    patch.category ?? existing.category,
    patch.tags ? JSON.stringify(patch.tags) : existing.tags_json,
    patch.pinned !== undefined ? (patch.pinned ? 1 : 0) : existing.pinned,
    ts,
    id,
  );
  const updated = db.prepare('SELECT * FROM memory_items WHERE id = ?').get(id) as unknown as RawMemoryRow;
  return mapRow(updated);
}

export function deleteMemory(id: string): boolean {
  const res = getDb().prepare('DELETE FROM memory_items WHERE id = ?').run(id);
  return Number(res.changes) > 0;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((t) => t.length >= 2),
  );
}

/**
 * Retrieves the most relevant memory entries within a strict character budget.
 */
export function retrieveRelevantMemory(params: {
  query: string;
  workspacePath?: string;
  budgetChars?: number;
  limit?: number;
}): Array<MemoryItem & { score: number }> {
  const budget = params.budgetChars ?? 3000;
  const limit = params.limit ?? 8;
  const items = listMemory(params.workspacePath);
  const qTokens = tokenize(params.query);

  const scored = items.map((item) => {
    let score = item.pinned ? 5 : 0;
    const haystackTokens = tokenize(`${item.title} ${item.category} ${item.tags.join(' ')} ${item.content}`);
    for (const qt of qTokens) {
      if (haystackTokens.has(qt)) score += 2;
      if (item.title.toLowerCase().includes(qt)) score += 1.5;
    }
    if (item.category === 'instructions' || item.category === 'conventions') score += 2;
    const ageDays = (Date.now() - Date.parse(item.updatedAt)) / 86_400_000;
    if (Number.isFinite(ageDays) && ageDays < 7) score += 1;
    return { ...item, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected: Array<MemoryItem & { score: number }> = [];
  let used = 0;
  for (const item of scored) {
    if (selected.length >= limit) break;
    if (qTokens.size > 0 && item.score <= 0) continue;
    const chunkLen = item.title.length + item.content.length + 40;
    if (used + chunkLen > budget && selected.length > 0) continue;
    selected.push(item);
    used += chunkLen;
  }
  return selected;
}

export function formatMemoryForPrompt(query: string, workspacePath?: string, budgetChars = 2500): string {
  const items = retrieveRelevantMemory({ query, workspacePath, budgetChars });
  if (items.length === 0) return '';
  const lines = ['## Relevant Project Memory'];
  for (const item of items) {
    lines.push(`- **[${item.category}] ${item.title}**: ${item.content}`);
  }
  return lines.join('\n');
}
