# Vectorai Independence & Open-Source Compliance Audit

**Audit Date:** 2026-12-26  
**Repository:** `https://github.com/BKiran27/Vectorai`  
**Website:** `https://vectorai-app.pages.dev/` (GitHub Pages mirror: `https://bkiran27.github.io/Vectorai/`)

---

## 1. Summary Status Matrix

| Category | Status | Notes |
| --- | --- | --- |
| Website branding | Verified | Removed legacy `site/web/`, `site/locales/`, `site/install*`, `site/wordmark.svg`; live site has `0` Vouy/vo.uy/Woozlit strings |
| Desktop application branding | Verified | `ui::logo(...)` renders `site/assets/logo.svg` PNG across Sidebar, Home, Onboarding, Settings, About, Attention, and Tray |
| Windows installer | Verified | `VectoraiSetup.exe` (`vouy.iss`) uses `vectorai.ico`, refreshes shell icon cache, installs `Vectorai.exe` |
| macOS installer | Verified | `app/bundle.sh` outputs `Vectorai.app` (`dev.vectorai.app`, `AppIcon.icns`, `Vectorai` binary) packaged into `VectorAI-macos-arm64.dmg` |
| Linux packaging | Verified | `VectorAI-x86_64.AppImage` packages `16–512px` icons, `.DirIcon`, `dev.vectorai.app.desktop` matching `app_id = "dev.vectorai.app"` |
| README and documentation | Verified | Independent `README.md`, `CONTRIBUTING.md`, `ROADMAP.md`, `docs/architecture.md`; removed `docs/readme/` & `docs/images/readme-*.webp` |
| Source-code naming | Verified | User-facing strings, Apple FM prompts (`apple_fm.rs`), update URL (`update.rs`), notifications (`notices.rs`) updated to `Vectorai` |
| Build configuration | Verified | `build.zig`, `app/build.rs`, `package.json`, `wrangler.jsonc` |
| GitHub workflows | Verified | `.github/workflows/build.yml` + `.github/ISSUE_TEMPLATE/*` + `.github/pull_request_template.md` updated to `Vectorai` |
| Release metadata | Verified | Automated `scripts/validate-branding.py` enforced across Windows, macOS, and Linux CI jobs |
| License compliance | Verified | `LICENSE`, `LICENSES/AGPL-3.0-or-later.txt`, and `app/assets/licenses/*` preserved verbatim |

---

## 2. Classification of Remaining `vouy` Identifiers

| Location / Identifier | Classification | Rationale |
| --- | --- | --- |
| `LICENSE`, `LICENSES/AGPL-3.0-or-later.txt`, `app/assets/licenses/*`, `README.md` License section | **Legally required** | AGPL-3.0-or-later sections 4–6 require preserving upstream copyright (`Copyright © 2026 Woozlit`) and third-party license notices verbatim |
| `CHANGELOG.md`, `VOUY_GUIDE.md` | **Historical provenance** | Preserved as upstream engineering reference and historical release record |
| `app/Cargo.toml` (`vouy-app`), `build.zig` (`vouy`, `vouy_app`), `src/app_entry.zig` (`vouy_entry`), `~/.vouy/`, `home_vouy`, `vouy://`, `_meta.vouy.steer`, `VOUY_BIN` | **Technical compatibility** | Preserving internal FFI symbols, CLI binary name, and local config/DB paths prevents breaking builds and existing user data/sessions |
| `site/docs/index.html` (`vouy ask`, `vouy acp`, etc.) | **Technical compatibility** | Documents the actual compiled Zig CLI binary name (`vouy`) until/unless a dedicated `vectorai` CLI alias is shipped |
| `app/installer/vouy.iss` (`RunOnceId: "VouyTides"`) | **Technical compatibility** | Cleans up legacy scheduled tasks from earlier installs |

---

## 3. Changes Executed in This Audit
- **Removed unused legacy upstream site & doc assets**: `site/web/`, `site/locales/`, `site/install`, `site/install.ps1`, `site/wordmark.svg`, `docs/readme/`, `docs/images/readme-*.webp`, `docs/images/wordmark-*.svg`.
- **Updated GitHub repository templates**: `.github/ISSUE_TEMPLATE/{bug_report.yml, feature_request.yml, provider_request.yml, config.yml}`, `.github/pull_request_template.md`.
- **Updated root & architecture docs**: `CONTRIBUTING.md`, `ROADMAP.md`, `docs/architecture.md`.
- **Updated runtime & UI branding**: `app/src/notices.rs` (`"When Vectorai needs an answer"`, `'URL:Vectorai'`), `app/src/apple_fm.rs` (`"You are Vectorai..."`), `app/src/update.rs` (`https://vectorai-app.pages.dev`, `VECTORAI_SITE`).
- **Verification**: `python scripts/validate-branding.py` passed (`exit 0`); post-cleanup `site/` and `.github/` scans confirmed `0` remaining Vouy/vo.uy/Woozlit branding references (aside from `vouy` CLI examples in `site/docs/index.html`).
