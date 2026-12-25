import { useState } from 'react';
import { CheckCircle2, KeyRound, Moon, RefreshCw, Settings2, Shield, Sun, XCircle } from 'lucide-react';
import { api } from '../api.ts';
import type { Provider, UsageSummary } from '../types.ts';

interface Props {
  providers: Provider[];
  usage: UsageSummary | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRefresh: () => void;
}

export function SettingsView({ providers, usage, theme, onToggleTheme, onRefresh }: Props) {
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [testingId, setTestingId] = useState('');
  const [feedback, setFeedback] = useState<Record<string, string>>({});

  const saveProvider = async (p: Provider) => {
    const apiKey = keys[p.id];
    await api(`/api/providers/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ apiKey: apiKey || undefined, baseUrl: p.baseUrl, defaultModel: p.defaultModel }),
    });
    setKeys((prev) => ({ ...prev, [p.id]: '' }));
    setFeedback((prev) => ({ ...prev, [p.id]: 'Saved securely (AES-256-GCM)' }));
    onRefresh();
  };

  const testProvider = async (id: string) => {
    setTestingId(id);
    try {
      const res = await api<{ ok: boolean; models: string[]; error?: string }>(`/api/providers/${id}/test`, { method: 'POST' });
      setFeedback((prev) => ({
        ...prev,
        [id]: res.ok ? `Connected · ${res.models.length} model(s) discovered` : res.error || 'Connection failed',
      }));
      onRefresh();
    } finally {
      setTestingId('');
    }
  };

  const clearKey = async (id: string) => {
    await api(`/api/providers/${id}`, { method: 'PUT', body: JSON.stringify({ clearApiKey: true }) });
    setFeedback((prev) => ({ ...prev, [id]: 'API key removed' }));
    onRefresh();
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/80 px-4">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-medium text-zinc-100">Settings & AI Providers</h2>
        </div>
        <button
          onClick={onToggleTheme}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
        >
          {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-sky-400" />}
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Usage Summary */}
        {usage && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="text-[11px] text-zinc-500">Total Input Tokens</div>
              <div className="mt-1 text-xl font-semibold text-zinc-100">{usage.totalTokensIn.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="text-[11px] text-zinc-500">Total Output Tokens</div>
              <div className="mt-1 text-xl font-semibold text-zinc-100">{usage.totalTokensOut.toLocaleString()}</div>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div className="text-[11px] text-zinc-500">Estimated Cost</div>
              <div className="mt-1 text-xl font-semibold text-emerald-400">${usage.totalCostUsd.toFixed(4)}</div>
            </div>
          </div>
        )}

        {/* Security Notice */}
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-200/90">
          <Shield className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
          <div>
            API keys are encrypted at rest with AES-256-GCM using a local machine key in <code className="font-mono">~/.vectorai/master.key</code> and are never exposed to the frontend, logs, or Git.
          </div>
        </div>

        {/* Providers */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-emerald-400" /> AI Model Providers ({providers.length})
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {providers.map((p) => (
              <div key={p.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {p.lastStatus === 'ok' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : p.lastStatus === 'error' ? (
                      <XCircle className="h-4 w-4 text-rose-400" />
                    ) : (
                      <span className={`h-2.5 w-2.5 rounded-full ${p.hasKey ? 'bg-sky-400' : p.kind === 'ollama' || p.kind === 'lmstudio' ? 'bg-amber-400' : 'bg-zinc-600'}`} />
                    )}
                    <span className="text-sm font-semibold text-zinc-100">{p.name}</span>
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">{p.defaultModel || 'no default'}</span>
                </div>

                <div className="text-[11px] font-mono text-zinc-500 truncate">{p.baseUrl}</div>

                {p.kind !== 'ollama' && p.kind !== 'lmstudio' && (
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={keys[p.id] ?? ''}
                      onChange={(e) => setKeys((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder={p.hasKey ? `Stored: ${p.maskedKey}` : 'Enter API key…'}
                      className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                    />
                    <button onClick={() => saveProvider(p)} className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30">
                      Save
                    </button>
                    {p.hasKey && (
                      <button onClick={() => clearKey(p.id)} className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-rose-300">
                        Clear
                      </button>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-zinc-400 truncate max-w-[65%]">
                    {feedback[p.id] || p.lastError || (p.models.length ? `${p.models.length} models` : 'Local / unconfigured')}
                  </span>
                  <button
                    onClick={() => testProvider(p.id)}
                    className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-800"
                  >
                    <RefreshCw className={`h-3 w-3 ${testingId === p.id ? 'animate-spin' : ''}`} />
                    Test & Discover
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
