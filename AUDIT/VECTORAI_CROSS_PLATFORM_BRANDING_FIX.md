# Vectorai Cross-Platform Application Branding & Packaging Fix

**Date:** 2026-12-26  
**Authoritative Logo Source:** `site/assets/logo.svg`

---

## 1. Root Causes Identified
1. **Windows Installer (`app/installer/vouy.iss`)**:
   - `SetupIconFile` was omitted, causing `VectoraiSetup.exe` to use the default Inno Setup icon instead of Vectorai's icon.
   - Start Menu (`{autoprograms}`) and Desktop (`{autodesktop}`) shortcuts did not explicitly bind `IconFilename: "{app}\Vectorai.exe"`.
2. **Windows Executable Resource Compilation (`app/build.rs`)**:
   - `cargo:rerun-if-changed` was missing for `.ico` assets, and `res.compile()` only logged a `cargo:warning` on failure instead of failing the build.
3. **macOS `.app` Bundle (`app/bundle.sh` & `.github/workflows/build.yml`)**:
   - `app/bundle.sh` still generated `Vouy.app` with `CFBundleName=Vouy`, `CFBundleDisplayName=Vouy`, `CFBundleIdentifier=uy.vo.app`, `CFBundleExecutable=Vouy`, and Vouy usage descriptions.
   - The DMG lacked an `/Applications` drag-install symlink and had no pre-built validated `.icns` source under `assets/branding/macos/`.
4. **Linux Window / Desktop Entry Icon Mismatch (`app/src/main.rs` & `.github/workflows/build.yml`)**:
   - `app/src/main.rs` set `app_id: Some("uy.vo.app")`, while the AppImage desktop entry used `StartupWMClass=dev.vectorai.app`, `Name=Vector AI`, and only `512x512` icon without `.DirIcon` or `16..256px` hicolor sizes.

## 2. Implemented Fixes
- **Centralized Branding Directory (`assets/branding/`) & Generator (`scripts/generate-branding.py`)**:
  - Generated directly from `site/assets/logo.svg`:
    - `assets/branding/logo.svg`
    - `assets/branding/windows/vectorai.ico` (16, 24, 32, 48, 64, 128, 256), `vectorai-1024.png`, `vectorai-256.png`
    - `assets/branding/macos/AppIcon.icns` (`icp4`, `icp5`, `icp6`, `ic07`, `ic08`, `ic09`, `ic10`), `AppIcon.png` (`1024x1024`)
    - `assets/branding/linux/vectorai-{16,32,48,128,256,512}.png` and `dev.vectorai.app.desktop` (`Name=Vectorai`, `Icon=vectorai`, `StartupWMClass=dev.vectorai.app`)
  - Synced icons into `app/assets/icon/{vouy.ico, AppIcon.png, AppIcon.icns, vouy-full.png, tray.png, vouy.svg}` and `app/assets/icons/mark.svg`.
- **Windows (`app/build.rs`, `app/installer/vouy.iss`)**:
  - Added `cargo:rerun-if-changed` for `vectorai.ico`/`vouy.ico`, made `res.compile()` fail on error, set `SetupIconFile=..\..\assets\branding\windows\vectorai.ico`, and added `IconFilename: "{app}\Vectorai.exe"` to Start Menu and Desktop shortcuts.
- **macOS (`app/bundle.sh`, `.github/workflows/build.yml`)**:
  - Updated bundle to `Vectorai.app`, `CFBundleName=Vectorai`, `CFBundleDisplayName=Vectorai`, `CFBundleIdentifier=dev.vectorai.app`, `CFBundleExecutable=Vectorai`, `CFBundleIconFile=AppIcon`, and added `/Applications` symlink inside `VectorAI-macos-arm64.dmg`.
- **Linux (`app/src/main.rs`, `.github/workflows/build.yml`)**:
  - Updated `app_id` in `open_main()` to `"dev.vectorai.app"` and packaged `16..512px` icons, `.DirIcon`, and `dev.vectorai.app.desktop` (`Name=Vectorai`).
- **Automated Validation (`scripts/validate-branding.py`)**:
  - Validates `logo.svg` parity, multi-res `.ico`, `.icns` chunks, Linux PNGs/`.desktop`, PE `RT_ICON` (3) & `RT_GROUP_ICON` (14) resources in `Vectorai.exe`, `VectoraiSetup.exe` size, `Vectorai.app/Contents/Info.plist` + `AppIcon.icns`, and Linux `AppDir` structure on every CI build.

## 3. Verification & Limitations
- **Local Verification**: `python scripts/generate-branding.py` and `python scripts/validate-branding.py` passed with exit code `0`.
- **Local Limitation**: Interactive Windows installer execution (`VectoraiSetup.exe`), Start Menu/Desktop/Taskbar cache inspection, and physical macOS/Linux desktop GUI launches cannot be executed directly on this headless/non-MSVC local shell; PE resource verification (`RT_GROUP_ICON`), Inno Setup compilation, `.app` `codesign`, `AppDir` validation, and DMG creation are enforced automatically in GitHub Actions (`v0.1.44`).
