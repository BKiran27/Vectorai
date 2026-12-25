import { useEffect, useState } from 'react';
import { Brain, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api.ts';
import type { MemoryItem } from '../types.ts';

const CATEGORIES = ['all', 'architecture', 'stack', 'files', 'conventions', 'instructions', 'decisions', 'bugs', 'tasks', 'handoff', 'notes'];

export function MemoryView({ workspacePath }: { workspacePath: string }) {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [newCat, setNewCat] = useState('architecture');
  const [showAdd, setShowAdd] = useState(false);

  const load = async () => {
    if (query.trim()) {
      const res = await api<{ items: MemoryItem[] }>(`/api/memory/search?q=${encodeURIComponent(query)}&workspace=${encodeURIComponent(workspacePath)}`);
      setItems(res.items);
    } else {
      const res = await api<{ items: MemoryItem[] }>(`/api/memory?workspace=${encodeURIComponent(workspacePath)}&category=${category}`);
      setItems(res.items);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, [workspacePath, category]);

  const add = async () => {
    if (!title.trim() || !content.trim()) return;
    await api('/api/memory', {
      method: 'POST',
      body: JSON.stringify({ workspacePath, category: newCat, title: title.trim(), content: content.trim() }),
    });
    setTitle('');
    setContent('');
    setShowAdd(false);
    load();
  };

  const togglePin = async (item: MemoryItem) => {
    await api(`/api/memory/${item.id}`, { method: 'PUT', body: JSON.stringify({ pinned: !item.pinned }) });
    load();
  };

  const remove = async (id: string) => {
    await api(`/api/memory/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/80 px-4">
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-medium text-zinc-100">Persistent Project Memory</h2>
        </div>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          <Plus className="h-3.5 w-3.5" /> Add Memory
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-1 min-w-[220px] items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5">
            <Search className="h-3.5 w-3.5 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Test relevance retrieval (press Enter)…"
              className="w-full bg-transparent text-xs text-zinc-200 focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setQuery('');
              setCategory(e.target.value);
            }}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {showAdd && (
          <div className="rounded-xl border border-emerald-500/30 bg-zinc-900/70 p-4 space-y-2.5">
            <div className="flex gap-2">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (e.g. Auth strategy)" className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
              <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100">
                {CATEGORIES.filter((c) => c !== 'all').map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <textarea rows={3} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Decision, convention, architecture detail, or known bug…" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs text-zinc-100" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAdd(false)} className="rounded-lg bg-zinc-800 px-3 py-1 text-xs text-zinc-300">Cancel</button>
              <button onClick={add} className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-zinc-950">Save</button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-zinc-800 p-10 text-center text-xs text-zinc-500">
              No memory entries yet. Save architecture notes, conventions, or let Keeper record them after Crew runs.
            </div>
          )}
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">{item.category}</span>
                  {typeof item.score === 'number' && (
                    <span className="ml-1.5 text-[10px] text-zinc-500">score {item.score.toFixed(1)}</span>
                  )}
                  <h3 className="mt-1 text-sm font-semibold text-zinc-100">{item.title}</h3>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => togglePin(item)} className={`p-1 rounded ${item.pinned ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-200'}`}>
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => remove(item.id)} className="p-1 text-zinc-500 hover:text-rose-400">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-zinc-400 whitespace-pre-wrap">{item.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
