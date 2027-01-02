<div align="center">

<a href="https://vectorai-app.pages.dev/">
  <img src="docs/images/vectorai-banner.png" alt="VectorAI — lives on your computer and does the work you would rather not" width="100%" />
</a>

<br />

<h3>
  <a href="https://vectorai-app.pages.dev/">Website</a>
  &nbsp;·&nbsp;
  <a href="https://vectorai-app.pages.dev/download/">Download</a>
  &nbsp;·&nbsp;
  <a href="https://vectorai-app.pages.dev/docs/">Wiki</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/BKiran27/Vectorai/releases/latest">Releases</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/BKiran27/Vectorai/issues">Issues</a>
</h3>

<p>
  <a href="https://github.com/BKiran27/Vectorai/releases/latest"><img src="https://img.shields.io/badge/Release-v0.1.56-b5e36b?style=for-the-badge&labelColor=0a0a0a" alt="Release v0.1.56" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0--or--later-0a0a0a?style=for-the-badge&labelColor=18181b" alt="License AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/Core-Zig%200.17.1-f7a823?style=for-the-badge&labelColor=0a0a0a" alt="Core Zig 0.17.1" />
  <img src="https://img.shields.io/badge/Desktop-Rust%20%2B%20GPUI%200.3-1e3fd8?style=for-the-badge&labelColor=0a0a0a" alt="Desktop Rust + GPUI 0.3" />
  <img src="https://img.shields.io/badge/Platforms-Windows%20%7C%20macOS%20%7C%20Linux-0a0a0a?style=for-the-badge&labelColor=18181b" alt="Windows | macOS | Linux" />
</p>

<p>
  An independent, local-first AI desktop development environment.<br />
  Open a folder, describe the outcome, watch VectorAI edit real files, preview localhost, run checks, and show every diff before you commit.
</p>

</div>

---

## One Desktop Agent. Eight Workflows.

<div align="center">
  <img src="docs/images/vectorai-features.png" alt="VectorAI eight core workflows with Crew helpers" width="100%" />
</div>

VectorAI unifies **Build Mode** (prompt-to-app planning, UI, live preview & checks) and **Code Mode** (multi-file edits, terminal, tests & git review) on the exact same project context via `/build`, `/code`, and `/route`.

| Workflow | Inside the Desktop Workspace |
| --- | --- |
| **Build a website** | Edit real HTML/CSS/JS/framework files and inspect `localhost` beside your chat across desktop and mobile viewports (`preview_audit`, `visual_edit`). |
| **Tidy the mess** | Scan repository layout (`repo_index`), refactor across modules, review every line, and restore any turn with pre-turn checkpoints. |
| **Fix the bug** | Trace project stack frames (`error_trace`), check callers (`who_uses`), patch minimally, and run narrow verification suites (`find_tests`). |
| **Write the report** | Inspect Markdown, CSV, XLSX, PDF, JSONL, whiteboards, Folios, and local SQLite schemas with rolled-back dry-run validation (`db_studio`). |
| **Just talk** | Speak hands-free with **Glide** voice dictation directly inside the composer. |
| **Every morning at seven** | Schedule recurring background tasks with **Tides**, protected by built-in rate-limit backoff. |
| **Text it from anywhere** | Pair your phone browser via the optional **Remote Server** (`127.0.0.1:7331` / `vectorai://pair`) with CORS allowlist enforcement to review and approve waiting runs. |
| **Bring the whole crew** | Delegate larger tasks through **Crew 2.0**, passing a fixed 1,200-char baton from plan to verified code. |

---

## Bring the Whole Crew

<div align="center">
  <img src="docs/images/vectorai-crew.png" alt="VectorAI Crew 2.0 six specialized teammates" width="100%" />
</div>

Crew coordinates six specialized teammates (plus custom teammates you define) across built-in playbooks: **Build app**, **Bug fix**, **Security audit**, **Full review**, and **Architecture**. Read-only reviewers (**Scout**, **Critic**, **Keeper**) cannot mutate your files.

---

## Use the AI You Like

<div align="center">
  <img src="docs/images/vectorai-models.png" alt="VectorAI 22 supported AI providers orbiting the VectorAI bot" width="100%" />
</div>

VectorAI connects directly to your existing accounts or private local servers — API keys stay on your device (Windows ACLs / Unix `0600` file permissions) with zero hidden proxy:

| Category | Supported Providers (22) |
| --- | --- |
| **Cloud APIs** | OpenAI · Anthropic Claude · Google Gemini · DeepSeek · Groq · Mistral · Alibaba Qwen · Moonshot Kimi · xAI Grok · Cohere · Perplexity · Hugging Face · Together AI · Fireworks · Cerebras · NVIDIA NIM |
| **Gateways & Accounts** | GitHub Copilot (Device OAuth) · OpenRouter (OAuth / API key) · AWS Bedrock · Cloudflare Workers AI |
| **Local & Offline** | **Ollama** · **LM Studio** (plus Apple Foundation Models on macOS) |

---

## Architecture

VectorAI decouples its **Zig 0.17.1** agent core from its GPU-accelerated **Rust + GPUI 0.3** desktop UI over **ACP JSON-RPC 2.0**, keeping long-running builds, MCP servers, and tool calls responsive:

```mermaid
flowchart LR
    UI["Rust + GPUI 0.3 Desktop (app/)"]
    FFI["Static FFI & ACP JSON-RPC 2.0 (engine_ffi.rs · src/acp/)"]
    CORE["Zig 0.17.1 Core Engine (src/)"]
    LOCAL["Local Workspace: Files · Git · Shell · SQLite Memory · Checkpoints · MCP"]
    MODELS["22 AI Providers: Cloud APIs · Gateways · Ollama · LM Studio"]

    UI <--> FFI
    FFI <--> CORE
    CORE <--> LOCAL
    CORE <--> MODELS
```

---

## Download & Install (`v0.1.56`)

Grab verified installers, portable binaries, and standalone CLI archives at **[vectorai-app.pages.dev/download/](https://vectorai-app.pages.dev/download/)** or **[GitHub Releases](https://github.com/BKiran27/Vectorai/releases/latest)** (every release includes `SHA256SUMS.txt`).

| Platform | Artifact | Quick Install |
| --- | --- | --- |
| **Windows** (`x86_64`) | `VectoraiSetup.exe` · `vectorai-windows-x86_64.zip` | Run `VectoraiSetup.exe` and follow setup prompts. Open **Settings → Providers** to connect a model. |
| **macOS** (`arm64`) | `VectorAI-macos-arm64.dmg` · `vectorai-macos-aarch64.tar.gz` | Drag **Vectorai** to **Applications**. For ad-hoc signed builds, run `xattr -cr "/Applications/Vectorai.app"` once if Gatekeeper prompts. |
| **Linux** (`x86_64` / `aarch64`) | `VectorAI-x86_64.AppImage` · `vectorai-linux-*.tar.gz` | `chmod +x VectorAI-x86_64.AppImage && ./VectorAI-x86_64.AppImage` |

---

## Build from Source

### Prerequisites
- **Zig `0.17.1`**
- **Rust (stable)** (`x86_64-pc-windows-msvc` on Windows)
- **Bun** (build orchestration via `scripts/build.ts`)
- **Windows desktop builds**: Visual Studio 2022 Build Tools (C++ workload + Windows 11 SDK with `fxc.exe`) and Inno Setup 6

```bash
git clone https://github.com/BKiran27/Vectorai.git
cd Vectorai

# Core Zig engine & static desktop library
zig build
zig build app-lib -Doptimize=ReleaseFast

# Full native desktop application & installer
bun run build:windows
bun run build:linux
bun run build:mac
```

---

## Project Structure

```text
Vectorai/
├── src/                  # Zig 0.17.1 core engine (ACP, tools, MCP, gateway, hooks, protocol)
├── app/                  # Rust + GPUI 0.3 native desktop application & installers
├── assets/branding/      # Official VectorAI icons (.ico, .icns, Linux PNGs, .desktop)
├── site/                 # Official website & download center (Cloudflare Pages)
├── docs/                 # Architecture specs, feature decisions & README graphics (docs/images/)
├── scripts/              # Cross-platform build, branding check & release automation
├── AUDIT/                # Engineering, branding, website & functional QA reports
└── LICENSES/             # Full AGPL-3.0-or-later license text
```

---

## Good to Know

<details>
<summary><strong>Do I need to know how to code?</strong></summary>
<p>No. Open a folder in <strong>Build Mode</strong> and ask in plain language. When you want granular code control, switch to <strong>Code Mode</strong> on the same project with diffs, terminals, and test runners.</p>
</details>

<details>
<summary><strong>Is my code and API key data private?</strong></summary>
<p>Yes. Files, checkpoints, SQLite memory, and API keys stay locally on your device (protected with Windows ACLs or Unix <code>0600</code> permissions). Cloud providers receive only the context required for the active turn; local inference via Ollama or LM Studio stays completely offline.</p>
</details>

<details>
<summary><strong>Can I undo changes safely?</strong></summary>
<p>Yes. VectorAI captures pre-turn checkpoints before editing files so you can inspect unified diffs and roll back cleanly with or without Git.</p>
</details>

<details>
<summary><strong>Where can I track progress, report bugs, or contribute?</strong></summary>
<p>Check <a href="ROADMAP.md">ROADMAP.md</a>, <a href="CHANGELOG.md">CHANGELOG.md</a>, <a href="CONTRIBUTING.md">CONTRIBUTING.md</a>, and <a href="SECURITY.md">SECURITY.md</a>, or open an issue on <a href="https://github.com/BKiran27/Vectorai/issues">GitHub Issues</a>.</p>
</details>

---

<div align="center">
  <a href="https://vectorai-app.pages.dev/download/">
    <img src="docs/images/vectorai-cta.png" alt="Enjoy the view — Download VectorAI v0.1.56" width="100%" />
  </a>
</div>

<br />

## Contributing

Contributions are welcome — from bug fixes and tests to docs, translations, and new AI providers.

| How to help | Start here |
| --- | --- |
| **Report a bug or request a feature / provider** | Open a template in [GitHub Issues](https://github.com/BKiran27/Vectorai/issues/new/choose) |
| **Pick a priority area** | See open goals in [ROADMAP.md](ROADMAP.md) (cost preview, Crew budgets, signed builds, offline models, Tides, tests) |
| **Send a pull request** | Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, code rules, and the PR checklist |
| **Improve the website, wiki, or translations** | Edit `site/` (`docs/`, `download/`, or the 22-locale dictionary in `site/scripts/nav.js`) |
| **Report a security issue** | Follow [SECURITY.md](SECURITY.md) instead of opening a public issue |

---

## License & Attribution

VectorAI is open-source software distributed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)**. See [LICENSE](LICENSE) and [LICENSES/AGPL-3.0-or-later.txt](LICENSES/AGPL-3.0-or-later.txt).

Maintained by **Basavakiran ([BKiran27](https://github.com/BKiran27))**. Preserves all required copyright notices and third-party asset notices in `app/assets/licenses/`.
