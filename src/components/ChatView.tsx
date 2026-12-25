import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { api, streamSse } from '../api.ts';
import type { ChatAttachment, Conversation, Message, Provider, SavedPrompt, ToolStep } from '../types.ts';
import { MarkdownBlock } from './MarkdownBlock.tsx';

interface Props {
  conversation: Conversation | null;
  providers: Provider[];
  prompts: SavedPrompt[];
  onRefreshConversations: () => void;
  onCreateConversation: () => Promise<Conversation>;
}

export function ChatView({ conversation, providers, prompts, onRefreshConversations, onCreateConversation }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [streamSteps, setStreamSteps] = useState<ToolStep[]>([]);
  const [error, setError] = useState('');
  const [providerId, setProviderId] = useState('');
  const [model, setModel] = useState('');
  const [showPrompts, setShowPrompts] = useState(false);
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});

  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!conversation) {
      setMessages([]);
      return;
    }
    setProviderId(conversation.providerId || '');
    setModel(conversation.model || '');
    setError('');
    api<{ messages: Message[] }>(`/api/conversations/${conversation.id}`)
      .then((d) => {
        setMessages(d.messages);
        const autoKey = `vectorai_autosend_${conversation.id}`;
        const pending = sessionStorage.getItem(autoKey);
        if (pending && d.messages.length === 0) {
          sessionStorage.removeItem(autoKey);
          setInput(pending);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [conversation?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamText, streamSteps]);

  const activeProvider = providers.find((p) => p.id === providerId);
  const configuredCount = providers.filter((p) => p.hasKey || p.kind === 'ollama' || p.kind === 'lmstudio').length;

  const handleAttach = async (files: FileList | null) => {
    if (!files) return;
    const next: ChatAttachment[] = [];
    for (const file of Array.from(files)) {
      if (file.size > 2 * 1024 * 1024) continue;
      if (file.type.startsWith('image/')) {
        const dataUrl = await new Promise<string>((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.readAsDataURL(file);
        });
        next.push({ name: file.name, type: file.type, content: dataUrl });
      } else {
        const text = await file.text();
        next.push({ name: file.name, type: file.type || 'text/plain', content: text });
      }
    }
    setAttachments((prev) => [...prev, ...next]);
  };

  const sendMessage = async (regenerate = false, overrideText?: string) => {
    if (streaming) return;
    const text = (overrideText ?? input).trim();
    if (!regenerate && !text && attachments.length === 0) return;

    let conv = conversation;
    if (!conv) {
      conv = await onCreateConversation();
    }

    setError('');
    setStreaming(true);
    setStreamText('');
    setStreamSteps([]);
    if (!regenerate) {
      setInput('');
      setAttachments([]);
    }

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      await streamSse(
        `/api/conversations/${conv.id}/stream`,
        {
          content: regenerate ? undefined : text,
          attachments: regenerate ? undefined : attachments,
          providerId: providerId || undefined,
          model: model || undefined,
          regenerate,
        },
        (evt) => {
          if (evt.type === 'user_message' && evt.message) {
            setMessages((prev) => [...prev, evt.message as Message]);
          } else if (evt.type === 'delta' && typeof evt.text === 'string') {
            setStreamText((prev) => prev + evt.text);
          } else if (evt.type === 'tool_start') {
            setStreamSteps((prev) => [
              ...prev,
              { id: String(evt.id), name: String(evt.name), args: String(evt.args || ''), output: 'Running…', ok: true },
            ]);
          } else if (evt.type === 'tool_end' && evt.step) {
            const step = evt.step as ToolStep;
            setStreamSteps((prev) => prev.map((s) => (s.id === step.id ? step : s)));
          } else if (evt.type === 'error' && evt.error) {
            setError(String(evt.error));
          } else if (evt.type === 'done' && evt.message) {
            const msg = evt.message as Message;
            setMessages((prev) => (regenerate ? [...prev.slice(0, -1), msg] : [...prev, msg]));
            setStreamText('');
            setStreamSteps([]);
            onRefreshConversations();
          }
        },
        ctrl.signal,
      );
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stopGeneration = async () => {
    abortRef.current?.abort();
    if (conversation) {
      await api(`/api/conversations/${conversation.id}/stop`, { method: 'POST' }).catch(() => {});
    }
    setStreaming(false);
  };

  const exportChat = async () => {
    if (!conversation) return;
    const md = await api<string>(`/api/conversations/${conversation.id}/export?format=md`);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${conversation.title.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'chat'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800/80 px-4">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="h-4 w-4 text-emerald-400 shrink-0" />
          <h2 className="truncate text-sm font-medium text-zinc-100">
            {conversation?.title || 'AI Chat'}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={providerId}
            onChange={(e) => {
              const id = e.target.value;
              setProviderId(id);
              const p = providers.find((x) => x.id === id);
              setModel(p?.defaultModel || p?.models[0] || '');
            }}
            className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="">Auto provider ({configuredCount})</option>
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.hasKey ? '●' : p.kind === 'ollama' || p.kind === 'lmstudio' ? '○ local' : ''}
              </option>
            ))}
          </select>

          {activeProvider && (
            <input
              list="vectorai-models"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Model"
              className="w-40 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
            />
          )}
          <datalist id="vectorai-models">
            {(activeProvider?.models ?? []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>

          {conversation && (
            <button
              onClick={exportChat}
              title="Export chat as Markdown"
              className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
            >
              <Download className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Transcript */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 && !streaming && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 ring-1 ring-emerald-500/20">
                <Sparkles className="h-6 w-6 text-emerald-400" />
              </div>
              <h3 className="text-lg font-semibold text-zinc-100">Ask Vectorai anything about your codebase</h3>
              <p className="mt-1 max-w-md text-sm text-zinc-400">
                Real-time streaming with workspace tools, persistent memory, and automatic checkpointing before file edits.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl">
                {prompts.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => sendMessage(false, p.content)}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3 text-left hover:border-emerald-500/40 hover:bg-zinc-900 transition-colors"
                  >
                    <div className="text-xs font-medium text-zinc-200">{p.title}</div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-zinc-500">{p.content}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 ${
                  m.role === 'user'
                    ? 'bg-emerald-600/20 text-zinc-100 ring-1 ring-emerald-500/30'
                    : 'w-full bg-zinc-900/60 text-zinc-200 ring-1 ring-zinc-800/80'
                }`}
              >
                {m.role === 'assistant' && m.steps.length > 0 && (
                  <div className="mb-3 space-y-1.5">
                    {m.steps.map((s) => {
                      const open = expandedSteps[s.id];
                      return (
                        <div key={s.id} className="rounded-lg border border-zinc-800 bg-zinc-950/70 text-xs">
                          <button
                            onClick={() => setExpandedSteps((prev) => ({ ...prev, [s.id]: !prev[s.id] }))}
                            className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left hover:bg-zinc-900"
                          >
                            {open ? <ChevronDown className="h-3.5 w-3.5 text-zinc-500" /> : <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />}
                            <Wrench className="h-3.5 w-3.5 text-sky-400" />
                            <span className="font-mono text-zinc-200">{s.name}</span>
                            <span className="ml-auto flex items-center gap-1 text-[10px]">
                              {s.ok ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <AlertCircle className="h-3 w-3 text-rose-400" />}
                            </span>
                          </button>
                          {open && (
                            <div className="border-t border-zinc-800/70 p-2.5 font-mono text-[11px] text-zinc-400 whitespace-pre-wrap max-h-48 overflow-y-auto">
                              <div className="text-zinc-500">Args: {s.args}</div>
                              <div className="mt-1.5 text-zinc-300">{s.output}</div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {m.attachments.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {m.attachments.map((a, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                        <Paperclip className="h-3 w-3" /> {a.name}
                      </span>
                    ))}
                  </div>
                )}

                {m.content ? <MarkdownBlock content={m.content} /> : null}
                {m.error && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span className="whitespace-pre-wrap">{m.error}</span>
                  </div>
                )}

                {m.role === 'assistant' && (m.model || m.tokensOut > 0) && (
                  <div className="mt-2 flex items-center justify-between border-t border-zinc-800/60 pt-1.5 text-[10px] text-zinc-500">
                    <span>{m.providerId ? `${m.providerId} / ` : ''}{m.model}</span>
                    <span>{m.tokensIn + m.tokensOut} tokens</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {streaming && (
            <div className="w-full rounded-2xl bg-zinc-900/60 px-4 py-3 text-zinc-200 ring-1 ring-emerald-500/30">
              {streamSteps.length > 0 && (
                <div className="mb-2 space-y-1">
                  {streamSteps.map((s) => (
                    <div key={s.id} className="flex items-center gap-2 text-xs text-sky-300 font-mono">
                      <Wrench className="h-3 w-3 animate-pulse" /> {s.name}
                    </div>
                  ))}
                </div>
              )}
              {streamText ? (
                <MarkdownBlock content={streamText} />
              ) : (
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  Thinking…
                </div>
              )}
            </div>
          )}

          {error && !streaming && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="whitespace-pre-wrap flex-1">{error}</div>
              <button onClick={() => setError('')}><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-zinc-800/80 bg-zinc-950/60 p-3">
        <div className="mx-auto max-w-3xl">
          {showPrompts && (
            <div className="mb-2 rounded-xl border border-zinc-800 bg-zinc-900 p-2 shadow-xl">
              <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] font-medium text-zinc-400">
                <span>Saved Prompts</span>
                <button onClick={() => setShowPrompts(false)}><X className="h-3.5 w-3.5" /></button>
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {prompts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setInput(p.content);
                      setShowPrompts(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-zinc-800"
                  >
                    <span className="font-medium text-zinc-200">{p.title}</span>
                    <span className="truncate max-w-[60%] text-zinc-500 ml-2">{p.content}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {attachments.map((a, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300">
                  <Paperclip className="h-3 w-3 text-emerald-400" />
                  {a.name}
                  <button onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}>
                    <Trash2 className="h-3 w-3 text-zinc-500 hover:text-rose-400" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-2 focus-within:border-emerald-500/60 transition-colors">
            <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => handleAttach(e.target.files)} />
            <button
              onClick={() => fileRef.current?.click()}
              title="Attach files or images"
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              onClick={() => setShowPrompts((v) => !v)}
              title="Saved prompts"
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <Bookmark className="h-4 w-4" />
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              rows={2}
              placeholder="Ask Vectorai to explain, edit, debug, or build… (Enter to send, Shift+Enter for newline)"
              className="flex-1 resize-none bg-transparent py-1.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
            {messages.some((m) => m.role === 'assistant') && !streaming && (
              <button
                onClick={() => sendMessage(true)}
                title="Regenerate last response"
                className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            {streaming ? (
              <button
                onClick={stopGeneration}
                className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/30"
              >
                <Square className="h-3.5 w-3.5 fill-current" /> Stop
              </button>
            ) : (
              <button
                onClick={() => sendMessage()}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition-colors"
              >
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
