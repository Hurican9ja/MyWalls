(() => {
  const SOURCES = {
    mobile: { label: "Mobile", repo: "Hurican9ja/WallwidgyCustom", branch: "main" },
    pc: { label: "PC", repo: "Hurican9ja/WallwidgyCustomPC", branch: "main" },
  };
  window.WALLWIDGY_SOURCES = SOURCES;

  const COLOR_FILTERS = [
    { id: "ALL", label: "All colors", hex: "", match: [] },
    { id: "black", label: "Black / Dark", hex: "#111827", match: ["black", "charcoal"] },
    { id: "white", label: "White / Silver", hex: "#f3f4f6", match: ["white", "cream", "silver", "gray"] },
    { id: "blue", label: "Blue / Navy", hex: "#3b82f6", match: ["blue", "azure", "navy"] },
    { id: "cyan", label: "Cyan / Teal", hex: "#06b6d4", match: ["cyan", "teal"] },
    { id: "purple", label: "Purple / Violet", hex: "#8b5cf6", match: ["purple", "violet", "lavender"] },
    { id: "pink", label: "Pink / Magenta", hex: "#ec4899", match: ["pink", "rose", "magenta", "fuchsia"] },
    { id: "red", label: "Red / Crimson", hex: "#ef4444", match: ["red", "crimson", "scarlet", "maroon"] },
    { id: "orange", label: "Orange / Coral", hex: "#f97316", match: ["orange", "coral", "peach"] },
    { id: "yellow", label: "Yellow / Gold", hex: "#eab308", match: ["yellow", "gold", "amber"] },
    { id: "green", label: "Green / Emerald", hex: "#10b981", match: ["green", "emerald", "lime", "forest"] },
  ];

  const COLOR_HEX = {
    red: "#ef4444", crimson: "#dc2626", scarlet: "#e11d48", maroon: "#7f1d1d",
    pink: "#f472b6", rose: "#fb7185", magenta: "#d946ef", fuchsia: "#c026d3",
    orange: "#f97316", coral: "#fb923c", peach: "#fdba74",
    yellow: "#facc15", gold: "#eab308", amber: "#f59e0b",
    green: "#22c55e", emerald: "#10b981", lime: "#84cc16", forest: "#166534",
    cyan: "#06b6d4", teal: "#14b8a6", blue: "#3b82f6", azure: "#38bdf8", navy: "#1e3a8a",
    purple: "#a855f7", violet: "#8b5cf6", lavender: "#c4b5fd",
    brown: "#92400e", tan: "#d2b48c", beige: "#e7d8c1",
    black: "#0f172a", charcoal: "#374151", gray: "#6b7280", silver: "#cbd5e1", white: "#f8fafc", cream: "#fef3c7",
  };

  const PAGE_SIZE = 60;
  const FAV_KEY = "wallwidgy_custom_favs_v1";
  const RECENT_KEY = "wallwidgy_custom_recent_v1";
  const MAX_RECENT = 30;

  const params = new URLSearchParams(location.search);
  const paramC = params.get("c");
  const paramW = params.get("w");
  let currentMode = ["all", "mobile", "pc", "favorites", "recent"].includes(paramC) ? paramC : "all";

  const loadedSources = {};
  let activeItems = [];
  let filtered = [];
  let renderedCount = 0;
  let activeCategory = "ALL";
  let activeColor = "ALL";
  let activeModalIdx = -1;
  let shuffleSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
  let pendingDeepLink = paramW ? { c: paramC || "all", w: paramW } : null;
  let deferredInstallPrompt = null;
  let suggestTerms = [];
  let suggestActive = -1;
  let zoomPan = {
    scale: 1, x: 0, y: 0, zoomed: false,
    dragging: false, sx: 0, sy: 0,
    pinching: false, startDist: 0, startScale: 1,
    startMidX: 0, startMidY: 0, startX: 0, startY: 0,
  };

  let favorites = new Set();
  let recentKeys = [];
  try { const s = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); if (Array.isArray(s)) favorites = new Set(s); } catch {}
  try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); if (Array.isArray(r)) recentKeys = r.slice(0, MAX_RECENT); } catch {}

  const $ = (id) => document.getElementById(id);
  const grid = $("grid");
  const stateBox = $("stateBox");
  const sentinel = $("sentinel");
  const searchInput = $("searchInput");
  const clearSearch = $("clearSearch");
  const suggestList = $("suggestList");
  const aspectFilter = $("aspectFilter");
  const moodFilter = $("moodFilter");
  const styleFilter = $("styleFilter");
  const sortSelect = $("sortSelect");
  const searchDrawer = $("searchDrawer");
  const searchToggleBtn = $("searchToggleBtn");
  const dockSearchBtn = $("dockSearchBtn");
  const dockFilterDot = $("dockFilterDot");
  const categoryChips = $("categoryChips");
  const colorRow = $("colorRow");
  const resultsCount = $("resultsCount");
  const metaBar = $("metaBar");
  const quickResetBtn = $("quickResetBtn");
  const heroCard = $("heroCard");
  const heroTrack = $("heroTrack");
  const heroImg = $("heroImg");
  const heroDots = $("heroDots");
  const heroCatPill = $("heroCatPill");
  const modalBackdrop = $("modalBackdrop");
  const viewerScroll = $("viewerScroll");
  const modalImg = $("modalImg");
  const toast = $("toast");
  const favBadge = $("favBadge");
  const bnavFavBadge = $("bnavFavBadge");
  const settingsFavCount = $("settingsFavCount");
  const settingsBackdrop = $("settingsBackdrop");
  const THEME_KEY = "mywalls_theme_v1";
  const toTopBtn = $("toTopBtn");
  let lastScope = ["mobile", "pc"].includes(currentMode) ? currentMode : "all";
  let heroItems = [];
  let heroSlideIdx = 0;
  let heroTimer = null;
  let heroItem = null;
  let heroHiRes = null;
  let heroBusy = false;
  let drawerOverflowTimer = null;

  const baseRaw = (src) => `https://raw.githubusercontent.com/${SOURCES[src].repo}/refs/heads/${SOURCES[src].branch}`;
  const itemKey = (it) => `${it._src}:${it.file_name}`;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("show"), 2000);
  }
  window.wallwidgyToast = showToast;

  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch {}
    if (favBadge) favBadge.textContent = String(favorites.size);
    if (bnavFavBadge) {
      bnavFavBadge.textContent = String(favorites.size);
      bnavFavBadge.hidden = favorites.size === 0;
    }
    if (settingsFavCount) settingsFavCount.textContent = String(favorites.size);
  }

  const THEMES = [
    { id: "system", label: "System", meta: "", dots: ["#0c0e13", "#f3f5f9", "#74a8ff"] },
    { id: "dark", label: "Midnight", meta: "#0c0e13", dots: ["#0c0e13", "#161922", "#74a8ff"] },
    { id: "light", label: "Paper", meta: "#f3f5f9", dots: ["#f3f5f9", "#ffffff", "#2f74ff"] },
    { id: "catppuccin-mocha", label: "Catppuccin", meta: "#1e1e2e", dots: ["#1e1e2e", "#313244", "#cba6f7"] },
    { id: "catppuccin-latte", label: "Catppuccin Latte", meta: "#eff1f5", dots: ["#eff1f5", "#ffffff", "#8839ef"] },
    { id: "dracula", label: "Dracula", meta: "#282a36", dots: ["#282a36", "#343746", "#bd93f9"] },
    { id: "tokyo-night", label: "Tokyo Night", meta: "#1a1b26", dots: ["#1a1b26", "#24283b", "#7aa2f7"] },
    { id: "nord", label: "Nord", meta: "#2e3440", dots: ["#2e3440", "#3b4252", "#88c0d0"] },
    { id: "gruvbox", label: "Gruvbox", meta: "#282828", dots: ["#282828", "#3c3836", "#fabd2f"] },
    { id: "rose-pine", label: "Rosé Pine", meta: "#191724", dots: ["#191724", "#26233a", "#ebbcba"] },
    { id: "everforest", label: "Everforest", meta: "#2d353b", dots: ["#2d353b", "#343f44", "#a7c080"] },
    { id: "solarized-dark", label: "Solarized", meta: "#002b36", dots: ["#002b36", "#073642", "#268bd2"] },
    { id: "one-dark", label: "One Dark", meta: "#282c34", dots: ["#282c34", "#323842", "#61afef"] },
  ];
  const THEME_MAP = new Map(THEMES.map((t) => [t.id, t]));

  function renderThemeGrid() {
    const gridEl = $("themeGrid");
    if (!gridEl) return;
    const frag = document.createDocumentFragment();
    for (const t of THEMES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-card";
      btn.dataset.themeChoice = t.id;
      btn.setAttribute("aria-pressed", "false");
      btn.innerHTML = `<span class="theme-dots" aria-hidden="true">${t.dots.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span class="theme-name">${t.label}</span>`;
      btn.addEventListener("click", () => applyTheme(t.id));
      frag.appendChild(btn);
    }
    gridEl.innerHTML = "";
    gridEl.appendChild(frag);
  }

  function applyTheme(choice) {
    const valid = THEME_MAP.has(choice) ? choice : "dark";
    try { localStorage.setItem(THEME_KEY, valid); } catch {}
    const effective = valid === "system"
      ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
      : valid;
    document.documentElement.dataset.theme = effective;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_MAP.get(effective)?.meta || "#0c0e13");
    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      const on = btn.dataset.themeChoice === valid;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
  }

  function recordRecent(it) {
    const k = itemKey(it);
    recentKeys = [k, ...recentKeys.filter((x) => x !== k)].slice(0, MAX_RECENT);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentKeys)); } catch {}
  }

  function notifySW(type, url) {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type, url });
    }
  }

  function aspectBucket(w, h) {
    if (!w || !h) return "other";
    const r = w / h;
    if (r >= 2.1) return "ultrawide";
    if (r >= 1.25) return "wide";
    if (r <= 0.78) return "tall";
    return "square";
  }

  function buildSearchText(item) {
    const d = item.data || {};
    return [
      item.file_name, item.category, item.orientation,
      d.series, d.art_style, d.mood, d.scene_description, d.environment, d.lighting, d.type,
      ...(d.character_names || []), ...(d.primary_colors || []), ...(d.secondary_colors || []),
      ...(d.style_influences || []), ...(d.objects || []), ...(d.tags || []),
    ].filter(Boolean).join(" ").toLowerCase();
  }

  function seededHash(str, seed) {
    let h = seed ^ 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }

  async function ensureSource(src) {
    if (loadedSources[src]) return loadedSources[src];
    const resp = await fetch(`${baseRaw(src)}/index.json`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    loadedSources[src] = json.map((item) => {
      const d = item.data || {};
      return {
        ...item,
        _src: src,
        _q: buildSearchText(item),
        _aspect: aspectBucket(item.width, item.height),
        _mood: String(d.mood || "").toLowerCase(),
        _style: String(d.art_style || "").toLowerCase(),
        _colors: new Set((d.primary_colors || []).map((c) => String(c).toLowerCase())),
        _tags: new Set((d.tags || []).map((t) => String(t).toLowerCase())),
      };
    });
    return loadedSources[src];
  }

  let activeHiRes = null;
  let suggestDirty = false;
  let suggestSourceRef = [];
  let viewerHistoryPushed = false;
  let settingsHistoryPushed = false;

  function populateDynamicFilters(items) {
    const moods = new Map();
    const styles = new Map();
    for (const it of items) {
      if (it._mood) moods.set(it._mood, (moods.get(it._mood) || 0) + 1);
      if (it._style) styles.set(it._style, (styles.get(it._style) || 0) + 1);
    }
    const prevMood = moodFilter.value;
    const prevStyle = styleFilter.value;
    moodFilter.innerHTML = `<option value="ALL">All moods</option>` +
      [...moods.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)
        .map(([m, c]) => `<option value="${m}">${m} (${c})</option>`).join("");
    styleFilter.innerHTML = `<option value="ALL">All styles</option>` +
      [...styles.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)
        .map(([s, c]) => `<option value="${s}">${s} (${c})</option>`).join("");
    moodFilter.value = moods.has(prevMood) ? prevMood : "ALL";
    styleFilter.value = styles.has(prevStyle) ? prevStyle : "ALL";

    // Build autocomplete dictionary lazily on first search focus for faster startup
    suggestSourceRef = items;
    suggestDirty = true;
  }

  function ensureSuggestTerms() {
    if (!suggestDirty) return;
    suggestDirty = false;
    const terms = new Map();
    for (const it of suggestSourceRef) {
      const d = it.data || {};
      if (d.series && d.series !== "unknown") terms.set(d.series, (terms.get(d.series) || 0) + 1);
      for (const ch of (d.character_names || [])) if (ch) terms.set(ch, (terms.get(ch) || 0) + 1);
      for (const tg of (d.tags || [])) if (tg && tg.length > 2) terms.set(tg, (terms.get(tg) || 0) + 1);
    }
    suggestTerms = [...terms.entries()].sort((a, b) => b[1] - a[1]).slice(0, 250).map(([t, c]) => ({ term: t, lower: t.toLowerCase(), count: c }));
  }

  const deskNavEl = document.querySelector(".desk-nav");
  const tabThumb = document.createElement("div");
  tabThumb.className = "tab-thumb";
  if (deskNavEl) deskNavEl.prepend(tabThumb);

  function moveTabThumb() {
    if (!deskNavEl) return;
    const active = deskNavEl.querySelector("button.active");
    if (!active) return;
    tabThumb.style.width = `${active.offsetWidth}px`;
    tabThumb.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  function syncHeaderSolid() {
    const noHero = document.body.classList.contains("no-hero");
    const drawerOpen = searchDrawer && searchDrawer.classList.contains("open");
    document.body.classList.toggle("header-solid", noHero || drawerOpen || window.scrollY > 40);
  }

  function updateTabUI() {
    if (["all", "mobile", "pc"].includes(currentMode)) lastScope = currentMode;
    const map = { all: "tabAll", mobile: "tabMobile", pc: "tabPc", favorites: "tabFav", recent: "tabRecent" };
    for (const [m, id] of Object.entries(map)) {
      const btn = $(id);
      if (!btn) continue;
      const on = currentMode === m;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    }
    document.querySelectorAll(".mode-pill-btn").forEach((btn) => {
      const on = btn.dataset.scope === currentMode;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(".bnav-btn").forEach((btn) => {
      const bm = btn.dataset.mode;
      const on = bm === "all" ? ["all", "mobile", "pc"].includes(currentMode) : bm === currentMode;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    grid.className = `grid mode-${currentMode}`;
    requestAnimationFrame(moveTabThumb);
  }
  window.addEventListener("resize", () => requestAnimationFrame(moveTabThumb), { passive: true });

  function setSearchDrawerOpen(open) {
    if (!searchDrawer) return;
    clearTimeout(drawerOverflowTimer);
    searchDrawer.classList.toggle("open", open);
    for (const btn of [searchToggleBtn, dockSearchBtn]) {
      if (!btn) continue;
      btn.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    }
    syncHeaderSolid();
    if (open) {
      drawerOverflowTimer = setTimeout(() => {
        if (searchDrawer.classList.contains("open")) searchDrawer.classList.add("allow-overflow");
      }, 290);
      requestAnimationFrame(() => searchInput.focus());
    } else {
      searchDrawer.classList.remove("allow-overflow");
      suggestList.classList.remove("open");
    }
  }

  function stopHeroTimer() {
    if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }
  }

  function startHeroTimer() {
    stopHeroTimer();
    if (heroItems.length <= 1 || prefersReducedMotion()) return;
    heroTimer = setInterval(() => {
      if (document.hidden || modalBackdrop.classList.contains("open") || (heroCard && heroCard.hidden) || window.scrollY > 420) return;
      showHeroSlide((heroSlideIdx + 1) % heroItems.length, 1);
    }, 6000);
  }

  function showHeroSlide(idx, dir = 0) {
    if (!heroItems.length || !heroImg || !heroTrack || heroBusy) return;
    const targetIdx = (idx + heroItems.length) % heroItems.length;
    const pick = heroItems[targetIdx];
    if (!pick) return;

    const raw = baseRaw(pick._src);
    const cacheUrl = `${raw}/cache/${encodeURIComponent(pick.file_cache_name)}`;
    const mainUrl = `${raw}/main/${encodeURIComponent(pick.file_main_name)}`;
    const doAnimate = dir !== 0 && heroItem && heroItem !== pick && !prefersReducedMotion();

    heroSlideIdx = targetIdx;
    heroItem = pick;
    if (heroDots) {
      Array.from(heroDots.children).forEach((el, i) => {
        el.classList.toggle("active", i === targetIdx);
        el.setAttribute("aria-selected", String(i === targetIdx));
      });
    }
    if (heroCatPill) {
      const cat = String(pick.category || "#wall").replace(/^#/, "");
      heroCatPill.textContent = cat || "Featured";
    }

    const applyNewSrc = () => {
      heroImg.style.objectPosition = pick._src === "mobile" ? "center 22%" : "center 28%";
      heroImg.alt = (pick.data && pick.data.scene_description) || pick.file_name;
      heroImg.src = cacheUrl;
      if (heroHiRes) { heroHiRes.onload = null; heroHiRes = null; }
      const hi = new Image();
      heroHiRes = hi;
      hi.onload = () => { if (heroItem === pick && heroHiRes === hi) heroImg.src = mainUrl; };
      hi.src = mainUrl;
    };

    if (!doAnimate) {
      applyNewSrc();
      return;
    }

    heroBusy = true;
    const w = heroTrack.clientWidth || window.innerWidth;
    const ghost = document.createElement("img");
    ghost.className = "hero-ghost";
    ghost.alt = "";
    ghost.setAttribute("aria-hidden", "true");
    ghost.src = heroImg.currentSrc || heroImg.src;
    ghost.style.objectPosition = heroImg.style.objectPosition || "center 28%";
    ghost.style.transition = "none";
    ghost.style.transform = "translate3d(0, 0, 0)";
    heroTrack.appendChild(ghost);

    applyNewSrc();
    heroImg.style.transition = "none";
    heroImg.style.transform = `translate3d(${dir * w}px, 0, 0)`;

    void ghost.offsetWidth;
    requestAnimationFrame(() => {
      const ease = "transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)";
      ghost.style.transition = ease;
      ghost.style.transform = `translate3d(${-dir * w}px, 0, 0)`;
      heroImg.style.transition = ease;
      heroImg.style.transform = "translate3d(0, 0, 0)";
    });

    setTimeout(() => {
      ghost.remove();
      heroImg.style.transition = "";
      heroImg.style.transform = "";
      heroBusy = false;
    }, 520);
  }

  function renderHero(show) {
    if (!heroCard || !heroImg) return;
    if (!show || !filtered.length || currentMode === "favorites" || currentMode === "recent") {
      stopHeroTimer();
      heroCard.hidden = true;
      heroItem = null;
      heroItems = [];
      document.body.classList.add("no-hero");
      syncHeaderSolid();
      return;
    }
    const pool = currentMode === "all"
      ? filtered.filter((it) => it._src === "pc" && (it._aspect === "wide" || it._aspect === "ultrawide"))
      : filtered;
    const candidates = pool.length ? pool : filtered;
    const now = new Date();
    const daySeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    const picked = [];
    const seen = new Set();
    const targetCount = Math.min(6, candidates.length);
    for (let step = 0; step < targetCount * 3 && picked.length < targetCount; step++) {
      const idx = seededHash(`${currentMode}:${daySeed}:${step}`, daySeed + step * 31) % candidates.length;
      const cand = candidates[idx];
      const key = itemKey(cand);
      if (!seen.has(key)) { seen.add(key); picked.push(cand); }
    }
    heroItems = picked;
    heroSlideIdx = 0;
    if (heroDots) {
      heroDots.innerHTML = "";
      heroItems.forEach((_, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `hero-dot${i === 0 ? " active" : ""}`;
        dot.setAttribute("role", "tab");
        dot.setAttribute("aria-label", `Featured slide ${i + 1}`);
        dot.setAttribute("aria-selected", String(i === 0));
        dot.addEventListener("click", (e) => {
          e.stopPropagation();
          if (i !== heroSlideIdx) {
            showHeroSlide(i, i > heroSlideIdx ? 1 : -1);
            startHeroTimer();
          }
        });
        heroDots.appendChild(dot);
      });
    }
    document.body.classList.remove("no-hero");
    heroCard.hidden = false;
    syncHeaderSolid();
    showHeroSlide(0, 0);
    startHeroTimer();
  }

  function resetAllFilters() {
    searchInput.value = "";
    aspectFilter.value = "ALL";
    moodFilter.value = "ALL";
    styleFilter.value = "ALL";
    sortSelect.value = "random";
    activeCategory = "ALL";
    activeColor = "ALL";
    renderColorDots();
    renderCategoryChips();
    applyFilters();
  }

  async function loadMode(mode) {
    currentMode = mode;
    updateTabUI();

    const url = new URL(location.href);
    if (mode === "all") url.searchParams.delete("c");
    else url.searchParams.set("c", mode);
    if (!pendingDeepLink) url.searchParams.delete("w");
    history.replaceState(null, "", url);

    activeCategory = "ALL";
    activeColor = "ALL";
    moodFilter.value = "ALL";
    styleFilter.value = "ALL";
    aspectFilter.value = "ALL";
    renderColorDots();

    grid.hidden = true;
    sentinel.hidden = true;
    if (heroCard) heroCard.hidden = true;
    if (metaBar) metaBar.hidden = true;
    stateBox.hidden = false;
    stateBox.innerHTML = `<div class="spinner"></div>Loading ${mode === "all" ? "all" : mode} wallpapers…`;

    try {
      if (mode === "mobile" || mode === "pc") {
        activeItems = await ensureSource(mode);
      } else {
        const [mob, pc] = await Promise.all([ensureSource("mobile"), ensureSource("pc")]);
        const combined = [...mob, ...pc];
        if (mode === "favorites") {
          activeItems = combined.filter((it) => favorites.has(itemKey(it)));
        } else if (mode === "recent") {
          const map = new Map(combined.map((it) => [itemKey(it), it]));
          activeItems = recentKeys.map((k) => map.get(k)).filter(Boolean);
        } else {
          activeItems = combined;
        }
      }
      populateDynamicFilters(activeItems);
      renderCategoryChips();
      applyFilters();

      if (pendingDeepLink) {
        const target = pendingDeepLink;
        pendingDeepLink = null;
        const idx = filtered.findIndex((it) => it.file_name === target.w && (it._src === target.c || target.c === "all" || target.c === "favorites" || target.c === "recent"));
        if (idx >= 0) openModal(idx);
      }
    } catch (err) {
      stateBox.innerHTML = `Could not load index.json (${err.message}).<br /><br /><button class="btn" onclick="location.reload()">Retry</button>`;
    }
  }

  function renderColorDots() {
    colorRow.innerHTML = "";
    for (const cf of COLOR_FILTERS) {
      const b = document.createElement("button");
      b.className = `color-dot${activeColor === cf.id ? " active" : ""}`;
      b.dataset.color = cf.id;
      b.title = cf.label;
      b.setAttribute("aria-label", cf.label);
      if (cf.hex) b.style.background = cf.hex;
      b.addEventListener("click", () => {
        activeColor = activeColor === cf.id ? "ALL" : cf.id;
        for (const el of colorRow.children) el.classList.toggle("active", el.dataset.color === activeColor);
        applyFilters();
      });
      colorRow.appendChild(b);
    }
  }

  function renderCategoryChips() {
    const counts = new Map();
    for (const it of activeItems) {
      const c = it.category || "#other";
      counts.set(c, (counts.get(c) || 0) + 1);
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    categoryChips.innerHTML = "";
    const addChip = (label, value) => {
      const b = document.createElement("button");
      b.className = `chip${activeCategory === value ? " active" : ""}`;
      b.textContent = label;
      b.addEventListener("click", () => {
        activeCategory = value;
        for (const el of categoryChips.children) el.classList.remove("active");
        b.classList.add("active");
        applyFilters();
      });
      categoryChips.appendChild(b);
    };
    addChip("All", "ALL");
    for (const [cat] of sorted) addChip(cat, cat);
  }

  function applyFilters() {
    const query = searchInput.value.trim().toLowerCase();
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
    const aspect = aspectFilter.value;
    const mood = moodFilter.value;
    const style = styleFilter.value;
    const sort = sortSelect.value;
    const colorSpec = COLOR_FILTERS.find((c) => c.id === activeColor);
    clearSearch.classList.toggle("visible", query.length > 0);

    filtered = activeItems.filter((it) => {
      if (activeCategory !== "ALL" && it.category !== activeCategory) return false;
      if (aspect !== "ALL" && it._aspect !== aspect) return false;
      if (mood !== "ALL" && it._mood !== mood) return false;
      if (style !== "ALL" && it._style !== style) return false;
      if (colorSpec && colorSpec.match.length) {
        let hit = false;
        for (const m of colorSpec.match) if (it._colors.has(m)) { hit = true; break; }
        if (!hit) return false;
      }
      for (const t of tokens) if (!it._q.includes(t)) return false;
      return true;
    });

    if (currentMode !== "recent") {
      if (sort === "newest") filtered.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
      else if (sort === "name") filtered.sort((a, b) => a.file_name.localeCompare(b.file_name));
      else if (sort === "random") {
        if (!shuffleSeed) shuffleSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
        filtered.sort((a, b) => seededHash(itemKey(a), shuffleSeed) - seededHash(itemKey(b), shuffleSeed));
      }
    } else if (sort === "name") {
      filtered.sort((a, b) => a.file_name.localeCompare(b.file_name));
    }

    const hasActiveFilter = query.length > 0 || activeCategory !== "ALL" || activeColor !== "ALL" || aspect !== "ALL" || mood !== "ALL" || style !== "ALL";
    const hasTrayFilter = query.length > 0 || activeColor !== "ALL" || aspect !== "ALL" || mood !== "ALL" || style !== "ALL" || sort !== "random";
    const dot = $("filterActiveDot");
    if (dot) dot.hidden = !hasTrayFilter;
    if (dockFilterDot) dockFilterDot.hidden = !hasTrayFilter;
    if (metaBar) metaBar.hidden = !hasActiveFilter;
    if (resultsCount) resultsCount.textContent = activeCategory !== "ALL" ? activeCategory : "Filtered view";

    renderHero(!hasActiveFilter);

    grid.innerHTML = "";
    renderedCount = 0;

    if (filtered.length === 0) {
      grid.hidden = true;
      sentinel.hidden = true;
      stateBox.hidden = false;
      if (currentMode === "favorites" && favorites.size === 0) {
        stateBox.innerHTML = `<h3>No favorites yet</h3>Tap the heart icon on any wallpaper to save it locally on this device.<br /><br /><button class="btn btn-primary" id="browseNowBtn">Browse all wallpapers</button>`;
        $("browseNowBtn").addEventListener("click", () => loadMode("all"));
      } else if (currentMode === "recent" && recentKeys.length === 0) {
        stateBox.innerHTML = `<h3>No history yet</h3>Wallpapers you open will show up here for quick access.<br /><br /><button class="btn btn-primary" id="browseNowBtn">Browse all wallpapers</button>`;
        $("browseNowBtn").addEventListener("click", () => loadMode("all"));
      } else {
        stateBox.innerHTML = `No wallpapers match your filters.<br /><br /><button class="btn" id="resetFiltersBtn">Reset filters</button>`;
        $("resetFiltersBtn").addEventListener("click", resetAllFilters);
      }
      return;
    }

    stateBox.hidden = true;
    grid.hidden = false;
    renderMore();
  }

  function toggleFavorite(it, cardEl, btnEl) {
    const k = itemKey(it);
    const added = !favorites.has(k);
    const cacheUrl = `${baseRaw(it._src)}/cache/${encodeURIComponent(it.file_cache_name)}`;
    if (added) {
      favorites.add(k);
      notifySW("CACHE_FAV", cacheUrl);
    } else {
      favorites.delete(k);
      notifySW("UNCACHE_FAV", cacheUrl);
    }
    saveFavs();

    if (cardEl) cardEl.classList.toggle("is-fav", added);
    if (btnEl) {
      btnEl.classList.toggle("fav-active", added);
      btnEl.classList.remove("heart-pop");
      void btnEl.offsetWidth;
      if (added) btnEl.classList.add("heart-pop");
    }
    if (activeModalIdx >= 0 && filtered[activeModalIdx] && itemKey(filtered[activeModalIdx]) === k) {
      for (const id of ["modalFavBtn", "modalTopFavBtn"]) {
        const mBtn = $(id);
        if (!mBtn) continue;
        mBtn.classList.toggle("fav-active", added);
        mBtn.classList.remove("heart-pop");
        void mBtn.offsetWidth;
        if (added) mBtn.classList.add("heart-pop");
      }
    }

    showToast(added ? "Saved to Favorites (cached offline)" : "Removed from Favorites");
    if (currentMode === "favorites" && !added) {
      activeItems = activeItems.filter((x) => itemKey(x) !== k);
      renderCategoryChips();
      applyFilters();
    }
  }

  function renderMore() {
    if (renderedCount >= filtered.length) { sentinel.hidden = true; return; }
    const frag = document.createDocumentFragment();
    const end = Math.min(renderedCount + PAGE_SIZE, filtered.length);
    const showSrcBadge = currentMode === "all" || currentMode === "favorites" || currentMode === "recent";

    for (let i = renderedCount; i < end; i++) {
      const it = filtered[i];
      const raw = baseRaw(it._src);
      const cacheUrl = `${raw}/cache/${encodeURIComponent(it.file_cache_name)}`;
      const mainUrl = `${raw}/main/${encodeURIComponent(it.file_main_name)}`;
      const isFav = favorites.has(itemKey(it));

      const card = document.createElement("div");
      card.className = `card${isFav ? " is-fav" : ""}`;
      card.style.animationDelay = `${Math.min((i - renderedCount) * 18, 220)}ms`;

      const openBtn = document.createElement("button");
      openBtn.className = "card-open";
      openBtn.type = "button";
      openBtn.setAttribute("aria-label", `Preview ${it.file_name}`);

      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.fetchPriority = i < 12 ? "high" : "low";
      img.alt = (it.data && it.data.scene_description) || it.file_name;
      const markReady = () => { img.classList.add("loaded"); card.classList.add("img-ready"); };
      img.addEventListener("load", markReady, { once: true });
      img.addEventListener("error", markReady, { once: true });
      img.src = cacheUrl;
      if (img.complete) markReady();
      openBtn.appendChild(img);
      openBtn.addEventListener("click", () => openModal(i));
      card.appendChild(openBtn);

      if (showSrcBadge) {
        const sb = document.createElement("span");
        sb.className = "card-src-badge";
        sb.textContent = it._src === "pc" ? "PC" : "Mobile";
        card.appendChild(sb);
      }

      const dlBtn = document.createElement("button");
      dlBtn.type = "button";
      dlBtn.className = "card-dl-btn";
      dlBtn.title = "Download";
      dlBtn.setAttribute("aria-label", "Download wallpaper");
      dlBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>`;
      dlBtn.addEventListener("click", (e) => { e.stopPropagation(); downloadFile(mainUrl, it.file_main_name); });
      card.appendChild(dlBtn);

      const favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = `card-fav-btn${isFav ? " fav-active" : ""}`;
      favBtn.title = "Save to Favorites";
      favBtn.setAttribute("aria-label", "Toggle favorite");
      favBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
      favBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleFavorite(it, card, favBtn); });
      card.appendChild(favBtn);

      const ov = document.createElement("div");
      ov.className = "card-overlay";
      ov.innerHTML = `<span class="card-title">${it.file_name.replace(/-/g, " ")}</span>`;
      card.appendChild(ov);

      frag.appendChild(card);
    }

    grid.appendChild(frag);
    renderedCount = end;
    sentinel.hidden = renderedCount >= filtered.length;
    if (!sentinel.hidden) sentinel.textContent = "Loading more…";
  }

  function findSimilar(target) {
    const k0 = itemKey(target);
    const pool = (loadedSources[target._src] || activeItems);
    const scored = [];
    for (const it of pool) {
      if (itemKey(it) === k0) continue;
      let score = 0;
      if (it.category === target.category) score += 3;
      if (it._style && it._style === target._style) score += 2;
      if (it._mood && it._mood === target._mood) score += 1;
      for (const c of target._colors) if (it._colors.has(c)) score += 2;
      for (const t of target._tags) if (it._tags.has(t)) score += 1;
      if (score >= 4) scored.push([score, it]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, 6).map((x) => x[1]);
  }

  const MAX_ZOOM = 4;
  function clampZoomPan(x, y, scale) {
    const media = $("modalMedia");
    const vw = media ? media.clientWidth : window.innerWidth;
    const vh = media ? media.clientHeight : window.innerHeight;
    const maxX = Math.max(0, (vw * (scale - 1)) / 2);
    const maxY = Math.max(0, (vh * (scale - 1)) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function applyZoomTransform(animate = false) {
    const zoomed = zoomPan.scale > 1.04;
    zoomPan.zoomed = zoomed;
    const media = $("modalMedia");
    modalImg.classList.toggle("zoomed", zoomed);
    if (media) media.classList.toggle("is-zoomed", zoomed);
    if (viewerScroll) viewerScroll.classList.toggle("zoom-locked", zoomed);
    modalImg.style.transition = animate ? "transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    if (!zoomed) {
      zoomPan.scale = 1;
      zoomPan.x = 0;
      zoomPan.y = 0;
      modalImg.style.transform = animate ? "translate3d(0, 0, 0)" : "";
    } else {
      const clamped = clampZoomPan(zoomPan.x, zoomPan.y, zoomPan.scale);
      zoomPan.x = clamped.x;
      zoomPan.y = clamped.y;
      modalImg.style.transform = `translate3d(${zoomPan.x}px, ${zoomPan.y}px, 0) scale(${zoomPan.scale})`;
    }
    if (animate) {
      setTimeout(() => {
        if (!zoomPan.pinching && !zoomPan.dragging && !touchDraggingX && !slideBusy) {
          modalImg.style.transition = "";
        }
      }, 270);
    }
  }

  function resetZoom() {
    zoomPan.scale = 1;
    zoomPan.x = 0;
    zoomPan.y = 0;
    zoomPan.zoomed = false;
    zoomPan.dragging = false;
    zoomPan.pinching = false;
    modalImg.classList.remove("zoomed");
    const media = $("modalMedia");
    if (media) media.classList.remove("is-zoomed");
    if (viewerScroll) viewerScroll.classList.remove("zoom-locked");
    modalImg.style.transform = "";
  }

  function enterTrueFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      const req = modalBackdrop.requestFullscreen || modalBackdrop.webkitRequestFullscreen;
      if (req) {
        const res = req.call(modalBackdrop, { navigationUI: "hide" });
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch {}
  }

  function exitTrueFullscreen() {
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) return;
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) {
        const res = ex.call(document);
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch {}
  }

  const SWIPE_GAP = 16;
  const SWIPE_EASE = "transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)";
  const prefersReducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let slideBusy = false;
  let dragGhost = null;
  let dragGhostDir = 0;

  function clearSwipeGhosts() {
    const mediaEl = $("modalMedia");
    if (mediaEl) mediaEl.querySelectorAll(".swipe-ghost").forEach((el) => el.remove());
    dragGhost = null;
    dragGhostDir = 0;
  }

  function stepModal(dir, startOffsetPx = 0) {
    if (slideBusy || filtered.length <= 1 || zoomPan.zoomed) return;
    slideBusy = true;
    const nextIdx = (activeModalIdx + dir + filtered.length) % filtered.length;
    const mediaEl = $("modalMedia");
    if (!mediaEl || prefersReducedMotion()) {
      clearSwipeGhosts();
      modalImg.style.transition = "";
      modalImg.style.transform = "";
      openModal(nextIdx, true);
      slideBusy = false;
      return;
    }

    const width = mediaEl.clientWidth || window.innerWidth;
    const travel = width + SWIPE_GAP;

    // Preserve outgoing frame as a non-interactive layer so both slide gently at full opacity
    const outGhost = document.createElement("img");
    outGhost.className = "swipe-ghost dragging";
    outGhost.alt = "";
    outGhost.decoding = "sync";
    outGhost.setAttribute("aria-hidden", "true");
    outGhost.src = modalImg.currentSrc || modalImg.src;
    outGhost.style.transform = `translate3d(${startOffsetPx}px, 0, 0)`;

    const reusedInGhost = dragGhost && dragGhostDir === dir ? dragGhost : null;
    if (!reusedInGhost) clearSwipeGhosts();
    else {
      // Remove any stray ghosts other than the live dragged neighbor
      mediaEl.querySelectorAll(".swipe-ghost").forEach((el) => { if (el !== reusedInGhost) el.remove(); });
      dragGhost = null;
      dragGhostDir = 0;
    }
    mediaEl.insertBefore(outGhost, modalImg.nextSibling);

    // Load next item first (resetZoom clears transform), then position it off-screen before gliding in
    openModal(nextIdx, true);
    modalImg.classList.add("dragging");
    modalImg.style.transition = "none";
    modalImg.style.transform = `translate3d(${startOffsetPx + dir * travel}px, 0, 0)`;

    if (reusedInGhost) {
      reusedInGhost.classList.add("dragging");
      reusedInGhost.style.transition = "none";
      reusedInGhost.style.transform = `translate3d(${startOffsetPx + dir * travel}px, 0, 0)`;
    }

    void outGhost.offsetWidth;
    requestAnimationFrame(() => {
      outGhost.classList.remove("dragging");
      outGhost.style.transition = SWIPE_EASE;
      outGhost.style.transform = `translate3d(${-dir * travel}px, 0, 0)`;

      modalImg.classList.remove("dragging");
      modalImg.style.transition = SWIPE_EASE;
      modalImg.style.transform = "translate3d(0, 0, 0)";

      if (reusedInGhost) {
        reusedInGhost.classList.remove("dragging");
        reusedInGhost.style.transition = SWIPE_EASE;
        reusedInGhost.style.transform = "translate3d(0, 0, 0)";
      }
    });

    setTimeout(() => {
      outGhost.remove();
      if (reusedInGhost) reusedInGhost.remove();
      modalImg.style.transition = "";
      modalImg.style.transform = "";
      slideBusy = false;
    }, 400);
  }

  function preloadAdjacent(idx) {
    if (filtered.length <= 1) return;
    for (const off of [-1, 1]) {
      const nb = filtered[(idx + off + filtered.length) % filtered.length];
      if (!nb) continue;
      const p = new Image();
      p.decoding = "async";
      p.src = `${baseRaw(nb._src)}/cache/${encodeURIComponent(nb.file_cache_name)}`;
    }
  }

  function openModal(idx, keepScroll = false) {
    if (idx < 0 || idx >= filtered.length) return;
    activeModalIdx = idx;
    resetZoom();
    if (!keepScroll) clearSwipeGhosts();
    const it = filtered[idx];
    recordRecent(it);

    const raw = baseRaw(it._src);
    const cacheUrl = `${raw}/cache/${encodeURIComponent(it.file_cache_name)}`;
    const mainUrl = `${raw}/main/${encodeURIComponent(it.file_main_name)}`;
    const d = it.data || {};

    const titleText = it.file_name.replace(/-/g, " ");
    const cleanCat = String(it.category || "Wall").replace(/^#/, "");
    const srcLabel = it._src === "pc" ? "PC" : "Mobile";
    const subParts = [];
    if (d.art_style && d.art_style !== "unknown") subParts.push(d.art_style.replace(/-/g, " "));
    if (d.mood && d.mood !== "unknown") subParts.push(d.mood.replace(/-/g, " "));
    const isFavNow = favorites.has(itemKey(it));

    $("modalTitle").textContent = titleText;
    $("viewerTopTitle").textContent = titleText;
    const topPill = $("viewerTopPill");
    if (topPill) topPill.textContent = `${srcLabel}  |  ${cleanCat}`;
    const cardSub = $("viewerCardSub");
    if (cardSub) cardSub.textContent = subParts.length ? subParts.join(" · ") : `${srcLabel} · ${cleanCat}`;
    const catChip = $("modalCatChip");
    if (catChip) catChip.textContent = cleanCat;

    $("openRawBtn").href = mainUrl;
    const topFav = $("modalTopFavBtn");
    if (topFav) topFav.classList.toggle("fav-active", isFavNow);
    $("modalFavBtn").classList.toggle("fav-active", isFavNow);
    modalImg.alt = d.scene_description || it.file_name;

    modalImg.src = cacheUrl;
    if (activeHiRes) { activeHiRes.onload = null; activeHiRes = null; }
    modalImg.fetchPriority = "high";
    const hi = new Image();
    activeHiRes = hi;
    hi.onload = () => {
      if (activeModalIdx === idx && activeHiRes === hi) {
        modalImg.src = mainUrl;
      }
    };
    hi.src = mainUrl;
    preloadAdjacent(idx);

    // Coherent details tiles (zero dimensions, resolution, or format)
    const orientMap = { tall: "Portrait", wide: "Landscape", ultrawide: "Ultrawide", square: "Square" };
    const tiles = [
      ["Collection", it._src === "pc" ? "PC / Desktop" : "Mobile", true],
      ["Orientation", orientMap[it._aspect] || "Standard", false],
    ];
    if (d.art_style && d.art_style !== "unknown") tiles.push(["Art style", d.art_style.replace(/-/g, " "), false]);
    if (d.series && d.series !== "unknown") tiles.push(["Series", d.series, false]);
    if (d.mood && d.mood !== "unknown") tiles.push(["Mood", d.mood.replace(/-/g, " "), false]);
    if (d.environment && d.environment !== "unknown") tiles.push(["Environment", d.environment.replace(/-/g, " "), false]);
    const chars = (d.character_names || []).filter((c) => c && c.toLowerCase() !== "unknown");
    if (chars.length) tiles.push(["Character", chars.join(", "), false]);
    $("modalDetailsGrid").innerHTML = tiles
      .map(([k, v, noCap]) => `<div class="detail-tile"><div class="detail-label">${k}</div><div class="detail-val${noCap ? " no-cap" : ""}">${v}</div></div>`)
      .join("");

    const desc = $("modalDesc");
    if (d.scene_description) { desc.textContent = d.scene_description; desc.hidden = false; } else desc.hidden = true;

    // Interactive contiguous color palette strip (tap any swatch to copy hex!)
    const colorsSec = $("colorsSection");
    const colorsEl = $("modalColors");
    const mergedCols = [...new Set([...(d.primary_colors || []), ...(d.secondary_colors || [])].map((c) => String(c).toLowerCase()).filter(Boolean))].slice(0, 5);
    if (mergedCols.length) {
      colorsEl.innerHTML = "";
      for (const c of mergedCols) {
        const hex = (COLOR_HEX[c] || "#4b5563").toUpperCase();
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "palette-swatch";
        sw.title = `Copy ${hex} (${c})`;
        sw.setAttribute("aria-label", `Copy color ${hex}`);
        sw.innerHTML = `<span class="palette-color" style="background:${hex}"></span><span class="palette-hex">${hex.slice(1)}</span>`;
        sw.addEventListener("click", async () => {
          try { await navigator.clipboard.writeText(hex); showToast(`Copied ${hex}`); }
          catch { showToast(`${c} · ${hex}`); }
        });
        colorsEl.appendChild(sw);
      }
      colorsSec.hidden = false;
    } else colorsSec.hidden = true;

    const tagsSec = $("tagsSection");
    const tagsEl = $("modalTags");
    const tags = (d.tags || []).slice(0, 14);
    if (tags.length) {
      tagsEl.innerHTML = "";
      for (const t of tags) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "tag-btn"; b.textContent = t;
        b.addEventListener("click", () => { closeModal(); searchInput.value = t; activeCategory = "ALL"; renderCategoryChips(); applyFilters(); window.scrollTo({ top: 0, behavior: "smooth" }); });
        tagsEl.appendChild(b);
      }
      tagsSec.hidden = false;
    } else tagsSec.hidden = true;

    // Similar wallpapers strip
    const simSec = $("similarSection");
    const simGrid = $("similarGrid");
    const sims = findSimilar(it);
    if (sims.length) {
      simGrid.innerHTML = "";
      for (const s of sims) {
        const sb = document.createElement("button");
        sb.type = "button"; sb.className = "similar-item"; sb.title = s.file_name.replace(/-/g, " ");
        const simg = document.createElement("img");
        simg.loading = "lazy"; simg.alt = s.file_name;
        simg.src = `${baseRaw(s._src)}/cache/${encodeURIComponent(s.file_cache_name)}`;
        sb.appendChild(simg);
        sb.addEventListener("click", () => {
          let sIdx = filtered.findIndex((x) => itemKey(x) === itemKey(s));
          if (sIdx >= 0) openModal(sIdx);
          else {
            pendingDeepLink = { c: s._src, w: s.file_name };
            closeModal();
            searchInput.value = "";
            loadMode(s._src);
          }
        });
        simGrid.appendChild(sb);
      }
      simSec.hidden = false;
    } else simSec.hidden = true;

    const doDownload = () => downloadFile(mainUrl, it.file_main_name);
    const doFav = () => toggleFavorite(it, null, null);
    const doShare = async () => {
      const shareUrl = `${location.origin}${location.pathname.replace(/admin\.html$/, "")}?c=${it._src}&w=${encodeURIComponent(it.file_name)}`;
      try {
        if (navigator.share) await navigator.share({ title: it.file_name, url: shareUrl });
        else { await navigator.clipboard.writeText(shareUrl); showToast("Share link copied!"); }
      } catch {
        try { await navigator.clipboard.writeText(shareUrl); showToast("Share link copied!"); } catch {}
      }
    };
    $("downloadBtn").onclick = doDownload;
    const sheetDl = $("sheetDownloadBtn");
    if (sheetDl) sheetDl.onclick = doDownload;
    $("modalFavBtn").onclick = doFav;
    const topFavBtn = $("modalTopFavBtn");
    if (topFavBtn) topFavBtn.onclick = doFav;
    $("shareBtn").onclick = doShare;
    const sheetSh = $("sheetShareBtn");
    if (sheetSh) sheetSh.onclick = doShare;

    const url = new URL(location.href);
    url.searchParams.set("c", it._src);
    url.searchParams.set("w", it.file_name);
    if (!viewerHistoryPushed) {
      history.pushState({ mywallsOverlay: "viewer" }, "", url);
      viewerHistoryPushed = true;
    } else {
      history.replaceState({ mywallsOverlay: "viewer" }, "", url);
    }

    if (!keepScroll && viewerScroll) viewerScroll.scrollTop = 0;
    modalBackdrop.classList.remove("chrome-hidden", "in-details");
    modalBackdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    if (!keepScroll) enterTrueFullscreen();
  }

  function closeModalUI() {
    exitTrueFullscreen();
    resetZoom();
    clearSwipeGhosts();
    slideBusy = false;
    modalImg.style.transition = "";
    modalImg.style.transform = "";
    if (activeHiRes) { activeHiRes.onload = null; activeHiRes = null; }
    modalBackdrop.classList.remove("open", "chrome-hidden", "in-details");
    document.body.style.overflow = "";
    activeModalIdx = -1;
  }

  function closeModal() {
    if (viewerHistoryPushed) {
      viewerHistoryPushed = false;
      history.back();
      return;
    }
    closeModalUI();
    const url = new URL(location.href);
    url.searchParams.delete("w");
    if (currentMode === "all") url.searchParams.delete("c");
    else url.searchParams.set("c", currentMode);
    history.replaceState(null, "", url);
  }

  async function downloadFile(url, filename) {
    showToast("Downloading wallpaper…");
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("fetch failed");
      const blob = await resp.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      window.open(url, "_blank", "noopener");
    }
  }

  // Autocomplete
  function renderSuggestions() {
    ensureSuggestTerms();
    const q = searchInput.value.trim().toLowerCase();
    if (q.length < 2) { suggestList.classList.remove("open"); suggestActive = -1; return; }
    const hits = suggestTerms.filter((t) => t.lower.includes(q) && t.lower !== q).slice(0, 7);
    if (!hits.length) { suggestList.classList.remove("open"); suggestActive = -1; return; }
    suggestList.innerHTML = "";
    hits.forEach((h, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `suggest-item${i === suggestActive ? " active" : ""}`;
      b.innerHTML = `<span>${h.term}</span><span>${h.count}</span>`;
      b.addEventListener("mousedown", (e) => {
        e.preventDefault();
        searchInput.value = h.term;
        suggestList.classList.remove("open");
        applyFilters();
      });
      suggestList.appendChild(b);
    });
    suggestList.classList.add("open");
  }

  // Settings modal & Theme switcher (with native Back gesture support)
  const closeSettingsUI = () => { settingsBackdrop.classList.remove("open"); document.body.style.overflow = ""; };
  const closeSettings = () => {
    if (settingsHistoryPushed) {
      settingsHistoryPushed = false;
      history.back();
      return;
    }
    closeSettingsUI();
  };
  $("settingsBtn").addEventListener("click", () => {
    if (settingsFavCount) settingsFavCount.textContent = String(favorites.size);
    if (!settingsHistoryPushed) {
      history.pushState({ mywallsOverlay: "settings" }, "", location.href);
      settingsHistoryPushed = true;
    }
    settingsBackdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  });
  $("closeSettings").addEventListener("click", closeSettings);
  settingsBackdrop.addEventListener("click", (e) => { if (e.target === settingsBackdrop) closeSettings(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && settingsBackdrop.classList.contains("open")) closeSettings(); });

  // Intercept Android/browser Back gesture to close active overlay instead of exiting app
  window.addEventListener("popstate", () => {
    if (settingsBackdrop.classList.contains("open")) {
      settingsHistoryPushed = false;
      closeSettingsUI();
      return;
    }
    const uploadBackdrop = $("uploadBackdrop");
    if (uploadBackdrop && uploadBackdrop.classList.contains("open")) {
      uploadBackdrop.classList.remove("open");
      document.body.style.overflow = "";
      return;
    }
    if (modalBackdrop.classList.contains("open")) {
      viewerHistoryPushed = false;
      closeModalUI();
    }
  });
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
    let saved = "dark";
    try { saved = localStorage.getItem(THEME_KEY) || "dark"; } catch {}
    if (saved === "system") applyTheme("system");
  });

  // Favorites Backup / Restore
  $("exportFavsBtn").addEventListener("click", () => {
    if (!favorites.size) { showToast("No favorites to back up yet"); return; }
    const blob = new Blob([JSON.stringify([...favorites], null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "mywalls-favorites.json";
    document.body.appendChild(a); a.click(); a.remove();
    showToast(`Backed up ${favorites.size} favorites`);
  });

  $("importFavsInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const list = JSON.parse(await file.text());
      if (!Array.isArray(list)) throw new Error("Invalid format");
      let added = 0;
      for (const k of list) if (typeof k === "string" && !favorites.has(k)) { favorites.add(k); added++; }
      saveFavs();
      showToast(`Restored ${added} new favorites`);
      if (currentMode === "favorites") loadMode("favorites");
    } catch {
      showToast("Couldn't read that backup file");
    }
    e.target.value = "";
  });

  $("clearFavsBtn").addEventListener("click", () => {
    if (!favorites.size) return;
    if (confirm(`Remove all ${favorites.size} saved favorites from this device?`)) {
      favorites.clear(); saveFavs();
      if (currentMode === "favorites") { activeItems = []; renderCategoryChips(); applyFilters(); }
      showToast("Cleared favorites");
    }
  });

  // Wire navigation (desktop tabs + mobile scope pill + floating split bottom dock)
  const switchMode = (m) => {
    if (currentMode !== m) {
      window.scrollTo({ top: 0 });
      loadMode(m);
    } else if (window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  for (const id of ["tabAll", "tabMobile", "tabPc", "tabFav", "tabRecent"]) {
    const el = $(id);
    if (el) el.addEventListener("click", () => switchMode(el.dataset.mode));
  }
  document.querySelectorAll(".mode-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchMode(btn.dataset.scope));
  });
  document.querySelectorAll(".bnav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.mode;
      switchMode(m === "all" ? (["mobile", "pc"].includes(currentMode) ? "all" : lastScope) : m);
    });
  });

  // Hero click + touch swipe carousel
  if (heroCard) {
    let hStartX = 0;
    let hStartY = 0;
    let hSwiped = false;
    heroCard.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      hStartX = e.touches[0].clientX;
      hStartY = e.touches[0].clientY;
      hSwiped = false;
    }, { passive: true });
    heroCard.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - hStartX;
      const dy = e.changedTouches[0].clientY - hStartY;
      if (heroItems.length > 1 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        hSwiped = true;
        showHeroSlide(heroSlideIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        startHeroTimer();
      }
    }, { passive: true });
    heroCard.addEventListener("click", (e) => {
      if (hSwiped || e.target.closest(".hero-dot")) { hSwiped = false; return; }
      if (!heroItem) return;
      const idx = filtered.findIndex((it) => itemKey(it) === itemKey(heroItem));
      if (idx >= 0) openModal(idx);
    });
  }
  if (dockSearchBtn && searchDrawer) {
    dockSearchBtn.addEventListener("click", () => {
      setSearchDrawerOpen(!searchDrawer.classList.contains("open"));
    });
  }
  const collapseDetailsBtn = $("collapseDetailsBtn");
  const collapseSheetHandle = $("collapseSheetHandle");
  const collapseSheet = () => { if (viewerScroll) viewerScroll.scrollTo({ top: 0, behavior: "smooth" }); };
  if (collapseDetailsBtn) collapseDetailsBtn.addEventListener("click", collapseSheet);
  if (collapseSheetHandle) collapseSheetHandle.addEventListener("click", collapseSheet);
  if (quickResetBtn) quickResetBtn.addEventListener("click", resetAllFilters);

  let searchTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    renderSuggestions();
    searchTimer = setTimeout(applyFilters, 150);
  });
  searchInput.addEventListener("blur", () => setTimeout(() => suggestList.classList.remove("open"), 150));
  clearSearch.addEventListener("click", () => { searchInput.value = ""; suggestList.classList.remove("open"); applyFilters(); searchInput.focus(); });

  if (searchToggleBtn && searchDrawer) {
    searchToggleBtn.addEventListener("click", () => {
      setSearchDrawerOpen(!searchDrawer.classList.contains("open"));
    });
  }

  for (const el of [aspectFilter, moodFilter, styleFilter]) el.addEventListener("change", applyFilters);
  sortSelect.addEventListener("change", () => {
    if (sortSelect.value === "random") shuffleSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
    applyFilters();
  });

  $("surpriseBtn").addEventListener("click", () => { if (filtered.length) openModal(Math.floor(Math.random() * filtered.length)); });

  async function copySourceLink(target) {
    const link = `${baseRaw(target)}/index.json`;
    const label = target === "pc" ? "PC" : "Mobile";
    try { await navigator.clipboard.writeText(link); showToast(`Copied ${label} feed link!`); }
    catch { prompt(`Copy ${label} feed URL:`, link); }
  }
  const copyMobBtn = $("copyMobileLinkBtn");
  const copyPcBtn = $("copyPcLinkBtn");
  if (copyMobBtn) copyMobBtn.addEventListener("click", () => copySourceLink("mobile"));
  if (copyPcBtn) copyPcBtn.addEventListener("click", () => copySourceLink("pc"));

  // Fullscreen Viewer controls
  $("closeModal").addEventListener("click", closeModal);

  const scrollToDetails = () => {
    if (!viewerScroll) return;
    const atDetails = viewerScroll.scrollTop > 120;
    viewerScroll.scrollTo({ top: atDetails ? 0 : window.innerHeight * 0.78, behavior: "smooth" });
  };
  $("detailsBtn").addEventListener("click", scrollToDetails);
  $("swipeCue").addEventListener("click", scrollToDetails);

  if (viewerScroll) {
    let vsTick = false;
    const modalMediaEl = $("modalMedia");
    viewerScroll.addEventListener("scroll", () => {
      if (vsTick) return;
      vsTick = true;
      requestAnimationFrame(() => {
        const y = viewerScroll.scrollTop;
        modalBackdrop.classList.toggle("in-details", y > 80);
        if (modalMediaEl) {
          const py = Math.min(y * 0.24, 180);
          modalImg.style.setProperty("--parallax-y", `${py}px`);
          if (!zoomPan.zoomed && !touchDraggingX) {
            modalImg.style.transform = y > 0 ? `translate3d(0, ${-py}px, 0)` : "";
          }
        }
        vsTick = false;
      });
    }, { passive: true });
  }

  // Single tap on wallpaper toggles chrome; double-tap toggles zoom at tap point
  let tapTimer = null;
  let lastTapAt = 0;
  function toggleZoom(clientX, clientY) {
    if (zoomPan.zoomed) {
      zoomPan.scale = 1;
      zoomPan.x = 0;
      zoomPan.y = 0;
      applyZoomTransform(true);
      return;
    }
    const targetScale = 2.5;
    if (typeof clientX === "number" && typeof clientY === "number") {
      const rect = modalImg.getBoundingClientRect();
      const ox = clientX - (rect.left + rect.width / 2);
      const oy = clientY - (rect.top + rect.height / 2);
      zoomPan.x = -ox * (targetScale - 1);
      zoomPan.y = -oy * (targetScale - 1);
    } else {
      zoomPan.x = 0;
      zoomPan.y = 0;
    }
    zoomPan.scale = targetScale;
    applyZoomTransform(true);
  }
  modalImg.addEventListener("click", (e) => {
    if (zoomPan.dragging || zoomPan.pinching) return;
    const now = Date.now();
    if (now - lastTapAt < 260) {
      clearTimeout(tapTimer);
      lastTapAt = 0;
      toggleZoom(e.clientX, e.clientY);
      return;
    }
    lastTapAt = now;
    tapTimer = setTimeout(() => {
      if (viewerScroll && viewerScroll.scrollTop > 80) {
        viewerScroll.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        modalBackdrop.classList.toggle("chrome-hidden");
      }
    }, 240);
  });
  // Desktop mouse drag-to-pan while zoomed (touch panning handled in touch listeners below)
  modalImg.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || !zoomPan.zoomed) return;
    zoomPan.sx = e.clientX - zoomPan.x;
    zoomPan.sy = e.clientY - zoomPan.y;
    zoomPan.dragging = false;
    const onMove = (ev) => {
      zoomPan.dragging = true;
      const c = clampZoomPan(ev.clientX - zoomPan.sx, ev.clientY - zoomPan.sy, zoomPan.scale);
      zoomPan.x = c.x;
      zoomPan.y = c.y;
      modalImg.style.transition = "none";
      modalImg.style.transform = `translate3d(${zoomPan.x}px, ${zoomPan.y}px, 0) scale(${zoomPan.scale})`;
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      setTimeout(() => { zoomPan.dragging = false; }, 0);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  });

  // Trackpad pinch-to-zoom on desktop (ctrl + wheel)
  const mediaEl = $("modalMedia");
  mediaEl.addEventListener("wheel", (e) => {
    if (!e.ctrlKey || !modalBackdrop.classList.contains("open")) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const next = Math.max(1, Math.min(MAX_ZOOM, zoomPan.scale * factor));
    const ratio = next / zoomPan.scale;
    const rect = mediaEl.getBoundingClientRect();
    const ox = e.clientX - (rect.left + rect.width / 2);
    const oy = e.clientY - (rect.top + rect.height / 2);
    zoomPan.x = (zoomPan.x - ox) * ratio + ox;
    zoomPan.y = (zoomPan.y - oy) * ratio + oy;
    zoomPan.scale = next;
    applyZoomTransform(false);
  }, { passive: false });

  // Two-finger pinch zoom + 1-finger pan when zoomed + live horizontal swipe carousel
  let touchStartX = 0;
  let touchStartY = 0;
  let touchDraggingX = false;
  let panStartX = 0;
  let panStartY = 0;
  let panBaseX = 0;
  let panBaseY = 0;

  function touchDist(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  function ensureDragGhost(dir) {
    if (filtered.length <= 1 || !mediaEl) return null;
    if (dragGhost && dragGhostDir === dir) return dragGhost;
    if (dragGhost) { dragGhost.remove(); dragGhost = null; }
    const nb = filtered[(activeModalIdx + dir + filtered.length) % filtered.length];
    if (!nb) return null;
    const g = document.createElement("img");
    g.className = "swipe-ghost dragging";
    g.alt = "";
    g.setAttribute("aria-hidden", "true");
    g.decoding = "sync";
    g.src = `${baseRaw(nb._src)}/cache/${encodeURIComponent(nb.file_cache_name)}`;
    mediaEl.insertBefore(g, modalImg.nextSibling);
    dragGhost = g;
    dragGhostDir = dir;
    return g;
  }

  mediaEl.addEventListener("touchstart", (e) => {
    if (slideBusy) return;
    if (e.touches.length === 2) {
      // Cancel any active horizontal swipe immediately when starting pinch
      if (touchDraggingX) {
        touchDraggingX = false;
        clearSwipeGhosts();
      }
      clearTimeout(tapTimer);
      zoomPan.pinching = true;
      zoomPan.startDist = Math.max(1, touchDist(e.touches[0], e.touches[1]));
      zoomPan.startScale = zoomPan.scale;
      zoomPan.startMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      zoomPan.startMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      zoomPan.startX = zoomPan.x;
      zoomPan.startY = zoomPan.y;
      modalImg.style.transition = "none";
      return;
    }
    if (e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchDraggingX = false;
      if (zoomPan.zoomed) {
        panStartX = touchStartX;
        panStartY = touchStartY;
        panBaseX = zoomPan.x;
        panBaseY = zoomPan.y;
        zoomPan.dragging = false;
      }
    }
  }, { passive: true });

  mediaEl.addEventListener("touchmove", (e) => {
    if (slideBusy) return;
    if (zoomPan.pinching && e.touches.length === 2) {
      e.preventDefault();
      const dist = touchDist(e.touches[0], e.touches[1]);
      const rawScale = zoomPan.startScale * (dist / zoomPan.startDist);
      const nextScale = Math.max(1, Math.min(MAX_ZOOM, rawScale));
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const rect = mediaEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const ratio = nextScale / zoomPan.startScale;
      zoomPan.x = (zoomPan.startX - (zoomPan.startMidX - cx)) * ratio + (midX - cx);
      zoomPan.y = (zoomPan.startY - (zoomPan.startMidY - cy)) * ratio + (midY - cy);
      zoomPan.scale = nextScale;
      applyZoomTransform(false);
      return;
    }
    if (zoomPan.zoomed && e.touches.length === 1) {
      e.preventDefault();
      zoomPan.dragging = true;
      const dx = e.touches[0].clientX - panStartX;
      const dy = e.touches[0].clientY - panStartY;
      const c = clampZoomPan(panBaseX + dx, panBaseY + dy, zoomPan.scale);
      zoomPan.x = c.x;
      zoomPan.y = c.y;
      modalImg.style.transition = "none";
      modalImg.style.transform = `translate3d(${zoomPan.x}px, ${zoomPan.y}px, 0) scale(${zoomPan.scale})`;
      return;
    }
    if (e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (!touchDraggingX && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      touchDraggingX = true;
      modalImg.classList.add("dragging");
      modalImg.style.transition = "none";
    }
    if (touchDraggingX) {
      const width = mediaEl.clientWidth || window.innerWidth;
      const travel = width + SWIPE_GAP;
      const dir = dx < 0 ? 1 : -1;
      modalImg.style.transform = `translate3d(${dx}px, 0, 0)`;
      const g = ensureDragGhost(dir);
      if (g) g.style.transform = `translate3d(${dx + dir * travel}px, 0, 0)`;
    }
  }, { passive: false });

  mediaEl.addEventListener("touchend", (e) => {
    if (zoomPan.pinching) {
      if (e.touches.length < 2) {
        zoomPan.pinching = false;
        if (zoomPan.scale < 1.06) {
          zoomPan.scale = 1;
          zoomPan.x = 0;
          zoomPan.y = 0;
          applyZoomTransform(true);
        } else {
          applyZoomTransform(true);
          if (e.touches.length === 1) {
            panStartX = e.touches[0].clientX;
            panStartY = e.touches[0].clientY;
            panBaseX = zoomPan.x;
            panBaseY = zoomPan.y;
          }
        }
      }
      return;
    }
    if (zoomPan.zoomed) {
      setTimeout(() => { zoomPan.dragging = false; }, 0);
      return;
    }
    if (slideBusy) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (touchDraggingX && Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.05 && filtered.length > 1) {
      touchDraggingX = false;
      stepModal(dx < 0 ? 1 : -1, dx);
    } else if (touchDraggingX) {
      const width = mediaEl.clientWidth || window.innerWidth;
      const travel = width + SWIPE_GAP;
      const g = dragGhost;
      const gDir = dragGhostDir;
      modalImg.classList.remove("dragging");
      modalImg.style.transition = SWIPE_EASE;
      modalImg.style.transform = "translate3d(0, 0, 0)";
      if (g) {
        g.classList.remove("dragging");
        g.style.transition = SWIPE_EASE;
        g.style.transform = `translate3d(${gDir * travel}px, 0, 0)`;
        setTimeout(() => { g.remove(); }, 390);
        dragGhost = null;
        dragGhostDir = 0;
      }
      setTimeout(() => { if (!touchDraggingX && !slideBusy) modalImg.style.transition = ""; }, 390);
      touchDraggingX = false;
    }
  }, { passive: true });
  mediaEl.addEventListener("touchcancel", () => {
    if (zoomPan.pinching) {
      zoomPan.pinching = false;
      applyZoomTransform(true);
      return;
    }
    if (!touchDraggingX) return;
    modalImg.classList.remove("dragging");
    modalImg.style.transition = SWIPE_EASE;
    modalImg.style.transform = "translate3d(0, 0, 0)";
    clearSwipeGhosts();
    touchDraggingX = false;
  }, { passive: true });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (modalBackdrop.classList.contains("open")) {
      if (e.key === "Escape") closeModal();
      else if (e.key === "ArrowLeft") stepModal(-1);
      else if (e.key === "ArrowRight") stepModal(1);
      else if (e.key.toLowerCase() === "f") toggleFavorite(filtered[activeModalIdx], null, null);
      else if (e.key.toLowerCase() === "i") scrollToDetails();
      else if (e.key.toLowerCase() === "d") {
        const it = filtered[activeModalIdx];
        downloadFile(`${baseRaw(it._src)}/main/${encodeURIComponent(it.file_main_name)}`, it.file_main_name);
      } else if (e.key.toLowerCase() === "z") toggleZoom();
    } else if (e.key === "/" && document.activeElement !== searchInput) {
      e.preventDefault();
      setSearchDrawerOpen(true);
    } else if (e.key === "Escape" && searchDrawer && searchDrawer.classList.contains("open") && !settingsBackdrop.classList.contains("open")) {
      setSearchDrawerOpen(false);
    }
  });

  const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) renderMore(); }, { rootMargin: "750px" });
  io.observe(sentinel);
  let scrollTick = false;
  window.addEventListener("scroll", () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => {
      toTopBtn.classList.toggle("show", window.scrollY > 500);
      syncHeaderSolid();
      scrollTick = false;
    });
  }, { passive: true });
  toTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  // PWA Install + Service Worker
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstallPrompt = e; $("installBtn").hidden = false; });
  $("installBtn").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null; $("installBtn").hidden = true;
  });
  if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));

  saveFavs();
  renderThemeGrid();
  try { applyTheme(localStorage.getItem(THEME_KEY) || "dark"); } catch { applyTheme("dark"); }
  renderColorDots();
  loadMode(currentMode);
})();
