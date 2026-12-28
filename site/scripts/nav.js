/* VectorAI — Header Auto-Hide, Dark Footer Tone, Full-Screen Menu, 22 Locales & Copy */
(() => {
  const nav = document.querySelector(".nav");
  const burger = document.querySelector(".burger");
  const menu = document.getElementById("menu");
  const footer = document.querySelector(".footer");
  const isHome = document.body.dataset.page === "home";

  let menuOpen = false;
  let lastY = window.scrollY;

  function syncNav() {
    if (!nav) return;
    const y = window.scrollY;
    if (menuOpen) {
      nav.dataset.tone = "light";
      nav.dataset.solid = "true";
      nav.dataset.hide = "false";
      return;
    }
    const overFooter = footer ? footer.getBoundingClientRect().top <= 72 : false;
    nav.dataset.tone = overFooter ? "dark" : "light";
    nav.dataset.solid = !isHome || overFooter ? "true" : y > 18 ? "false" : "false";
    if (!isHome) {
      nav.dataset.solid = "true";
    }
    if (overFooter) {
      document.documentElement.dataset.edge = "foot";
    } else if (isHome && y < 40) {
      document.documentElement.dataset.edge = "sky";
    } else {
      document.documentElement.dataset.edge = "";
    }

    // Hide on scroll down, reveal on scroll up
    if (y > 140 && y > lastY + 6 && !overFooter) {
      nav.dataset.hide = "true";
    } else if (y < lastY - 4 || y <= 140 || overFooter) {
      nav.dataset.hide = "false";
    }
    lastY = y;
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
    syncNav();
  }

  if (burger && menu) {
    burger.addEventListener("click", () => setMenuOpen(!menuOpen));
    menu.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenuOpen(false);
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (menuOpen) {
        setMenuOpen(false);
        burger?.focus();
      }
      closeLang();
    }
  });

  window.addEventListener("scroll", syncNav, { passive: true });
  syncNav();

  // 22-Locale Popover Menu (matches editorial reference)
  const LOCALES = [
    ["en", "English", false],
    ["zh-CN", "简体中文", false],
    ["zh-TW", "繁體中文", false],
    ["ja", "日本語", false],
    ["ko", "한국어", false],
    ["ar", "العربية", true],
    ["fr", "Français", false],
    ["es", "Español", false],
    ["de", "Deutsch", false],
    ["pt-BR", "Português (Brasil)", false],
    ["ru", "Русский", false],
    ["it", "Italiano", false],
    ["tr", "Türkçe", false],
    ["hi", "हिन्दी", false],
    ["fa", "فارسی", true],
    ["nl", "Nederlands", false],
    ["pl", "Polski", false],
    ["uk", "Українська", false],
    ["id", "Bahasa Indonesia", false],
    ["vi", "Tiếng Việt", false],
    ["sv", "Svenska", false],
    ["ro", "Română", false],
  ];

  const I18N = {
    en: {
      hero: "VectorAI lives on your computer and does the work you would rather not.",
      cta: "Download VectorAI",
      obH: "Use the AI you like",
      obP: "Bring an account you already have, or run one on your own machine.",
      faqH: "Good to know",
      endH: "Enjoy the view.",
      marquee: "Download VectorAI",
    },
    es: {
      hero: "VectorAI vive en tu ordenador y hace el trabajo que prefieres evitar.",
      cta: "Descargar VectorAI",
      obH: "Usa la IA que prefieras",
      obP: "Conecta una cuenta que ya tienes o ejecuta un modelo en tu propio equipo.",
      faqH: "Bueno saber",
      endH: "Disfruta las vistas.",
      marquee: "Descargar VectorAI",
    },
    fr: {
      hero: "VectorAI vit sur votre ordinateur et fait le travail que vous préférez éviter.",
      cta: "Télécharger VectorAI",
      obH: "Utilisez l'IA que vous aimez",
      obP: "Connectez un compte existant ou lancez un modèle sur votre machine.",
      faqH: "Bon à savoir",
      endH: "Profitez de la vue.",
      marquee: "Télécharger VectorAI",
    },
    de: {
      hero: "VectorAI lebt auf deinem Computer und erledigt die Arbeit, die du lieber abgibst.",
      cta: "VectorAI laden",
      obH: "Nutze die KI, die du magst",
      obP: "Verbinde ein vorhandenes Konto oder nutze ein Modell lokal auf deinem Gerät.",
      faqH: "Gut zu wissen",
      endH: "Genieß die Aussicht.",
      marquee: "VectorAI laden",
    },
    ja: {
      hero: "VectorAIはあなたのパソコンで動き、面倒な作業を代わりに片づけます。",
      cta: "VectorAIをダウンロード",
      obH: "好きなAIを使おう",
      obP: "既存のアカウントを接続するか、自分のPC上でローカル実行できます。",
      faqH: "よくある質問",
      endH: "景色を楽しもう。",
      marquee: "VectorAIをダウンロード",
    },
    "zh-CN": {
      hero: "VectorAI 运行在你的电脑上，替你完成不想亲手做的繁琐工作。",
      cta: "下载 VectorAI",
      obH: "用你喜欢的 AI",
      obP: "连接你已有的账号，或在本地电脑直接运行开源模型。",
      faqH: "常见问题",
      endH: "享受好风景。",
      marquee: "下载 VectorAI",
    },
    "zh-TW": {
      hero: "VectorAI 運行在你的電腦上，替你完成不想親手做的繁瑣工作。",
      cta: "下載 VectorAI",
      obH: "使用你喜歡的 AI",
      obP: "連接你已有的帳號，或在本地電腦直接運行模型。",
      faqH: "常見問題",
      endH: "享受風景。",
      marquee: "下載 VectorAI",
    },
    ko: {
      hero: "VectorAI는 내 컴퓨터에서 움직이며 귀찮은 일을 대신 처리합니다.",
      cta: "VectorAI 다운로드",
      obH: "원하는 AI를 쓰세요",
      obP: "가지고 있는 계정을 연결하거나 내 컴퓨터에서 직접 실행하세요.",
      faqH: "알아두면 좋은 점",
      endH: "풍경을 즐기세요.",
      marquee: "VectorAI 다운로드",
    },
    ar: {
      hero: "يعمل VectorAI على حاسوبك وينجز الأعمال التي تفضّل عدم القيام بها.",
      cta: "تنزيل VectorAI",
      obH: "استخدم الذكاء الذي تفضّله",
      obP: "اربط حسابك الحالي أو شغّل نموذجًا محليًا على جهازك.",
      faqH: "معلومات مهمة",
      endH: "استمتع بالمنظر.",
      marquee: "تنزيل VectorAI",
    },
    hi: {
      hero: "VectorAI आपके कंप्यूटर पर चलता है और वह काम पूरा करता है जो आप खुद नहीं करना चाहते।",
      cta: "VectorAI डाउनलोड करें",
      obH: "अपनी पसंद का AI इस्तेमाल करें",
      obP: "अपना मौजूदा अकाउंट जोड़ें या सीधे अपने कंप्यूटर पर लोकल मॉडल चलाएं।",
      faqH: "जानने योग्य बातें",
      endH: "नज़ारे का आनंद लें।",
      marquee: "VectorAI डाउनलोड करें",
    },
    "pt-BR": {
      hero: "O VectorAI vive no seu computador e faz o trabalho que você prefere não fazer.",
      cta: "Baixar VectorAI",
      obH: "Use a IA que você preferir",
      obP: "Conecte uma conta existente ou rode um modelo na sua própria máquina.",
      faqH: "Bom saber",
      endH: "Aproveite a vista.",
      marquee: "Baixar VectorAI",
    },
  };

  const langBtn = document.getElementById("lang-btn");
  const langMenu = document.getElementById("lang-menu");
  const langLabel = document.getElementById("lang-label");

  function closeLang() {
    if (!langMenu || !langBtn) return;
    langMenu.hidden = true;
    langBtn.setAttribute("aria-expanded", "false");
  }

  function applyLocale(code) {
    const entry = LOCALES.find((l) => l[0] === code) || LOCALES[0];
    document.documentElement.lang = entry[0];
    document.documentElement.dir = entry[2] ? "rtl" : "ltr";
    if (langLabel) langLabel.textContent = entry[1];
    try { localStorage.setItem("vectorai-lang", entry[0]); } catch { /* ignore */ }

    const copy = I18N[entry[0]] || I18N.en;
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const k = el.dataset.i18n;
      if (copy[k]) el.textContent = copy[k];
    }
    if (langMenu) {
      for (const opt of langMenu.querySelectorAll(".lang-opt")) {
        opt.setAttribute("aria-selected", String(opt.dataset.lang === entry[0]));
      }
    }
  }

  if (langBtn && langMenu) {
    langMenu.innerHTML = LOCALES.map(
      ([code, label]) =>
        `<button class="lang-opt" type="button" role="option" data-lang="${code}" aria-selected="${code === "en"}"><span>${label}</span><span class="chk" aria-hidden="true">✓</span></button>`
    ).join("");

    langBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = langMenu.hidden;
      langMenu.hidden = !open;
      langBtn.setAttribute("aria-expanded", String(open));
    });

    langMenu.addEventListener("click", (e) => {
      const opt = e.target.closest(".lang-opt");
      if (!opt) return;
      applyLocale(opt.dataset.lang);
      closeLang();
      langBtn.focus();
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".lang-wrap")) closeLang();
    });

    let saved = "en";
    try { saved = localStorage.getItem("vectorai-lang") || "en"; } catch { /* ignore */ }
    if (LOCALES.some((l) => l[0] === saved)) applyLocale(saved);
  }

  // Copy buttons for terminal/code blocks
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
