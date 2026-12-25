# Building Vectorai

Vectorai is a dual-runtime native application:
- **Core Engine (`src/`)**: **Zig 0.17.1**
- **Desktop GUI (`app/`)**: **Rust + GPUI 0.3** embedding the Zig engine via static library (`vouy_app`)
- **Build Orchestrator (`scripts/`)**: **Bun**

## Windows Prerequisites

1. **Zig `0.17.1`** (`winget install --id zig.zig --version 0.17.1`)
2. **Rust (`stable` with `x86_64-pc-windows-msvc`)** (`rustup.rs` or `winget install Rustlang.Rustup`)
3. **Bun** (`winget install Oven-sh.Bun`)
4. **Visual Studio 2022 Build Tools** with:
   - `Microsoft.VisualStudio.Workload.VCTools` (`Desktop development with C++`)
   - `Microsoft.VisualStudio.Component.Windows11SDK.26100` (provides Windows headers, libs, and DirectX `fxc.exe`)
5. **NSIS** (`winget install NSIS.NSIS`) for packaging `app/dist/VectoraiSetup.exe`

## Build Commands

### 1. Build the Zig Core Engine & CLI

```powershell
# Standalone CLI binary (uses Zig's bundled MinGW-w64 libc on Windows):
zig build -Doptimize=Debug -Dtarget=x86_64-windows-gnu

# Static library embedded by the Rust desktop app:
zig build app-lib -Doptimize=ReleaseFast -Dtarget=x86_64-windows-msvc
```

### 2. Run Zig Unit Tests

```powershell
zig build test-vouy -Dtarget=x86_64-windows-gnu
```

### 3. Build the Full Windows Desktop App & Installer

Run in an **Administrator PowerShell** (so `scripts/build-windows.ps1` can auto-install missing VS Build Tools / Windows 11 SDK / NSIS if needed):

```powershell
bun run build:windows
```

Artifacts produced in `app/dist/`:
- `Vectorai.exe`
- `VectoraiSetup.exe`

### 4. Linux & macOS Builds

```bash
# Linux (builds AppImage)
bun run build:linux

# macOS (builds Vectorai.app + DMG)
bun run build:mac
```
