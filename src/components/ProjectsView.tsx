import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  History,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api.ts';
import type { Checkpoint, FileNode } from '../types.ts';

interface Tab {
  relativePath: string;
  content: string;
  savedContent: string;
}

interface Props {
  workspacePath: string;
  onOpenFolder: () => void;
}

export function ProjectsView({ workspacePath, onOpenFolder }: Props) {
  const [tree, setTree] = useState<FileNode[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activePath, setActivePath] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ relativePath: string; line: number; text: string }>>([]);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [showCheckpoints, setShowCheckpoints] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const loadTree = async () => {
    const res = await api<{ tree: FileNode[] }>(`/api/files/tree?workspace=${encodeURIComponent(workspacePath)}`);
    setTree(res.tree);
  };

  const loadCheckpoints = async () => {
    const res = await api<{ checkpoints: Checkpoint[] }>(`/api/checkpoints?workspace=${encodeURIComponent(workspacePath)}`);
    setCheckpoints(res.checkpoints);
  };

  useEffect(() => {
    if (!workspacePath) return;
    loadTree().catch(() => {});
    loadCheckpoints().catch(() => {});
  }, [workspacePath]);

  const openFile = async (rel: string) => {
    const existing = tabs.find((t) => t.relativePath === rel);
    if (existing) {
      setActivePath(rel);
      return;
    }
    try {
      const res = await api<{ content: string }>(`/api/files/read?workspace=${encodeURIComponent(workspacePath)}&path=${encodeURIComponent(rel)}`);
      setTabs((prev) => [...prev, { relativePath: rel, content: res.content, savedContent: res.content }]);
      setActivePath(rel);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const saveActive = async () => {
    const tab = tabs.find((t) => t.relativePath === activePath);
    if (!tab) return;
    await api('/api/files/write', {
      method: 'POST',
      body: JSON.stringify({ workspacePath, path: tab.relativePath, content: tab.content }),
    });
    setTabs((prev) => prev.map((t) => (t.relativePath === tab.relativePath ? { ...t, savedContent: t.content } : t)));
    setStatusMsg(`Saved ${tab.relativePath}`);
    setTimeout(() => setStatusMsg(''), 2000);
  };

  const newFile = async () => {
    const name = window.prompt('New file path (relative to workspace):');
    if (!name?.trim()) return;
    await api('/api/files/write', { method: 'POST', body: JSON.stringify({ workspacePath, path: name.trim(), content: '' }) });
    await loadTree();
    openFile(name.trim());
  };

  const newFolder = async () => {
    const name = window.prompt('New folder path (relative to workspace):');
    if (!name?.trim()) return;
    await api('/api/files/mkdir', { method: 'POST', body: JSON.stringify({ workspacePath, path: name.trim() }) });
    loadTree();
  };

  const deleteEntry = async (rel: string) => {
    if (!window.confirm(`Delete "${rel}"?`)) return;
    await api(`/api/files?workspace=${encodeURIComponent(workspacePath)}&path=${encodeURIComponent(rel)}`, { method: 'DELETE' });
    setTabs((prev) => prev.filter((t) => t.relativePath !== rel));
    if (activePath === rel) setActivePath('');
    loadTree();
  };

  const runSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const res = await api<{ matches: Array<{ relativePath: string; line: number; text: string }> }>(
      `/api/files/search?workspace=${encodeURIComponent(workspacePath)}&q=${encodeURIComponent(searchQuery)}`,
    );
    setSearchResults(res.matches);
  };

  const restoreCp = async (id: string) => {
    await api(`/api/checkpoints/${id}/restore`, { method: 'POST' });
    setStatusMsg('Checkpoint restored');
    loadTree();
    if (activePath) {
      const res = await api<{ content: string }>(`/api/files/read?workspace=${encodeURIComponent(workspacePath)}&path=${encodeURIComponent(activePath)}`).catch(() => null);
      if (res) {
        setTabs((prev) => prev.map((t) => (t.relativePath === activePath ? { ...t, content: res.content, savedContent: res.content } : t)));
      }
    }
  };

  const activeTab = tabs.find((t) => t.relativePath === activePath);

  const renderNodes = (nodes: FileNode[], depth = 0) =>
    nodes.map((node) => {
      const isDir = node.type === 'directory';
      const isOpen = expanded[node.relativePath];
      return (
        <div key={node.relativePath}>
          <div
            style={{ paddingLeft: `${8 + depth * 12}px` }}
            className={`group flex items-center gap-1.5 rounded-md py-1 pr-2 text-xs cursor-pointer hover:bg-zinc-800/70 ${
              activePath === node.relativePath ? 'bg-zinc-800 text-emerald-300' : 'text-zinc-300'
            }`}
            onClick={() => {
              if (isDir) setExpanded((p) => ({ ...p, [node.relativePath]: !p[node.relativePath] }));
              else openFile(node.relativePath);
            }}
          >
            {isDir ? (
              isOpen ? <ChevronDown className="h-3.5 w-3.5 text-zinc-500 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            {isDir ? (
              isOpen ? <FolderOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" /> : <Folder className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            ) : (
              <FileCode2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            )}
            <span className="truncate flex-1">{node.name}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                deleteEntry(node.relativePath);
              }}
              className="hidden group-hover:block text-zinc-500 hover:text-rose-400"
              title="Delete"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
          {isDir && isOpen && node.children && renderNodes(node.children, depth + 1)}
        </div>
      );
    });

  return (
    <div className="flex h-full overflow-hidden">
      {/* File Explorer */}
      <div className="flex w-64 shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-950/40">
        <div className="flex h-11 items-center justify-between border-b border-zinc-800/80 px-3">
          <span className="truncate text-xs font-semibold text-zinc-200" title={workspacePath}>
            {workspacePath.split(/[/\\]/).pop() || 'Project'}
          </span>
          <div className="flex items-center gap-1">
            <button onClick={newFile} title="New file" className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
              <FilePlus className="h-3.5 w-3.5" />
            </button>
            <button onClick={newFolder} title="New folder" className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setShowCheckpoints((v) => !v)} title="Checkpoints / Undo" className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
              <History className="h-3.5 w-3.5" />
            </button>
            <button onClick={onOpenFolder} title="Open folder" className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100">
              <FolderOpen className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="p-2 border-b border-zinc-800/60">
          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runSearch()}
              placeholder="Search files…"
              className="w-full bg-transparent text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5">
          {searchResults.length > 0 ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 text-[10px] text-zinc-500">
                <span>{searchResults.length} matches</span>
                <button onClick={() => setSearchResults([])}>Clear</button>
              </div>
              {searchResults.map((m, i) => (
                <button
                  key={i}
                  onClick={() => openFile(m.relativePath)}
                  className="block w-full rounded px-2 py-1 text-left hover:bg-zinc-800"
                >
                  <div className="truncate text-[11px] text-emerald-300 font-mono">{m.relativePath}:{m.line}</div>
                  <div className="truncate text-[10px] text-zinc-500">{m.text}</div>
                </button>
              ))}
            </div>
          ) : (
            renderNodes(tree)
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Tabs */}
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-zinc-800/80 bg-zinc-950/60 px-2">
          <div className="flex items-center gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const dirty = tab.content !== tab.savedContent;
              return (
                <div
                  key={tab.relativePath}
                  onClick={() => setActivePath(tab.relativePath)}
                  className={`flex items-center gap-1.5 rounded-t-md border-b-2 px-3 py-1.5 text-xs cursor-pointer ${
                    activePath === tab.relativePath
                      ? 'border-emerald-400 bg-zinc-900 text-zinc-100'
                      : 'border-transparent text-zinc-400 hover:bg-zinc-900/50'
                  }`}
                >
                  <span className="font-mono">{tab.relativePath.split('/').pop()}</span>
                  {dirty && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setTabs((prev) => prev.filter((t) => t.relativePath !== tab.relativePath));
                      if (activePath === tab.relativePath) setActivePath('');
                    }}
                    className="text-zinc-500 hover:text-zinc-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            {statusMsg && <span className="text-[11px] text-emerald-400">{statusMsg}</span>}
            {activeTab && (
              <button
                onClick={saveActive}
                className="flex items-center gap-1 rounded-md bg-emerald-500/20 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/30"
              >
                <Save className="h-3.5 w-3.5" /> Save
              </button>
            )}
          </div>
        </div>

        {/* Code Area */}
        <div className="relative flex-1 overflow-hidden bg-[#0c0c0f]">
          {activeTab ? (
            <textarea
              value={activeTab.content}
              onChange={(e) => {
                const val = e.target.value;
                setTabs((prev) => prev.map((t) => (t.relativePath === activeTab.relativePath ? { ...t, content: val } : t)));
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                  e.preventDefault();
                  saveActive();
                }
              }}
              spellCheck={false}
              className="h-full w-full resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed text-zinc-200 focus:outline-none"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-zinc-500 text-sm">
              <FileCode2 className="h-8 w-8 mb-2 opacity-40" />
              Select a file from the explorer to inspect or edit.
            </div>
          )}

          {showCheckpoints && (
            <div className="absolute right-0 top-0 bottom-0 w-72 border-l border-zinc-800 bg-zinc-950 p-3 overflow-y-auto shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">Checkpoints & Undo</span>
                <button onClick={() => setShowCheckpoints(false)}><X className="h-3.5 w-3.5 text-zinc-400" /></button>
              </div>
              <div className="space-y-2">
                {checkpoints.length === 0 && <div className="text-xs text-zinc-500">No checkpoints saved yet.</div>}
                {checkpoints.map((cp) => (
                  <div key={cp.id} className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2.5 text-xs">
                    <div className="font-medium text-zinc-200">{cp.label}</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{cp.files.map((f) => f.relativePath).join(', ')}</div>
                    <button
                      onClick={() => restoreCp(cp.id)}
                      className="mt-2 flex items-center gap-1 rounded bg-amber-500/20 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/30"
                    >
                      <RotateCcw className="h-3 w-3" /> Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
