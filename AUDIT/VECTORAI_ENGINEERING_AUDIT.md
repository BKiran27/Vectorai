# Vectorai Engineering Audit Report

**Repository:** `https://github.com/BKiran27/Vectorai`  
**Live Website:** `https://vectorai-app.pages.dev/` (mirror: `https://bkiran27.github.io/Vectorai/`)  
**Target Release:** `v0.1.54`  
**License Compliance:** AGPL-3.0-or-later preserved (`LICENSE`, `LICENSES/`, `app/assets/licenses/`) with `~/.vouy` user data backward compatibility maintained.

---

## Phase 1 — Subsystem Feature Inventory

| Subsystem | Source Modules | Classification | Notes & Verified Findings |
| --- | --- | --- | --- |
| **Zig Core Engine** | `src/` (`build.zig`, `src/core/`, `src/acp/`, `src/tools/`) | `WORKING` | Builds `app-lib` cleanly with Zig 0.17.1; `mcp_host` unit tests pass on Windows. `build.zig` guards optional `benchmarks/` targets when absent. Note: `test-flight-recorder-lab` targets POSIX APIs (`fromMode`/`msync`). |
| **OAuth & CIMD Discovery** | `src/core/mcp_host/config.zig`, `src/mcp/auth/client.zig`, `site/oauth/client-metadata.json` | `WORKING` | Updated CIMD URL to `https://vectorai-app.pages.dev/oauth/client-metadata.json` (verified HTTP 200 on both Cloudflare Pages and GitHub Pages with CORS headers). |
| **AI Providers & Discovery** | `app/src/config.rs`, `app/src/model_catalog.rs`, `app/src/copilot.rs`, `app/src/kimi.rs`, `app/src/mimo.rs`, `app/src/oauth.rs` | `WORKING` | 88 preset definitions + local server detection (Ollama, LM Studio, llama.cpp, vLLM, Jan), OAuth/device flows, Windows key ACLs, and `probe_provider` live connection test + error classification. |
| **CLI Bridges** | `app/src/cli_bridge.rs`, `app/src/integrations.rs` | `WORKING` | OpenAI-compatible loopback bridge for Claude Code, Antigravity (`agy`), and OpenCode CLI with Condvar-synchronized stderr draining. |
| **Crew Multi-Agent Relay** | `app/src/crew/`, `app/src/view_crew.rs`, `app/src/team.rs` | `WORKING` | Six teammates (`Scout`, `Maker`, `Critic`, `Tester`, `Writer`, `Keeper`) with read-only restrictions on `Scout`/`Critic`/`Keeper`, custom teammates, team task deletion (`delete_relay`), and Currents parallel fan-out. |
| **Workspace, Chat & Review** | `app/src/app.rs`, `app/src/view_chat.rs`, `app/src/view_right.rs`, `app/src/view_review.rs`, `app/src/review.rs` | `WORKING` | Streaming ACP chat, file/image attachments, `@`/`/`/`$` palettes, unified diffs, undo checkpoints, secret scan before commit, Side Panel Folios (Markdown/CSV/XLSX/SQLite/Whiteboard/SVG/3D). Live interactive LLM/GUI runs require user API keys at runtime. |
| **Tides & Notifications** | `app/src/tides.rs`, `app/src/view_tides.rs`, `app/src/notices.rs` | `WORKING` | Scheduled task runner with `RateLimitBreaker`; internal OS scheduler label (`uy.vo.vouy.tides` / `Vouy Tides` on Windows) preserved for existing user job continuity. |
| **Remote Server** | `app/src/remote_server.rs` | `WORKING` | Local/tunnel HTTPS server with strict CORS allowlist, passkey & password hashing (`AES-256-GCM` / X25519), rate limiting, and `vectorai://pair` link generation. |
| **Auto-Updater & Packaging** | `app/src/update.rs`, `app/build.rs`, `app/installer/vouy.iss`, `.github/workflows/build.yml` | `WORKING` | Manifest + GitHub Releases fallback, SHA-256 check, macOS `.dmg` mounting, PE icon verification (`validate-branding.py`), and Windows Inno Setup `{app}\Vectorai.ico` + `SHChangeNotify`. |
| **Windows Local Native Build** | Local Windows host environment | `NOT VERIFIED` (local) / `WORKING` (CI) | Local machine has Zig 0.17.1 & Rust/Cargo 1.100.0 but lacks MSVC Build Tools (`link.exe`); Windows, Linux, and macOS Rust builds + tests execute on GitHub Actions. |

---

## Phase 2 & 3 — Root Causes Fixed in v0.1.53 – v0.1.54

1. **CIMD OAuth HTTP 404 (`vo.uy/oauth/client-metadata.json`)**
   - **Root Cause**: `src/core/mcp_host/config.zig` and `src/mcp/auth/client.zig` pointed to `https://vo.uy/oauth/client-metadata.json`.
   - **Fix**: Hosted Vectorai OAuth client metadata at `site/oauth/client-metadata.json` with CORS headers in `site/_headers` and switched MCP defaults to `https://vectorai-app.pages.dev/oauth/client-metadata.json`.
2. **Windows Shortcut Showing Cached Legacy Companion Icon After Upgrade**
   - **Root Cause**: `app/installer/vouy.iss` pointed `[Icons]` `IconFilename` directly to `{app}\Vectorai.exe`. Upgrading over an older build left Windows 11 Explorer's icon cache mapped to the previous icon because `ie4uinit.exe -ClearIconCache` is ignored on Windows 10/11.
   - **Fix**: Installed `assets/branding/windows/vectorai.ico` directly as `{app}\Vectorai.ico`, updated `[Icons]` & `UninstallDisplayIcon` to reference `{app}\Vectorai.ico`, and added `SHChangeNotify($08000000, $0000, 0, 0)` on `ssPostInstall`.
3. **Missing Provider Health Testing in UI**
   - **Root Cause**: `model_catalog.rs` silently returned `None` on HTTP failures and `Settings -> Providers` had no per-provider test trigger.
   - **Fix**: Added `model_catalog::probe_provider` returning live model counts, round-trip latency, and safe HTTP error diagnostics (`401`, `403`, `404`, `429`), wired to an async **Test** button on `Kind::Key` and `Kind::Local` rows in `app/src/view_settings.rs`.
4. **Remaining Legacy "Vouy" Strings & Outdated In-App About Changelog**
   - **Fix**: Updated `view_chat.rs`, `view_settings.rs` (including `update_row` and `page_about` changelog through `0.1.54`), `app.rs`, `commands.rs`, `engine.rs`, `extras/palette.rs`, `view_tides.rs`, `view_pet.rs`, `studio/board_tool.rs`, `computer.rs`, `cu_linux_daemon.py`, `main.rs`, `CHANGELOG.md`, and `site/docs/index.html`.
5. **`zig build test` Failure When `benchmarks/` Absent**
   - **Fix**: Guarded `benchmarks/*.zig` compile/test steps in `build.zig` behind an existence check on `benchmarks/file_index_bench.zig`.
