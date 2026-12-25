# Vectorai Architecture, Security & Status

## 1. System Overview

Vectorai is structured with strict module boundaries:

- **Frontend (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 + Lucide UI. Communicates exclusively with the local backend over REST, SSE (`/api/conversations/:id/stream`, `/api/crew/runs/:id/start`), and WebSocket (`/ws/terminal`).
- **Backend (`server/src/`)**:
  - `db.ts`: Built-in Node 24 `node:sqlite` (`WAL` mode, foreign keys) storing data in `~/.vectorai/vectorai.db`.
  - `security.ts`: AES-256-GCM secret encryption (`master.key`), secret redaction in logs/errors, workspace path traversal & symlink escape prevention, command safety classifier.
  - `providers.ts`: Unified streaming adapter for OpenAI-compatible APIs, Anthropic Messages API, Ollama, and LM Studio, with retry and fallback chains.
  - `tools.ts`: Workspace tool executor with permission gating (`allowWrite`, `allowShell`, `allowedTools`), automatic checkpointing before file writes/edits/deletes, and dynamic MCP tool dispatch.
  - `chat.ts`: Context-budgeted conversation engine with streaming tool-call loops and cancellation.
  - `crew.ts`: Multi-agent Baton Relay orchestrator with strict handoff caps (`BATON_CAP = 1200`), structured baton JSON parsing, and Critic/Tester → Maker repair loop.
  - `workspace.ts`, `git.ts`, `terminal.ts`, `preview.ts`, `memory.ts`, `mcp.ts`.
- **Desktop (`electron/`)**: Electron 36 shell with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, native folder picker IPC, window state persistence, and embedded server startup.

## 2. Threat Model & Security Limitations

- **API keys**: Encrypted at rest with AES-256-GCM using a local machine key (`0o600` on POSIX). Never returned to the frontend in plaintext; responses only expose masked previews (`sk-1••••abcd`).
- **Filesystem**: All workspace file tools call `resolveWorkspacePath()`, blocking `..` traversal and symlinks resolving outside the active workspace root.
- **Shell execution**: Blocks catastrophic patterns (recursive root deletion, disk formatting, fork bombs, force-push, power commands). Caution-level commands require explicit opt-in.
- **Limitations**:
  - This is a local-first single-user desktop server (`127.0.0.1`). Do not expose port `4321` directly to the public internet without adding authentication and TLS.
  - Windows NTFS file permissions differ from POSIX `0o600`; OS-level Keychain/DPAPI integration is a recommended future hardening step.
  - Live LLM calls and Electron installer builds require provider API keys and platform build hosts (macOS for DMG, Linux for AppImage).

## 3. Feature Status Report

| Area | Status | Notes |
| --- | --- | --- |
| AI Chat Engine | Implemented & tested | SSE streaming, abort, regenerate, attachments, export, search, pin, saved prompts |
| AI Providers (9) | Implemented | OpenAI, Anthropic, Gemini, OpenRouter, DeepSeek, Groq, Mistral, Ollama, LM Studio; live API tests require user keys |
| Multi-Agent Crew | Implemented & tested | 6 default agents + CRUD, Baton Relay caps, repair loop, pause/cancel, history |
| Explorer & Editor | Implemented & tested | File tree, create/rename/delete, search, tabs, dirty indicator, checkpoints/undo |
| Integrated Terminal | Implemented | Real shell over WebSocket, multi-session, safety classifier |
| Git Integration | Implemented & tested | Status, branches, checkout, diff, stage/unstage, commit, log, fetch, pull, push (no force), merge |
| Browser Preview | Implemented | Dev server detection, managed start/stop, responsive viewports |
| Project Memory | Implemented & tested | Categorized SQLite store, pinning, relevance ranking, prompt budget cap |
| MCP, Extensions & Skills | Implemented | Real stdio & HTTP JSON-RPC client, tool discovery, permission gating, logs |
| Electron Desktop | Implemented | Main/preload shell & `electron-builder` config; native installer packaging not run in this audit |
| Automated Tests | Implemented | `npm test` (unit + temp git repo + HTTP API smoke tests) |

## 4. Reference Inspiration

Vectorai was built from scratch in TypeScript as a clean-room implementation inspired by high-level multi-agent IDE concepts (such as Crew Baton Relay orchestration, turn-level checkpoints, local-first storage, and MCP bridging). No source code, branding, or assets were copied from Vouy.
