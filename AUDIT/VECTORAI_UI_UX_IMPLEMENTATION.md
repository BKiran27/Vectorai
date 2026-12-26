# Vectorai UI/UX Implementation Report

## 1. Website (`site/`)
- **Authoritative Brand & Visual System:**
  - `site/assets/logo.svg` used consistently for favicon, sticky header `.mark-badge`, splash loader `.ld-badge`, AI provider `.orbit-core`, Download hero, About hero card, and Sponsors hero card.
  - Geist and GeistMono typography, crisp `#ffffff` / `#0a0a0a` contrast, `#b5e36b` lime accent, and `prefers-reduced-motion: reduce` support.
- **Homepage (`site/index.html`):**
  - 6-beat scroll-driven story (`Build a website`, `Tidy the mess`, `Write the report`, `Just talk`, `Text it from anywhere`, `Bring the whole crew`).
  - Interactive `"See inside Vectorai"` desktop workspace preview (`Chat & Review`, `Crew Relay`, `Side Panel Tools`).
  - Kinetic capabilities marquee and 22-provider concentric orbit (`OpenAI`, `Anthropic Claude`, `Google Gemini`, `DeepSeek`, `Ollama`, `OpenRouter`, `Groq`, `Mistral`, `Qwen`, `Kimi`, `GitHub Copilot`, `LM Studio`, `xAI Grok`, `Cohere`, `Perplexity`, `Hugging Face`, `Together AI`, `Fireworks`, `Cerebras`, `AWS Bedrock`, `Cloudflare`, `NVIDIA NIM`).
- **Download Page (`site/download/index.html`):**
  - Auto-detects Windows/macOS/Linux, fetches `https://api.github.com/repos/BKiran27/Vectorai/releases?per_page=5`, links verified installers (`VectoraiSetup.exe`, `Vectorai.exe`, `VectorAI-x86_64.AppImage`, CLI tarballs), displays `Build pending on CI` for unavailable macOS DMG, and collapses advanced source-build commands into `<details class="dl-adv">`.
- **Wiki, About, Sponsors & Licenses (`site/docs/`, `site/about/`, `site/sponsors/`, `site/licenses/`):**
  - All updated to `Vectorai` / `V E C T O R A I`, with zero Vouy character `.webp` assets.

## 2. Desktop Application (`app/`)
- **Iconography:** Regenerated `app/assets/icon/AppIcon.png`, `vouy-full.png`, `tray.png`, `vouy.ico`, `vouy.svg`, `app/assets/icons/mark.svg` from `site/assets/logo.svg`, and updated `app/assets/icons/wordmark.svg` to `VECTORAI`.
- **UI Copy & Menus:** Unified `app/src/i18n.rs`, `app/src/main.rs`, `app/src/tray.rs`, `app/src/view_onboarding.rs`, `app/src/view_settings.rs`, and `app/installer/make-dmg.sh` to `Vectorai` while preserving internal FFI/DB/protocol compatibility.
