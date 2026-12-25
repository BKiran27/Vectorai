# Upstream Audit: `mohameodo/vouy` vs `BKiran27/Vectorai`

**Audit Date:** 2026-12-26  
**Upstream Reference:** `https://github.com/mohameodo/vouy` (`main` @ `c3c5991`)  
**Target Repository:** `https://github.com/BKiran27/Vectorai` (`main` @ `8232713`)  
**Backup Branch:** `origin/backup/ts-vectorai` (`2fee948`, earlier TypeScript/React/Electron prototype)

---

## 1. Repository & Tree Parity Summary

Direct Git comparison (`git diff --stat refs/tmp/upstream-main main`) confirms:
- **Upstream HEAD**: `c3c5991` (*Glide: fall back when model lacks image support; fix macOS DMG packaging in CI*, release line `0.1.42`, tag `v0.1.41` @ `2caed6b`).
- **Missing files from `src/` or `app/`**: **0 missing files.** All 2,360 upstream files—including `src/` (Zig 0.17.1 core engine), `app/` (Rust + GPUI 0.3 desktop UI, assets, installers, Apple Swift bridges), `scripts/`, `docs/`, `design-3d/`, `site/`, `.github/`, `LICENSE`, and `LICENSES/AGPL-3.0-or-later.txt`—are present.
- **Git submodules & LFS**: None (`.gitmodules` absent, `git lfs ls-files` empty).
- **License & notices**: Preserved verbatim (`LICENSE`, `LICENSES/AGPL-3.0-or-later.txt`, `app/assets/licenses/*`).

## 2. Intentional Differences in Vectorai vs Upstream

| File | Reason for Difference |
| --- | --- |
| `src/core/config/settings_store.zig` | **Windows runtime crash fix**: Guarded POSIX `setPermissions(0o700)` / `othersCanWrite` checks with `builtin.os.tag != .windows` because Zig 0.17.1 panics in `std.Io.Threaded.dirSetPermissionsWindows`. |
| `app/src/main.rs` | Updated native window title, app menu, and Help menu items from `Vouy` to `Vectorai`. |
| `app/build.rs` | Updated Windows `winresource` metadata (`ProductName` & `FileDescription`: `Vectorai`, `CompanyName`: `Vectorai (based on Vouy by Woozlit)`). |
| `app/installer/vouy.nsi` | Updated NSIS installer output (`VectoraiSetup.exe`), install dir (`$LOCALAPPDATA\Programs\Vectorai`), binary (`Vectorai.exe`), shortcuts, and publisher attribution while bundling all license texts. |
| `scripts/build-windows.ps1` | Copies `vouy-app.exe` to `app/dist/Vectorai.exe`. |
| `package.json` | Updated `"name": "vectorai"`. |
| `.env.example`, `.gitignore` | Documented optional provider API keys and build overrides (`!.env.example`). |
| `.github/workflows/pages.yml`, `site/index.html`, `site/.nojekyll` | Added GitHub Pages deployment workflow for `site/` (`https://bkiran27.github.io/Vectorai/`) with Vectorai links and guarded manifest fetch. |
| `README.md` | Vectorai architecture, build instructions, AGPL attribution, and link to `backup/ts-vectorai`. |
| `docs/ARCHITECTURE.md` | Windows NTFS case collision from earlier `docs/ARCHITECTURE.md` vs upstream `docs/architecture.md` (same upstream content, filename casing normalized). |

## 3. Feature-by-Feature Parity Checklist (Source Inspection)

| Subsystem | Upstream Location | Present in Vectorai | Status / Notes |
| --- | --- | --- | --- |
| **Zig Core Engine & CLI** | `src/` (`build.zig`, `main.zig`, `app_entry.zig`) | Yes (100%) | Built `vouy_app.lib` (17.69 MB) & `vouy.exe` (27.76 MB); fixed Windows `dirSetPermissionsWindows` panic. |
| **Agent Runtime, Tools, Compactor, Recovery** | `src/core/agent/`, `src/tooling/`, `src/compactor/` | Yes (100%) | Compiles into `vouy.exe` and `vouy_app.lib`. |
| **AI Providers & OAuth / Gateway** | `src/core/providers/`, `app/src/oauth.rs`, `copilot.rs`, `kimi.rs`, `mimo.rs`, `ollama_cloud.rs` | Yes (100%) | Supports OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, Groq, Mistral, Qwen, Kimi, Copilot, Ollama, LM Studio, etc. Requires user API keys or local models at runtime. |
| **ACP JSON-RPC Bridge & FFI** | `app/src/engine.rs`, `app/src/engine_ffi.rs`, `src/app_ffi.zig` | Yes (100%) | Internal FFI symbols (`vouy_engine_version`, `vouy_diff_counts`) intentionally kept for link compatibility. |
| **GPUI Desktop Workspace** | `app/src/app.rs`, `view_home.rs`, `view_chat.rs`, `view_sidebar.rs`, `view_right.rs` | Yes (100%) | Blocked from Windows binary build solely by missing MSVC Build Tools + Windows 11 SDK (`fxc.exe`). |
| **Crew Multi-Agent Relay** | `app/src/crew.rs`, `app/src/crew/*.rs`, `view_crew.rs` | Yes (100%) | Scout, Maker, Critic, Tester, Writer, Keeper + Baton relay + custom teammates + read-only safety. |
| **Side Panel Tools & Design Engine** | `app/src/design_tools.rs`, `toolkit*.rs`, `office_preview.rs`, `folios.rs`, `media_viewer.rs` | Yes (100%) | Spreadsheet/CSV/XLSX/SQLite/JSONL/Whiteboard/SVG/3D/Browser/Folios/iOS Sim (`macos` only). |
| **Desktop Companion / Pet** | `app/src/pet.rs`, `pet_window.rs`, `wardrobe.rs`, `art/companion/` | Yes (100%) | Full sprites, meshes, wardrobe customization. |
| **Memory & Checkpoints** | `app/src/memory.rs`, `view_memory.rs`, `checkpoints.rs`, `view_checkpoints.rs` | Yes (100%) | SQLite-backed persistence & turn undo. |
| **Tides (Schedules) & Glide / Voice** | `app/src/tides.rs`, `view_tides.rs`, `glide.rs`, `voice*.rs`, `dictation.rs` | Yes (100%) | Windows WASAPI / macOS / Linux voice engines included. |
| **Extensions, Skills, MCP & Remote Server** | `app/src/integrations.rs`, `bundled_skills.rs`, `remote_server.rs`, `imessage_bridge.rs` | Yes (100%) | Includes MCP, skills, remote server (`7331`), Telegram/email/iMessage bridges (macOS-gated where applicable). |

## 4. Branding Inconsistencies Remaining (Tracked for Phase 4)

- User-facing copy in `app/src/view_onboarding.rs`, `app/src/view_profile.rs`, `app/src/view_settings.rs`, `app/src/tray.rs`, `app/src/notices.rs`, `app/installer/vouy.iss`, and `src/cli/` still contains user-visible `"Vouy"` strings and CLI binary name `vouy.exe`.
- Internal symbols (`vouy_app`, `libvouy/tool_call`, `~/.vouy`, `vouy://` protocol scheme) should be reviewed carefully to avoid breaking session/FFI/upgrade compatibility.

## 5. Build, Runtime & Security Findings

1. **Build Blocker (Windows Desktop GUI)**: `zig build app-lib -Dtarget=x86_64-windows-msvc` fails with `WindowsSdkNotFound` and `cargo build --release` cannot link/compile shaders because **Visual Studio 2022 Build Tools (VC Tools)**, **Windows 11 SDK (`fxc.exe`)**, and **NSIS (`makensis.exe`)** are not installed on this non-elevated machine (`IsAdmin: False`).
2. **Runtime Bug Resolved**: Upstream `src/core/config/settings_store.zig` crashed on Windows (`TODO implement dirSetPermissionsWindows`) until guarded for non-Windows hosts.
3. **Security**: No secrets or API keys are committed; `.gitignore` ignores `.env`, `keys.json`, `auth.json`, `.google-oauth-client-secret`, `*.pem`, `*.p12`.
