# Vectorai Functional & Multi-Viewport QA Report

**Verification Date:** 2026-12-26  
**Deployed Commit:** `56706b5`  
**Live Base URL:** `https://bkiran27.github.io/Vectorai/`

---

## 1. Homepage (`https://bkiran27.github.io/Vectorai/`)
- **Status:** HTTP `200`, `0` console errors, `0` failed requests (`32/32` OK), `0` broken images (`23` visible SVGs: `logo.svg` + `22` provider icons).
- **8-Viewport Horizontal Overflow Check (`0px` overflow across all viewports):**
  - `1920×1080`: Pass (`0px`)
  - `1440×900`: Pass (`0px`)
  - `1280×800`: Pass (`0px`)
  - `1024×768`: Pass (`0px`)
  - `768×1024`: Pass (`0px`)
  - `430×932`: Pass (`0px`)
  - `390×844`: Pass (`0px`)
  - `360×800`: Pass (`0px`)
- **Interactive Controls:**
  - Workspace tabs (`Chat & Review`, `Crew Relay`, `Side Panel Tools`): All 3 switch cleanly (`aria-selected="true"`) and update both center & right panels.
  - FAQ accordions: All 4 items toggle open/closed.
  - Mobile menu (`390×844`): Opens and closes cleanly (`aria-expanded`: `false` → `true` → `false`).
  - Header remains legible over all sections including footer via frosted light backdrop.
- **Branding:** Consistent `Vectorai` and `V E C T O R A I` wordmark; `0` Vouy character images.

## 2. Download Page (`https://bkiran27.github.io/Vectorai/download/`)
- **Status:** HTTP `200`, `0` console errors, `0` failed requests (`41/41` OK).
- **GitHub Releases Integration (`v0.1.42`):**
  - `Windows`: `Download VectoraiSetup.exe` (`34.8 MB`) + `Portable Vectorai.exe (69.5 MB)`.
  - `Linux`: `Download VectorAI-x86_64.AppImage` (`50.2 MB`) + `CLI tarball (x86_64) (8.9 MB)`.
  - `macOS`: `Build pending on CI` (honest status when DMG asset is not attached).
- **Interactive Controls & Overflow:**
  - Windows / macOS / Linux OS tabs switch cleanly (`aria-pressed="true"`).
  - `Advanced: Build from source & standalone CLI` expands and collapses cleanly.
  - `1440×900`, `390×844`, `360×800`: Pass (`0px` horizontal overflow).

## 3. Subpages (`?v=56706b5`)
- `/about/`: HTTP `200`, `Vectorai` branding, `0` console errors, `0` failed requests, `0` broken images.
- `/docs/`: HTTP `200`, `Vectorai` branding, `0` console errors, `0` failed requests, `0` broken images.
- `/sponsors/`: HTTP `200`, `Vectorai` branding, `0` console errors, `0` failed requests, `0` broken images.
- `/licenses/`: HTTP `200`, `Vectorai` branding, `0` console errors, `0` failed requests, `0` broken images.

## 4. Desktop Application (`app/`)
- Icons regenerated from `site/assets/logo.svg` (`AppIcon.png`, `vouy-full.png`, `tray.png`, `vouy.ico`, `vouy.svg`, `mark.svg`, `wordmark.svg`).
- User-facing copy unified to `Vectorai` across `i18n.rs`, `main.rs`, `tray.rs`, `view_onboarding.rs`, `view_settings.rs`, and `make-dmg.sh`.
- Local Windows environment lacks `zig` / MSVC Build Tools / Inno Setup on PATH; native Windows & Linux desktop builds and installers are built and verified via GitHub Actions (`51892063708` on `v0.1.42`).
