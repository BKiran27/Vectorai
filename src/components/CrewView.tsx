import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Plus,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api, streamSse } from '../api.ts';
import type { AgentProfile, CrewRun, Provider } from '../types.ts';
import { MarkdownBlock } from './MarkdownBlock.tsx';

interface Props {
  workspacePath: string;
  providers: Provider[];
}

export function CrewView({ workspacePath, providers }: Props) {
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [runs, setRuns] = useState<CrewRun[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>('');
  const [goal, setGoal] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>(['scout', 'maker', 'critic', 'tester', 'writer', 'keeper']);
  const [running, setRunning] = useState(false);
  const [liveDelta, setLiveDelta] = useState('');
  const [editingAgent, setEditingAgent] = useState<AgentProfile | null>(null);
  const [showNewAgent, setShowNewAgent] = useState(false);
  const [newAgent, setNewAgent] = useState({ name: '', roleTitle: '', description: '', instructions: '', color: '#38bdf8' });
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [aRes, rRes] = await Promise.all([
      api<{ agents: AgentProfile[] }>('/api/agents'),
      api<{ runs: CrewRun[] }>('/api/crew/runs'),
    ]);
    setAgents(aRes.agents);
    setRuns(rRes.runs);
    if (!selectedRunId && rRes.runs.length > 0) setSelectedRunId(rRes.runs[0].id);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const activeRun = runs.find((r) => r.id === selectedRunId) ?? null;

  const launchRelay = async () => {
    if (!goal.trim() || running) return;
    setError('');
    setRunning(true);
    setLiveDelta('');
    try {
      const created = await api<CrewRun>('/api/crew/runs', {
        method: 'POST',
        body: JSON.stringify({ goal: goal.trim(), workspacePath, agentKeys: selectedKeys, maxRepairRounds: 2 }),
      });
      setSelectedRunId(created.id);
      setRuns((prev) => [created, ...prev]);
      setGoal('');

      await streamSse(`/api/crew/runs/${created.id}/start`, {}, (evt) => {
        if (evt.type === 'leg_delta' && typeof evt.delta === 'string') {
          setLiveDelta((p) => p + evt.delta);
        } else if (evt.type === 'leg_start' || evt.type === 'leg_done' || evt.type === 'run_status') {
          if (evt.type === 'leg_start') setLiveDelta('');
          loadAll().catch(() => {});
        } else if (evt.type === 'error' && evt.error) {
          setError(String(evt.error));
        } else if (evt.type === 'final' && evt.run) {
          const finalRun = evt.run as CrewRun;
          setRuns((prev) => prev.map((r) => (r.id === finalRun.id ? finalRun : r)));
        }
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
      setLiveDelta('');
      loadAll().catch(() => {});
    }
  };

  const pauseRun = async (id: string) => {
    await api(`/api/crew/runs/${id}/pause`, { method: 'POST' });
    loadAll();
  };

  const cancelRun = async (id: string) => {
    await api(`/api/crew/runs/${id}/cancel`, { method: 'POST' });
    setRunning(false);
    loadAll();
  };

  const saveAgentEdit = async () => {
    if (!editingAgent) return;
    await api(`/api/agents/${editingAgent.id}`, {
      method: 'PUT',
      body: JSON.stringify(editingAgent),
    });
    setEditingAgent(null);
    loadAll();
  };

  const addAgent = async () => {
    if (!newAgent.name.trim()) return;
    await api('/api/agents', { method: 'POST', body: JSON.stringify(newAgent) });
    setShowNewAgent(false);
    setNewAgent({ name: '', roleTitle: '', description: '', instructions: '', color: '#38bdf8' });
    loadAll();
  };

  const removeAgent = async (id: string) => {
    await api(`/api/agents/${id}`, { method: 'DELETE' });
    loadAll();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/80 px-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-medium text-zinc-100">Multi-Agent Crew & Baton Relay</h2>
        </div>
        <button
          onClick={() => setShowNewAgent(true)}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
        >
          <Plus className="h-3.5 w-3.5" /> New Agent
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Roster & History */}
        <div className="w-80 shrink-0 overflow-y-auto border-r border-zinc-800/80 p-3 space-y-4">
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Crew Roster</div>
            <div className="space-y-1.5">
              {agents.map((a) => {
                const inRelay = selectedKeys.includes(a.key);
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-2.5 transition-colors ${
                      inRelay ? 'border-emerald-500/40 bg-zinc-900/90' : 'border-zinc-800/70 bg-zinc-950/60 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={inRelay}
                        onChange={() =>
                          setSelectedKeys((prev) =>
                            prev.includes(a.key) ? prev.filter((k) => k !== a.key) : [...prev, a.key],
                          )
                        }
                        className="accent-emerald-500"
                      />
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a.color }} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-zinc-100">{a.name}</div>
                        <div className="truncate text-[10px] text-zinc-500">{a.roleTitle}</div>
                      </div>
                      <button
                        onClick={() => setEditingAgent(a)}
                        className="rounded px-1.5 py-0.5 text-[10px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                      >
                        Edit
                      </button>
                      {!a.isDefault && (
                        <button onClick={() => removeAgent(a.id)} className="text-zinc-500 hover:text-rose-400">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Execution History</div>
            <div className="space-y-1">
              {runs.length === 0 && <div className="text-xs text-zinc-500 px-1">No crew runs yet.</div>}
              {runs.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRunId(r.id)}
                  className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    r.id === selectedRunId ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-900'
                  }`}
                >
                  <StatusDot status={r.status} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{r.title}</div>
                    <div className="text-[10px] text-zinc-500">{r.status} · {r.legs?.length ?? 0} legs</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Launcher & Relay View */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Task Launcher */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
              <span>Relay order:</span>
              {selectedKeys.map((k, idx) => (
                <span key={k} className="inline-flex items-center gap-1">
                  <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-200">{k}</span>
                  {idx < selectedKeys.length - 1 && <ChevronRight className="h-3 w-3 text-zinc-600" />}
                </span>
              ))}
            </div>
            <textarea
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={3}
              placeholder="Describe an engineering task for the Crew (e.g. 'Audit error handling across server/src and add tests for edge cases')…"
              className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <div className="mt-3 flex items-center justify-between">
              <div className="text-xs text-zinc-500">
                Critic/Tester issues automatically hand the baton back to Maker (max 2 rounds).
              </div>
              <button
                onClick={launchRelay}
                disabled={running || !goal.trim() || selectedKeys.length === 0}
                className="flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5 fill-current" /> Run Crew Relay
              </button>
            </div>
            {error && <div className="mt-2 rounded-lg bg-rose-500/10 p-2 text-xs text-rose-300">{error}</div>}
          </div>

          {/* Active Run Timeline */}
          {activeRun && (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusDot status={activeRun.status} />
                    <h3 className="text-sm font-semibold text-zinc-100">{activeRun.title}</h3>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">{activeRun.goal}</p>
                </div>
                {activeRun.status === 'running' && (
                  <div className="flex items-center gap-2">
                    <button onClick={() => pauseRun(activeRun.id)} className="flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700">
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </button>
                    <button onClick={() => cancelRun(activeRun.id)} className="flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/30">
                      <Square className="h-3.5 w-3.5 fill-current" /> Cancel
                    </button>
                  </div>
                )}
              </div>

              {activeRun.error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 whitespace-pre-wrap">
                  {activeRun.error}
                </div>
              )}

              <div className="space-y-3">
                {(activeRun.legs ?? []).map((leg) => (
                  <div key={leg.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <StatusDot status={leg.status} />
                        <span className="text-sm font-semibold text-zinc-100">{leg.agentName}</span>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                          leg #{leg.legIndex + 1}
                        </span>
                      </div>
                      <span className="text-[11px] text-zinc-500">{leg.tokensIn + leg.tokensOut} tokens</span>
                    </div>

                    {leg.inputBaton && (
                      <div className="mb-3 rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2.5 text-[11px] text-zinc-400 font-mono whitespace-pre-wrap">
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">Received Baton</div>
                        {leg.inputBaton}
                      </div>
                    )}

                    {leg.status === 'running' && liveDelta ? (
                      <MarkdownBlock content={liveDelta} />
                    ) : leg.output ? (
                      <MarkdownBlock content={leg.output} />
                    ) : leg.error ? (
                      <div className="text-xs text-rose-300">{leg.error}</div>
                    ) : null}

                    {leg.problems.length > 0 && (
                      <div className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-xs text-amber-200">
                        <div className="font-semibold mb-1">Problems Raised:</div>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {leg.problems.map((p, i) => <li key={i}>{p}</li>)}
                        </ul>
                      </div>
                    )}

                    {leg.filesTouched.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {leg.filesTouched.map((f) => (
                          <span key={f} className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">{f}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Edit Agent Modal */}
      {editingAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">Edit Agent: {editingAgent.name}</h3>
              <button onClick={() => setEditingAgent(null)}><X className="h-4 w-4 text-zinc-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-zinc-400">Provider</label>
                <select
                  value={editingAgent.providerId}
                  onChange={(e) => setEditingAgent({ ...editingAgent, providerId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  <option value="">Default / Auto</option>
                  {providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-400">Model</label>
                <input
                  value={editingAgent.model}
                  onChange={(e) => setEditingAgent({ ...editingAgent, model: e.target.value })}
                  placeholder="Default model"
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] text-zinc-400">Instructions</label>
              <textarea
                rows={5}
                value={editingAgent.instructions}
                onChange={(e) => setEditingAgent({ ...editingAgent, instructions: e.target.value })}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs text-zinc-100"
              />
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-300">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingAgent.permissions.allowWrite)}
                  onChange={(e) => setEditingAgent({ ...editingAgent, permissions: { ...editingAgent.permissions, allowWrite: e.target.checked } })}
                />
                Allow file writes
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(editingAgent.permissions.allowShell)}
                  onChange={(e) => setEditingAgent({ ...editingAgent, permissions: { ...editingAgent.permissions, allowShell: e.target.checked } })}
                />
                Allow shell commands
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setEditingAgent(null)} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300">Cancel</button>
              <button onClick={saveAgentEdit} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950">Save</button>
            </div>
          </div>
        </div>
      )}

      {/* New Agent Modal */}
      {showNewAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">Create Custom Agent</h3>
              <button onClick={() => setShowNewAgent(false)}><X className="h-4 w-4 text-zinc-400" /></button>
            </div>
            <input placeholder="Name (e.g. Security)" value={newAgent.name} onChange={(e) => setNewAgent({ ...newAgent, name: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
            <input placeholder="Role title" value={newAgent.roleTitle} onChange={(e) => setNewAgent({ ...newAgent, roleTitle: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
            <input placeholder="Short description" value={newAgent.description} onChange={(e) => setNewAgent({ ...newAgent, description: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100" />
            <textarea rows={4} placeholder="System instructions" value={newAgent.instructions} onChange={(e) => setNewAgent({ ...newAgent, instructions: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs text-zinc-100" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowNewAgent(false)} className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300">Cancel</button>
              <button onClick={addAgent} className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950">Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusDot({ status }: { status: string }) {
  if (status === 'completed') return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
  if (status === 'running') return <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shrink-0" />;
  if (status === 'failed') return <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
  return <Clock className="h-3.5 w-3.5 text-zinc-500 shrink-0" />;
}
