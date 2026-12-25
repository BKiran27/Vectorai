# Vectorai

Vectorai is a native AI coding agent and desktop development environment based on the complete [Vouy](https://github.com/mohameodo/vouy) codebase.

> **Upstream Attribution & License**
> This repository contains the complete upstream **Vouy** source code (`Copyright © 2026 Woozlit`), redistributed and modified under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)**.
> All original copyright notices, [LICENSE](LICENSE), [LICENSES/AGPL-3.0-or-later.txt](LICENSES/AGPL-3.0-or-later.txt), and third-party asset notices in `app/assets/licenses/` are preserved verbatim.
>
> The earlier standalone TypeScript/React/Electron prototype is preserved on the [`backup/ts-vectorai`](../../tree/backup/ts-vectorai) branch.

## Architecture

- **Core Engine (`src/`, `build.zig`, `build.zig.zon`)**: Native **Zig 0.17.1** engine (agent runtime, tool execution, session state, compaction, CLI & ACP server).
- **Desktop Application (`app/`)**: Native **Rust + GPUI 0.3** cross-platform desktop UI (macOS, Windows, Linux) embedding the Zig engine via static library (`vouy_app`), SQLite (`rusqlite`), Crew multi-agent relay, Browser Preview, Voice/Glide, Review/Diffs, Checkpoints, Memory, Extensions, and Settings.
- **Build Scripts (`scripts/`)**: Bun-orchestrated build scripts for Linux, macOS, and Windows.

## Build & Run

### Prerequisites
- **Zig 0.17.1**
- **Rust (stable)** with MSVC toolchain on Windows (`x86_64-pc-windows-msvc`)
- **Bun** (for build scripts)
- **Windows only**: Visual Studio 2022 Build Tools (`Desktop development with C++` + Windows 11 SDK including `fxc.exe`) and **NSIS** (for installer packaging)

### Build the Zig Core Engine

```bash
zig build
# Or build the static library linked by the desktop app:
zig build app-lib -Doptimize=ReleaseFast
```

### Build the Desktop Application

```bash
# Windows
bun run build:windows

# Linux
bun run build:linux

# macOS
bun run build:mac
```

### Direct Cargo Build

```bash
cd app
cargo build --release
```

## Documentation

- [VOUY_GUIDE.md](VOUY_GUIDE.md) — Complete upstream architecture, CLI, workspace, and build guide
- [ROADMAP.md](ROADMAP.md) — Upstream roadmap
- [CONTRIBUTING.md](CONTRIBUTING.md) — Contribution guidelines
- [CHANGELOG.md](CHANGELOG.md) — Release history
- `.env.example` — Optional environment variables for API providers and builds
