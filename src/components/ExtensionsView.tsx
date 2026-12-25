import { useEffect, useState } from 'react';
import { Blocks, CheckCircle2, Plug, Plus, RefreshCw, Sparkles, Trash2, XCircle } from 'lucide-react';
import { api } from '../api.ts';
import type { McpServer } from '../types.ts';

export function ExtensionsView() {
  const [servers, setServers] = useState<McpServer[]>([]);
  const [extensions, setExtensions] = useState<Array<{ id: string; name: string; version: string; description: string; enabled: number }>>([]);
  const [skills, setSkills] = useState<Array<{ id: string; name: string; description: string; content: string; enabled: number }>>([]);
  const [showAddMcp, setShowAddMcp] = useState(false);
  const [mcpForm, setMcpForm] = useState({ name: '', transport: 'stdio' as 'stdio' | 'http', command: '', args: '', url: '' });
  const [connectingId, setConnectingId] = useState('');
  const [skillForm, setSkillForm] = useState({ name: '', description: '', content: '' });
  const [showAddSkill, setShowAddSkill] = useState(false);

  const loadAll = async () => {
    const [mRes, eRes, sRes] = await Promise.all([
      api<{ servers: McpServer[] }>('/api/mcp/servers'),
      api<{ extensions: typeof extensions }>('/api/extensions'),
      api<{ skills: typeof skills }>('/api/skills'),
    ]);
    setServers(mRes.servers);
    setExtensions(eRes.extensions);
    setSkills(sRes.skills);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const addMcp = async () => {
    if (!mcpForm.name.trim()) return;
    await api('/api/mcp/servers', {
      method: 'POST',
      body: JSON.stringify({
        name: mcpForm.name,
        transport: mcpForm.transport,
        command: mcpForm.command,
        args: mcpForm.args ? mcpForm.args.split(/\s+/).filter(Boolean) : [],
        url: mcpForm.url,
      }),
    });
    setShowAddMcp(false);
    setMcpForm({ name: '', transport: 'stdio', command: '', args: '', url: '' });
    loadAll();
  };

  const connectMcp = async (id: string) => {
    setConnectingId(id);
    try {
      await api(`/api/mcp/servers/${id}/connect`, { method: 'POST' });
    } finally {
      setConnectingId('');
      loadAll();
    }
  };

  const addSkill = async () => {
    if (!skillForm.name.trim() || !skillForm.content.trim()) return;
    await api('/api/skills', { method: 'POST', body: JSON.stringify(skillForm) });
    setShowAddSkill(false);
    setSkillForm({ name: '', description: '', content: '' });
    loadAll();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/80 px-4">
        <div className="flex items-center gap-2">
          <Blocks className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-medium text-zinc-100">MCP Servers, Extensions & Skills</h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* MCP Servers */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Plug className="h-3.5 w-3.5 text-sky-400" /> MCP Servers (stdio & HTTP)
            </h3>
            <button onClick={() => setShowAddMcp((v) => !v)} className="flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-700">
              <Plus className="h-3.5 w-3.5" /> Register Server
            </button>
          </div>

          {showAddMcp && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Server name" value={mcpForm.name} onChange={(e) => setMcpForm({ ...mcpForm, name: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
                <select value={mcpForm.transport} onChange={(e) => setMcpForm({ ...mcpForm, transport: e.target.value as 'stdio' | 'http' })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100">
                  <option value="stdio">stdio</option>
                  <option value="http">HTTP (JSON-RPC / Streamable)</option>
                </select>
              </div>
              {mcpForm.transport === 'stdio' ? (
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Command (e.g. npx)" value={mcpForm.command} onChange={(e) => setMcpForm({ ...mcpForm, command: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
                  <input placeholder="Args (space separated)" value={mcpForm.args} onChange={(e) => setMcpForm({ ...mcpForm, args: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
                </div>
              ) : (
                <input placeholder="http://localhost:8080/mcp" value={mcpForm.url} onChange={(e) => setMcpForm({ ...mcpForm, url: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
              )}
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowAddMcp(false)} className="rounded-lg bg-zinc-800 px-3 py-1 text-xs text-zinc-300">Cancel</button>
                <button onClick={addMcp} className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-zinc-950">Add</button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {servers.length === 0 && (
              <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                No MCP servers registered yet. Servers are only marked operational after live connection and tool discovery succeed.
              </div>
            )}
            {servers.map((s) => (
              <div key={s.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {s.status === 'connected' ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : s.status === 'error' ? <XCircle className="h-4 w-4 text-rose-400" /> : <Plug className="h-4 w-4 text-zinc-500" />}
                    <span className="text-sm font-semibold text-zinc-100">{s.name}</span>
                    <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">{s.transport}</span>
                    <span className="text-[11px] text-zinc-500">{s.tools.length} tool(s)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => connectMcp(s.id)} className="flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-xs text-sky-300 hover:bg-sky-500/30">
                      <RefreshCw className={`h-3 w-3 ${connectingId === s.id ? 'animate-spin' : ''}`} />
                      Connect & Discover
                    </button>
                    <button onClick={() => api(`/api/mcp/servers/${s.id}`, { method: 'DELETE' }).then(loadAll)} className="text-zinc-500 hover:text-rose-400">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {s.lastError && <div className="mt-2 text-xs text-rose-300">{s.lastError}</div>}
                {s.tools.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.tools.map((t) => (
                      <span key={t.name} className="rounded bg-zinc-950 border border-zinc-800 px-2 py-0.5 font-mono text-[10px] text-emerald-300" title={t.description}>
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Extensions */}
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Built-in Extensions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {extensions.map((ext) => (
              <div key={ext.id} className="flex items-start justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5">
                <div>
                  <div className="text-sm font-semibold text-zinc-100">{ext.name} <span className="text-[10px] text-zinc-500 font-mono">v{ext.version}</span></div>
                  <p className="mt-1 text-xs text-zinc-400">{ext.description}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(ext.enabled)}
                  onChange={(e) => api(`/api/extensions/${ext.id}/toggle`, { method: 'POST', body: JSON.stringify({ enabled: e.target.checked }) }).then(loadAll)}
                  className="accent-emerald-500 mt-1"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Skills */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Prompt Skills
            </h3>
            <button onClick={() => setShowAddSkill((v) => !v)} className="flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-700">
              <Plus className="h-3.5 w-3.5" /> New Skill
            </button>
          </div>
          {showAddSkill && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-2">
              <input placeholder="Skill name" value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
              <input placeholder="Description" value={skillForm.description} onChange={(e) => setSkillForm({ ...skillForm, description: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
              <textarea rows={3} placeholder="Instructions injected into system prompt when enabled…" value={skillForm.content} onChange={(e) => setSkillForm({ ...skillForm, content: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs text-zinc-100" />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowAddSkill(false)} className="rounded-lg bg-zinc-800 px-3 py-1 text-xs text-zinc-300">Cancel</button>
                <button onClick={addSkill} className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-semibold text-zinc-950">Create</button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {skills.map((sk) => (
              <div key={sk.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-amber-300">{sk.name}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(sk.enabled)}
                      onChange={(e) => api(`/api/skills/${sk.id}/toggle`, { method: 'POST', body: JSON.stringify({ enabled: e.target.checked }) }).then(loadAll)}
                      className="accent-emerald-500"
                    />
                    <button onClick={() => api(`/api/skills/${sk.id}`, { method: 'DELETE' }).then(loadAll)} className="text-zinc-500 hover:text-rose-400">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-[11px] text-zinc-400">{sk.description}</div>
                <div className="text-[11px] text-zinc-500 line-clamp-2">{sk.content}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
