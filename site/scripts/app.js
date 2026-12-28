/* VectorAI — Homepage Interactive Demos, Crew Showcase, Ecosystem, Steps & Releases */
(() => {
  // 1. Scroll-triggered reveals respecting prefers-reduced-motion
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const reveals = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  }

  // 2. Hero Interactive Desktop Workbench
  const WB_SCENARIOS = {
    website: {
      mode: "build",
      model: "claude-sonnet",
      progress: "100%",
      user: "Build a clean landing page for a developer CLI tool with responsive layout and live preview.",
      summary: "Created index.html and styles.css using project design tokens, launched the local server, and verified zero console errors.",
      steps: [
        ["workspace_plan", "Build · HTML/CSS/JS"],
        ["write_file", "site/index.html, site/styles.css"],
        ["preview_audit", "Desktop + mobile · 0 errors"],
      ],
      paneTitle: "preview · http://localhost:4173",
      paneHtml: `
        <div class="wb-mini-preview">
          <div class="wb-mini-bar"><span>localhost:4173</span><span style="color:var(--green)">● live</span></div>
          <div class="wb-mini-body">
            <div style="font-size:11px;color:var(--accent);font-family:var(--mono)">v2.4 · CLI</div>
            <div style="font-size:16px;font-weight:600;letter-spacing:-.02em;color:var(--text)">Ship faster from your terminal.</div>
            <div style="font-size:12px;color:var(--muted)">Zero-config builds with deterministic local output.</div>
            <div style="display:flex;gap:8px;margin-top:4px">
              <span style="padding:5px 10px;border-radius:6px;background:var(--text);color:var(--bg);font-size:11px;font-weight:600">Install CLI</span>
              <span style="padding:5px 10px;border-radius:6px;border:1px solid var(--border-strong);font-size:11px;color:var(--text)">Read docs</span>
            </div>
          </div>
        </div>
        <div class="wb-code">curl -fsSL https://example.dev/install.sh | sh<br><span style="color:var(--green)">✓ Verified desktop 1440px &amp; mobile 390px</span></div>`,
    },
    bug: {
      mode: "code",
      model: "gpt-5-codex",
      progress: "100%",
      user: "Fix the auth callback returning HTTP 404 on client metadata discovery.",
      summary: "Traced the stale metadata URL in config.zig and client.zig, updated it to the live VectorAI host, and verified unit tests pass.",
      steps: [
        ["error_trace", "src/core/mcp_host/config.zig:14"],
        ["edit_file", "Updated CIMD metadata endpoint"],
        ["shell", "zig build test-vouy -Dtest-filter=mcp_host"],
      ],
      paneTitle: "review · unified diff",
      paneHtml: `
        <pre class="wb-code">--- a/src/core/mcp_host/config.zig
+++ b/src/core/mcp_host/config.zig
@@ -12,3 +12,3 @@
<span class="wb-diff-del">- pub const cimd_url = "https://legacy.example/oauth.json";</span>
<span class="wb-diff-add">+ pub const cimd_url = "https://vectorai-app.pages.dev/oauth/client-metadata.json";</span>
<span style="color:var(--green)">✓ Checkpoint saved · 1-click Undo available</span></pre>`,
    },
    crew: {
      mode: "code",
      model: "crew-relay",
      progress: "84%",
      user: "Run Security Audit playbook across authentication, CORS, and SQLite helpers.",
      summary: "Read-only specialists passed a compact baton with zero file mutations and surfaced two actionable checks.",
      steps: [
        ["Scout", "Mapped auth, remote_server, db_studio"],
        ["Critic", "Verified parameterized SQL & CORS allowlist"],
        ["Keeper", "Logged findings & release checklist"],
      ],
      paneTitle: "crew · baton relay (read-only)",
      paneHtml: `
        <pre class="wb-code">playbook: security_audit
lineup:   Scout → Critic → Keeper
writes:   blocked (read-only lane)

<span style="color:var(--green)">✓ db_studio:</span> destructive SQL requires confirm=true
<span style="color:var(--green)">✓ remote_server:</span> origin allowlist enforced
<span style="color:var(--accent)">• baton budget:</span> 842 / 1200 chars</pre>`,
    },
    database: {
      mode: "build",
      model: "gemini-pro",
      progress: "100%",
      user: "Inspect app.sqlite schema and validate a dry-run migration adding a priority index.",
      summary: "Discovered local SQLite database, mapped foreign keys, and validated the migration inside a rolled-back transaction.",
      steps: [
        ["db_studio.discover", "Found 1 SQLite DB · .env values hidden"],
        ["db_studio.schema", "2 tables · 1 foreign key · 1 index"],
        ["db_studio.validate", "Dry-run PASSED (rolled back safely)"],
      ],
      paneTitle: "db_studio · app.sqlite",
      paneHtml: `
        <pre class="wb-code">[table] users (12 rows)
  - id: INTEGER [PK]
  - email: TEXT [NOT NULL]

[table] tasks (48 rows)
  - id: INTEGER [PK]
  - user_id: INTEGER → FK users(id)
<span class="wb-diff-add">+ CREATE INDEX idx_tasks_priority ON tasks(priority);</span>
<span style="color:var(--green)">✓ Transaction rolled back — 0 rows modified</span></pre>`,
    },
  };

  const wbTabs = document.querySelectorAll("[data-wb-tab]");
  const wbSideItems = document.querySelectorAll("[data-wb-side]");
  const wbUser = document.getElementById("wb-user");
  const wbSummary = document.getElementById("wb-summary");
  const wbSteps = document.getElementById("wb-steps");
  const wbPaneTitle = document.getElementById("wb-pane-title");
  const wbPane = document.getElementById("wb-pane");
  const wbModel = document.getElementById("wb-model");
  const wbProgress = document.getElementById("wb-progress");
  const wbModeBtns = document.querySelectorAll("[data-wb-mode]");

  function renderWorkbench(key) {
    const s = WB_SCENARIOS[key];
    if (!s || !wbUser) return;
    wbUser.textContent = s.user;
    wbSummary.textContent = s.summary;
    wbModel.textContent = s.model;
    wbProgress.style.width = s.progress;
    wbPaneTitle.textContent = s.paneTitle;
    wbPane.innerHTML = s.paneHtml;
    wbSteps.innerHTML = s.steps
      .map(([tool, info]) => `<div class="wb-step"><span><b>${tool}</b> · ${info}</span><span class="ok">done</span></div>`)
      .join("");
    wbTabs.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.wbTab === key)));
    wbSideItems.forEach((b) => (b.dataset.active = String(b.dataset.wbSide === key)));
    wbModeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.wbMode === s.mode)));
  }

  wbTabs.forEach((b) => b.addEventListener("click", () => renderWorkbench(b.dataset.wbTab)));
  wbSideItems.forEach((b) => b.addEventListener("click", () => renderWorkbench(b.dataset.wbSide)));
  wbModeBtns.forEach((b) =>
    b.addEventListener("click", () => {
      wbModeBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    })
  );
  renderWorkbench("website");

  // 3. Showcase viewport toggle (Desktop / Mobile)
  const vpButtons = document.querySelectorAll("[data-vp-btn]");
  const vpFrame = document.getElementById("sc-vp-frame");
  vpButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      vpButtons.forEach((x) => x.setAttribute("aria-pressed", String(x === btn)));
      if (vpFrame) vpFrame.dataset.vp = btn.dataset.vpBtn;
    });
  });

  // 4. Interactive Crew 2.0 Playbooks & Roles
  const PLAYBOOKS = {
    build: {
      lineup: ["scout", "maker", "critic", "tester", "writer", "keeper"],
      desc: "Full software delivery relay: Scout maps files, Maker implements, Critic checks the diff, Tester verifies, Writer updates docs, Keeper watches scope.",
    },
    bug: {
      lineup: ["scout", "maker", "tester"],
      desc: "Targeted bug fix relay: Scout locates root cause, Maker applies the smallest patch, Tester runs the narrow regression check.",
    },
    security: {
      lineup: ["scout", "critic", "keeper"],
      desc: "Strictly read-only security audit: audits OAuth, secrets, CORS, SQL safety, and permissions without modifying project files.",
    },
    review: {
      lineup: ["critic", "tester", "keeper"],
      desc: "Pre-merge review relay: checks correctness, runs tests, and flags scope creep or missing edge cases.",
    },
    arch: {
      lineup: ["scout", "critic", "writer", "keeper"],
      desc: "Architecture planning relay: maps existing modules, evaluates risks, documents a phased plan, and logs durable decisions.",
    },
  };

  const CREW_NOTES = {
    scout: "Scout (Read-only) — Explores the repository, identifies exact file paths and dependencies, and hands a concise brief forward.",
    maker: "Maker (Write) — Implements features and patches code cleanly across files with automatic pre-turn checkpoints.",
    critic: "Critic (Read-only) — Reviews diffs for real bugs, security gaps, and broken callers; can send work back for fixes.",
    tester: "Tester (Check) — Runs targeted builds and tests, reporting exact failures without silently patching production code.",
    writer: "Writer (Write) — Keeps README, changelog, and technical docs accurate to the actual code changes.",
    keeper: "Keeper (Read-only) — Guards scope, surfaces open risks, and persists key project memory.",
  };

  const pbBtns = document.querySelectorAll("[data-pb]");
  const crewCards = document.querySelectorAll("[data-crew]");
  const crewFlow = document.getElementById("crew-flow");
  const crewDetail = document.getElementById("crew-detail");
  let activePb = "build";

  function renderPlaybook(pbKey) {
    activePb = pbKey;
    const pb = PLAYBOOKS[pbKey];
    if (!pb || !crewFlow) return;
    pbBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pb === pbKey)));
    crewCards.forEach((card) => {
      const inPb = pb.lineup.includes(card.dataset.crew);
      card.dataset.inPlaybook = String(inPb);
      card.dataset.active = String(card.dataset.crew === pb.lineup[0]);
    });
    crewFlow.innerHTML = pb.lineup
      .map((k) => `<span class="crew-flow-node">${k[0].toUpperCase() + k.slice(1)}</span>`)
      .join('<span class="crew-flow-arrow">→</span>');
    if (crewDetail) crewDetail.textContent = pb.desc;
  }

  pbBtns.forEach((b) => b.addEventListener("click", () => renderPlaybook(b.dataset.pb)));
  crewCards.forEach((card) =>
    card.addEventListener("click", () => {
      crewCards.forEach((c) => (c.dataset.active = String(c === card)));
      if (crewDetail && CREW_NOTES[card.dataset.crew]) {
        crewDetail.textContent = CREW_NOTES[card.dataset.crew];
      }
    })
  );
  renderPlaybook(activePb);

  // 5. AI Provider Ecosystem Filters
  const provBtns = document.querySelectorAll("[data-prov-filter]");
  const provCards = document.querySelectorAll("[data-prov-cat]");
  provBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filter = btn.dataset.provFilter;
      provBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      provCards.forEach((card) => {
        card.hidden = filter !== "all" && card.dataset.provCat !== filter;
      });
    });
  });

  // 6. Three-Step How VectorAI Works
  const HOW_STEPS = {
    "01": {
      title: "01 · Describe the outcome",
      body: `<pre class="wb-code"><span style="color:var(--accent)">$ prompt</span>
"Add SQLite schema inspection and a read-only dry-run
 migration checker before applying changes."

<span style="color:var(--muted)">Mode: Code  ·  Detected stack: Rust + SQLite</span></pre>`,
    },
    "02": {
      title: "02 · Plan, execute & test",
      body: `<pre class="wb-code"><span style="color:var(--accent)">[1/3]</span> Inspect db_studio.rs &amp; toolkit.rs
<span style="color:var(--accent)">[2/3]</span> Wrap dry-run execution in rollback transaction
<span class="wb-diff-add">[3/3] ✓ Guarded DROP/ALTER/DELETE behind confirm=true</span>
<span style="color:var(--green)">✓ Unit test passed · checkpoint saved</span></pre>`,
    },
    "03": {
      title: "03 · Inspect diff & keep control",
      body: `<pre class="wb-code">Changed: app/src/db_studio.rs (+48 / -6)
Secrets: 0 leaked credentials found
Status:  Ready for commit or 1-click Undo

<span style="color:var(--muted)">Nothing commits or deploys without your approval.</span></pre>`,
    },
  };

  const stepBtns = document.querySelectorAll("[data-how-step]");
  const stepTitle = document.getElementById("how-stage-title");
  const stepBody = document.getElementById("how-stage-body");
  stepBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const data = HOW_STEPS[btn.dataset.howStep];
      if (!data) return;
      stepBtns.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      if (stepTitle) stepTitle.textContent = data.title;
      if (stepBody) stepBody.innerHTML = data.body;
    });
  });

  // 7. Hydrate Live Platform Release Cards from GitHub Releases API
  const platCards = document.querySelectorAll("[data-release-asset]");
  if (platCards.length) {
    fetch("https://api.github.com/repos/BKiran27/Vectorai/releases/latest")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((rel) => {
        const tag = rel.tag_name || "";
        const map = {};
        for (const a of rel.assets || []) map[a.name] = a;
        const badge = document.getElementById("hero-version");
        if (badge && tag) badge.textContent = `${tag} · Open source desktop AI agent`;
        for (const card of platCards) {
          const asset = map[card.dataset.releaseAsset];
          const link = card.querySelector("a");
          const meta = card.querySelector("[data-release-meta]");
          if (asset && link) {
            link.href = asset.browser_download_url;
            if (meta) {
              const mb = (asset.size / (1024 * 1024)).toFixed(1);
              meta.textContent = `${tag} · ${asset.name} · ${mb} MB`;
            }
          }
        }
      })
      .catch(() => {
        // Fallback links stay pointed at GitHub Releases /download/
      });
  }

  // 8. Subtle pointer-tracked specular sheen & GPU-composited hero parallax
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  if (!reduced && finePointer) {
    const sheenTargets = document.querySelectorAll(
      ".sc-stage, .crew-card, .provider-card, .plat-card, .panel-card, .step-stage"
    );
    for (const el of sheenTargets) {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
        el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
      }, { passive: true });
    }

    const heroVisual = document.querySelector(".hero-visual");
    if (heroVisual) {
      let ticking = false;
      const updateParallax = () => {
        ticking = false;
        const shift = Math.min(44, Math.max(0, window.scrollY * 0.1));
        heroVisual.style.setProperty("--hero-py", `${shift.toFixed(1)}px`);
      };
      window.addEventListener("scroll", () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateParallax);
        }
      }, { passive: true });
    }
  }
})();
