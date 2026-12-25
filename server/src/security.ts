import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function getDataDir(): string {
  const dir = process.env.VECTORAI_DATA_DIR || path.join(os.homedir(), '.vectorai');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const KEY_FILE = () => path.join(getDataDir(), 'master.key');

let cachedMasterKey: Buffer | null = null;

function getMasterKey(): Buffer {
  if (cachedMasterKey) return cachedMasterKey;
  const keyPath = KEY_FILE();
  if (fs.existsSync(keyPath)) {
    const raw = fs.readFileSync(keyPath, 'utf8').trim();
    const buf = Buffer.from(raw, 'hex');
    if (buf.length === 32) {
      cachedMasterKey = buf;
      return buf;
    }
  }
  const key = crypto.randomBytes(32);
  fs.mkdirSync(path.dirname(keyPath), { recursive: true });
  fs.writeFileSync(keyPath, key.toString('hex'), { mode: 0o600 });
  cachedMasterKey = key;
  return key;
}

export function resetCachedKeyForTests(): void {
  cachedMasterKey = null;
}

export function encryptSecret(plain: string): string {
  if (!plain) return '';
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(value: string): string {
  if (!value) return '';
  if (!value.startsWith('enc:v1:')) return value;
  const parts = value.split(':');
  if (parts.length !== 5) throw new Error('Malformed encrypted secret');
  const [, , ivHex, tagHex, dataHex] = parts;
  const key = getMasterKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return plain.toString('utf8');
}

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 8) return '••••••••';
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

/**
 * Redacts potential API keys or Bearer tokens from log messages and error strings.
 */
export function redactSecrets(text: string): string {
  if (!text) return text;
  return text
    .replace(/\b(sk-[a-zA-Z0-9_-]{12,})\b/g, 'sk-***REDACTED***')
    .replace(/\b(sk-ant-[a-zA-Z0-9_-]{12,})\b/g, 'sk-ant-***REDACTED***')
    .replace(/\b(AIza[0-9A-Za-z_-]{20,})\b/g, 'AIza***REDACTED***')
    .replace(/\b(gsk_[a-zA-Z0-9_-]{16,})\b/g, 'gsk_***REDACTED***')
    .replace(/(Bearer\s+)[a-zA-Z0-9._-]{16,}/gi, '$1***REDACTED***')
    .replace(/(api[_-]?key["']?\s*[:=]\s*["']?)[a-zA-Z0-9._-]{12,}/gi, '$1***REDACTED***');
}

/**
 * Safely resolves a relative or absolute path inside a workspace root.
 * Throws if path escapes workspace root (prevents path traversal).
 */
export function resolveWorkspacePath(workspaceRoot: string, targetPath: string): string {
  if (!workspaceRoot) throw new Error('No active workspace selected');
  const root = path.resolve(workspaceRoot);
  const candidate = path.isAbsolute(targetPath)
    ? path.resolve(targetPath)
    : path.resolve(root, targetPath);

  const rel = path.relative(root, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path traversal blocked: "${targetPath}" is outside workspace root`);
  }

  // Also check symlink escape for existing paths
  try {
    if (fs.existsSync(candidate) && fs.existsSync(root)) {
      const realRoot = fs.realpathSync(root);
      const realCandidate = fs.realpathSync(candidate);
      const realRel = path.relative(realRoot, realCandidate);
      if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
        throw new Error(`Symlink escape blocked: "${targetPath}" resolves outside workspace root`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('blocked')) throw err;
  }

  return candidate;
}

export type CommandRiskLevel = 'safe' | 'caution' | 'blocked';

export interface CommandSafetyResult {
  level: CommandRiskLevel;
  reason?: string;
}

const BLOCKED_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\s+(\/|~|\$HOME|[A-Za-z]:\\?\s*$)/i, reason: 'Recursive deletion of root or home directory is blocked' },
  { re: /\b(format|diskpart|mkfs(\.[a-z0-9]+)?|fdisk|dd\s+if=.*of=\/dev\/)/i, reason: 'Disk formatting/raw device overwrite is blocked' },
  { re: /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;/, reason: 'Fork bomb pattern detected' },
  { re: /\bRemove-Item\b.*-Recurse.*\b(C:\\|C:\/|~|\$env:USERPROFILE)\s*($|["'])/i, reason: 'Recursive deletion of system/home directory is blocked' },
  { re: /\bgit\s+push\s+.*(--force|-f)\b/i, reason: 'Force-push is blocked by safety policy' },
  { re: /\bshutdown\b|\breboot\b|\bhalt\b/i, reason: 'System power commands are blocked' },
];

const CAUTION_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\brm\s+-[a-zA-Z]*r/i, reason: 'Recursive deletion' },
  { re: /\bRemove-Item\b.*-Recurse/i, reason: 'Recursive deletion' },
  { re: /\bgit\s+(reset\s+--hard|clean\s+-fd|checkout\s+--\s+\.)/i, reason: 'Destructive git operation' },
  { re: /\bcurl\s+.*\|\s*(sh|bash|pwsh|powershell)/i, reason: 'Remote script pipe execution' },
  { re: /\bchmod\s+777\b/i, reason: 'Overly permissive file mode change' },
];

export function classifyCommand(command: string): CommandSafetyResult {
  const trimmed = command.trim();
  for (const p of BLOCKED_PATTERNS) {
    if (p.re.test(trimmed)) return { level: 'blocked', reason: p.reason };
  }
  for (const p of CAUTION_PATTERNS) {
    if (p.re.test(trimmed)) return { level: 'caution', reason: p.reason };
  }
  return { level: 'safe' };
}

export function sanitizeErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  return redactSecrets(msg).slice(0, 1000);
}
