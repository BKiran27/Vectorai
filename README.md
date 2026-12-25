# Vectorai

**Vectorai** is a local-first, multi-agent AI development environment built with TypeScript, React 19, Vite, Tailwind CSS v4, Express 5, Node 24 built-in SQLite (`node:sqlite`), and Electron.

## Key Features

- **Core AI Chat Engine**: Real-time SSE streaming, stop/cancel, regenerate, attachments (files & images), saved prompts, conversation search/pin/rename/delete, Markdown rendering with code copy, Markdown/JSON export, and workspace tool calling.
- **Multi-Agent Crew & Baton Relay**: Six configurable default agents (**Scout**, **Maker**, **Critic**, **Tester**, **Writer**, **Keeper**) plus custom agent CRUD. Fixed-budget baton handoffs keep context compact across legs, with automatic Critic/Tester → Maker repair loops, pause/cancel, and execution history.
- **9 AI Model Providers**: OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek, Groq, Mistral, Ollama (local), and LM Studio (local). AES-256-GCM encrypted API keys at rest, connection testing, model discovery, fallback chains, retry logic, and token/cost tracking.
- **Project Explorer & Code Editor**: File tree, create/rename/delete, workspace text search, tabbed editor with unsaved indicators, diff helper, and automatic **Checkpoints / Undo** before AI edits.
- **Integrated Terminal**: Real multi-session shell over WebSocket (PowerShell on Windows, `$SHELL`/`bash` on POSIX) with command safety policies.
- **Git Integration**: Status, branches, checkout, diff viewer, stage/unstage, commit, history, fetch, pull (fast-forward), push (no force-push), and merge conflict detection.
- **Browser Preview**: Local dev server detection, managed dev server lifecycle, refresh, and responsive Desktop/Tablet/Mobile viewport switching.
- **Persistent Project Memory**: Categorized memory with pinning and relevance-ranked, character-budgeted prompt injection.
- **MCP, Extensions & Skills**: Register **stdio** and **HTTP** MCP servers with live connection & tool discovery, built-in extension toggles, and reusable prompt skills.
- **Desktop Application**: Electron shell with secure preload (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), native folder picker, window state persistence, and `electron-builder` packaging config for Windows, macOS, and Linux.

## Quick Start

### Prerequisites
- Node.js **24+** (uses native `node:sqlite`)
- Git

### Install & Run (Development)

```bash
npm install
npm run dev
```

- Web UI: `http://localhost:5173`
- Backend API: `http://127.0.0.1:4321`

### Production Build & Start

```bash
npm run build
npm start
```

### Run Tests

```bash
npm test
npm run typecheck
```

### Desktop App

```bash
# Run built app inside Electron
npm run build
npm run electron:dev

# Package installer (Windows NSIS/Portable, macOS DMG/ZIP, Linux AppImage/DEB)
npm run electron:build
```

## Configuration

Copy `.env.example` to `.env` if you prefer environment-based keys. Recommended: configure API keys inside **Settings**, where they are encrypted at rest with AES-256-GCM using `~/.vectorai/master.key`.

## Architecture & Security

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for architecture details, threat model, feature status, and known limitations.

## License

Vectorai is an independent, clean-room implementation licensed under the [MIT License](LICENSE).
