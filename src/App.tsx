import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Blocks,
  Brain,
  ChevronDown,
  FolderGit2,
  FolderOpen,
  GitBranch,
  GitFork,
  MessageSquarePlus,
  Moon,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pin,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from './api.ts';
import { BottomPanel } from './components/BottomPanel.tsx';
import { ChatView } from './components/ChatView.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { CrewView } from './components/CrewView.tsx';
import { ExtensionsView } from './components/ExtensionsView.tsx';
import { MemoryView } from './components/MemoryView.tsx';
import { ProjectsView } from './components/ProjectsView.tsx';
import { RightPanel } from './components/RightPanel.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { applyThemePreset, THEME_PRESETS } from './themes.ts';
import type { BottomTab, Conversation, GitStatus, NavSection, Provider, RightPanelTab, SavedPrompt, UsageSummary } from './types.ts';

const IDEA_GROUPS = [
  [
    { title: 'Audit this codebase', prompt: 'Inspect the repository structure, entry points, and architecture. Summarize the stack and the top 5 improvements worth making.' },
    { title: 'Review my latest changes', prompt: 'Review the current git diff for bugs, security risks, and missing edge cases. Suggest concrete fixes.' },
    { title: 'Write missing tests', prompt: 'Find critical untested logic in this project and write focused automated tests.' },
    { title: 'Fix a bug or error', prompt: 'Help me trace the root cause of an issue in this workspace and apply a clean fix.' },
  ],
  [
    { title: 'Design a new feature', prompt: 'Plan and implement a small, clean feature that fits this repository’s existing conventions.' },
    { title: 'Improve performance', prompt: 'Look for obvious bottlenecks, unnecessary re-renders, or slow queries in this workspace.' },
    { title: 'Update documentation', prompt: 'Read the codebase and update README.md so setup, architecture, and scripts are accurate.' },
    { title: 'Security check', prompt: 'Audit this project for path traversal, command injection, secret leakage, and input validation gaps.' },
  ],
];

export function App() {
  const [nav, setNav] = useState<NavSection>('home');
  const [navHistory, setNavHistory] = useState<NavSection[]>(['home']);
  const [navIdx, setNavIdx] = useState(0);

  const [themeKey, setThemeKey] = useState<string>(() => localStorage.getItem('vectorai_theme') || 'graphite');
  const [workspacePath, setWorkspacePath] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [prompts, setPrompts] = useState<SavedPrompt[]>([]);
  const [changedFilesCount, setChangedFilesCount] = useState(0);

  const [showSidebar, setShowSidebar] = useState(true);
  const [showRight, setShowRight] = useState(false);
  const [rightTab, setRightTab] = useState<RightPanelTab>('review');
  const [showBottom, setShowBottom] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomTab>('terminal');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [projectExpanded, setProjectExpanded] = useState(true);

  const [homeDraft, setHomeDraft] = useState('');
  const [ideaPage, setIdeaPage] = useState(0);

  const navigate = (next: NavSection) => {
    setNav(next);
    setNavHistory((prev) => {
      const sliced = prev.slice(0, navIdx + 1);
      if (sliced[sliced.length - 1] === next) return sliced;
      const updated = [...sliced, next];
      setNavIdx(updated.length - 1);
      return updated;
    });
  };

  const goBack = () => {
    if (navIdx > 0) {
      setNavIdx(navIdx - 1);
      setNav(navHistory[navIdx - 1]);
    }
  };

  const goForward = () => {
    if (navIdx < navHistory.length - 1) {
      setNavIdx(navIdx + 1);
      setNav(navHistory[navIdx + 1]);
    }
  };

  const selectTheme = (key: string) => {
    setThemeKey(key);
    localStorage.setItem('vectorai_theme', key);
    applyThemePreset(key);
  };

  useEffect(() => {
    applyThemePreset(themeKey);
  }, [themeKey]);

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
    if (wsRes.activeWorkspace) {
      api<GitStatus>(`/api/git/status?workspace=${encodeURIComponent(wsRes.activeWorkspace)}`)
        .then((st) => setChangedFilesCount(st.files.length))
        .catch(() => {});
    }
  };

  const loadConversations = async () => {
    const res = await api<{ conversations: Conversation[] }>('/api/conversations');
    setConversations(res.conversations);
  };

  useEffect(() => {
    loadMeta().catch(() => {});
    loadConversations().catch(() => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      if (k === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (k === '`') {
        e.preventDefault();
        setShowBottom((v) => !v);
      } else if (k === 'b') {
        e.preventDefault();
        setShowSidebar((v) => !v);
      } else if (k === 'j') {
        e.preventDefault();
        setShowRight((v) => !v);
      } else if (k === 'n') {
        e.preventDefault();
        navigate('home');
        setActiveConvId('');
      } else if (k === ',') {
        e.preventDefault();
        navigate('settings');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navIdx, navHistory]);

  const createConv = async (title = 'New task'): Promise<Conversation> => {
    const conv = await api<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title, workspacePath, providerId: selectedProviderId || undefined }),
    });
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    navigate('chat');
    return conv;
  };

  const startFromHome = async (promptText: string) => {
    const text = promptText.trim();
    if (!text) return;
    setHomeDraft('');
    const conv = await createConv(text.slice(0, 60));
    // Store initial draft via sessionStorage so ChatView can auto-send if desired
    sessionStorage.setItem(`vectorai_autosend_${conv.id}`, text);
    setActiveConvId(conv.id);
    navigate('chat');
  };

  const forkActiveConv = async () => {
    if (!activeConvId) return;
    const forked = await api<Conversation>(`/api/conversations/${activeConvId}/fork`, { method: 'POST' });
    setConversations((prev) => [forked, ...prev]);
    setActiveConvId(forked.id);
    navigate('chat');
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
    loadMeta().catch(() => {});
  };

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;
  const projectName = workspacePath.split(/[/\\]/).pop() || 'Project';
  const currentPreset = THEME_PRESETS.find((p) => p.key === themeKey) ?? THEME_PRESETS[0];
  const readyCount = providers.filter((p) => p.hasKey || p.lastStatus === 'ok' || p.kind === 'ollama' || p.kind === 'lmstudio').length;
  const ideas = IDEA_GROUPS[ideaPage % IDEA_GROUPS.length];

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ background: 'var(--v-canvas)', color: 'var(--v-text)' }}>
      {/* Collapsible Left Sidebar */}
      {showSidebar && (
        <aside
          className="flex w-[248px] shrink-0 flex-col select-none"
          style={{ background: 'var(--v-sidebar)', borderRight: '1px solid var(--v-line)' }}
        >
          {/* Brand */}
          <div className="flex h-12 items-center justify-between px-3">
            <button onClick={() => navigate('home')} className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[var(--v-hover)]">
              <div
                className="flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold"
                style={{ background: 'var(--v-accent)', color: 'var(--v-on-accent)' }}
              >
                V
              </div>
              <span className="text-[14px] font-semibold tracking-tight" style={{ color: 'var(--v-text)' }}>
                Vectorai
              </span>
            </button>
            <button
              onClick={() => setShowSidebar(false)}
              title="Toggle sidebar (Ctrl+B)"
              className="rounded-lg p-1.5 hover:bg-[var(--v-hover)]"
              style={{ color: 'var(--v-muted)' }}
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          </div>

          {/* Primary Actions */}
          <div className="px-2.5 space-y-1">
            <button
              onClick={() => {
                setActiveConvId('');
                navigate('home');
              }}
              className="v-btn flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--v-hover)]"
              style={{ background: nav === 'home' ? 'var(--v-selected)' : 'transparent', color: 'var(--v-text)' }}
            >
              <MessageSquarePlus className="h-4 w-4" />
              <span>New task</span>
              <span className="ml-auto text-[10px]" style={{ color: 'var(--v-faint)' }}>Ctrl+N</span>
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              className="v-btn flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[var(--v-hover)]"
              style={{ color: 'var(--v-muted)' }}
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
              <span className="ml-auto text-[10px]" style={{ color: 'var(--v-faint)' }}>Ctrl+K</span>
            </button>
          </div>

          {/* Feature Nav */}
          <div className="mt-3 px-2.5 space-y-0.5">
            {(
              [
                ['crew', 'Crew', Users],
                ['projects', 'Code Editor', FolderGit2],
                ['memory', 'Memory', Brain],
                ['extensions', 'Extensions', Blocks],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = nav === id;
              return (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  className="v-btn flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium hover:bg-[var(--v-hover)]"
                  style={{ background: active ? 'var(--v-selected)' : 'transparent', color: active ? 'var(--v-text)' : 'var(--v-muted)' }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Projects & Thread List */}
          <div className="mt-4 flex flex-1 flex-col overflow-hidden px-2.5">
            <div className="mb-1.5 flex items-center justify-between px-2">
              <span className="text-[11px] font-medium" style={{ color: 'var(--v-faint)' }}>Projects</span>
              <button onClick={openFolder} title="Open folder" className="rounded p-1 hover:bg-[var(--v-hover)]" style={{ color: 'var(--v-muted)' }}>
                <FolderOpen className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              onClick={() => setProjectExpanded((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-[var(--v-hover)]"
              style={{ color: 'var(--v-soft)' }}
              title={workspacePath}
            >
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${projectExpanded ? '' : '-rotate-90'}`} style={{ color: 'var(--v-faint)' }} />
              <span className="truncate">{projectName}</span>
            </button>

            {projectExpanded && (
              <div className="mt-0.5 flex-1 overflow-y-auto space-y-0.5 pl-2">
                {conversations.length === 0 && (
                  <div className="px-3 py-2 text-[11px]" style={{ color: 'var(--v-faint)' }}>
                    No tasks yet
                  </div>
                )}
                {conversations.map((c) => {
                  const active = activeConvId === c.id && nav === 'chat';
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        setActiveConvId(c.id);
                        navigate('chat');
                      }}
                      className="group flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs cursor-pointer hover:bg-[var(--v-hover)]"
                      style={{ background: active ? 'var(--v-selected)' : 'transparent', color: active ? 'var(--v-text)' : 'var(--v-muted)' }}
                    >
                      {c.pinned && <Pin className="h-3 w-3 shrink-0 text-amber-400" />}
                      <span className="truncate flex-1">{c.title}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          api(`/api/conversations/${c.id}`, { method: 'PUT', body: JSON.stringify({ pinned: !c.pinned }) }).then(loadConversations);
                        }}
                        className="hidden group-hover:block hover:text-amber-400"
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
                        className="hidden group-hover:block hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Sidebar */}
          <div className="flex items-center justify-between p-2.5" style={{ borderTop: '1px solid var(--v-line)' }}>
            <button
              onClick={() => navigate('settings')}
              className="v-btn flex flex-1 items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--v-hover)]"
              style={{ color: nav === 'settings' ? 'var(--v-text)' : 'var(--v-muted)' }}
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </button>
            <button
              onClick={() => selectTheme(currentPreset.dark ? 'paper' : 'graphite')}
              title={`Switch to ${currentPreset.dark ? 'Paper (Light)' : 'Graphite (Dark)'}`}
              className="rounded-lg p-1.5 hover:bg-[var(--v-hover)]"
              style={{ color: 'var(--v-muted)' }}
            >
              {currentPreset.dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </aside>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Bar (48px) */}
        <header
          className="flex h-12 shrink-0 items-center justify-between px-3"
          style={{ borderBottom: '1px solid var(--v-line)', background: 'var(--v-canvas)' }}
        >
          <div className="flex items-center gap-1 min-w-0">
            {!showSidebar && (
              <button onClick={() => setShowSidebar(true)} title="Show sidebar (Ctrl+B)" className="rounded-lg p-1.5 hover:bg-[var(--v-hover)]" style={{ color: 'var(--v-muted)' }}>
                <PanelLeft className="h-4 w-4" />
              </button>
            )}
            <button onClick={goBack} disabled={navIdx <= 0} className="rounded-lg p-1.5 hover:bg-[var(--v-hover)] disabled:opacity-30" style={{ color: 'var(--v-muted)' }}>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button onClick={goForward} disabled={navIdx >= navHistory.length - 1} className="rounded-lg p-1.5 hover:bg-[var(--v-hover)] disabled:opacity-30" style={{ color: 'var(--v-muted)' }}>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <div className="ml-2 flex items-center gap-1.5 text-xs min-w-0">
              <span className="font-medium shrink-0" style={{ color: 'var(--v-muted)' }}>{projectName}</span>
              {activeConv && nav === 'chat' && (
                <>
                  <span style={{ color: 'var(--v-faint)' }}>/</span>
                  <span className="truncate font-medium" style={{ color: 'var(--v-text)' }}>{activeConv.title}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeConv && nav === 'chat' && (
              <button
                onClick={forkActiveConv}
                title="Fork conversation into a new branch"
                className="v-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--v-hover)]"
                style={{ border: '1px solid var(--v-line)', color: 'var(--v-soft)' }}
              >
                <GitFork className="h-3 w-3" /> Fork
              </button>
            )}
            <button
              onClick={() => {
                setShowRight(true);
                setRightTab('review');
              }}
              title="Open Review panel"
              className="v-btn flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--v-hover)]"
              style={{ border: '1px solid var(--v-line)', color: changedFilesCount > 0 ? '#fbbf24' : 'var(--v-muted)' }}
            >
              <GitBranch className="h-3 w-3" />
              {changedFilesCount > 0 ? `${changedFilesCount} changed` : 'Review'}
            </button>
            <button
              onClick={() => setShowBottom((v) => !v)}
              title="Toggle Terminal & Bottom Panel (Ctrl+`)"
              className="rounded-lg p-1.5 hover:bg-[var(--v-hover)]"
              style={{ color: showBottom ? 'var(--v-text)' : 'var(--v-muted)' }}
            >
              <PanelBottom className="h-4 w-4" />
            </button>
            <button
              onClick={() => setShowRight((v) => !v)}
              title="Toggle Right Panel (Ctrl+J)"
              className="rounded-lg p-1.5 hover:bg-[var(--v-hover)]"
              style={{ color: showRight ? 'var(--v-text)' : 'var(--v-muted)' }}
            >
              <PanelRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Center + Right */}
        <div className="flex flex-1 overflow-hidden">
          <main className="flex-1 overflow-hidden">
            {nav === 'home' && (
              <div className="flex h-full flex-col items-center justify-center overflow-y-auto px-6 py-10">
                <div className="w-full max-w-2xl space-y-6">
                  <div className="text-center space-y-2">
                    <h1
                      className="text-3xl sm:text-4xl font-semibold tracking-tight"
                      style={{ color: 'var(--v-text)', letterSpacing: '-0.035em' }}
                    >
                      What should we build?
                    </h1>
                    <p className="text-sm" style={{ color: 'var(--v-muted)' }}>
                      Open a folder, describe the task, and inspect every edit before you commit.
                    </p>
                  </div>

                  {/* Signature Centered Composer */}
                  <div
                    className="rounded-3xl p-3 shadow-sm transition-colors"
                    style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line-strong)' }}
                  >
                    <textarea
                      value={homeDraft}
                      onChange={(e) => setHomeDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          startFromHome(homeDraft);
                        }
                      }}
                      rows={3}
                      placeholder="Ask Vectorai to read, edit, test, or review this project…"
                      className="w-full resize-none bg-transparent px-2 pt-1 text-[15px] leading-relaxed focus:outline-none"
                      style={{ color: 'var(--v-text)' }}
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={openFolder}
                          className="v-btn flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium hover:bg-[var(--v-hover)]"
                          style={{ background: 'var(--v-field)', border: '1px solid var(--v-line)', color: 'var(--v-soft)' }}
                        >
                          <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
                          {projectName}
                        </button>
                        <select
                          value={selectedProviderId}
                          onChange={(e) => setSelectedProviderId(e.target.value)}
                          className="rounded-full px-3 py-1 text-xs font-medium focus:outline-none"
                          style={{ background: 'var(--v-field)', border: '1px solid var(--v-line)', color: 'var(--v-soft)' }}
                        >
                          <option value="">Auto provider ({readyCount})</option>
                          {providers.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => navigate('crew')}
                          className="v-btn hidden sm:flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium hover:bg-[var(--v-hover)]"
                          style={{ color: 'var(--v-muted)' }}
                        >
                          <Users className="h-3.5 w-3.5" /> Crew
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => createConv('New task')}
                          title="Attach files in chat"
                          className="rounded-full p-2 hover:bg-[var(--v-hover)]"
                          style={{ color: 'var(--v-muted)' }}
                        >
                          <Paperclip className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => startFromHome(homeDraft || 'Inspect this repository and summarize its architecture.')}
                          className="v-pill-btn flex h-8 w-8 items-center justify-center"
                          title="Send task"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick-Start Idea Cards */}
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {ideas.map((idea) => (
                        <button
                          key={idea.title}
                          onClick={() => startFromHome(idea.prompt)}
                          className="v-btn rounded-2xl p-3.5 text-left hover:bg-[var(--v-hover)]"
                          style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line)' }}
                        >
                          <div className="text-xs font-semibold" style={{ color: 'var(--v-text)' }}>{idea.title}</div>
                          <div className="mt-1 line-clamp-2 text-[11px]" style={{ color: 'var(--v-muted)' }}>{idea.prompt}</div>
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-center">
                      <button
                        onClick={() => setIdeaPage((p) => p + 1)}
                        className="v-btn flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] hover:bg-[var(--v-hover)]"
                        style={{ color: 'var(--v-muted)' }}
                      >
                        <RefreshCw className="h-3 w-3" /> More ideas
                      </button>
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
                onCreateConversation={() => createConv('New task')}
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
                themeKey={themeKey}
                onSelectTheme={selectTheme}
                onRefresh={loadMeta}
              />
            )}
          </main>

          {showRight && (
            <RightPanel
              tab={rightTab}
              onChangeTab={setRightTab}
              onClose={() => setShowRight(false)}
              workspacePath={workspacePath}
              onChangedCount={setChangedFilesCount}
            />
          )}
        </div>

        {showBottom && (
          <BottomPanel
            tab={bottomTab}
            onChangeTab={setBottomTab}
            onClose={() => setShowBottom(false)}
            workspacePath={workspacePath}
          />
        )}
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        conversations={conversations}
        onNavigate={navigate}
        onNewChat={() => {
          setActiveConvId('');
          navigate('home');
        }}
        onSelectConversation={(id) => {
          setActiveConvId(id);
          navigate('chat');
        }}
        onOpenFolder={openFolder}
        onToggleBottom={() => setShowBottom((v) => !v)}
        onToggleRight={() => setShowRight((v) => !v)}
        onSelectTheme={selectTheme}
      />
    </div>
  );
}
