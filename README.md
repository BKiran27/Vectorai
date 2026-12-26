<div align="center">

<img src="site/assets/logo.svg" alt="Vectorai logo" width="88" height="88" />

# Vectorai

### Vectorai lives on your computer and does the work you would rather not.

Open a folder, say what you want, and watch Vectorai read, edit, test, preview localhost, and show you every diff before you commit.

[Website](https://vectorai-app.pages.dev/) · [Download](https://vectorai-app.pages.dev/download/) · [Wiki](https://vectorai-app.pages.dev/docs/) · [Releases](https://github.com/BKiran27/Vectorai/releases) · [Issues](https://github.com/BKiran27/Vectorai/issues)

![License: AGPL-3.0-or-later](https://img.shields.io/badge/License-AGPL--3.0--or--later-0a0a0a?style=flat-square)
![Core: Zig 0.17.1](https://img.shields.io/badge/Core-Zig%200.17.1-b5e36b?style=flat-square&labelColor=0a0a0a)
![Desktop: Rust + GPUI](https://img.shields.io/badge/Desktop-Rust%20%2B%20GPUI-0a0a0a?style=flat-square)
![Platforms: Windows | macOS | Linux](https://img.shields.io/badge/Platforms-Windows%20%7C%20macOS%20%7C%20Linux-2563eb?style=flat-square)

</div>

---

<div align="center">
  <img src="docs/images/vectorai-home-preview.png" alt="Vectorai official website" width="860" />
  <br />
  <sub><a href="https://vectorai-app.pages.dev/">vectorai-app.pages.dev</a> — Desktop and CLI in one open-source workspace</sub>
</div>

---

## What Vectorai Does

Vectorai is an independent, local-first AI desktop development environment powered by a **Zig 0.17.1** core engine and a **Rust + GPUI 0.3** native interface.

| Capability | What it does |
| --- | --- |
| **Build a website** | Describe it in plain language. Vectorai edits your project files and opens a live localhost preview beside your chat. |
| **Tidy the mess** | Search repositories fast, refactor across files, review every line, and undo any turn in one click. |
| **Fix the bug** | Paste an error or test failure. Vectorai traces the root cause, patches it, and runs your test suite. |
| **Write the report** | Work with Markdown, CSV, XLSX, SQLite, JSONL, Whiteboards, SVG design tools, and Folios inside the Side Panel. |
| **Just talk** | Speak instead of typing with **Glide** voice dictation, live spoken replies, and screen-aware help. |
| **Every morning at seven** | Schedule recurring background tasks with **Tides**. |
| **Text it from anywhere** | Check progress and send task approvals from your phone browser via the optional **Remote Server**. |
| **Bring the whole crew** | Coordinate six specialized helpers (**Crew**) that pass a compact baton from plan to verified code. |

---

## Bring the Whole Crew

Vectorai's multi-agent **Crew** splits complex engineering work across six focused roles (plus custom teammates you define):

| Teammate | Role |
| --- | --- |
| **Scout** | Maps the repository, requirements, and existing architecture before changes begin. |
| **Maker** | Implements features and edits files with automatic pre-turn checkpoints. |
| **Critic** | Reviews architecture, security boundaries, and diffs as a read-only reviewer. |
| **Tester** | Runs builds and tests to verify behavior and catch regressions. |
| **Writer** | Creates clear documentation, changelogs, and implementation notes. |
| **Keeper** | Coordinates baton handoffs, tracks progress, and persists project memory. |

---

## Use the AI You Like

Bring an account you already have, or run a model completely offline on your own machine. API keys and project history stay local on your device.

- **Cloud Providers**: OpenAI, Anthropic Claude, Google Gemini, DeepSeek, OpenRouter, Groq, Mistral, Qwen, Kimi, xAI Grok, Cohere, Perplexity, Hugging Face, Together AI, Fireworks, Cerebras, AWS Bedrock, Cloudflare, NVIDIA NIM.
- **Developer Accounts**: GitHub Copilot.
- **Local & Offline**: **Ollama**, **LM Studio**, and **Apple Foundation Models** (on macOS).

---

## Architecture

Vectorai separates its agent engine from its GPU-accelerated desktop UI over **ACP JSON-RPC 2.0**, so long-running builds or engine faults never freeze the window:

```mermaid
flowchart LR
    UI["Rust + GPUI 0.3 Desktop App (app/)"]
    FFI["Static FFI & ACP JSON-RPC 2.0 (engine_ffi.rs / src/acp/)"]
    CORE["Zig 0.17.1 Core Engine (src/)"]
    LOCAL["Local Workspace: Files, Git, Shell, SQLite Memory, Checkpoints, MCP"]
    MODELS["AI Providers: Cloud APIs, GitHub Copilot, Ollama, LM Studio"]

    UI <--> FFI
    FFI <--> CORE
    CORE <--> LOCAL
    CORE <--> MODELS
```

---

## Get Vectorai

<div align="center">
  <img src="docs/images/vectorai-download-preview.png" alt="Vectorai download page" width="860" />
  <br />
  <sub>Download verified installers at <a href="https://vectorai-app.pages.dev/download/">vectorai-app.pages.dev/download/</a></sub>
</div>

### Windows (`x86_64`)
1. Download **`VectoraiSetup.exe`** (installer) or **`Vectorai.exe`** (portable) from [vectorai-app.pages.dev/download/](https://vectorai-app.pages.dev/download/) or [GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest).
2. Run `VectoraiSetup.exe` and follow the setup prompts.
3. Open **Settings → Providers** to connect your AI account or local model.

### macOS (`arm64` / `x86_64`)
1. Download **`VectorAI-macos-arm64.dmg`** (or macOS CLI archives) from [GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest).
2. Open the disk image and drag **Vectorai** into **Applications**.
3. If Gatekeeper prompts on first launch of an unsigned build, run:
   ```bash
   xattr -cr "/Applications/Vectorai.app"
   ```

### Linux (`x86_64` / `aarch64`)
1. Download **`VectorAI-x86_64.AppImage`** (or `.tar.gz` CLI archives) from [GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest).
2. Make it executable and launch:
   ```bash
   chmod +x VectorAI-x86_64.AppImage
   ./VectorAI-x86_64.AppImage
   ```

---

## Build from Source

### Prerequisites
- **Zig `0.17.1`**
- **Rust (stable)** (`x86_64-pc-windows-msvc` on Windows)
- **Bun** (for `scripts/build.ts`)
- **Windows desktop builds**: Visual Studio 2022 Build Tools (C++ workload + Windows 11 SDK with `fxc.exe`) and Inno Setup 6

### Commands

```bash
git clone https://github.com/BKiran27/Vectorai.git
cd Vectorai

# Build Zig core CLI & run tests
zig build
zig build app-lib -Doptimize=ReleaseFast
zig build test-vouy -Dtarget=x86_64-windows-gnu

# Build full desktop app + installer
bun run build:windows
bun run build:linux
bun run build:mac
```

---

## Project Structure

```text
Vectorai/
├── src/                  # Zig 0.17.1 core engine (ACP, tools, MCP, auth, hooks, protocol)
├── app/                  # Rust + GPUI 0.3 native desktop application
├── assets/branding/      # Official Vectorai icons (.ico, .icns, Linux PNGs, .desktop)
├── scripts/              # Cross-platform build, branding validation, and release scripts
├── site/                 # Official Vectorai website (Cloudflare Pages + GitHub Pages)
├── docs/                 # Architecture specs and documentation
├── AUDIT/                # Design, branding, independence, and functional QA reports
└── LICENSES/             # AGPL-3.0-or-later full license text
```

---

## Good to Know

- **What is Vectorai?**  
  A native AI desktop coding agent on your computer. You ask in plain words and it works across your repository, terminal, and side-panel tools.
- **Is my work private?**  
  Your files, SQLite memory, and turn checkpoints stay on your machine. Only what a prompt needs goes to the provider you choose — or zero external network calls with Ollama or LM Studio.
- **Can I undo changes?**  
  Yes. Vectorai snapshots modified files before every turn so you can inspect unified diffs in **Review** and undo any turn in one click.
- **How do I contribute or report a bug?**  
  Read [CONTRIBUTING.md](CONTRIBUTING.md) and open an issue on [GitHub Issues](https://github.com/BKiran27/Vectorai/issues).

---

## License & Attribution

Vectorai is open-source software distributed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)**. See [LICENSE](LICENSE) and [LICENSES/AGPL-3.0-or-later.txt](LICENSES/AGPL-3.0-or-later.txt).

Maintained by **Basavakiran ([BKiran27](https://github.com/BKiran27))**. Builds upon upstream open-source work (`Copyright © 2026 Woozlit`, `AGPL-3.0-or-later`) with all required copyright notices and third-party asset notices in `app/assets/licenses/` preserved.
