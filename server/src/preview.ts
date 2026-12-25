import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { classifyCommand } from './security.ts';

interface ManagedDevServer {
  pid: number;
  command: string;
  cwd: string;
  url: string;
  startedAt: string;
  logs: string[];
  proc: ChildProcess;
}

let activeServer: ManagedDevServer | null = null;

const COMMON_PORTS = [3000, 3001, 4173, 4321, 5173, 5174, 8000, 8080, 8787];

export async function detectRunningServers(): Promise<Array<{ port: number; url: string; ok: boolean }>> {
  const results = await Promise.all(
    COMMON_PORTS.map(async (port) => {
      const url = `http://localhost:${port}`;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 700);
      try {
        const res = await fetch(url, { method: 'HEAD', signal: ctrl.signal });
        return { port, url, ok: res.status < 500 };
      } catch {
        return { port, url, ok: false };
      } finally {
        clearTimeout(t);
      }
    }),
  );
  return results.filter((r) => r.ok);
}

export function getManagedServerStatus(): {
  running: boolean;
  command?: string;
  cwd?: string;
  url?: string;
  startedAt?: string;
  logs: string[];
} {
  if (!activeServer) return { running: false, logs: [] };
  return {
    running: true,
    command: activeServer.command,
    cwd: activeServer.cwd,
    url: activeServer.url,
    startedAt: activeServer.startedAt,
    logs: activeServer.logs.slice(-120),
  };
}

export function startManagedDevServer(params: { command: string; cwd: string; url?: string }): ReturnType<typeof getManagedServerStatus> {
  const safety = classifyCommand(params.command);
  if (safety.level === 'blocked') {
    throw new Error(`Command blocked: ${safety.reason}`);
  }
  if (!fs.existsSync(params.cwd)) throw new Error(`Directory not found: ${params.cwd}`);
  stopManagedDevServer();

  const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
  const args = process.platform === 'win32' ? ['/c', params.command] : ['-c', params.command];
  const proc = spawn(shell, args, { cwd: params.cwd, windowsHide: true });

  const server: ManagedDevServer = {
    pid: proc.pid ?? 0,
    command: params.command,
    cwd: params.cwd,
    url: params.url || 'http://localhost:5173',
    startedAt: new Date().toISOString(),
    logs: [`[started] ${params.command} in ${params.cwd}`],
    proc,
  };

  const pushLog = (chunk: Buffer) => {
    const text = chunk.toString('utf8');
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      server.logs.push(line);
      if (server.logs.length > 300) server.logs.shift();
      const urlMatch = line.match(/https?:\/\/(?:localhost|127\.0\.0\.1):\d{2,5}/);
      if (urlMatch) server.url = urlMatch[0];
    }
  };

  proc.stdout?.on('data', pushLog);
  proc.stderr?.on('data', pushLog);
  proc.on('exit', (code) => {
    if (activeServer === server) {
      server.logs.push(`[exited] code ${code ?? 0}`);
      activeServer = null;
    }
  });

  activeServer = server;
  return getManagedServerStatus();
}

export function stopManagedDevServer(): boolean {
  if (!activeServer) return false;
  try {
    activeServer.proc.kill('SIGTERM');
  } catch {
    // ignore
  }
  activeServer = null;
  return true;
}
