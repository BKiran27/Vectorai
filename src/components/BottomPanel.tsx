import { useEffect, useRef, useState } from 'react';
import {
  GitBranch,
  GitCommit,
  Globe,
  Monitor,
  Play,
  Plus,
  RefreshCw,
  ScrollText,
  Smartphone,
  Square,
  Tablet,
  TerminalSquare,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api.ts';
import type { BottomTab, GitStatus } from '../types.ts';

interface Props {
  tab: BottomTab;
  onChangeTab: (t: BottomTab) => void;
  onClose: () => void;
  workspacePath: string;
}

interface TermSession {
  id: string;
  name: string;
  shell: string;
  running: boolean;
  output: Array<{ type: string; data: string }>;
}

export function BottomPanel({ tab, onChangeTab, onClose, workspacePath }: Props) {
  return (
    <div className="flex h-64 shrink-0 flex-col border-t border-zinc-800 bg-[#0b0b0e]">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-zinc-800/80 px-3">
        <div className="flex items-center gap-1">
          {(
            [
              ['terminal', 'Terminal', TerminalSquare],
              ['git', 'Git', GitBranch],
              ['preview', 'Browser Preview', Globe],
              ['logs', 'Tool Logs', ScrollText],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => onChangeTab(id)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors ${
                tab === id ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        <button onClick={onClose} className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-hidden">
        {tab === 'terminal' && <TerminalTab workspacePath={workspacePath} />}
        {tab === 'git' && <GitTab workspacePath={workspacePath} />}
        {tab === 'preview' && <PreviewTab workspacePath={workspacePath} />}
        {tab === 'logs' && <LogsTab />}
      </div>
    </div>
  );
}

function TerminalTab({ workspacePath }: { workspacePath: string }) {
  const [sessions, setSessions] = useState<TermSession[]>([]);
  const [activeId, setActiveId] = useState('');
  const [lines, setLines] = useState<Array<{ type: string; data: string }>>([]);
  const [cmd, setCmd] = useState('');
  const wsRef = useRef<WebSocket | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadSessions = async () => {
    const res = await api<{ sessions: TermSession[] }>('/api/terminal/sessions');
    setSessions(res.sessions);
    if (!activeId && res.sessions.length > 0) setActiveId(res.sessions[0].id);
    if (res.sessions.length === 0) {
      const created = await api<TermSession>('/api/terminal/sessions', {
        method: 'POST',
        body: JSON.stringify({ workspacePath }),
      });
      setSessions([created]);
      setActiveId(created.id);
    }
  };

  useEffect(() => {
    loadSessions().catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeId) return;
    setLines([]);
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/terminal?sessionId=${activeId}`);
    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as { type: string; data: string };
        setLines((prev) => [...prev.slice(-300), msg]);
      } catch {
        // ignore
      }
    };
    wsRef.current = ws;
    return () => ws.close();
  }, [activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView();
  }, [lines]);

  const send = () => {
    if (!cmd.trim() || !wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'exec', command: cmd }));
    setCmd('');
  };

  const newSession = async () => {
    const created = await api<TermSession>('/api/terminal/sessions', { method: 'POST', body: JSON.stringify({ workspacePath }) });
    setSessions((p) => [...p, created]);
    setActiveId(created.id);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-zinc-800/60 bg-zinc-950/60 px-2 py-1">
        {sessions.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveId(s.id)}
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] ${
              s.id === activeId ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {s.name}
          </button>
        ))}
        <button onClick={newSession} className="rounded p-0.5 text-zinc-400 hover:bg-zinc-800" title="New terminal">
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => setLines([])} className="ml-auto rounded px-2 py-0.5 text-[10px] text-zinc-500 hover:text-zinc-200">
          Clear
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2.5 font-mono text-[12px] leading-snug">
        {lines.map((l, i) => (
          <span
            key={i}
            className={`whitespace-pre-wrap ${
              l.type === 'stderr' ? 'text-rose-300' : l.type === 'system' ? 'text-emerald-400' : 'text-zinc-200'
            }`}
          >
            {l.data}
          </span>
        ))}
        <div ref={endRef} />
      </div>
      <div className="flex items-center gap-2 border-t border-zinc-800/80 px-3 py-1.5 font-mono text-xs">
        <span className="text-emerald-400">$</span>
        <input
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Type a shell command and press Enter…"
          className="flex-1 bg-transparent text-zinc-100 focus:outline-none"
        />
      </div>
    </div>
  );
}

function GitTab({ workspacePath }: { workspacePath: string }) {
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [log, setLog] = useState<Array<{ hash: string; author: string; date: string; message: string }>>([]);
  const [message, setMessage] = useState('');
  const [diff, setDiff] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    const [st, l] = await Promise.all([
      api<GitStatus>(`/api/git/status?workspace=${encodeURIComponent(workspacePath)}`),
      api<{ commits: typeof log }>(`/api/git/log?workspace=${encodeURIComponent(workspacePath)}`),
    ]);
    setStatus(st);
    setLog(l.commits);
  };

  useEffect(() => {
    refresh().catch(() => {});
  }, [workspacePath]);

  const act = async (label: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      setNotice(`${label} succeeded`);
      refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : String(err));
    }
  };

  if (!status) {
    return <div className="p-4 text-xs text-zinc-500">Loading Git status…</div>;
  }
  if (!status.isRepo) {
    return <div className="p-4 text-xs text-zinc-500">Current workspace is not a Git repository.</div>;
  }

  return (
    <div className="flex h-full overflow-hidden text-xs">
      <div className="w-72 shrink-0 overflow-y-auto border-r border-zinc-800/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-emerald-300 flex items-center gap-1"><GitBranch className="h-3.5 w-3.5" /> {status.branch}</span>
          <div className="flex gap-1">
            <button onClick={() => act('Fetch', () => api('/api/git/fetch', { method: 'POST', body: JSON.stringify({ workspacePath }) }))} className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px]">Fetch</button>
            <button onClick={() => act('Pull', () => api('/api/git/pull', { method: 'POST', body: JSON.stringify({ workspacePath }) }))} className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px]">Pull</button>
            <button onClick={() => act('Push', () => api('/api/git/push', { method: 'POST', body: JSON.stringify({ workspacePath }) }))} className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">Push</button>
          </div>
        </div>
        <div className="flex gap-1.5">
          <input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Commit message…" className="flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px]" />
          <button
            onClick={() => act('Commit', async () => {
              await api('/api/git/stage', { method: 'POST', body: JSON.stringify({ workspacePath }) });
              await api('/api/git/commit', { method: 'POST', body: JSON.stringify({ workspacePath, message }) });
              setMessage('');
            })}
            className="rounded bg-emerald-500 px-2 py-1 text-[11px] font-semibold text-zinc-950"
          >
            <GitCommit className="h-3.5 w-3.5" />
          </button>
        </div>
        {notice && <div className="text-[10px] text-amber-300">{notice}</div>}
        <div className="space-y-1">
          {status.files.length === 0 && <div className="text-zinc-500">Working tree clean</div>}
          {status.files.map((f) => (
            <button
              key={f.path}
              onClick={() => api<{ diff: string }>(`/api/git/diff?workspace=${encodeURIComponent(workspacePath)}&path=${encodeURIComponent(f.path)}`).then((d) => setDiff(d.diff || '(no diff)'))}
              className="flex w-full items-center justify-between rounded px-1.5 py-1 hover:bg-zinc-800 text-left"
            >
              <span className="truncate font-mono text-[11px] text-zinc-300">{f.path}</span>
              <span className="ml-2 text-[10px] text-amber-300">{f.indexStatus}{f.worktreeStatus}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px]">
        {diff ? (
          <pre className="whitespace-pre-wrap text-zinc-300">{diff}</pre>
        ) : (
          <div className="space-y-1">
            <div className="text-[10px] font-sans font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">Recent Commits</div>
            {log.map((c) => (
              <div key={c.hash} className="flex items-center gap-2 text-zinc-400">
                <span className="text-emerald-400">{c.hash}</span>
                <span className="truncate text-zinc-200 flex-1">{c.message}</span>
                <span className="text-[10px] text-zinc-500">{c.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PreviewTab({ workspacePath }: { workspacePath: string }) {
  const [url, setUrl] = useState('http://localhost:5173');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [servers, setServers] = useState<Array<{ port: number; url: string }>>([]);
  const [managedRunning, setManagedRunning] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const detect = async () => {
    const res = await api<{ servers: typeof servers; managed: { running: boolean; url?: string } }>('/api/preview/detect');
    setServers(res.servers);
    setManagedRunning(res.managed.running);
    if (res.managed.url) setUrl(res.managed.url);
    else if (res.servers[0]) setUrl(res.servers[0].url);
  };

  useEffect(() => {
    detect().catch(() => {});
  }, []);

  const widthClass = viewport === 'mobile' ? 'w-[375px]' : viewport === 'tablet' ? 'w-[768px]' : 'w-full';

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-zinc-800/60 px-3 py-1.5 text-xs">
        <input value={url} onChange={(e) => setUrl(e.target.value)} className="flex-1 rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-200" />
        <button onClick={() => setIframeKey((k) => k + 1)} className="rounded p-1 text-zinc-400 hover:bg-zinc-800" title="Refresh"><RefreshCw className="h-3.5 w-3.5" /></button>
        <button onClick={() => setViewport('desktop')} className={`rounded p-1 ${viewport === 'desktop' ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-500'}`}><Monitor className="h-3.5 w-3.5" /></button>
        <button onClick={() => setViewport('tablet')} className={`rounded p-1 ${viewport === 'tablet' ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-500'}`}><Tablet className="h-3.5 w-3.5" /></button>
        <button onClick={() => setViewport('mobile')} className={`rounded p-1 ${viewport === 'mobile' ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-500'}`}><Smartphone className="h-3.5 w-3.5" /></button>
        {managedRunning ? (
          <button onClick={() => api('/api/preview/stop', { method: 'POST' }).then(detect)} className="flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[11px] text-rose-300"><Square className="h-3 w-3" /> Stop</button>
        ) : (
          <button onClick={() => api('/api/preview/start', { method: 'POST', body: JSON.stringify({ workspacePath, command: 'npm run dev' }) }).then(detect)} className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300"><Play className="h-3 w-3" /> Start Dev</button>
        )}
      </div>
      <div className="flex-1 overflow-auto bg-zinc-900/60 flex justify-center p-2">
        {servers.length === 0 && !managedRunning ? (
          <div className="self-center text-xs text-zinc-500">No local dev server detected. Click “Start Dev” or enter a running URL above.</div>
        ) : (
          <iframe key={iframeKey} src={url} title="Vectorai Preview" className={`h-full ${widthClass} rounded border border-zinc-800 bg-white`} />
        )}
      </div>
    </div>
  );
}

function LogsTab() {
  const [logs, setLogs] = useState<Array<{ id: string; source: string; tool_name: string; status: string; duration_ms: number; result_preview: string; created_at: string }>>([]);

  useEffect(() => {
    api<{ logs: typeof logs }>('/api/logs/tools').then((d) => setLogs(d.logs)).catch(() => {});
  }, []);

  return (
    <div className="h-full overflow-y-auto p-2.5 font-mono text-[11px] space-y-1">
      {logs.length === 0 && <div className="text-zinc-500">No tool executions logged yet.</div>}
      {logs.map((l) => (
        <div key={l.id} className="flex items-center gap-2 rounded bg-zinc-900/60 px-2 py-1">
          <span className={l.status === 'ok' ? 'text-emerald-400' : l.status === 'blocked' ? 'text-amber-400' : 'text-rose-400'}>[{l.status}]</span>
          <span className="text-sky-300">{l.source}</span>
          <span className="text-zinc-100">{l.tool_name}</span>
          <span className="text-zinc-500">{l.duration_ms}ms</span>
          <span className="truncate text-zinc-500 flex-1">{l.result_preview}</span>
        </div>
      ))}
    </div>
  );
}
