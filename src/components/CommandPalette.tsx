import { useEffect, useState } from 'react';
import {
  Blocks,
  Brain,
  FolderGit2,
  FolderOpen,
  MessageSquarePlus,
  Palette,
  PanelBottom,
  PanelRight,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { Conversation, NavSection } from '../types.ts';
import { THEME_PRESETS } from '../themes.ts';

interface Props {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  onNavigate: (nav: NavSection) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onOpenFolder: () => void;
  onToggleBottom: () => void;
  onToggleRight: () => void;
  onSelectTheme: (key: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  conversations,
  onNavigate,
  onNewChat,
  onSelectConversation,
  onOpenFolder,
  onToggleBottom,
  onToggleRight,
  onSelectTheme,
}: Props) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const actions = [
    { id: 'new', label: 'New task / chat', group: 'Actions', icon: MessageSquarePlus, run: onNewChat },
    { id: 'folder', label: 'Open project folder…', group: 'Actions', icon: FolderOpen, run: onOpenFolder },
    { id: 'bottom', label: 'Toggle Terminal & Bottom Panel', group: 'Actions', icon: PanelBottom, run: onToggleBottom },
    { id: 'right', label: 'Toggle Right Inspector Panel', group: 'Actions', icon: PanelRight, run: onToggleRight },
    { id: 'nav-crew', label: 'Go to Crew', group: 'Navigation', icon: Users, run: () => onNavigate('crew') },
    { id: 'nav-projects', label: 'Go to Projects / Editor', group: 'Navigation', icon: FolderGit2, run: () => onNavigate('projects') },
    { id: 'nav-memory', label: 'Go to Memory', group: 'Navigation', icon: Brain, run: () => onNavigate('memory') },
    { id: 'nav-ext', label: 'Go to Extensions & MCP', group: 'Navigation', icon: Blocks, run: () => onNavigate('extensions') },
    { id: 'nav-settings', label: 'Go to Settings & Providers', group: 'Navigation', icon: Settings, run: () => onNavigate('settings') },
    ...THEME_PRESETS.map((p) => ({
      id: `theme-${p.key}`,
      label: `Theme: ${p.label} (${p.dark ? 'Dark' : 'Light'})`,
      group: 'Appearance',
      icon: Palette,
      run: () => onSelectTheme(p.key),
    })),
    ...conversations.slice(0, 8).map((c) => ({
      id: `conv-${c.id}`,
      label: c.title,
      group: 'Recent Tasks',
      icon: MessageSquarePlus,
      run: () => onSelectConversation(c.id),
    })),
  ];

  const q = query.trim().toLowerCase();
  const filtered = q ? actions.filter((a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)) : actions;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] p-4"
      style={{ background: 'rgba(0,0,0,0.48)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl"
        style={{ background: 'var(--v-menu)', border: '1px solid var(--v-line-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3" style={{ borderBottom: '1px solid var(--v-line)' }}>
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--v-muted)' }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks, jump to a panel, or switch theme…"
            className="w-full bg-transparent text-sm focus:outline-none"
            style={{ color: 'var(--v-text)' }}
          />
          <button onClick={onClose} className="rounded p-1" style={{ color: 'var(--v-muted)' }}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs" style={{ color: 'var(--v-muted)' }}>
              No matching commands
            </div>
          )}
          {filtered.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  item.run();
                  onClose();
                }}
                className="v-btn flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs hover:bg-[var(--v-hover)]"
                style={{ color: 'var(--v-text)' }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--v-muted)' }} />
                <span className="truncate flex-1">{item.label}</span>
                <span className="text-[10px]" style={{ color: 'var(--v-faint)' }}>{item.group}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
