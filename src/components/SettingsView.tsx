import { useState } from 'react';
import { CheckCircle2, KeyRound, Palette, RefreshCw, Settings2, Shield, XCircle } from 'lucide-react';
import { api } from '../api.ts';
import { THEME_PRESETS } from '../themes.ts';
import type { Provider, UsageSummary } from '../types.ts';

interface Props {
  providers: Provider[];
  usage: UsageSummary | null;
  themeKey: string;
  onSelectTheme: (key: string) => void;
  onRefresh: () => void;
}

export function SettingsView({ providers, usage, themeKey, onSelectTheme, onRefresh }: Props) {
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
      <div className="flex h-12 shrink-0 items-center justify-between px-5" style={{ borderBottom: '1px solid var(--v-line)' }}>
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4" style={{ color: 'var(--v-muted)' }} />
          <h2 className="text-sm font-medium" style={{ color: 'var(--v-text)' }}>Settings & Providers</h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-8">
          {/* Appearance Presets (11 themes) */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-muted)' }}>
              <Palette className="h-3.5 w-3.5" /> Appearance
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const active = preset.key === themeKey;
                return (
                  <button
                    key={preset.key}
                    onClick={() => onSelectTheme(preset.key)}
                    className="v-btn rounded-xl p-2.5 text-left"
                    style={{
                      background: preset.canvas,
                      border: active ? `2px solid ${preset.accent}` : `1px solid ${preset.lineStrong}`,
                    }}
                  >
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: preset.accent }} />
                      <span className="h-2.5 w-6 rounded-full" style={{ background: preset.composer, border: `1px solid ${preset.lineStrong}` }} />
                    </div>
                    <div className="text-xs font-medium" style={{ color: preset.text }}>{preset.label}</div>
                    <div className="text-[10px]" style={{ color: preset.muted }}>{preset.dark ? 'Dark' : 'Light'}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Usage Summary */}
          {usage && (
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="v-card rounded-2xl p-4">
                <div className="text-[11px]" style={{ color: 'var(--v-muted)' }}>Total Input Tokens</div>
                <div className="mt-1 text-xl font-semibold" style={{ color: 'var(--v-text)' }}>{usage.totalTokensIn.toLocaleString()}</div>
              </div>
              <div className="v-card rounded-2xl p-4">
                <div className="text-[11px]" style={{ color: 'var(--v-muted)' }}>Total Output Tokens</div>
                <div className="mt-1 text-xl font-semibold" style={{ color: 'var(--v-text)' }}>{usage.totalTokensOut.toLocaleString()}</div>
              </div>
              <div className="v-card rounded-2xl p-4">
                <div className="text-[11px]" style={{ color: 'var(--v-muted)' }}>Estimated Cost</div>
                <div className="mt-1 text-xl font-semibold text-emerald-400">${usage.totalCostUsd.toFixed(4)}</div>
              </div>
            </section>
          )}

          {/* Security Notice */}
          <div className="flex items-start gap-2.5 rounded-2xl p-3.5 text-xs" style={{ background: 'var(--v-composer)', border: '1px solid var(--v-line)', color: 'var(--v-soft)' }}>
            <Shield className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
            <div>
              API keys are encrypted at rest with AES-256-GCM using a local machine key in <code className="font-mono">~/.vectorai/master.key</code> and are never exposed to the frontend, logs, or Git.
            </div>
          </div>

          {/* Providers */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-muted)' }}>
              <KeyRound className="h-3.5 w-3.5" /> AI Model Providers ({providers.length})
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {providers.map((p) => (
                <div key={p.id} className="v-card rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {p.lastStatus === 'ok' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : p.lastStatus === 'error' ? (
                        <XCircle className="h-4 w-4 text-rose-400" />
                      ) : (
                        <span className={`h-2.5 w-2.5 rounded-full ${p.hasKey ? 'bg-sky-400' : p.kind === 'ollama' || p.kind === 'lmstudio' ? 'bg-amber-400' : 'bg-zinc-600'}`} />
                      )}
                      <span className="text-sm font-semibold" style={{ color: 'var(--v-text)' }}>{p.name}</span>
                    </div>
                    <span className="font-mono text-[10px]" style={{ color: 'var(--v-faint)' }}>{p.defaultModel || 'no default'}</span>
                  </div>

                  <div className="text-[11px] font-mono truncate" style={{ color: 'var(--v-faint)' }}>{p.baseUrl}</div>

                  {p.kind !== 'ollama' && p.kind !== 'lmstudio' && (
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={keys[p.id] ?? ''}
                        onChange={(e) => setKeys((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        placeholder={p.hasKey ? `Stored: ${p.maskedKey}` : 'Enter API key…'}
                        className="flex-1 rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                        style={{ background: 'var(--v-field)', border: '1px solid var(--v-line)', color: 'var(--v-text)' }}
                      />
                      <button onClick={() => saveProvider(p)} className="v-pill-btn px-3 py-1.5 text-xs font-medium">
                        Save
                      </button>
                      {p.hasKey && (
                        <button onClick={() => clearKey(p.id)} className="rounded-full px-2.5 py-1.5 text-xs hover:text-rose-400" style={{ background: 'var(--v-field)', color: 'var(--v-muted)' }}>
                          Clear
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] truncate max-w-[65%]" style={{ color: 'var(--v-muted)' }}>
                      {feedback[p.id] || p.lastError || (p.models.length ? `${p.models.length} models` : 'Local / unconfigured')}
                    </span>
                    <button
                      onClick={() => testProvider(p.id)}
                      className="v-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px]"
                      style={{ background: 'var(--v-field)', border: '1px solid var(--v-line)', color: 'var(--v-soft)' }}
                    >
                      <RefreshCw className={`h-3 w-3 ${testingId === p.id ? 'animate-spin' : ''}`} />
                      Test & Discover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
