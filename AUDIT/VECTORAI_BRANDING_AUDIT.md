# Vectorai Branding Consistency Audit

**Inspection Date:** 2026-12-26  
**Authoritative Brand Asset:** `site/assets/logo.svg`

---

## 1. Website (`site/`)
- Replaced all standalone `"Vector"` product references and `V E C T O R` wordmarks with **`Vectorai`** and **`V E C T O R A I`** across `site/index.html`, `site/download/index.html`, `site/docs/index.html`, `site/about/index.html`, `site/sponsors/index.html`, and `site/licenses/index.html`.
- Removed Vouy character `.webp` illustrations (`companion-wave.webp`, `companion-still.webp`, `web/about/*.webp`, `web/sponsors/*.webp`) from all live pages.
- Preserved `AGPL-3.0-or-later` and third-party license notices in `site/licenses/index.html` and repository `LICENSE`.

## 2. Desktop Application (`app/`)
- **Icons & Marks:** Regenerated `app/assets/icon/{AppIcon.png, vouy-full.png, tray.png, vouy.ico, vouy.svg}` and `app/assets/icons/mark.svg` from `site/assets/logo.svg`; updated `app/assets/icons/wordmark.svg` to `VECTORAI`.
- **UI & Menu Copy:** Updated `app/src/i18n.rs` (`raw.replace("Vouy", "Vectorai")`), `app/src/main.rs`, `app/src/tray.rs`, `app/src/view_onboarding.rs`, and `app/src/view_settings.rs` to use `Vectorai` consistently.
- **Internal Compatibility Preserved:** Retained `vouy_app` FFI library name, `home_vouy` DB key, `~/.vouy/` storage path, and `vouy://` protocol handler so existing builds and user settings remain intact.
