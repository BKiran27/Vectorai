# Vectorai Platform Architecture Map & Engineering Roadmap

**Vision:** *From an idea to production-ready software, powered by intelligent AI agents.*  
**Repository:** `https://github.com/BKiran27/Vectorai`  
**Website:** `https://vectorai-app.pages.dev/`  
**Baseline:** `v0.1.54` (Windows & Linux CI `success`; `macos-26` hit 15m runner queue cancellation) → Target Release: **`v0.1.55`**

---

## 1. Source-Grounded Architecture Map

```mermaid
flowchart TB
  UI["Rust + GPUI 0.3 Desktop App (app/src/)"] --> FFI["engine_ffi.rs / ACP JSON-RPC 2.0"]
  FFI --> ZIG["Zig 0.17.1 Core Engine (src/)"]
  UI --> DB["SQLite Store (app/src/db.rs)"]
  UI --> TOOLS["app_tools Gateway (toolkit.rs)"]
  TOOLS --> INTEL["Project Intel (project_intel.rs)"]
  TOOLS --> DBS["Database Studio (db_studio.rs)"]
  TOOLS --> DEP["Deployment Center (deploy.rs)"]
  TOOLS --> CODE["Code & Design Tools (toolkit_code.rs / toolkit_design.rs)"]
  UI --> STUDIO["Vectorai Studio (studio_mode.rs: Build / Code)"]
  UI --> ROUTE["Intelligent Model Router (route.rs)"]
  UI --> CREW["Crew 2.0 Relay & Playbooks (crew/relay.rs)"]
  UI --> PREVIEW["Live Browser Preview + Visual Inspector (preview.rs / preview_page.js / visual_edit.rs)"]
  UI --> PROVS["88+ Providers & CLI Bridges (config.rs / model_catalog.rs / cli_bridge.rs)"]
```

---

## 2. Feature & Capability Audit (Source-Verified)

| Capability | Location | Status | Finding & Upgrade Path |
| --- | --- | --- | --- |
| **Zig Core Engine & ACP Runtime** | `src/`, `app/src/engine_ffi.rs`, `app/src/engine.rs` | `Production-ready` | Static Zig 0.17.1 library; ACP JSON-RPC 2.0 isolation, MCP OAuth CIMD on `vectorai-app.pages.dev`. Note: `test-flight-recorder-lab` uses POSIX-only APIs on Windows. |
| **Desktop Shell, Chat & Sidebar** | `app/src/app.rs`, `view_chat.rs`, `view_sidebar.rs`, `view_home.rs` | `Functional (needs improvement)` | Full streaming chat, attachments, `@`/`/`/`$` palettes, worktrees, checkpoints. Upgraded in `v0.1.55` with **Build Mode / Code Mode** toggle preserving project context. |
| **AI Providers & Connection Diagnostics** | `app/src/config.rs`, `model_catalog.rs`, `copilot.rs`, `kimi.rs`, `mimo.rs`, `cli_bridge.rs` | `Production-ready` | 88 presets, local server discovery, OAuth flows, CLI bridges (`claude`, `agy`, `opencode`), live `Test` button + latency + safe HTTP errors. |
| **Intelligent Model Router** | `app/src/route.rs` | `Partially implemented` → **Upgraded** | Previously linear fallback list only. Now adds task-intent classifier, capability scoring, cost/local awareness, and transparent rationale without silently swapping user choices. |
| **Vectorai Studio (Build / Code Mode)** | `app/src/studio_mode.rs`, `app/src/view_home.rs`, `app/src/commands.rs` | `Missing` → **Implemented** | Adds persisted `Build` vs `Code` modes, stack detection across major frontend/backend/DB ecosystems, workflow classification, and structured prompt-to-app planning briefs. |
| **Crew Multi-Agent System** | `app/src/crew/relay.rs`, `crew.rs`, `team.rs`, `view_crew.rs` | `Functional (needs improvement)` → **Upgraded** | 6 character roles (`Scout`, `Maker`, `Critic`, `Tester`, `Writer`, `Keeper`) with read-only guardrails & Currents parallel fan-out. Upgraded with **Crew 2.0** specialist blueprints (`Architect`, `Designer`, `Developer`, `DbEngineer`, `Tester`, `SecurityReviewer`, `CodeReviewer`, `DocsAgent`, `Orchestrator`) and one-click workflow playbooks (`BuildApp`, `BugFix`, `SecurityAudit`, `FullReview`, `Architecture`). |
| **Visual Editor & Browser Preview** | `app/src/preview.rs`, `preview_page.js`, `preview_windows.rs`, `preview_linux.rs`, `app/src/visual_edit.rs` | `Partially implemented` → **Upgraded** | Previously captured only `{selector, tag, text}`. Upgraded to capture computed CSS styles, bounding box, ID/class/ARIA metadata, and automatically match likely source file & line numbers in the workspace. Live two-way bidirectional WYSIWYG drag/drop canvas remains on Phase 4 roadmap. |
| **Project Indexing & Context Management** | `app/src/project_intel.rs`, `toolkit.rs` | `Partially implemented` → **Upgraded** | Adds deterministic `repo_index` summary (languages, layout, entry points, manifests, frameworks, DBs, test/build commands) within a strict token/char budget. |
| **Backend & Database Studio** | `app/src/db_studio.rs`, `toolkit.rs` | `Partially implemented` → **Upgraded** | Upgrades read-only `sqlite_query` with local SQLite discovery, schema + FK + index + row-count inspection, safe paginated browse, `.env` key-only audit, and guarded DDL/DML migration validation (requires explicit `confirm: true` for destructive ops). Remote Postgres/MySQL live GUI remains Phase 5 roadmap. |
| **Deployment Center** | `app/src/deploy.rs`, `toolkit.rs` | `Missing` → **Implemented (Phase 5 foundation)** | Detects Cloudflare Pages, Vercel, Netlify, GitHub Pages, Docker, Fly.io; runs pre-deploy readiness checks (`secret_scan`, `env_check`, build scripts, git status) and outputs exact deploy commands without auto-publishing or exposing secrets. One-click OAuth API deploy execution remains future integration work. |
| **Folios, Office, Whiteboard, 3D, Voice** | `app/src/studio/`, `folios.rs`, `office_preview.rs`, `voice*.rs`, `glide.rs` | `Functional (needs improvement)` | Rich Side Panel viewers, Glide HUD, local voice engines (`voice_sherpa`, `voice_wasapi`, macOS speech). |
| **Security & Privacy** | `app/src/remote_server.rs`, `config.rs`, `mcp_host/`, `installer/vouy.iss` | `Production-ready` | Strict CORS allowlist, Windows ACLs for `keys.json`, POSIX 0600 key files, key-redacted error paths, `vectorai://pair`, Inno Setup `{app}\Vectorai.ico` + `SHChangeNotify`. |
| **Cross-Platform Packaging & Updates** | `app/src/update.rs`, `.github/workflows/build.yml`, `scripts/validate-branding.py` | `Production-ready` | Verified on Windows & Linux CI; macOS relies on `macos-26` runner availability (FoundationModels SDK). |

---

## 3. Prioritized 7-Phase Engineering Roadmap

1. **Phase 1 — Foundation (`v0.1.53`–`v0.1.54`, Done)**:
   - OAuth CIMD fix, auto-updater GitHub Releases fallback, Remote Server CORS, provider connection test, Windows icon cache fix, UI branding cleanup, `build.zig` optional `benchmarks/` guard.
2. **Phase 2 — AI Engineering (`v0.1.55`, Shipping Now)**:
   - Deterministic Project Intelligence Indexer (`repo_index`), task-aware Intelligent Model Router (`route.rs`), workflow classification (`NewApp`, `Feature`, `BugFix`, `Refactor`, `UiChange`, `Database`, `Dependencies`, `Deploy`).
3. **Phase 3 — Vectorai Studio (`v0.1.55`, Shipping Now)**:
   - Unified `Build` / `Code` mode switcher preserving workspace context, stack detection, structured prompt-to-app planning brief (`workspace_plan`), `/build` and `/code` slash commands.
4. **Phase 4 — Visual Development (`v0.1.55` foundation + future WYSIWYG)**:
   - Computed-CSS & bounding-box element inspector in `preview_page.js`, source-file & line matching via `visual_edit.rs`, automatic screenshot attachment into composer.
   - *Next milestone*: AST-backed inline CSS/Tailwind live patcher with visual undo/redo toolbar.
5. **Phase 5 — Backend & Deployment (`v0.1.55` foundation + future adapters)**:
   - `db_studio` (SQLite discovery, schema/FK/index inspection, safe browse, migration safety guard, `.env` audit) and `deploy_center` (Cloudflare Pages, Vercel, Netlify, GitHub Pages, Docker, Fly.io readiness diagnostics).
   - *Next milestone*: Dedicated right-panel GUI tabs for Database Studio & Deployment Logs + optional provider API deploy adapters.
6. **Phase 6 — Advanced Platform (`v0.1.55` Crew 2.0 + future)**:
   - Crew 2.0 specialist role blueprints & one-click workflow playbooks (`BuildApp`, `BugFix`, `SecurityAudit`, `FullReview`, `Architecture`) with read-only enforcement.
   - *Next milestone*: True parallel fan-out of independent Crew legs with merge conflict detection and dedicated DAG progress view.
7. **Phase 7 — Production Excellence (Continuous)**:
   - Full unit tests across every new module, Windows/Linux/macOS CI release pipeline, accurate user docs, and clean independent Vectorai release notes.

---

## 4. Honest Limitations & Boundaries

- Local workstation has Zig 0.17.1 and Cargo 1.100.0 without MSVC Build Tools (`link.exe`); full Rust compilation and `cargo test --locked` are verified via GitHub Actions (`windows`, `linux`, `macos`).
- Interactive GUI rendering, live third-party LLM provider calls, and live cloud deployments require real runtime credentials/hardware and are not claimed as executed offline.
- `vectorai` keeps `~/.vouy` config storage and internal OS scheduler identifiers where required to prevent breaking existing user configurations or AGPL-3.0-or-later attribution.
