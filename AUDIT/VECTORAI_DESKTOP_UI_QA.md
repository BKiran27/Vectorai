# Vectorai Desktop UI & Branding QA Report

**Inspection Date:** 2026-12-26  
**Architecture:** Zig `0.17.1` core engine (`src/`) + Rust / GPUI `0.3` desktop application (`app/`)

---

## 1. Authoritative Brand Asset Integration (`site/assets/logo.svg`)
All desktop icon and brand mark assets have been regenerated from `site/assets/logo.svg` (`#0a0a0a` squircle, white geometric `V`, `#b5e36b` accent dot):
- `app/assets/icon/AppIcon.png` (`1024x1024`)
- `app/assets/icon/vouy-full.png` (`512x512`)
- `app/assets/icon/tray.png` (`64x64`)
- `app/assets/icon/vouy.ico` (multi-size `16, 24, 32, 48, 64, 128, 256` embedded via `winresource` in `app/build.rs` and used by `app/installer/vouy.nsi` / `app/installer/vouy.iss`)
- `app/assets/icon/vouy.svg` (Vectorai squircle SVG)
- `app/assets/icons/mark.svg` (Vectorai squircle SVG)
- `app/assets/icons/wordmark.svg` (`VECTOR` geometric wordmark SVG)

## 2. Desktop Application UI Copy & Installers
- `app/src/i18n.rs`: `tr()` maps `"Vouy"` -> `"Vector AI"` across all 22 supported languages.
- `app/src/view_settings.rs`: Replaced remaining direct user-facing `"Vouy"` strings in Memory, Import, Run Budget, and Voice test call prompts with `"Vector AI"`.
- `app/installer/vouy.iss`: Produces `VectoraiSetup.exe` and installs `Vectorai.exe`.
- `app/installer/make-dmg.sh`: Updated volume/app bundle naming to `Vector AI` / `Vector AI.app` / `VectorAI-$VERSION.dmg`.
- `.github/workflows/build.yml`: Added `rm -rf app/target .zig-cache` before `hdiutil create` in the `macos` `Package DMG` step to prevent `No space left on device`.

## 3. Build & Runtime Verification Status
- **GitHub Actions Windows & Linux Builds (Run `51892063708`):**
  - `windows`: **Success** (`Vectorai.exe` `69.47 MB`, `VectoraiSetup.exe` `34.81 MB`, `vectorai-windows-x86_64.zip` `6.96 MB`).
  - `linux`: **Success** (`VectorAI-x86_64.AppImage` `50.18 MB`, `vectorai-linux-x86_64.tar.gz` `8.88 MB`, `vectorai-linux-aarch64.tar.gz` `8.72 MB`).
  - `macos`: Failed at `Package DMG` due to runner disk exhaustion (`No space left on device`); cleanup fix committed in `.github/workflows/build.yml`.
- **Local Machine Limitation:** The local Windows environment does not have `zig`, MSVC Build Tools / `fxc.exe`, or Inno Setup on the active PATH, so native Windows desktop compilation and packaging are executed and verified via GitHub Actions.
