import { useEffect, useState } from 'react';
import {
  Blocks,
  Brain,
  FolderGit2,
  FolderOpen,
  Home,
  MessageSquare,
  PanelBottom,
  PanelRight,
  Pin,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from './api.ts';
import { BottomPanel } from './components/BottomPanel.tsx';
import { ChatView } from './components/ChatView.tsx';
import { CrewView } from './components/CrewView.tsx';
import { ExtensionsView } from './components/ExtensionsView.tsx';
import { MemoryView } from './components/MemoryView.tsx';
import { ProjectsView } from './components/ProjectsView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import type { BottomTab, Conversation, NavSection, Provider, SavedPrompt, UsageSummary } from './types.ts';

export function App() {
  const [nav, setNav] = useState<NavSection>('home');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [workspacePath, setWorkspacePath] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [prompts, setPrompts] = useState<SavedPrompt[]>([]);
  const [showBottom, setShowBottom] = useState(true);
  const [bottomTab, setBottomTab] = useState<BottomTab>('terminal');
  const [showRight, setShowRight] = useState(true);

  const loadMeta = async () => {
    const [wsRes, pRes, prRes] = await Promise.all([
      api<{ activeWorkspace: string }>('/api/workspaces'),
      api<{ providers: Provider[]; usage: UsageSummary }>('/api/providers'),
      api<{ prompts: SavedPrompt[] }>('/api/prompts'),
    ]);
    setWorkspacePath(wsRes.activeWorkspace);
    setProviders(pRes.providers);
    setUsage(pRes.usage);
    setPrompts(prRes.prompts);
  };

  const loadConversations = async (q = convSearch) => {
    const res = await api<{ conversations: Conversation[] }>(`/api/conversations${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    setConversations(res.conversations);
  };

  useEffect(() => {
    loadMeta().catch(() => {});
    loadConversations('').catch(() => {});
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === 'light') {
      html.classList.remove('dark');
      html.classList.add('light');
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
    }
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        setShowBottom((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const createConv = async (): Promise<Conversation> => {
    const conv = await api<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Chat', workspacePath }),
    });
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    setNav('chat');
    return conv;
  };

  const openFolder = async () => {
    let picked: string | null = null;
    if (window.vectoraiDesktop?.openFolder) {
      picked = await window.vectoraiDesktop.openFolder();
    } else {
      picked = window.prompt('Enter absolute path to project folder:', workspacePath);
    }
    if (!picked?.trim()) return;
    const res = await api<{ path: string }>('/api/workspaces/open', {
      method: 'POST',
      body: JSON.stringify({ path: picked.trim() }),
    });
    setWorkspacePath(res.path);
  };

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const readyProviders = providers.filter((p) => p.hasKey || p.lastStatus === 'ok' || p.kind === 'ollama' || p.kind === 'lmstudio');

  const navItems: Array<{ id: NavSection; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'AI Chat', icon: MessageSquare },
    { id: 'crew', label: 'Crew', icon: Users },
    { id: 'projects', label: 'Projects', icon: FolderGit2 },
    { id: 'memory', label: 'Memory', icon: Brain },
    { id: 'extensions', label: 'Extensions', icon: Blocks },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className={`flex h-screen w-screen overflow-hidden ${theme === 'light' ? 'bg-slate-50 text-slate-900' : 'bg-[#09090b] text-zinc-100'}`}>
      {/* Left Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-zinc-800/80 bg-[#0b0b0f]">
        <div className="flex h-12 items-center justify-between border-b border-zinc-800/80 px-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-500 text-zinc-950 font-black text-sm">
              V
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-zinc-100">Vectorai</div>
            </div>
          </div>
          <button
            onClick={createConv}
            title="New Chat"
            className="rounded-lg bg-zinc-900 p-1.5 text-zinc-300 ring-1 ring-zinc-800 hover:bg-zinc-800 hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="p-2 space-y-0.5">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setNav(id)}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                nav === id ? 'bg-emerald-500/15 text-emerald-300' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        {/* Conversations */}
        <div className="mt-2 flex flex-1 flex-col overflow-hidden border-t border-zinc-800/60 px-2 pt-2">
          <div className="mb-1.5 flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1">
            <Search className="h-3 w-3 text-zinc-500" />
            <input
              value={convSearch}
              onChange={(e) => {
                setConvSearch(e.target.value);
                loadConversations(e.target.value).catch(() => {});
              }}
              placeholder="Search chats…"
              className="w-full bg-transparent text-[11px] text-zinc-200 focus:outline-none"
            />
          </div>
          <div className="flex-1 overflow-y-auto space-y-0.5 pb-2">
            {conversations.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setActiveConvId(c.id);
                  setNav('chat');
                }}
                className={`group flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs cursor-pointer ${
                  activeConvId === c.id && nav === 'chat' ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-900'
                }`}
              >
                {c.pinned && <Pin className="h-3 w-3 text-amber-400 shrink-0" />}
                <span className="truncate flex-1">{c.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    api(`/api/conversations/${c.id}`, { method: 'PUT', body: JSON.stringify({ pinned: !c.pinned }) }).then(() => loadConversations());
                  }}
                  className="hidden group-hover:block text-zinc-500 hover:text-amber-300"
                  title="Pin"
                >
                  <Pin className="h-3 w-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    api(`/api/conversations/${c.id}`, { method: 'DELETE' }).then(() => {
                      if (activeConvId === c.id) setActiveConvId('');
                      loadConversations();
                    });
                  }}
                  className="hidden group-hover:block text-zinc-500 hover:text-rose-400"
                  title="Delete"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Workspace Footer */}
        <div className="border-t border-zinc-800/80 p-2.5">
          <button
            onClick={openFolder}
            className="flex w-full items-center gap-2 rounded-lg bg-zinc-900/90 px-2.5 py-2 text-left text-xs text-zinc-300 ring-1 ring-zinc-800 hover:border-emerald-500/40"
            title={workspacePath}
          >
            <FolderOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate font-mono text-[11px]">{workspacePath.split(/[/\\]/).pop() || 'Open Folder'}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 overflow-hidden">
            {nav === 'home' && (
              <div className="h-full overflow-y-auto p-8">
                <div className="mx-auto max-w-4xl space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h1 className="text-2xl font-bold tracking-tight text-zinc-100">Welcome to Vectorai</h1>
                      <p className="mt-1 text-sm text-zinc-400">
                        Multi-agent AI development environment · Workspace:{' '}
                        <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-emerald-300">{workspacePath}</code>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setShowBottom((v) => !v)} title="Toggle bottom panel (Ctrl+`)" className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-zinc-100">
                        <PanelBottom className="h-4 w-4" />
                      </button>
                      <button onClick={() => setShowRight((v) => !v)} title="Toggle right panel" className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-zinc-100">
                        <PanelRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <button onClick={createConv} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 text-left hover:border-emerald-500/40 transition-colors">
                      <Sparkles className="h-6 w-6 text-emerald-400 mb-3" />
                      <div className="text-sm font-semibold text-zinc-100">Start AI Chat</div>
                      <p className="mt-1 text-xs text-zinc-400">Stream answers with workspace file tools, memory, and undo checkpoints.</p>
                    </button>
                    <button onClick={() => setNav('crew')} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 text-left hover:border-sky-500/40 transition-colors">
                      <Users className="h-6 w-6 text-sky-400 mb-3" />
                      <div className="text-sm font-semibold text-zinc-100">Launch Crew Relay</div>
                      <p className="mt-1 text-xs text-zinc-400">Scout → Maker → Critic → Tester → Writer → Keeper with baton handoff.</p>
                    </button>
                    <button onClick={() => setNav('projects')} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 text-left hover:border-amber-500/40 transition-colors">
                      <FolderGit2 className="h-6 w-6 text-amber-400 mb-3" />
                      <div className="text-sm font-semibold text-zinc-100">Open Code Editor</div>
                      <p className="mt-1 text-xs text-zinc-400">Browse files, edit with tabs, search workspace, and restore checkpoints.</p>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Provider Readiness</div>
                      <div className="text-sm text-zinc-200">{readyProviders.length} of {providers.length} providers available</div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {providers.map((p) => (
                          <span key={p.id} className={`rounded px-2 py-0.5 text-[10px] font-mono ${p.hasKey || p.lastStatus === 'ok' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-zinc-800 text-zinc-500'}`}>
                            {p.name}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Shortcuts & Controls</div>
                      <div className="text-xs text-zinc-400 space-y-1">
                        <div><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">Ctrl + `</kbd> Toggle Terminal / Git / Preview panel</div>
                        <div><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">Ctrl + S</kbd> Save active file in editor</div>
                        <div><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-200">Enter</kbd> Send message in AI Chat</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {nav === 'chat' && (
              <ChatView
                conversation={activeConv}
                providers={providers}
                prompts={prompts}
                onRefreshConversations={() => loadConversations()}
                onCreateConversation={createConv}
              />
            )}
            {nav === 'crew' && <CrewView workspacePath={workspacePath} providers={providers} />}
            {nav === 'projects' && <ProjectsView workspacePath={workspacePath} onOpenFolder={openFolder} />}
            {nav === 'memory' && <MemoryView workspacePath={workspacePath} />}
            {nav === 'extensions' && <ExtensionsView />}
            {nav === 'settings' && (
              <SettingsView
                providers={providers}
                usage={usage}
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                onRefresh={loadMeta}
              />
            )}
          </main>

          {/* Right Context Panel */}
          {showRight && (
            <aside className="hidden xl:flex w-64 shrink-0 flex-col border-l border-zinc-800/80 bg-[#0b0b0f] p-3 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Workspace Context</span>
                <button onClick={() => setShowRight(false)} className="text-zinc-500 hover:text-zinc-200">
                  <PanelRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-xs space-y-1.5">
                <div className="text-[10px] text-zinc-500">Active Folder</div>
                <div className="font-mono text-[11px] text-emerald-300 break-all">{workspacePath || 'None'}</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-xs space-y-1.5">
                <div className="text-[10px] text-zinc-500">Usage</div>
                <div className="text-zinc-200">
                  {((usage?.totalTokensIn ?? 0) + (usage?.totalTokensOut ?? 0)).toLocaleString()} tokens
                </div>
                <div className="text-[11px] text-emerald-400">${(usage?.totalCostUsd ?? 0).toFixed(4)} est.</div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Quick Panels</div>
                <button onClick={() => { setShowBottom(true); setBottomTab('terminal'); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100">Open Terminal</button>
                <button onClick={() => { setShowBottom(true); setBottomTab('git'); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100">Open Git Status</button>
                <button onClick={() => { setShowBottom(true); setBottomTab('preview'); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100">Open Browser Preview</button>
              </div>
            </aside>
          )}
        </div>

        {/* Bottom Panel */}
        {showBottom && (
          <BottomPanel
            tab={bottomTab}
            onChangeTab={setBottomTab}
            onClose={() => setShowBottom(false)}
            workspacePath={workspacePath}
          />
        )}
      </div>
    </div>
  );
}
