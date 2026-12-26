// Dismiss splash loader smoothly
const loader = document.querySelector(".ld");
if (loader) {
  const hideLoader = () => {
    loader.dataset.done = "true";
  };
  if (document.readyState === "complete") {
    setTimeout(hideLoader, 360);
  } else {
    window.addEventListener("load", () => setTimeout(hideLoader, 360), { once: true });
  }
}

// Scroll-driven sticky stage (.scn-track + .jr), 4-row lime marquee (.rw), and closing flight (.fl-track)
const track = document.querySelector(".scn-track");
const jr = document.querySelector(".jr");
const tints = jr ? Array.from(jr.querySelectorAll(".jr-tint")) : [];
const says = jr ? Array.from(jr.querySelectorAll(".jr-say")) : [];
const props = jr ? Array.from(jr.querySelectorAll(".jr-prop")) : [];
const crew = jr ? jr.querySelector(".jr-crew") : null;

const rw = document.querySelector(".rw");
const rwRows = Array.from(document.querySelectorAll(".rw-row"));

const flTrack = document.querySelector(".fl-track");
const fl = document.querySelector(".fl");
const flPhrases = fl ? Array.from(fl.querySelectorAll(".fl-phrase")) : [];
const flEnd = fl ? fl.querySelector(".fl-end") : null;

function updateScrollScenes() {
  if (track && jr) {
    const rect = track.getBoundingClientRect();
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, -rect.top / scrollable));

    // Hero scatter factor (first 14% of scroll)
    const a = Math.min(1, Math.max(0, p / 0.14));
    jr.style.setProperty("--a", a.toFixed(4));

    // Dissolve to lime green in last 12% of scroll
    const g = Math.min(1, Math.max(0, (p - 0.88) / 0.12));
    jr.style.setProperty("--g", g.toFixed(4));

    // Active beat 0..8 (0 = Hero, 1..8 = 8 capability beats)
    const step = p < 0.10 ? 0 : Math.min(8, 1 + Math.floor(((p - 0.10) / 0.86) * 8));
    jr.dataset.on = String(step);

    tints.forEach((el, idx) => {
      el.dataset.is = idx === step ? "on" : "off";
    });
    says.forEach((el, idx) => {
      const beatIndex = idx + 1;
      el.dataset.is = step === beatIndex ? "on" : step > beatIndex ? "past" : "off";
    });
    props.forEach((el) => {
      el.dataset.is = Number(el.dataset.beat) === step ? "on" : "off";
    });
    if (crew) {
      crew.dataset.is = step === 8 ? "on" : "off";
    }
  }

  // 4-row opposing scroll-scrubbed lime marquee
  if (rw && rwRows.length) {
    const r = rw.getBoundingClientRect();
    const progress = (window.innerHeight - r.top) / (window.innerHeight + r.height);
    const clamped = Math.min(1.4, Math.max(-0.4, progress));
    rwRows.forEach((row, i) => {
      const dir = i % 2 === 0 ? -1 : 1;
      const base = dir === 1 ? -380 : 0;
      const shift = base + dir * clamped * 320;
      row.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
    });
  }

  // Closing atmospheric flight (.fl-track)
  if (flTrack && fl) {
    const r = flTrack.getBoundingClientRect();
    const scrollable = Math.max(1, flTrack.offsetHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, -r.top / scrollable));
    fl.style.setProperty("--fp", p.toFixed(4));

    const phase = p < 0.72 ? Math.min(3, Math.floor((p / 0.72) * 4)) : 4;
    flPhrases.forEach((el, idx) => {
      el.dataset.is = idx === phase ? "on" : "off";
    });
    if (flEnd) {
      flEnd.dataset.is = phase === 4 ? "on" : "off";
    }
  }
}

let rafPending = false;
function onScroll() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    updateScrollScenes();
  });
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", updateScrollScenes, { passive: true });
updateScrollScenes();
