# Vectorai vs. Vouy Website & Download Experience Comparison

**Inspection Date:** 2026-12-26  
**Reference Product:** https://vo.uy/ and https://vo.uy/download/  
**Target Product:** https://bkiran27.github.io/Vectorai/ and https://bkiran27.github.io/Vectorai/download/

---

## 1. Visual & Structural Comparison

| Area | Reference (`vo.uy/download/`) | Vectorai (Before Upgrade) | Action Taken / Planned |
| --- | --- | --- | --- |
| **Brand & Logo** | Vouy mascot mark in header | Vector rounded-square `V` + lime dot (`site/assets/logo.svg`) + `Vector` wordmark | Keep `site/assets/logo.svg` as authoritative mark across header, hero, favicon, and desktop app |
| **Hero Section** | `Get Vouy` + `Version 0.1.42 · Desktop and CLI in one download.` | `Download Vector` + build stack subtitle, no version badge or doc/source links | Add live version pill from GitHub Releases API, OS detection badge, Source Code & Docs links |
| **Platform Cards / Tabs** | 2-column `.dl-grid`: active OS card on left, OS selector rows with icons and inline `↓` direct links on right | 2-column `.dl-grid`, text-only OS buttons without OS icons or inline direct links | Add OS icons, auto-detection + manual switching, and per-OS status badges (showing exact asset state) |
| **Windows Experience** | `VouySetup.exe` (`x64`) + `irm ... \| iex` CLI | `VectoraiSetup.exe` (`34.8 MB`) + `Vectorai.exe` (`69.47 MB`) + `zig build` CLI | Surface `VectoraiSetup.exe`, standalone `Vectorai.exe` portable option, architecture (`x86_64`), system reqs, SmartScreen troubleshooting |
| **macOS Experience** | `Vouy.dmg` (`Apple silicon`) + Gatekeeper instructions | `VectorAI-macos-arm64.dmg` fallback to `releases/latest` (CI `Package DMG` failed with `No space left on device`) | Explicitly show macOS DMG CI status when unavailable (never fake a direct link), include Apple Silicon/Intel details & Gatekeeper guidance |
| **Linux Experience** | `Vouy.AppImage` (`x86-64`) + `chmod +x` | `VectorAI-x86_64.AppImage` (`50.2 MB`) + `.tar.gz` CLI tarballs | Surface AppImage + `x86_64`/`aarch64` CLI tarballs, `chmod +x` & FUSE2 notes, troubleshooting |
| **Release Info & Fallback** | Hardcoded release path `0.1.42` | Live `api.github.com/repos/BKiran27/Vectorai/releases/latest` | Keep live lookup, add release notes, publish date, release history, and graceful fallback when GitHub API is rate-limited/unavailable |
| **Additional Sections** | 3-question `Common questions` FAQ + `Read the wiki` CTA | 2 build-only `Install notes` FAQ items | Add System Requirements, Installation & Troubleshooting, Build from Source, Release History, and expanded FAQ |
| **Mobile (390×844)** | Clean single-column stack | **Horizontal overflow bug**: `.dl-panel` & `.dl-os-list` expanded to `556.89px` due to uncontained `<pre>` in `.code-box` | Add `min-width: 0` on `.dl-grid > *`, `.dl-panel`, `.dl-os-list`, and `.code-box` overflow wrapping |
| **Footer** | Scrolling `Download Vouy ↗` marquee + 4 columns | 4 columns + `V E C T O R` wordmark, missing download marquee | Add `Download Vector ↗` marquee on `/download/` and keep 4-column footer + `V E C T O R` wordmark |
