# Vectorai QA Verification Report

**Date:** 2026-12-26  
**Repository:** `https://github.com/BKiran27/Vectorai` (`main`)  
**Host Environment:** Windows (x86_64), non-elevated shell (`IsAdmin: False`)

---

## 1. Toolchain & Environment Matrix

| Component | Version / Status | Verification Method |
| --- | --- | --- |
| **Zig** | `0.17.1` (Installed) | `zig.exe version` |
| **Cargo / Rust** | `1.100.0` (`x86_64-pc-windows-msvc`, Installed) | `cargo --version`, `rustc --version` |
| **Bun** | `1.4.2` (Installed) | `bun --version` |
| **VS 2022 Build Tools (`VCTools`)** | **Missing (Blocked)** | `vswhere.exe` absent; non-elevated shell |
| **Windows 11 SDK (`fxc.exe`)** | **Missing (Blocked)** | `Windows Kits\10\bin` absent; causes `WindowsSdkNotFound` on `x86_64-windows-msvc` |
| **NSIS (`makensis.exe`)** | **Missing (Blocked)** | `NSIS\makensis.exe` absent |

---

## 2. Build & Test Verification (Directly Observed)

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| **Zig Engine Static Library** | `zig build app-lib -Doptimize=ReleaseFast -Dtarget=x86_64-windows-gnu` | **Passed (`0`)** | Produced `zig-out/lib/vouy_app.lib` (17.69 MB). |
| **Zig Engine Static Library (MSVC)** | `zig build app-lib -Doptimize=ReleaseFast -Dtarget=x86_64-windows-msvc` | **Blocked (`1`)** | Fails with `WindowsSdkNotFound` (requires VS 2022 Build Tools + Windows 11 SDK). |
| **Zig CLI Executable** | `zig build -Doptimize=Debug -Dtarget=x86_64-windows-gnu` | **Passed (`0`)** | Produced `zig-out/bin/vouy.exe` (27.76 MB). |
| **Zig Core Unit Tests (`test-vouy`)** | `zig build test-vouy -Dtarget=x86_64-windows-gnu` | **Passed (`0`)** | Fixed Windows linker error in `src/core/shared/pgso_inflate.zig` (`setReadWriteForTest` `mprotect` guard) so full suite compiles, links, and passes on Windows. |
| **Session Manager Tests** | `zig build test-session-manager -Dtarget=x86_64-windows-gnu` | **Not Windows-compatible** | Upstream test harness relies on POSIX `Permissions.fromMode`/`toMode` and `std.posix.kill(.KILL)` (`tests/tla/session_manager/trace/hooks_surface_test.zig` also absent). |
| **Rust GPUI Desktop App & NSIS** | `bun run build:windows` / `cargo build --release` | **Blocked** | Requires Admin PowerShell to install VS 2022 Build Tools + Windows 11 SDK (`fxc.exe`) + NSIS. |

---

## 3. Feature & Runtime Verification Status

| Feature Area | Implemented | Build Verified | Runtime Verified | Integration / Limitations |
| --- | --- | --- | --- | --- |
| **CLI Entry & Help (`--version`, `--help`)** | Yes | Yes | Yes (`0.0.20`) | Verified directly on `zig-out/bin/vouy.exe`. |
| **Workspace Session Listing (`sessions`)** | Yes | Yes | Yes | Verified on Windows (`No saved sessions in this workspace.`). |
| **Provider / Models Listing (`models`)** | Yes | Yes | Yes (error path) | Fixed `dirSetPermissionsWindows` panic in `src/core/config/settings_store.zig`; gracefully reports network/AI Gateway unavailable without panicking. |
| **AI Conversations, Tools, Crew, Editor, Preview, Pet, Memory, Tides, MCP** | Yes (in `src/` & `app/`) | Zig engine verified; Rust GUI blocked by missing Windows SDK | Not runtime-verified in GUI | Requires Windows SDK + MSVC Build Tools to link `vouy-app.exe` and user API keys/local Ollama for live inference. |
| **GitHub Pages Website (`site/`)** | Yes | N/A (static) | Yes (HTTP 200) | Deployed via `.github/workflows/pages.yml` to `https://bkiran27.github.io/Vectorai/`. |

---

## 4. Bugs Fixed During QA

1. **`src/core/config/settings_store.zig`**: Fixed `@panic("TODO implement dirSetPermissionsWindows")` crash when opening config/settings store on Windows by guarding POSIX octal permission checks (`0o700`, `othersCanWrite`) with `builtin.os.tag != .windows`.
2. **`src/core/shared/pgso_inflate.zig`**: Fixed `lld-link: undefined symbol: mprotect` in `setReadWriteForTest` by matching `protectReadOnly`'s `.windows | .wasi | .freestanding` comptime guard.
