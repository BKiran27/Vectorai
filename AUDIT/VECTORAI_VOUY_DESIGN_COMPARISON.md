# Vectorai vs. Vouy Design & UX Comparison

**Reference Product:** https://vo.uy/ and https://vo.uy/download/  
**Target Product:** https://bkiran27.github.io/Vectorai/ and https://bkiran27.github.io/Vectorai/download/

---

## 1. Key Findings from Browser Reverse Engineering

1. **Product Identity & Artwork:**
   - `vo.uy` centers around Vouy's 3D furry mascot, `V O U Y` lettering, and `contact@vo.uy` / `Woozlit` branding.
   - Vectorai previously used `"Vector"` (`V E C T O R`) across website titles, headers, and footers, and still referenced `companion-wave.webp`, `companion-still.webp`, `web/about/*.webp`, and `web/sponsors/*.webp`.
   - **Resolution:** Unified all pages and desktop UI strings to **Vectorai** (`V E C T O R A I`), removed all Vouy character `.webp` artwork from live pages, and used `site/assets/logo.svg` as the authoritative brand mark across both web and desktop.

2. **Hero & Storytelling:**
   - `vo.uy` opens cleanly with a focused headline, primary download CTA, and sculpted product letters.
   - Vectorai's hero previously had `V E C T O R` tiles occluded by `companion-wave.webp` on `390x844` mobile.
   - **Resolution:** Replaced the mascot with a floating dark-glass Vectorai Desktop Preview card and cleanly spaced 8-tile `V E C T O R A I` bar (`#0a0a0a` + `#b5e36b` accent on `I`), plus dual `Download Vectorai` + `Explore Features` CTAs.

3. **Interactive Product Showcase & AI Providers:**
   - Vectorai's `"See inside Vectorai"` interactive workspace (`Chat & Review`, `Crew Relay`, `Side Panel Tools`) concretely demonstrates real Zig + Rust/GPUI features (unified diffs, 1,200-char Crew baton relay, turn checkpoints).
   - Fixed mobile `.ws-tabs` wrapping (`flex-wrap: nowrap; overflow-x: auto`) and fixed `.ob` AI Providers orbit radii (`--r1`, `--r2`, `--r3` scaled cleanly at `<= 700px`) with `site/assets/logo.svg` at `.orbit-core` so provider icons never collide with headings or clip on mobile.

4. **Download Experience (`vo.uy/download/` vs `/download/`):**
   - Streamlined `/download/` to match `vo.uy/download/`'s effortless software-download flow: clean hero, OS auto-detection, OS selector rows with icons + inline direct links, honest status badges (`Ready · 34.8 MB` for Windows, `Ready · 50.2 MB` for Linux, `Build pending on CI` for macOS DMG), and collapsed-by-default `<details>` for `Advanced: Build from source & standalone CLI`.

5. **Header Contrast Over Dark Footer:**
   - Fixed `site/scripts/nav.js` threshold (`footer.getBoundingClientRect().top <= 72`) so the sticky header transitions cleanly to `data-tone="dark"` (white hamburger bars and inverted mark) over the `#0a0a0a` footer.
