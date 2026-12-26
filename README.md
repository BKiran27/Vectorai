<div align="center">

<img src="site/assets/logo.svg" alt="Vectorai logo" width="84" height="84" />

# Vectorai

**Native AI desktop development environment built with Zig and Rust + GPUI.**

Open a repository, describe what you want to build or fix, and watch Vectorai explore files, edit code, run tests, preview localhost, and show you every diff before you commit.

[Website (Cloudflare)](https://vectorai.basavakiran27.workers.dev/) · [Download](https://vectorai.basavakiran27.workers.dev/download/) · [Documentation](https://vectorai.basavakiran27.workers.dev/docs/) · [Releases](https://github.com/BKiran27/Vectorai/releases) · [Issues](https://github.com/BKiran27/Vectorai/issues)

![License: AGPL-3.0-or-later](https://img.shields.io/badge/License-AGPL--3.0--or--later-0a0a0a?style=flat-square)
![Core: Zig 0.17.1](https://img.shields.io/badge/Core-Zig%200.17.1-f7a41d?style=flat-square)
![Desktop: Rust + GPUI](https://img.shields.io/badge/Desktop-Rust%20%2B%20GPUI-0a0a0a?style=flat-square)
![Platforms: Windows | macOS | Linux](https://img.shields.io/badge/Platforms-Windows%20%7C%20macOS%20%7C%20Linux-1e3fd8?style=flat-square)

</div>

---

## Introduction

**Vectorai** is an open-source, local-first AI coding workspace and autonomous agent runtime.

Modern AI coding tools often wrap a browser engine in heavy Electron shells or hide file changes behind opaque chat logs. Vectorai pairs a **Zig 0.17.1** execution engine with a GPU-accelerated **Rust + GPUI 0.3** desktop interface so that repository search, multi-file edits, terminal execution, diff review, and turn rollbacks happen natively at desktop speed.

- **Built for software engineers and builders** who want real workspace control alongside autonomous multi-step execution.
- **Local-first by design**: project files, SQLite memory, turn checkpoints, and provider credentials stay on your machine.
- **Transparent changes**: every agent edit is tracked with turn checkpoints and unified diffs in the Review panel before you commit.

---

## Product Showcase

<div align="center">
  <img src="docs/images/vectorai-download-preview.png" alt="Vectorai official download experience" width="820" />
  <br />
  <sub>Vectorai web &amp; release distribution experience at <a href="https://vectorai.basavakiran27.workers.dev/download/">vectorai.basavakiran27.workers.dev/download/</a> (GitHub Pages mirror: <a href="https://bkiran27.github.io/Vectorai/download/">bkiran27.github.io/Vectorai/download/</a>)</sub>
</div>

### Desktop Workspace Surfaces

| Surface | Purpose | Implementation |
| --- | --- | --- |
| **Chat & Composer** | Natural-language tasks, `@` file/teammate mentions, `/` commands, model & effort picker, attachments | `app/src/app.rs`, `app/src/commands.rs` |
| **Review & Checkpoints** | Unified git diff inspection, turn-level file snapshots, one-click undo | `app/src/checkpoints.rs` |
| **Crew Relay** | Multi-agent orchestration across Scout, Maker, Critic, Tester, Writer, and Keeper | `app/src/crew.rs`, `app/src/crew/` |
| **Side Panel Tools** | Integrated Browser preview, Files, Spreadsheet/CSV/XLSX/SQLite/JSONL viewer, Whiteboard, SVG editor, Folios | `app/src/design_tools.rs`, `app/src/folios.rs` |
| **Settings & Providers** | Encrypted/local API key management, model discovery, memory controls, Tides schedules | `app/src/view_settings.rs`, `app/src/config.rs` |

---

## Features

### Implemented Capabilities

- **AI-Powered Coding & Project Understanding**
  - Repository exploration, multi-file edits, debugging, refactoring, and build/test execution.
  - Streaming responses with task cancellation, permission boundaries, and session persistence.
- **Multi-Agent Crew System**
  - Six configurable roles (**Scout**, **Maker**, **Critic**, **Tester**, **Writer**, **Keeper**) plus custom teammates.
  - Compact baton handoffs passing goal context, trail summaries, touched files, and open problems between stages.
- **Developer Workspace & Side Panel**
  - File explorer, unified diff Review panel, automatic pre-turn checkpoints, integrated shell execution, and live localhost preview.
  - Built-in data & design viewers: CSV, XLSX, SQLite, JSONL, Markdown, Whiteboard, SVG Design Editor, and Folios.
- **Persistent Memory & Automation**
  - Global and project-scoped memory stored in local SQLite (`app/src/db.rs`).
  - **Tides** recurring task scheduling and optional local **Remote Server** access (`app/src/cli_bridge.rs`).
- **Model & Provider Ecosystem**
  - Cloud providers, OpenAI-compatible endpoints, GitHub Copilot, and offline local inference via Ollama and LM Studio.
  - **MCP & Skills**: stdio/HTTP MCP server connections and reusable skill bundles (`src/mcp/`, `app/src/bundled_skills.rs`).

### Platform-Specific & In-Progress Capabilities

- **macOS Native Extras**: Apple Foundation Models (`apple_fm.rs`) and Quick Look integration are macOS-specific.
- **macOS DMG Release Packaging**: The GitHub Actions macOS DMG packager is updated in `.github/workflows/build.yml` with explicit HFS+ sizing to eliminate `hdiutil` space errors.

---

## Architecture

Vectorai separates its core agent runtime from the native desktop shell so engine crashes or long-running tasks never freeze the UI:

```mermaid
flowchart LR
    UI["Rust + GPUI 0.3 Desktop App (app/)"]
    FFI["Static FFI & ACP JSON-RPC 2.0 (engine_ffi.rs / src/acp/)"]
    CORE["Zig 0.17.1 Core Engine (src/)"]
    LOCAL["Local Workspace: Git, Files, Shell, SQLite Memory, Checkpoints, MCP"]
    MODELS["AI Providers: Cloud APIs, GitHub Copilot, Ollama, LM Studio"]

    UI <--> FFI
    FFI <--> CORE
    CORE <--> LOCAL
    CORE <--> MODELS
```

- **Core Engine (`src/`)**: Zig 0.17.1 runtime handling agent turns, tool execution, ACP server, MCP client, session persistence, hooks, permissions, and CLI entrypoints.
- **Desktop Application (`app/`)**: Native Rust + GPUI 0.3 interface rendering the workspace, composer, Crew views, Review diffs, side panel tools, onboarding, and system tray.
- **Build & Distribution (`scripts/`, `.github/workflows/`)**: Cross-platform build orchestration for Windows, Linux, and macOS plus GitHub Pages deployment for `site/`.

---

## Installation

Download the latest verified release from the **[Official Vectorai Download Page](https://vectorai.basavakiran27.workers.dev/download/)** or **[GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest)**.

### Windows (`x86_64`)

1. Download **`VectoraiSetup.exe`** (full installer) or **`Vectorai.exe`** (portable executable) from [GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest).
2. Run `VectoraiSetup.exe` and follow the setup prompts.
3. If Windows SmartScreen appears on an unsigned open-source build, click **More info → Run anyway**.
4. Launch **Vectorai** and open **Settings → Providers** to connect a model.

### Linux (`x86_64` / `aarch64`)

1. Download **`VectorAI-x86_64.AppImage`** (desktop app) or **`vectorai-linux-x86_64.tar.gz`** / **`vectorai-linux-aarch64.tar.gz`** (standalone CLI).
2. Make the AppImage executable and run it:
   ```bash
   chmod +x VectorAI-x86_64.AppImage
   ./VectorAI-x86_64.AppImage
   ```
3. **Troubleshooting (`libfuse2`)**: On Ubuntu 22.04+ / Debian systems without FUSE2, either install `libfuse2` or run `./VectorAI-x86_64.AppImage --appimage-extract` and launch `./squashfs-root/AppRun`.

### macOS (`arm64` / `x86_64`)

1. Check [GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest) for `VectorAI-macos-arm64.dmg` and macOS CLI tarballs (`vectorai-macos-aarch64.tar.gz`, `vectorai-macos-x86_64.tar.gz`).
2. Open the `.dmg` and drag **Vectorai** into **Applications**.
3. If Gatekeeper blocks first launch of an unsigned build, run:
   ```bash
   xattr -cr "/Applications/Vectorai.app"
   ```

---

## AI Provider Configuration

Vectorai supports connecting hosted APIs, OAuth accounts, and local inference servers. Credentials are stored locally on your machine and are never committed to repositories or logs.

- **Hosted Providers**: OpenAI, Anthropic, Google Gemini, DeepSeek, OpenRouter, Groq, Mistral, Qwen, Kimi, xAI Grok, Cohere, Perplexity, Hugging Face, Together AI, Fireworks, Cerebras, AWS Bedrock, Cloudflare, NVIDIA NIM.
- **Developer Accounts**: GitHub Copilot.
- **Local Models**: **Ollama** and **LM Studio** (runs offline with zero external network calls).

To configure a provider:
1. Open **Settings → Providers** inside Vectorai (or configure environment variables using [`.env.example`](.env.example) as a reference).
2. Select your provider, paste your API key or local endpoint URL, and test the connection.
3. Choose your default model in the message composer or assign per-agent models in **Crew**.

---

## Project Structure

```text
Vectorai/
├── src/                  # Zig 0.17.1 core engine (ACP, tools, MCP, hooks, gateway, protocol)
├── app/                  # Rust + GPUI 0.3 native desktop application
│   ├── src/              # UI views, Crew orchestration, checkpoints, settings, FFI bridge
│   ├── assets/           # Vectorai icons, hugeicons, provider SVGs, fonts, locales, licenses
│   └── installer/        # Windows (Inno Setup / NSIS) and macOS DMG packaging scripts
├── scripts/              # Cross-platform build, boundary-check, and release scripts
├── site/                 # Official Vectorai website & download portal (Cloudflare Workers + GitHub Pages)
├── docs/                 # Architecture specs, images, and developer documentation
├── AUDIT/                # Design, branding, download, and functional QA reports
├── LICENSES/             # AGPL-3.0-or-later full license text
├── build.zig             # Zig build configuration & test targets
└── package.json          # Workspace build and release scripts
```

---

## Development Guide

### Prerequisites

- **Zig `0.17.1`**
- **Rust (stable)** (`x86_64-pc-windows-msvc` on Windows)
- **Bun** (for `scripts/build.ts` orchestration)
- **Windows desktop builds**: Visual Studio 2022 Build Tools (C++ workload + Windows 11 SDK with `fxc.exe`) and Inno Setup / NSIS

### Clone & Build

```bash
git clone https://github.com/BKiran27/Vectorai.git
cd Vectorai
```

**Build & test the Zig core engine:**
```bash
# Build native CLI
zig build

# Build static library for the Rust desktop app
zig build app-lib -Doptimize=ReleaseFast

# Run Zig unit tests (Windows MinGW target example)
zig build test-vouy -Dtarget=x86_64-windows-gnu
```

**Build the full desktop application:**
```bash
bun run build:windows   # Windows (.exe + VectoraiSetup.exe)
bun run build:linux     # Linux binary + AppImage
bun run build:mac       # macOS .app bundle + DMG
```

Or build the Rust crate directly after `zig build app-lib`:
```bash
cd app
cargo build --release
```

---

## Roadmap

### Completed
- [x] Zig 0.17.1 core engine and ACP JSON-RPC 2.0 bridge
- [x] Rust + GPUI 0.3 native desktop workspace, Review diffs, and turn checkpoints
- [x] Multi-agent Crew orchestration (Scout, Maker, Critic, Tester, Writer, Keeper)
- [x] Multi-provider support (Cloud APIs, GitHub Copilot, Ollama, LM Studio)
- [x] Windows (`VectoraiSetup.exe`, `Vectorai.exe`) and Linux (`AppImage`, `.tar.gz`) CI releases
- [x] Official Vectorai website and GitHub Releases download portal

### In Progress
- [ ] macOS DMG CI artifact verification with explicit HFS+ volume sizing
- [ ] Native desktop screenshot gallery captured directly from compiled GUI builds

### Planned
- [ ] Signed Windows and macOS binaries (removing SmartScreen / Gatekeeper prompts)
- [ ] Expanded automated end-to-end GUI test coverage

---

## Contributing

Contributions are welcome! Please review [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

- **Bug Reports & Feature Requests**: Open an issue on [GitHub Issues](https://github.com/BKiran27/Vectorai/issues) with reproduction steps and OS/version details.
- **Pull Requests**: Keep changes focused, run `zig build test-vouy` and relevant Cargo checks, and never commit API keys or secrets.

---

## License & Attribution

Vectorai is distributed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)**. See [LICENSE](LICENSE) and [LICENSES/AGPL-3.0-or-later.txt](LICENSES/AGPL-3.0-or-later.txt) for complete terms.

This project builds upon upstream open-source work (`Copyright © 2026 Woozlit`, originally published as Vouy under `AGPL-3.0-or-later`) and preserves all required upstream copyright notices, license obligations, and third-party font/icon notices in `app/assets/licenses/`.

---

## FAQ

- **What is Vectorai?**  
  Vectorai is a native AI coding assistant and desktop development environment built with Zig and Rust + GPUI.
- **Which operating systems are supported?**  
  Windows (`x86_64`), Linux (`x86_64` and `aarch64` CLI), and macOS (`arm64` / `x86_64`).
- **Which AI providers are supported?**  
  OpenAI, Anthropic, Google Gemini, DeepSeek, OpenRouter, Groq, Mistral, Qwen, Kimi, GitHub Copilot, xAI Grok, Cohere, and more.
- **Does Vectorai support local models?**  
  Yes — connect Ollama or LM Studio to run models completely offline on your own machine.
- **How do I configure an API key?**  
  Open **Settings → Providers** in the desktop app, select a provider, and save your key locally.
- **How do I download Vectorai?**  
  Visit [vectorai.basavakiran27.workers.dev/download/](https://vectorai.basavakiran27.workers.dev/download/) or [GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest).
- **How can I report a bug or contribute?**  
  Open an issue on [GitHub Issues](https://github.com/BKiran27/Vectorai/issues) or submit a pull request following [CONTRIBUTING.md](CONTRIBUTING.md).
