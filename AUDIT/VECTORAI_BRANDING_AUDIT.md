# Vectorai Branding Audit

**Inspection Date:** 2026-12-26  
**Authoritative Brand Asset:** `site/assets/logo.svg` (`64x64` `#0a0a0a` squircle, white geometric `V`, `#b5e36b` accent dot)

---

## 1. Website (`site/`)
- **Authoritative logo**: `site/assets/logo.svg` is used in header `.mark-badge`, favicon, and `/download/` hero.
- **Zero Vouy branding**: Live pages (`index.html`, `download/index.html`, `docs/index.html`, `about/index.html`, `sponsors/index.html`, `licenses/index.html`) have zero visible `"Vouy"`, `"vo.uy"`, or `"Woozlit"` strings. Upstream AGPL-3.0-or-later attribution is properly placed in `licenses/index.html` and repository `LICENSE`.

## 2. Desktop Application (`app/`) — Gaps Found & Fixed
1. **`app/assets/icon/vouy.ico`, `AppIcon.png`, `tray.png`, `vouy-full.png`, `vouy.svg`**:
   - *Before:* Still contained Vouy's blue-sky/mascot icon artwork.
   - *Fix:* Regenerated all PNG/ICO/SVG app icon assets from `site/assets/logo.svg` so the Windows executable, taskbar, tray, and installer display the authoritative Vectorai logo.
2. **`app/assets/icons/mark.svg` and `app/assets/icons/wordmark.svg`**:
   - *Before:* `mark.svg` was Vouy's owl/glasses mark; `wordmark.svg` literally rendered `VOUY`.
   - *Fix:* Replaced `mark.svg` with Vectorai's geometric `V` + dot mark and `wordmark.svg` with a crisp `VECTOR` geometric SVG wordmark.
3. **User-facing UI copy (`app/src/view_onboarding.rs`, `app/src/view_settings.rs`)**:
   - *Before:* Several user-facing strings in Settings and Onboarding still referenced `"Vouy"` directly.
   - *Fix:* Updated user-facing copy to `"Vector AI"` / `"Vector"` while preserving internal compatibility identifiers (`home_vouy` pref key, `vouy_app` FFI static lib, `~/.vouy/` storage path) so existing builds and configs do not break.
4. **Installers (`app/installer/vouy.iss`, `app/installer/vouy.nsi`, `app/installer/make-dmg.sh`)**:
   - Windows Inno Setup (`vouy.iss`) and NSIS (`vouy.nsi`) already use `vouy.ico` (now regenerated from `site/assets/logo.svg`) and output `VectoraiSetup.exe` / `Vectorai.exe`.
   - Updated `make-dmg.sh` volume/app naming to `Vector AI` while keeping CI `.github/workflows/build.yml` disk cleanup before `hdiutil create`.
