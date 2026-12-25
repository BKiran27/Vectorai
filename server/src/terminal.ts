import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { newId } from './db.ts';
import { classifyCommand } from './security.ts';

export interface TerminalEvent {
  type: 'stdout' | 'stderr' | 'exit' | 'system';
  data: string;
  timestamp: string;
}

export interface TerminalSession {
  id: string;
  name: string;
  cwd: string;
  shell: string;
  running: boolean;
  history: string[];
  output: TerminalEvent[];
  createdAt: string;
  proc: ChildProcess | null;
}

type Listener = (event: TerminalEvent) => void;

const sessions = new Map<string, TerminalSession>();
const listeners = new Map<string, Set<Listener>>();

function detectShell(): { cmd: string; args: string[]; label: string } {
  if (process.platform === 'win32') {
    return { cmd: 'powershell.exe', args: ['-NoLogo', '-NoProfile', '-NoExit', '-Command', '-'], label: 'PowerShell' };
  }
  const sh = process.env.SHELL || '/bin/bash';
  return { cmd: sh, args: [], label: sh };
}

function appendEvent(session: TerminalSession, event: TerminalEvent): void {
  session.output.push(event);
  if (session.output.length > 600) session.output.shift();
  const subs = listeners.get(session.id);
  if (subs) {
    for (const fn of subs) {
      try {
        fn(event);
      } catch {
        // ignore listener error
      }
    }
  }
}

export function createTerminalSession(cwd?: string, name?: string): Omit<TerminalSession, 'proc'> {
  const id = newId('term');
  const resolvedCwd = cwd && fs.existsSync(cwd) ? cwd : process.cwd();
  const shellInfo = detectShell();
  const proc = spawn(shellInfo.cmd, shellInfo.args, {
    cwd: resolvedCwd,
    env: { ...process.env, TERM: 'xterm-256color' },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const session: TerminalSession = {
    id,
    name: name || `Terminal ${sessions.size + 1}`,
    cwd: resolvedCwd,
    shell: shellInfo.label,
    running: true,
    history: [],
    output: [],
    createdAt: new Date().toISOString(),
    proc,
  };

  proc.stdout?.on('data', (chunk: Buffer) => {
    appendEvent(session, { type: 'stdout', data: chunk.toString('utf8'), timestamp: new Date().toISOString() });
  });
  proc.stderr?.on('data', (chunk: Buffer) => {
    appendEvent(session, { type: 'stderr', data: chunk.toString('utf8'), timestamp: new Date().toISOString() });
  });
  proc.on('exit', (code) => {
    session.running = false;
    appendEvent(session, { type: 'exit', data: `Process exited with code ${code ?? 0}`, timestamp: new Date().toISOString() });
  });

  sessions.set(id, session);
  appendEvent(session, {
    type: 'system',
    data: `Vectorai Terminal ready (${shellInfo.label}) in ${resolvedCwd}\n`,
    timestamp: new Date().toISOString(),
  });

  return serializeSession(session);
}

export function serializeSession(s: TerminalSession): Omit<TerminalSession, 'proc'> {
  return {
    id: s.id,
    name: s.name,
    cwd: s.cwd,
    shell: s.shell,
    running: s.running,
    history: s.history,
    output: s.output,
    createdAt: s.createdAt,
  };
}

export function listTerminalSessions(): Array<Omit<TerminalSession, 'proc'>> {
  return Array.from(sessions.values()).map(serializeSession);
}

export function getTerminalSession(id: string): TerminalSession | undefined {
  return sessions.get(id);
}

export function sendTerminalCommand(id: string, command: string, allowCaution = false): { ok: boolean; error?: string } {
  const session = sessions.get(id);
  if (!session) return { ok: false, error: 'Terminal session not found' };
  if (!session.running || !session.proc?.stdin) return { ok: false, error: 'Terminal session has exited' };

  const safety = classifyCommand(command);
  if (safety.level === 'blocked') {
    const msg = `[BLOCKED by Vectorai safety policy] ${safety.reason}\n`;
    appendEvent(session, { type: 'stderr', data: msg, timestamp: new Date().toISOString() });
    return { ok: false, error: safety.reason };
  }
  if (safety.level === 'caution' && !allowCaution) {
    const msg = `[CONFIRMATION REQUIRED] ${safety.reason}: ${command}\n`;
    appendEvent(session, { type: 'stderr', data: msg, timestamp: new Date().toISOString() });
    return { ok: false, error: `Caution: ${safety.reason}` };
  }

  if (command.trim()) {
    session.history.push(command);
    if (session.history.length > 100) session.history.shift();
  }
  appendEvent(session, { type: 'system', data: `> ${command}\n`, timestamp: new Date().toISOString() });
  session.proc.stdin.write(`${command}\n`);
  return { ok: true };
}

export function clearTerminalSession(id: string): void {
  const session = sessions.get(id);
  if (session) session.output = [];
}

export function killTerminalSession(id: string): boolean {
  const session = sessions.get(id);
  if (!session) return false;
  try {
    session.proc?.kill('SIGTERM');
  } catch {
    // ignore
  }
  session.running = false;
  sessions.delete(id);
  listeners.delete(id);
  return true;
}

export function subscribeTerminal(id: string, listener: Listener): () => void {
  if (!listeners.has(id)) listeners.set(id, new Set());
  listeners.get(id)!.add(listener);
  return () => {
    listeners.get(id)?.delete(listener);
  };
}

/**
 * Runs a single command with timeout for AI tool execution.
 */
export function runOneShotCommand(command: string, cwd: string, timeoutMs = 45_000): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const safety = classifyCommand(command);
  if (safety.level === 'blocked') {
    return Promise.resolve({ stdout: '', stderr: `Command blocked by safety policy: ${safety.reason}`, exitCode: 126 });
  }

  return new Promise((resolve) => {
    const shell = process.platform === 'win32' ? 'powershell.exe' : '/bin/sh';
    const args = process.platform === 'win32' ? ['-NoProfile', '-Command', command] : ['-c', command];
    const proc = spawn(shell, args, { cwd, windowsHide: true });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        resolve({ stdout, stderr: `${stderr}\n[Timed out after ${timeoutMs}ms]`, exitCode: 124 });
      }
    }, timeoutMs);

    proc.stdout.on('data', (d: Buffer) => {
      if (stdout.length < 100_000) stdout += d.toString('utf8');
    });
    proc.stderr.on('data', (d: Buffer) => {
      if (stderr.length < 100_000) stderr += d.toString('utf8');
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ stdout, stderr, exitCode: code ?? 0 });
      }
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ stdout, stderr: err.message, exitCode: 1 });
      }
    });
  });
}
