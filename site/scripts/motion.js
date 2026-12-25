// Dismiss splash loader smoothly
const loader = document.querySelector(".ld");
if (loader) {
  const hideLoader = () => {
    loader.dataset.done = "true";
  };
  if (document.readyState === "complete") {
    setTimeout(hideLoader, 380);
  } else {
    window.addEventListener("load", () => setTimeout(hideLoader, 380), { once: true });
  }
}

// Scroll-driven sticky stage (.scn-track + .jr) + scroll-scrubbed marquee (.rw)
const track = document.querySelector(".scn-track");
const jr = document.querySelector(".jr");
const tints = jr ? Array.from(jr.querySelectorAll(".jr-tint")) : [];
const says = jr ? Array.from(jr.querySelectorAll(".jr-say")) : [];
const crew = jr ? jr.querySelector(".jr-crew") : null;

const rw = document.querySelector(".rw");
const rwRow1 = document.querySelector(".rw-r1");
const rwRow2 = document.querySelector(".rw-r2");

function updateScrollScenes() {
  if (track && jr) {
    const rect = track.getBoundingClientRect();
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, -rect.top / scrollable));

    // Hero scatter factor (first 16% of scroll)
    const a = Math.min(1, Math.max(0, p / 0.16));
    jr.style.setProperty("--a", a.toFixed(4));

    // Dissolve to lime green in last 14% of scroll
    const g = Math.min(1, Math.max(0, (p - 0.86) / 0.14));
    jr.style.setProperty("--g", g.toFixed(4));

    // Active beat 0..6 (0 = Hero, 1..6 = 6 capability beats)
    const step = p < 0.12 ? 0 : Math.min(6, 1 + Math.floor(((p - 0.12) / 0.84) * 6));
    jr.dataset.on = String(step);

    tints.forEach((el, idx) => {
      el.dataset.is = idx === step ? "on" : "off";
    });
    says.forEach((el, idx) => {
      const beatIndex = idx + 1;
      el.dataset.is = step === beatIndex ? "on" : step > beatIndex ? "past" : "off";
    });
    if (crew) {
      crew.dataset.is = step === 6 ? "on" : "off";
    }
  }

  // Scroll-scrubbed lime marquee rows
  if (rw && rwRow1 && rwRow2) {
    const r = rw.getBoundingClientRect();
    const progress = (window.innerHeight - r.top) / (window.innerHeight + r.height);
    const clamped = Math.min(1.4, Math.max(-0.4, progress));
    const shift1 = -clamped * 340;
    const shift2 = -420 + clamped * 340;
    rwRow1.style.transform = `translate3d(${shift1.toFixed(1)}px, 0, 0)`;
    rwRow2.style.transform = `translate3d(${shift2.toFixed(1)}px, 0, 0)`;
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
