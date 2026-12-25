import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  Folder,
  FolderOpen,
  GitCompare,
  Globe,
  ListChecks,
  Monitor,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Square,
  Tablet,
  X,
} from 'lucide-react';
import { api } from '../api.ts';
import type { Checkpoint, FileNode, GitStatus, RightPanelTab } from '../types.ts';

interface Props {
  tab: RightPanelTab;
  onChangeTab: (t: RightPanelTab) => void;
  onClose: () => void;
  workspacePath: string;
  onChangedCount?: (count: number) => void;
}

export function RightPanel({ tab, onChangeTab, onClose, workspacePath, onChangedCount }: Props) {
  return (
    <aside
      className="flex w-[360px] max-w-[44vw] shrink-0 flex-col overflow-hidden"
      style={{ background: 'var(--v-sidebar)', borderLeft: '1px solid var(--v-line)' }}
    >
      <div className="flex h-12 shrink-0 items-center justify-between px-2.5" style={{ borderBottom: '1px solid var(--v-line)' }}>
        <div className="flex items-center gap-0.5">
          {(
            [
              ['review', 'Review', GitCompare],
              ['files', 'Files', FileCode2],
              ['browser', 'Browser', Globe],
              ['tasks', 'Tasks', ListChecks],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => onChangeTab(id)}
                className="v-btn flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                style={{
                  background: active ? 'var(--v-selected)' : 'transparent',
                  color: active ? 'var(--v-text)' : 'var(--v-muted)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-[var(--v-hover)]" style={{ color: 'var(--v-muted)' }}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-hidden">
        {tab === 'review' && <ReviewTab workspacePath={workspacePath} onChangedCount={onChangedCount} />}
        {tab === 'files' && <FilesTab workspacePath={workspacePath} />}
        {tab === 'browser' && <BrowserTab workspacePath={workspacePath} />}
        {tab === 'tasks' && <TasksTab workspacePath={workspacePath} />}
      </div>
    </aside>
  );
}

function ReviewTab({ workspacePath, onChangedCount }: { workspacePath: string; onChangedCount?: (n: number) => void }) {
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [selectedFile, setSelectedFile] = useState('');
  const [diff, setDiff] = useState('');
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [notice, setNotice] = useState('');

  const load = async () => {
    const [st, cps] = await Promise.all([
      api<GitStatus>(`/api/git/status?workspace=${encodeURIComponent(workspacePath)}`),
      api<{ checkpoints: Checkpoint[] }>(`/api/checkpoints?workspace=${encodeURIComponent(workspacePath)}`),
    ]);
    setStatus(st);
    setCheckpoints(cps.checkpoints);
    onChangedCount?.(st.files.length);
  };

  useEffect(() => {
    if (!workspacePath) return;
    load().catch(() => {});
  }, [workspacePath]);

  const openDiff = async (filePath: string) => {
    setSelectedFile(filePath);
    const res = await api<{ diff: string }>(`/api/git/diff?workspace=${encodeURIComponent(workspacePath)}&path=${encodeURIComponent(filePath)}`);
    setDiff(res.diff || 'No unstaged diff (new or staged file).');
  };

  const restore = async (id: string) => {
    await api(`/api/checkpoints/${id}/restore`, { method: 'POST' });
    setNotice('Checkpoint restored.');
    load();
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold" style={{ color: 'var(--v-text)' }}>
          {status ? (status.isRepo ? `Branch: ${status.branch} · ${status.files.length} changed` : 'Not a Git repo') : 'Checking changes…'}
        </span>
        <button onClick={() => load().catch(() => {})} className="rounded-lg p-1 hover:bg-[var(--v-hover)]" style={{ color: 'var(--v-muted)' }}>
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {notice && <div className="rounded-lg px-2.5 py-1.5 text-[11px] bg-emerald-500/15 text-emerald-400">{notice}</div>}

      <div className="space-y-1">
        {status?.files.length === 0 && (
          <div className="rounded-xl p-4 text-center" style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line)', color: 'var(--v-muted)' }}>
            Working tree is clean.
          </div>
        )}
        {status?.files.map((f) => (
          <button
            key={f.path}
            onClick={() => openDiff(f.path)}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--v-hover)]"
            style={{ background: selectedFile === f.path ? 'var(--v-selected)' : 'transparent' }}
          >
            <span className="truncate font-mono text-[11px]" style={{ color: 'var(--v-soft)' }}>{f.path}</span>
            <span className="ml-2 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-mono text-amber-400">{f.indexStatus}{f.worktreeStatus}</span>
          </button>
        ))}
      </div>

      {diff && (
        <div className="overflow-hidden rounded-xl" style={{ border: '1px solid var(--v-line)', background: 'var(--v-canvas)' }}>
          <div className="px-3 py-1.5 text-[11px] font-mono" style={{ borderBottom: '1px solid var(--v-line)', color: 'var(--v-muted)' }}>
            {selectedFile}
          </div>
          <pre className="max-h-64 overflow-auto p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
            {diff.split('\n').map((line, i) => (
              <div
                key={i}
                style={{
                  color: line.startsWith('+') && !line.startsWith('+++')
                    ? '#34d399'
                    : line.startsWith('-') && !line.startsWith('---')
                    ? '#fb7185'
                    : 'var(--v-muted)',
                }}
              >
                {line}
              </div>
            ))}
          </pre>
        </div>
      )}

      <div className="space-y-2 pt-2" style={{ borderTop: '1px solid var(--v-line)' }}>
        <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-muted)' }}>Undo Checkpoints</div>
        {checkpoints.length === 0 ? (
          <div className="text-[11px]" style={{ color: 'var(--v-faint)' }}>Automatic snapshots appear here before AI edits.</div>
        ) : (
          checkpoints.slice(0, 8).map((cp) => (
            <div key={cp.id} className="rounded-xl p-2.5 space-y-1.5" style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line)' }}>
              <div className="font-medium text-[11px]" style={{ color: 'var(--v-text)' }}>{cp.label}</div>
              <div className="flex items-center justify-between">
                <span className="truncate text-[10px] font-mono" style={{ color: 'var(--v-faint)' }}>{cp.files.map((f) => f.relativePath).join(', ')}</span>
                <button
                  onClick={() => restore(cp.id)}
                  className="shrink-0 flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                >
                  <RotateCcw className="h-3 w-3" /> Undo
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function FilesTab({ workspacePath }: { workspacePath: string }) {
  const [tree, setTree] = useState<FileNode[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [activePath, setActivePath] = useState('');
  const [content, setContent] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!workspacePath) return;
    api<{ tree: FileNode[] }>(`/api/files/tree?workspace=${encodeURIComponent(workspacePath)}&maxDepth=3`)
      .then((d) => setTree(d.tree))
      .catch(() => {});
  }, [workspacePath]);

  const openFile = async (rel: string) => {
    const res = await api<{ content: string }>(`/api/files/read?workspace=${encodeURIComponent(workspacePath)}&path=${encodeURIComponent(rel)}`);
    setActivePath(rel);
    setContent(res.content);
  };

  const save = async () => {
    if (!activePath) return;
    await api('/api/files/write', { method: 'POST', body: JSON.stringify({ workspacePath, path: activePath, content }) });
    setSavedMsg('Saved');
    setTimeout(() => setSavedMsg(''), 1500);
  };

  const renderNodes = (nodes: FileNode[], depth = 0) =>
    nodes.map((n) => {
      const isDir = n.type === 'directory';
      const isOpen = expanded[n.relativePath];
      return (
        <div key={n.relativePath}>
          <button
            onClick={() => (isDir ? setExpanded((p) => ({ ...p, [n.relativePath]: !p[n.relativePath] })) : openFile(n.relativePath))}
            style={{ paddingLeft: `${8 + depth * 12}px`, color: activePath === n.relativePath ? 'var(--v-text)' : 'var(--v-soft)' }}
            className="flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-xs hover:bg-[var(--v-hover)]"
          >
            {isDir ? (isOpen ? <ChevronDown className="h-3 w-3 opacity-60" /> : <ChevronRight className="h-3 w-3 opacity-60" />) : <span className="w-3" />}
            {isDir ? (isOpen ? <FolderOpen className="h-3.5 w-3.5 text-amber-400" /> : <Folder className="h-3.5 w-3.5 text-amber-400" />) : <FileCode2 className="h-3.5 w-3.5 text-sky-400" />}
            <span className="truncate">{n.name}</span>
          </button>
          {isDir && isOpen && n.children && renderNodes(n.children, depth + 1)}
        </div>
      );
    });

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className={`overflow-y-auto p-2 ${activePath ? 'h-48 shrink-0' : 'flex-1'}`} style={{ borderBottom: activePath ? '1px solid var(--v-line)' : 'none' }}>
        {renderNodes(tree)}
      </div>
      {activePath && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3 py-1.5 text-[11px]" style={{ borderBottom: '1px solid var(--v-line)' }}>
            <span className="truncate font-mono" style={{ color: 'var(--v-muted)' }}>{activePath}</span>
            <div className="flex items-center gap-2">
              {savedMsg && <span className="text-emerald-400">{savedMsg}</span>}
              <button onClick={save} className="v-pill-btn flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-medium">
                <Save className="h-3 w-3" /> Save
              </button>
            </div>
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
            className="flex-1 resize-none bg-transparent p-3 font-mono text-[11.5px] leading-relaxed focus:outline-none"
            style={{ color: 'var(--v-text)', background: 'var(--v-canvas)' }}
          />
        </div>
      )}
    </div>
  );
}

function BrowserTab({ workspacePath }: { workspacePath: string }) {
  const [url, setUrl] = useState('http://localhost:5173');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [servers, setServers] = useState<Array<{ port: number; url: string }>>([]);
  const [managedRunning, setManagedRunning] = useState(false);
  const [key, setKey] = useState(0);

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

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1.5 px-2.5 py-2" style={{ borderBottom: '1px solid var(--v-line)' }}>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="min-w-0 flex-1 rounded-full px-3 py-1 font-mono text-[11px] focus:outline-none"
          style={{ background: 'var(--v-field)', color: 'var(--v-text)', border: '1px solid var(--v-line)' }}
        />
        <button onClick={() => setKey((k) => k + 1)} className="rounded-lg p-1 hover:bg-[var(--v-hover)]" style={{ color: 'var(--v-muted)' }}><RefreshCw className="h-3.5 w-3.5" /></button>
        <button onClick={() => setViewport('desktop')} className="rounded-lg p-1" style={{ color: viewport === 'desktop' ? 'var(--v-text)' : 'var(--v-faint)' }}><Monitor className="h-3.5 w-3.5" /></button>
        <button onClick={() => setViewport('tablet')} className="rounded-lg p-1" style={{ color: viewport === 'tablet' ? 'var(--v-text)' : 'var(--v-faint)' }}><Tablet className="h-3.5 w-3.5" /></button>
        <button onClick={() => setViewport('mobile')} className="rounded-lg p-1" style={{ color: viewport === 'mobile' ? 'var(--v-text)' : 'var(--v-faint)' }}><Smartphone className="h-3.5 w-3.5" /></button>
      </div>
      <div className="flex items-center justify-between px-2.5 py-1.5 text-[10px]" style={{ borderBottom: '1px solid var(--v-line)', color: 'var(--v-muted)' }}>
        <span>{servers.length ? `${servers.length} running port(s)` : 'No local server detected'}</span>
        {managedRunning ? (
          <button onClick={() => api('/api/preview/stop', { method: 'POST' }).then(detect)} className="flex items-center gap-1 text-rose-400"><Square className="h-3 w-3" /> Stop</button>
        ) : (
          <button onClick={() => api('/api/preview/start', { method: 'POST', body: JSON.stringify({ workspacePath, command: 'npm run dev' }) }).then(detect)} className="flex items-center gap-1 text-emerald-400"><Play className="h-3 w-3" /> Start dev</button>
        )}
      </div>
      <div className="flex flex-1 justify-center overflow-auto p-2" style={{ background: 'var(--v-canvas)' }}>
        <iframe
          key={key}
          src={url}
          title="Vectorai Live Preview"
          className="h-full rounded-xl bg-white"
          style={{
            width: viewport === 'mobile' ? '375px' : viewport === 'tablet' ? '768px' : '100%',
            border: '1px solid var(--v-line)',
          }}
        />
      </div>
    </div>
  );
}

function TasksTab({ workspacePath: _ws }: { workspacePath: string }) {
  const [logs, setLogs] = useState<Array<{ id: string; source: string; tool_name: string; status: string; duration_ms: number; result_preview: string }>>([]);

  useEffect(() => {
    api<{ logs: typeof logs }>('/api/logs/tools').then((d) => setLogs(d.logs)).catch(() => {});
  }, []);

  return (
    <div className="h-full overflow-y-auto p-3 space-y-2 text-xs">
      <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-muted)' }}>Recent Tool Activity</div>
      {logs.length === 0 ? (
        <div className="rounded-xl p-4 text-center text-[11px]" style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line)', color: 'var(--v-muted)' }}>
          Tool executions from Chat and Crew appear here in real time.
        </div>
      ) : (
        logs.map((l) => (
          <div key={l.id} className="rounded-xl p-2.5 space-y-1" style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line)' }}>
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span style={{ color: 'var(--v-text)' }}>{l.tool_name}</span>
              <span className={l.status === 'ok' ? 'text-emerald-400' : 'text-rose-400'}>{l.status} · {l.duration_ms}ms</span>
            </div>
            <div className="truncate text-[10px]" style={{ color: 'var(--v-faint)' }}>{l.source} — {l.result_preview}</div>
          </div>
        ))
      )}
    </div>
  );
}
