/* VectorAI — Accessible Navigation, Dropdowns, Mobile Menu & Copy */
(() => {
  const nav = document.querySelector(".nav");
  const burger = document.querySelector(".burger");
  const mobileMenu = document.getElementById("mobile-menu");
  const triggers = Array.from(document.querySelectorAll(".nav-trigger"));

  function syncScroll() {
    if (!nav) return;
    nav.dataset.solid = String(window.scrollY > 18 || nav.dataset.open === "true");
  }

  function closeDrops(except) {
    for (const btn of triggers) {
      if (btn === except) continue;
      btn.setAttribute("aria-expanded", "false");
      const panel = document.getElementById(btn.getAttribute("aria-controls"));
      if (panel) panel.dataset.open = "false";
    }
  }

  for (const btn of triggers) {
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    if (!panel) continue;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = btn.getAttribute("aria-expanded") !== "true";
      closeDrops(btn);
      btn.setAttribute("aria-expanded", String(open));
      panel.dataset.open = String(open);
    });
    btn.parentElement?.addEventListener("mouseleave", () => {
      btn.setAttribute("aria-expanded", "false");
      panel.dataset.open = "false";
    });
  }

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".nav-item")) closeDrops(null);
  });

  function setMobileOpen(next) {
    if (!mobileMenu || !burger || !nav) return;
    mobileMenu.hidden = !next;
    nav.dataset.open = String(next);
    burger.setAttribute("aria-expanded", String(next));
    burger.setAttribute("aria-label", next ? "Close menu" : "Open menu");
    document.body.style.overflow = next ? "hidden" : "";
    syncScroll();
  }

  if (burger && mobileMenu) {
    burger.addEventListener("click", () => setMobileOpen(burger.getAttribute("aria-expanded") !== "true"));
    mobileMenu.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMobileOpen(false);
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDrops(null);
      if (burger?.getAttribute("aria-expanded") === "true") {
        setMobileOpen(false);
        burger.focus();
      }
    }
  });

  window.addEventListener("scroll", syncScroll, { passive: true });
  syncScroll();

  for (const btn of document.querySelectorAll("[data-copy]")) {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.getAttribute("data-copy"));
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        const prev = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => { btn.textContent = prev; }, 1500);
      } catch {
        // clipboard unavailable
      }
    });
  }
})();
