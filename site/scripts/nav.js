const nav = document.querySelector(".nav");
const burger = document.querySelector(".burger");
const menu = document.querySelector(".menu");
const footer = document.querySelector(".footer");

let menuOpen = false;

function syncNavTone() {
  if (!nav || !footer) return;
  if (menuOpen) {
    nav.dataset.tone = "light";
    nav.dataset.solid = "true";
    return;
  }
  const overFooter = footer.getBoundingClientRect().top <= 52;
  nav.dataset.tone = overFooter ? "dark" : "light";
  nav.dataset.solid = window.scrollY > 24 || overFooter ? "true" : "false";
}

function setMenuOpen(next) {
  menuOpen = next;
  if (!menu || !burger || !nav) return;
  menu.hidden = !next;
  nav.dataset.open = String(next);
  burger.dataset.open = String(next);
  burger.setAttribute("aria-expanded", String(next));
  burger.setAttribute("aria-label", next ? "Close menu" : "Open menu");
  document.body.style.overflow = next ? "hidden" : "";
  syncNavTone();
}

if (burger && menu) {
  burger.addEventListener("click", () => setMenuOpen(!menuOpen));
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenuOpen(false);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      burger.focus();
    }
  });
}

window.addEventListener("scroll", syncNavTone, { passive: true });
syncNavTone();

// Copy buttons for terminal/code blocks
for (const btn of document.querySelectorAll("[data-copy]")) {
  btn.addEventListener("click", async () => {
    const target = document.getElementById(btn.getAttribute("data-copy"));
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.textContent.trim());
      const prev = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(() => (btn.textContent = prev), 1500);
    } catch {
      // ignore clipboard errors
    }
  });
}
