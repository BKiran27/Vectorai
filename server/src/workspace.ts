import fs from 'node:fs';
import path from 'node:path';
import { getDb, newId, nowIso } from './db.ts';
import { resolveWorkspacePath } from './security.ts';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-server',
  'release',
  'build',
  '.next',
  '.nuxt',
  '__pycache__',
  '.venv',
  'venv',
  'target',
  'coverage',
  '.turbo',
]);

export interface FileNode {
  name: string;
  path: string;
  relativePath: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
}

export function buildFileTree(workspaceRoot: string, maxDepth = 4, maxEntries = 600): FileNode[] {
  const root = path.resolve(workspaceRoot);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) return [];

  let count = 0;

  function walk(dir: string, depth: number): FileNode[] {
    if (depth > maxDepth || count >= maxEntries) return [];
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return [];
    }

    entries.sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1;
      if (!a.isDirectory() && b.isDirectory()) return 1;
      return a.name.localeCompare(b.name);
    });

    const nodes: FileNode[] = [];
    for (const entry of entries) {
      if (count >= maxEntries) break;
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(root, fullPath).replace(/\\/g, '/');
      count++;

      if (entry.isDirectory()) {
        nodes.push({
          name: entry.name,
          path: fullPath,
          relativePath: rel,
          type: 'directory',
          children: depth < maxDepth ? walk(fullPath, depth + 1) : [],
        });
      } else if (entry.isFile()) {
        let size = 0;
        try {
          size = fs.statSync(fullPath).size;
        } catch {
          // ignore
        }
        nodes.push({
          name: entry.name,
          path: fullPath,
          relativePath: rel,
          type: 'file',
          size,
        });
      }
    }
    return nodes;
  }

  return walk(root, 0);
}

export function readWorkspaceFile(workspaceRoot: string, targetPath: string): { path: string; relativePath: string; content: string; size: number } {
  const full = resolveWorkspacePath(workspaceRoot, targetPath);
  if (!fs.existsSync(full)) throw new Error(`File not found: ${targetPath}`);
  const stat = fs.statSync(full);
  if (!stat.isFile()) throw new Error(`Not a file: ${targetPath}`);
  if (stat.size > 2 * 1024 * 1024) throw new Error('File exceeds 2 MB editor limit');
  const content = fs.readFileSync(full, 'utf8');
  return {
    path: full,
    relativePath: path.relative(path.resolve(workspaceRoot), full).replace(/\\/g, '/'),
    content,
    size: stat.size,
  };
}

export function writeWorkspaceFile(workspaceRoot: string, targetPath: string, content: string): { path: string; relativePath: string; size: number } {
  const full = resolveWorkspacePath(workspaceRoot, targetPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  const size = Buffer.byteLength(content, 'utf8');
  return {
    path: full,
    relativePath: path.relative(path.resolve(workspaceRoot), full).replace(/\\/g, '/'),
    size,
  };
}

export function editWorkspaceFile(
  workspaceRoot: string,
  targetPath: string,
  target: string,
  replacement: string,
): { path: string; relativePath: string; replacements: number } {
  const full = resolveWorkspacePath(workspaceRoot, targetPath);
  if (!fs.existsSync(full)) throw new Error(`File not found: ${targetPath}`);
  const original = fs.readFileSync(full, 'utf8');
  if (!original.includes(target)) throw new Error(`Target text not found in ${targetPath}`);
  const count = original.split(target).length - 1;
  const updated = original.split(target).join(replacement);
  fs.writeFileSync(full, updated, 'utf8');
  return {
    path: full,
    relativePath: path.relative(path.resolve(workspaceRoot), full).replace(/\\/g, '/'),
    replacements: count,
  };
}

export function createWorkspaceDirectory(workspaceRoot: string, targetPath: string): { relativePath: string } {
  const full = resolveWorkspacePath(workspaceRoot, targetPath);
  fs.mkdirSync(full, { recursive: true });
  return { relativePath: path.relative(path.resolve(workspaceRoot), full).replace(/\\/g, '/') };
}

export function renameWorkspaceEntry(workspaceRoot: string, oldPath: string, newPath: string): { oldRelative: string; newRelative: string } {
  const src = resolveWorkspacePath(workspaceRoot, oldPath);
  const dst = resolveWorkspacePath(workspaceRoot, newPath);
  if (!fs.existsSync(src)) throw new Error(`Source not found: ${oldPath}`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.renameSync(src, dst);
  const root = path.resolve(workspaceRoot);
  return {
    oldRelative: path.relative(root, src).replace(/\\/g, '/'),
    newRelative: path.relative(root, dst).replace(/\\/g, '/'),
  };
}

export function deleteWorkspaceEntry(workspaceRoot: string, targetPath: string): { relativePath: string } {
  const full = resolveWorkspacePath(workspaceRoot, targetPath);
  const root = path.resolve(workspaceRoot);
  if (full === root) throw new Error('Cannot delete workspace root directory');
  if (!fs.existsSync(full)) throw new Error(`Not found: ${targetPath}`);
  fs.rmSync(full, { recursive: true, force: true });
  return { relativePath: path.relative(root, full).replace(/\\/g, '/') };
}

export interface SearchMatch {
  relativePath: string;
  line: number;
  text: string;
}

export function searchWorkspaceFiles(workspaceRoot: string, query: string, maxResults = 80): SearchMatch[] {
  if (!query || query.trim().length === 0) return [];
  const root = path.resolve(workspaceRoot);
  const needle = query.toLowerCase();
  const matches: SearchMatch[] = [];

  function walk(dir: string, depth: number) {
    if (depth > 6 || matches.length >= maxResults) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (matches.length >= maxResults) break;
      if (IGNORED_DIRS.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        try {
          const stat = fs.statSync(full);
          if (stat.size > 512 * 1024) continue;
          const rel = path.relative(root, full).replace(/\\/g, '/');
          // Match filename too
          if (entry.name.toLowerCase().includes(needle)) {
            matches.push({ relativePath: rel, line: 0, text: `[filename match] ${rel}` });
          }
          const content = fs.readFileSync(full, 'utf8');
          if (content.includes('\0')) continue; // skip binary
          const lines = content.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(needle)) {
              matches.push({ relativePath: rel, line: i + 1, text: lines[i].trim().slice(0, 200) });
              if (matches.length >= maxResults) break;
            }
          }
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  walk(root, 0);
  return matches;
}

/**
 * Simple unified-style line diff between two strings.
 */
export function computeSimpleDiff(before: string, after: string, label = 'file'): string {
  const a = before.split(/\r?\n/);
  const b = after.split(/\r?\n/);
  const out: string[] = [`--- a/${label}`, `+++ b/${label}`];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    const la = a[i];
    const lb = b[i];
    if (la === lb) {
      out.push(`  ${la ?? ''}`);
    } else {
      if (la !== undefined) out.push(`- ${la}`);
      if (lb !== undefined) out.push(`+ ${lb}`);
    }
  }
  return out.join('\n');
}

export interface CheckpointFile {
  relativePath: string;
  existed: boolean;
  content: string;
}

export interface Checkpoint {
  id: string;
  workspacePath: string;
  label: string;
  conversationId: string;
  files: Array<{ relativePath: string; existed: boolean; size: number }>;
  createdAt: string;
}

export function createCheckpoint(params: {
  workspacePath: string;
  label: string;
  conversationId?: string;
  relativePaths: string[];
}): Checkpoint {
  const snapshots: CheckpointFile[] = [];
  for (const rel of params.relativePaths) {
    try {
      const full = resolveWorkspacePath(params.workspacePath, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const content = fs.readFileSync(full, 'utf8');
        snapshots.push({ relativePath: rel, existed: true, content });
      } else {
        snapshots.push({ relativePath: rel, existed: false, content: '' });
      }
    } catch {
      // skip invalid paths
    }
  }
  const id = newId('cp');
  const ts = nowIso();
  getDb()
    .prepare('INSERT INTO checkpoints (id, workspace_path, label, conversation_id, files_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, params.workspacePath, params.label, params.conversationId ?? '', JSON.stringify(snapshots), ts);

  return {
    id,
    workspacePath: params.workspacePath,
    label: params.label,
    conversationId: params.conversationId ?? '',
    files: snapshots.map((s) => ({ relativePath: s.relativePath, existed: s.existed, size: s.content.length })),
    createdAt: ts,
  };
}

export function listCheckpoints(workspacePath?: string): Checkpoint[] {
  const db = getDb();
  const rows = workspacePath
    ? (db.prepare('SELECT * FROM checkpoints WHERE workspace_path = ? ORDER BY created_at DESC LIMIT 50').all(workspacePath) as Array<Record<string, string>>)
    : (db.prepare('SELECT * FROM checkpoints ORDER BY created_at DESC LIMIT 50').all() as Array<Record<string, string>>);

  return rows.map((r) => {
    let files: CheckpointFile[] = [];
    try {
      files = JSON.parse(r.files_json || '[]');
    } catch {
      files = [];
    }
    return {
      id: r.id,
      workspacePath: r.workspace_path,
      label: r.label,
      conversationId: r.conversation_id,
      files: files.map((f) => ({ relativePath: f.relativePath, existed: f.existed, size: f.content.length })),
      createdAt: r.created_at,
    };
  });
}

export function restoreCheckpoint(id: string): { restored: string[]; deleted: string[] } {
  const row = getDb().prepare('SELECT * FROM checkpoints WHERE id = ?').get(id) as Record<string, string> | undefined;
  if (!row) throw new Error('Checkpoint not found');
  const files: CheckpointFile[] = JSON.parse(row.files_json || '[]');
  const restored: string[] = [];
  const deleted: string[] = [];
  for (const f of files) {
    const full = resolveWorkspacePath(row.workspace_path, f.relativePath);
    if (f.existed) {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, f.content, 'utf8');
      restored.push(f.relativePath);
    } else if (fs.existsSync(full)) {
      fs.rmSync(full, { force: true });
      deleted.push(f.relativePath);
    }
  }
  return { restored, deleted };
}
