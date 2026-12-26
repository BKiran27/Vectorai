# Vectorai Download & Website QA Report

**Verification Date:** 2026-12-26  
**Live URLs Tested:**  
- Homepage: `https://bkiran27.github.io/Vectorai/`  
- Download Page: `https://bkiran27.github.io/Vectorai/download/`

---

## 1. GitHub Releases Integration
- **API Endpoint:** `GET https://api.github.com/repos/BKiran27/Vectorai/releases?per_page=5` → HTTP `200`.
- **Latest Release:** `v0.1.42` (`6` published assets verified):
  - **Windows:**
    - Primary CTA: `Download VectoraiSetup.exe` (`34.8 MB`) → `https://github.com/BKiran27/Vectorai/releases/download/v0.1.42/VectoraiSetup.exe`
    - Secondary CTA: `Portable Vectorai.exe (69.5 MB)` → `https://github.com/BKiran27/Vectorai/releases/download/v0.1.42/Vectorai.exe`
  - **Linux:**
    - Primary CTA: `Download VectorAI-x86_64.AppImage` (`50.2 MB`) → `https://github.com/BKiran27/Vectorai/releases/download/v0.1.42/VectorAI-x86_64.AppImage`
    - Secondary CTA: `CLI tarball (x86_64) (8.9 MB)` → `https://github.com/BKiran27/Vectorai/releases/download/v0.1.42/vectorai-linux-x86_64.tar.gz`
  - **macOS:**
    - Status badge: `Build pending on CI` (because `macos` job in run `51892063708` failed `hdiutil create` with `No space left on device`; `.github/workflows/build.yml` updated to clean `app/target` & `.zig-cache` before `Package DMG`).
    - Primary CTA: `View Releases / Build from Source` → `https://github.com/BKiran27/Vectorai/releases/latest` (no fake DMG URL).
- **Fallback Behavior:** If GitHub API fails or is rate-limited, the page falls back cleanly to `https://github.com/BKiran27/Vectorai/releases` with an explicit status message.

## 2. Multi-Viewport Responsiveness & Console Checks
- **Console Errors:** `0` across homepage and download page.
- **Failed Network Requests:** `0`.
- **Viewports Tested:**
  - `1440x900` (Desktop): Pass — `0px` horizontal overflow.
  - `1280x800` (Laptop): Pass — `0px` horizontal overflow.
  - `1024x768` (Tablet): Pass — `0px` horizontal overflow.
  - `768x1024` (Tablet Portrait): Pass — `0px` horizontal overflow.
  - `390x844` (Mobile): Initial check caught a `52px` horizontal overflow from an unbroken GitHub commit URL inside the `What's New in v0.1.42` card; fixed via `.dl-cards > * { min-width: 0 }` and `.dl-card { overflow-wrap: anywhere; word-break: break-word; }` and re-verified.
  - **Homepage `390x844`:** Pass — `0px` horizontal overflow.
