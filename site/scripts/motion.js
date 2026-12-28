/* VectorAI — Preloader, ASCII Sky Canvas, Scroll-Pinned Choreography & GitHub Releases */
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Preloader Curtain (.ld) with progressive fill reveal
  const loader = document.querySelector(".ld");
  if (loader) {
    if (reduced) {
      loader.dataset.done = "true";
    } else {
      let prog = 0.25;
      loader.style.setProperty("--load", String(prog));
      const tick = setInterval(() => {
        prog = Math.min(0.92, prog + 0.18);
        loader.style.setProperty("--load", prog.toFixed(2));
      }, 90);
      const finish = () => {
        clearInterval(tick);
        loader.style.setProperty("--load", "1");
        setTimeout(() => { loader.dataset.done = "true"; }, 180);
      };
      if (document.readyState === "complete") {
        setTimeout(finish, 180);
      } else {
        window.addEventListener("load", () => setTimeout(finish, 140), { once: true });
      }
      setTimeout(finish, 2400);
    }
  }

  // 2. Soft 2D ASCII-Character Sky Canvas (.jr-air)
  const airCanvas = document.querySelector(".jr-air");
  if (airCanvas && airCanvas.getContext) {
    const ctx = airCanvas.getContext("2d");
    const glyphs = [".", ":", "+", "*", "·", "v", "o", "^"];
    let w = 0, h = 0, cols = 0, rows = 0;
    const cell = 28;
    let rafAir = 0;
    let t = 0;

    function sizeAir() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = airCanvas.clientWidth || window.innerWidth;
      h = airCanvas.clientHeight || Math.round(window.innerHeight * 0.7);
      airCanvas.width = Math.round(w * dpr);
      airCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '500 12px GeistMono, ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      cols = Math.ceil(w / cell);
      rows = Math.ceil(h / cell);
    }

    function drawAir() {
      ctx.clearRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        const yFade = 1 - r / rows;
        for (let c = 0; c < cols; c++) {
          const wave = Math.sin(c * 0.24 + t * 0.9) * Math.cos(r * 0.32 - t * 0.5);
          if (wave < 0.22) continue;
          const idx = Math.abs(Math.floor((wave * 7 + c + r) % glyphs.length));
          const alpha = Math.min(0.24, (wave - 0.2) * 0.3 * yFade);
          ctx.fillStyle = `rgba(10, 32, 68, ${alpha.toFixed(3)})`;
          ctx.fillText(glyphs[idx], c * cell + cell / 2, r * cell + cell / 2);
        }
      }
      if (!reduced) {
        t += 0.025;
        rafAir = requestAnimationFrame(drawAir);
      }
    }

    sizeAir();
    drawAir();
    window.addEventListener("resize", () => {
      sizeAir();
      if (reduced) drawAir();
    }, { passive: true });

    // Pause sky ASCII loop when scrolled far past hero track
    const jrTrack = document.querySelector(".jr-track");
    if (jrTrack && "IntersectionObserver" in window && !reduced) {
      const airIO = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            if (!rafAir) rafAir = requestAnimationFrame(drawAir);
          } else {
            cancelAnimationFrame(rafAir);
            rafAir = 0;
          }
        }
      });
      airIO.observe(jrTrack);
    }
  }

  // 3. Scroll-Pinned Stage Controller (.jr, .rw, .ob, .fl)
  const jrTrack = document.querySelector(".jr-track");
  const jr = document.querySelector(".jr");
  const tints = jr ? Array.from(jr.querySelectorAll(".jr-tint")) : [];
  const says = jr ? Array.from(jr.querySelectorAll(".jr-say")) : [];
  const beats = jr ? Array.from(jr.querySelectorAll(".jr-beat")) : [];
  const crew = jr ? jr.querySelector(".jr-crew") : null;

  const rwTrack = document.querySelector(".rw-track");
  const rw = document.querySelector(".rw");

  const obTrack = document.querySelector(".ob-track");
  const ob = document.querySelector(".ob");

  const flTrack = document.querySelector(".fl-track");
  const fl = document.querySelector(".fl");
  const flBot = fl ? fl.querySelector(".fl-bot") : null;
  const flPhrases = fl ? Array.from(fl.querySelectorAll(".fl-words p")) : [];
  const flEnd = fl ? fl.querySelector(".fl-end") : null;

  function progressOf(trackEl) {
    const r = trackEl.getBoundingClientRect();
    const scrollable = Math.max(1, trackEl.offsetHeight - window.innerHeight);
    return Math.min(1, Math.max(0, -r.top / scrollable));
  }

  function updateScenes() {
    // Stage 1: Sky & Meadow 9-stop journey (0 = hero, 1..8 = features)
    if (jrTrack && jr) {
      const p = progressOf(jrTrack);
      const a = Math.min(1, Math.max(0, p / 0.13));
      const g = Math.min(1, Math.max(0, (p - 0.89) / 0.11));
      const step = p < 0.095 ? 0 : Math.min(8, 1 + Math.floor(((p - 0.095) / 0.84) * 8));

      jr.style.setProperty("--a", a.toFixed(4));
      jr.style.setProperty("--go", Math.pow(a, 1.5).toFixed(4));
      jr.style.setProperty("--g", g.toFixed(4));
      jr.style.setProperty("--p2", p.toFixed(4));
      jr.dataset.on = String(step);

      tints.forEach((el, idx) => { el.dataset.is = idx === step ? "on" : "off"; });
      says.forEach((el, idx) => {
        const b = idx + 1;
        el.dataset.is = step === b ? "on" : step > b ? "past" : "off";
      });
      beats.forEach((el) => {
        el.dataset.is = Number(el.dataset.beat) === step ? "on" : "off";
      });
      if (crew) crew.dataset.is = step === 8 ? "on" : "off";
    }

    // Stage 2: 4-row opposing acid-lime marquee
    if (rwTrack && rw) {
      const p = progressOf(rwTrack);
      rw.style.setProperty("--p", p.toFixed(4));
    }

    // Stage 3: AI provider orbit subtle scroll tilt
    if (obTrack && ob) {
      const p = progressOf(obTrack);
      ob.style.setProperty("--p", p.toFixed(4));
    }

    // Stage 5: Closing sky flight + landing hill + dark fade
    if (flTrack && fl) {
      const p = progressOf(flTrack);
      const l = Math.min(1, Math.max(0, (p - 0.72) / 0.24));
      fl.style.setProperty("--fp", p.toFixed(4));
      fl.style.setProperty("--l", l.toFixed(4));

      const phase = p < 0.72 ? Math.min(3, Math.floor((p / 0.72) * 4)) : 4;
      flPhrases.forEach((el, idx) => { el.dataset.is = idx === phase ? "on" : "off"; });
      if (flEnd) flEnd.dataset.is = phase === 4 ? "on" : "off";

      if (flBot && !reduced) {
        const rad = p * Math.PI * 5;
        const rad2 = p * Math.PI * 7.8;
        const dx = Math.sin(rad) * 5 * (1 - l);
        const dy = Math.sin(rad2) * 1.8 * (1 - l);
        const tilt = Math.cos(rad) * 6 * (1 - l);
        const scale = 1 + l * 0.24;
        flBot.style.transform = `translate(calc(-50% + ${dx.toFixed(2)}vw), calc(-50% + ${dy.toFixed(2)}svh)) rotate(${tilt.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      }
    }
  }

  let rafScroll = false;
  function onScroll() {
    if (rafScroll) return;
    rafScroll = true;
    requestAnimationFrame(() => {
      rafScroll = false;
      updateScenes();
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", updateScenes, { passive: true });
  updateScenes();

  // 4. Hydrate live latest GitHub Release tag on Hero/CTA download buttons
  const dlBtns = document.querySelectorAll("[data-release-cta]");
  if (dlBtns.length) {
    fetch("https://api.github.com/repos/BKiran27/Vectorai/releases/latest")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((rel) => {
        const tag = rel.tag_name || "";
        if (!tag) return;
        dlBtns.forEach((btn) => { btn.dataset.version = tag; });
      })
      .catch(() => { /* keep /download/ fallback */ });
  }
})();
