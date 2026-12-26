(() => {
  const SOURCES = {
    mobile: { label: "Mobile", repo: "Hurican9ja/WallwidgyCustom", branch: "main", cdn: "https://mywalls-thumbs-mobile.pages.dev" },
    pc: { label: "PC", repo: "Hurican9ja/WallwidgyCustomPC", branch: "main", cdn: "https://mywalls-thumbs-pc.pages.dev" },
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
    black: "#0f172a", charcoal: "#374151", gray: "#6b7280", grey: "#6b7280", silver: "#cbd5e1", white: "#f8fafc", cream: "#fef3c7",
    blonde: "#f5d78e", dark: "#111827", "dark-blue": "#1e3a8a", indigo: "#6366f1",
    neon: "#39ff14", "neon-green": "#22c55e", "neon-pink": "#f43f8e", rainbow: "#ec4899",
    sky: "#38bdf8", "sky-blue": "#38bdf8", slate: "#64748b", stone: "#a8a29e", turquoise: "#2dd4bf",
  };

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
  }

  const PAGE_SIZE = 60;
  const FAV_KEY = "wallwidgy_custom_favs_v1";
  const RECENT_KEY = "wallwidgy_custom_recent_v1";
  const RECENT_SEARCHES_KEY = "mywalls_recent_searches_v1";
  const AI_FILTER_KEY = "mywalls_ai_filter_v1";
  const GRID_DENSITY_KEY = "mywalls_grid_density_v1";
  const CUSTOM_FONT_KEY = "mywalls_font_v1";
  const SYS_DARK_KEY = "mywalls_sys_dark_v1";
  const SYS_LIGHT_KEY = "mywalls_sys_light_v1";
  const POPULAR_SEARCHES = ["amoled", "minimal", "anime", "cyberpunk", "cozy", "nature", "cars", "dark"];
  const MAX_RECENT = 30;
  const MAX_RECENT_SEARCHES = 5;

  const params = new URLSearchParams(location.search);
  const paramC = params.get("c");
  const paramW = params.get("w");
  let pendingRandomOpen = paramC === "random";
  let currentMode = ["all", "mobile", "pc", "favorites", "recent"].includes(paramC) ? paramC : "all";
  let initialFilterParams = {
    q: params.get("q") || "",
    cat: params.get("cat") || "ALL",
    colors: (params.get("color") || "").split(",").map((c) => c.trim().toLowerCase()).filter(Boolean),
    mood: params.get("mood") || "ALL",
    style: params.get("style") || "ALL",
    aspect: params.get("aspect") || "ALL",
  };
  let hasInitialFilterParams = Boolean(
    initialFilterParams.q ||
    (initialFilterParams.cat && initialFilterParams.cat !== "ALL") ||
    initialFilterParams.colors.length ||
    (initialFilterParams.mood && initialFilterParams.mood !== "ALL") ||
    (initialFilterParams.style && initialFilterParams.style !== "ALL") ||
    (initialFilterParams.aspect && initialFilterParams.aspect !== "ALL")
  );
  let moreLikeItem = null;
  let moreLikeList = null;
  let scrollBeforeMoreLike = null;
  let pendingSimilarKey = params.get("similar") || "";
  const tabScrollY = {};
  let pendingRestoreScroll = null;

  const loadedSources = {};
  let activeItems = [];
  let filtered = [];
  let renderedCount = 0;
  let activeCategory = "ALL";
  let activeColors = new Set();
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
  let recentSearches = [];
  try { const s = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); if (Array.isArray(s)) favorites = new Set(s); } catch {}
  try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); if (Array.isArray(r)) recentKeys = r.slice(0, MAX_RECENT); } catch {}
  try { const rs = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || "[]"); if (Array.isArray(rs)) recentSearches = rs.filter((x) => typeof x === "string").slice(0, MAX_RECENT_SEARCHES); } catch {}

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
  const deskSearchInput = $("deskSearchInput");
  const deskSearchClear = $("deskSearchClear");
  const deskFilterBtn = $("deskFilterBtn");
  const deskFilterDot = $("deskFilterDot");
  const deskSortSelect = $("deskSortSelect");
  const deskAspectSelect = $("deskAspectSelect");
  const deskAiBtn = $("deskAiBtn");
  const deskAiLabel = $("deskAiLabel");
  let aiFilterMode = "all";
  try {
    const savedAi = localStorage.getItem(AI_FILTER_KEY);
    if (savedAi === "gen" || savedAi === "sus") aiFilterMode = savedAi;
  } catch {}
  const dockSearchBtn = $("dockSearchBtn");
  const dockFilterDot = $("dockFilterDot");
  const categoryChips = $("categoryChips");
  const colorRow = $("colorRow");
  const resultsCount = $("resultsCount");
  const metaBar = $("metaBar");
  const reshuffleBtn = $("reshuffleBtn");
  const copyFilterLinkBtn = $("copyFilterLinkBtn");
  const quickResetBtn = $("quickResetBtn");
  const recentSearchesEl = $("recentSearches");
  const popularSearchesEl = $("popularSearches");
  const systemPairRow = $("systemPairRow");
  const sysDarkSelect = $("sysDarkSelect");
  const sysLightSelect = $("sysLightSelect");
  const heroCard = $("heroCard");
  const bentoShowcase = $("bentoShowcase");
  const bentoGrid = $("bentoGrid");
  const bentoShuffleBtn = $("bentoShuffleBtn");
  const feedEyebrow = $("feedEyebrow");
  let bentoSeed = 0;
  const heroTrack = $("heroTrack");
  const heroImg = $("heroImg");
  const heroDots = $("heroDots");
  const heroCatPill = $("heroCatPill");
  const modalBackdrop = $("modalBackdrop");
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
  const baseCdn = (src) => SOURCES[src].cdn || baseRaw(src);
  const thumbUrl = (it) => `${baseCdn(it._src)}/cache/${encodeURIComponent(it.file_cache_name)}`;
  const thumbFallbackUrl = (it) => `${baseRaw(it._src)}/cache/${encodeURIComponent(it.file_cache_name)}`;
  const itemKey = (it) => `${it._src}:${it.file_name}`;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove("show"), 2000);
  }
  window.wallwidgyToast = showToast;

  function triggerNumTick(el) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove("num-tick");
    void el.offsetWidth;
    el.classList.add("num-tick");
  }
  function saveFavs() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch {}
    const nextCount = String(favorites.size);
    if (favBadge) {
      const changed = favBadge.textContent !== nextCount;
      favBadge.textContent = nextCount;
      if (changed) triggerNumTick(favBadge);
    }
    if (bnavFavBadge) {
      const changed = bnavFavBadge.textContent !== nextCount;
      bnavFavBadge.textContent = nextCount;
      bnavFavBadge.hidden = favorites.size === 0;
      if (changed && !bnavFavBadge.hidden) triggerNumTick(bnavFavBadge);
    }
    if (settingsFavCount) settingsFavCount.textContent = nextCount;
  }

  const THEME_VARS_KEY = "mywalls_theme_vars_v1";
  const DYN_VIEWER_KEY = "mywalls_dynamic_viewer_v1";
  const GLASS_QUALITY_KEY = "mywalls_glass_quality_v1";
  let glassBlurEnabled = true;
  try {
    if (localStorage.getItem(GLASS_QUALITY_KEY) === "light") glassBlurEnabled = false;
  } catch {}
  let dynamicViewerEnabled = true;
  try {
    const dv = localStorage.getItem(DYN_VIEWER_KEY);
    if (dv === "0" || dv === "false") dynamicViewerEnabled = false;
  } catch {}
  const NEUTRAL_SEED_NAMES = new Set(["black", "charcoal", "white", "gray", "grey", "silver", "cream", "dark", "stone", "slate", "tan", "beige"]);
  const VIEWER_DYN_PROPS = [
    "--v-surf-low", "--v-surf-card", "--v-surf", "--v-surf-high", "--v-surf-highest",
    "--v-prim-cont", "--v-on-prim-cont", "--v-tert-cont", "--v-on-tert-cont",
    "--v-accent", "--v-on-accent", "--v-accent-fg",
    "--v-text", "--v-muted", "--v-dim", "--v-outline",
    "--v-glass-low", "--v-glass-card", "--v-glass-tile", "--v-glass-high",
    "--v-glass-prim", "--v-glass-actions", "--v-glass-border",
  ];
  function pickWallpaperSeed(it) {
    const d = (it && it.data) || {};
    const cols = [...(d.primary_colors || []), ...(d.secondary_colors || [])]
      .map((c) => String(c || "").toLowerCase().trim())
      .filter(Boolean);
    const vivid = cols.find((c) => !NEUTRAL_SEED_NAMES.has(c) && COLOR_HEX[c]);
    if (vivid) return COLOR_HEX[vivid];
    const any = cols.find((c) => COLOR_HEX[c]);
    if (any) return mixHex(COLOR_HEX[any], "#64748b", 0.45);
    return "#74a8ff";
  }
  function clearViewerDynamicTheme() {
    modalBackdrop.classList.remove("has-dyn-color");
    for (const p of VIEWER_DYN_PROPS) modalBackdrop.style.removeProperty(p);
  }
  function applyViewerDynamicTheme(it) {
    if (!dynamicViewerEnabled || !it) {
      clearViewerDynamicTheme();
      return;
    }
    const seed = pickWallpaperSeed(it);
    const surfLow = mixHex("#101218", seed, 0.14);
    const surf = mixHex("#171a23", seed, 0.19);
    const surfCard = rgba(mixHex("#13161f", seed, 0.18), 0.94);
    const surfHigh = mixHex("#222634", seed, 0.22);
    const surfHighest = mixHex("#2b3040", seed, 0.25);
    const primCont = mixHex("#181c28", seed, 0.34);
    const onPrimCont = ensureAA(mixHex(seed, "#ffffff", 0.78), [primCont], "#ffffff");
    const accent = ensureAA(mixHex(seed, "#ffffff", 0.40), [surfLow, surf, "#000000"], "#ffffff");
    const onAccent = contrastRatio("#0b0d12", accent) >= contrastRatio("#ffffff", accent) ? "#0b0d12" : "#ffffff";
    const accentFg = ensureAA(mixHex(seed, "#ffffff", 0.54), [surfLow, surf], "#ffffff");
    const muted = ensureAA(mixHex("#a9b0c0", seed, 0.14), [surfLow, surf], "#f3f4f8");
    const dim = ensureAA(mixHex("#a2a9b9", seed, 0.14), [surfLow, surf], "#f3f4f8");
    const vars = {
      "--v-surf-low": surfLow,
      "--v-surf-card": surfCard,
      "--v-surf": surf,
      "--v-surf-high": surfHigh,
      "--v-surf-highest": surfHighest,
      "--v-prim-cont": primCont,
      "--v-on-prim-cont": onPrimCont,
      "--v-tert-cont": "#4a2335",
      "--v-on-tert-cont": "#ffd8e4",
      "--v-accent": accent,
      "--v-on-accent": onAccent,
      "--v-accent-fg": accentFg,
      "--v-text": "#f3f4f8",
      "--v-muted": muted,
      "--v-dim": dim,
      "--v-outline": rgba(mixHex("#ffffff", seed, 0.28), 0.12),
      "--v-glass-low": rgba(surfLow, 0.38),
      "--v-glass-card": rgba(mixHex("#13161f", seed, 0.18), 0.36),
      "--v-glass-tile": rgba(surf, 0.34),
      "--v-glass-high": rgba(surfHigh, 0.42),
      "--v-glass-prim": rgba(primCont, 0.48),
      "--v-glass-actions": rgba(surfLow, 0.46),
      "--v-glass-border": rgba(mixHex("#ffffff", seed, 0.28), 0.24),
    };
    for (const [k, v] of Object.entries(vars)) modalBackdrop.style.setProperty(k, v);
    modalBackdrop.classList.add("has-dyn-color");
  }
  // [id, label, category, scheme, themeColor, bg, surface, border, text, muted, accent, onAccent]
  // Includes all 30 WCAG AA PWA themes (Kanagawa & Nordic muted bumped slightly to pass 4.5:1 on surface) + core & popular extras.
  const THEME_DEFS = [
    ["dark", "Midnight", "muted", "dark", "#0c0e13", "#0c0e13", "#161922", "#262b38", "#f4f5f7", "#9da4b2", "#74a8ff", "#0c0e13"],
    ["light", "Paper", "light", "light", "#e9edf4", "#f3f5f9", "#ffffff", "#d5dbe6", "#111827", "#525d70", "#1d64e8", "#ffffff"],
    ["papercolor", "PaperColor", "light", "light", "#e4e4e4", "#eeeeee", "#ffffff", "#c8c8c8", "#444444", "#5f5f5f", "#005f87", "#ffffff"],
    ["catppuccin-latte", "Catppuccin Latte", "light", "light", "#e6e9ef", "#eff1f5", "#ffffff", "#ccd0da", "#4c4f69", "#5c5f77", "#8839ef", "#ffffff"],
    ["gruvbox", "Gruvbox", "classic", "dark", "#1d2021", "#282828", "#3c3836", "#504945", "#ebdbb2", "#bdae93", "#fe8019", "#1d2021"],
    ["everforest", "Everforest", "muted", "dark", "#232a2e", "#2d353b", "#343f44", "#475258", "#d3c6aa", "#a7b3a9", "#a7c080", "#232a2e"],
    ["kanagawa", "Kanagawa", "muted", "dark", "#16161d", "#1f1f28", "#2a2a37", "#363646", "#dcd7ba", "#9e95b5", "#7e9cd8", "#16161d"],
    ["rose-pine", "Rosé Pine", "muted", "dark", "#191724", "#191724", "#1f1d2e", "#403d52", "#e0def4", "#908caa", "#c4a7e7", "#191724"],
    ["melange", "Melange", "muted", "dark", "#211e1b", "#292522", "#34302c", "#4d453e", "#ece1d7", "#c1a78e", "#ebc06d", "#211e1b"],
    ["bamboo", "Bamboo", "muted", "dark", "#1c1e1b", "#252623", "#2f312c", "#42463d", "#f1e9d2", "#9b9e93", "#8fb573", "#1c1e1b"],
    ["matcha", "Matcha", "muted", "dark", "#151b1c", "#1b2224", "#242d30", "#364246", "#f0f0f0", "#9ca8ab", "#2eb398", "#151b1c"],
    ["tokyo-night", "Tokyo Night", "classic", "dark", "#16161e", "#1a1b26", "#24283b", "#3b4261", "#c0caf5", "#9aa5ce", "#7aa2f7", "#16161e"],
    ["nightfox", "Nightfox", "muted", "dark", "#131a24", "#192330", "#212e3f", "#39506d", "#cdcecf", "#96a6b8", "#719cd6", "#131a24"],
    ["nordic", "Nordic", "muted", "dark", "#1e222a", "#242933", "#2e3440", "#3b4252", "#bbc3d4", "#96a3bb", "#81a1c1", "#1e222a"],
    ["iceberg", "Iceberg", "muted", "dark", "#0f1117", "#161821", "#1e2132", "#3e445e", "#d2d4de", "#9aa0b8", "#84a0c6", "#0f1117"],
    ["oceanic-next", "Oceanic Next", "classic", "dark", "#142128", "#1b2b34", "#263945", "#3d5360", "#d8dee9", "#9fb0bd", "#6699cc", "#142128"],
    ["oxocarbon", "Oxocarbon", "muted", "dark", "#161616", "#161616", "#262626", "#393939", "#f2f4f8", "#a8a8a8", "#78a9ff", "#161616"],
    ["moonfly", "Moonfly", "muted", "dark", "#080808", "#080808", "#161616", "#323437", "#bdbdbd", "#949494", "#80a0ff", "#080808"],
    ["poimandres", "Poimandres", "classic", "dark", "#1b1e28", "#1b1e28", "#252936", "#394053", "#e4f0fb", "#a6accd", "#5de4c7", "#1b1e28"],
    ["synthwave-84", "SynthWave '84", "vibrant", "dark", "#1f1b2c", "#262335", "#34294f", "#495495", "#f4f2f7", "#a79fc2", "#ff7edb", "#1f1b2c"],
    ["cobalt2", "Cobalt2", "vibrant", "dark", "#122738", "#193549", "#1f4662", "#355f7d", "#f0f4f8", "#9eb7cc", "#ffc600", "#122738"],
    ["shades-of-purple", "Shades of Purple", "vibrant", "dark", "#222244", "#2d2b55", "#3b3869", "#534f8a", "#e3dfff", "#b5b0df", "#fad000", "#222244"],
    ["palenight", "Palenight", "classic", "dark", "#1f2233", "#292d3e", "#32374d", "#444b66", "#d6dcef", "#9aa2c3", "#82aaff", "#1f2233"],
    ["cyberdream", "Cyberdream", "vibrant", "dark", "#16181a", "#16181a", "#1e2124", "#3c4048", "#f5f7f9", "#9ba1a8", "#5ea1ff", "#16181a"],
    ["eldritch", "Eldritch", "vibrant", "dark", "#171928", "#212337", "#2a2d46", "#3e4366", "#ebfafa", "#a2a8c9", "#37f499", "#171928"],
    ["one-dark", "One Dark", "classic", "dark", "#21252b", "#282c34", "#313640", "#444b57", "#d7dae0", "#9aa2b1", "#61afef", "#21252b"],
    ["solarized", "Solarized", "classic", "dark", "#00212b", "#002b36", "#073642", "#586e75", "#eee8d5", "#93a1a1", "#2aa198", "#00212b"],
    ["monokai", "Monokai", "classic", "dark", "#1e1f1c", "#272822", "#34352e", "#49483e", "#f8f8f2", "#a5a290", "#a6e22e", "#1e1f1c"],
    ["ayu", "Ayu", "muted", "dark", "#0b0e14", "#0b0e14", "#131721", "#2b3242", "#bfbdb6", "#8b919f", "#ffb454", "#0b0e14"],
    ["flexoki", "Flexoki", "muted", "dark", "#100f0f", "#100f0f", "#1c1b1a", "#343331", "#cecdc3", "#878580", "#3aa99f", "#100f0f"],
    ["vesper", "Vesper", "muted", "dark", "#101010", "#101010", "#1a1a1a", "#2e2e2e", "#f0f0f0", "#a0a0a0", "#ffc799", "#101010"],
    ["night-owl", "Night Owl", "classic", "dark", "#01111d", "#011627", "#0b253a", "#1d3b53", "#d6deeb", "#8ca0b5", "#82aaff", "#01111d"],
    ["aura", "Aura", "vibrant", "dark", "#121118", "#15141b", "#1f1d28", "#353244", "#edecee", "#9d99ab", "#a277ff", "#121118"],
    ["catppuccin-mocha", "Catppuccin", "classic", "dark", "#181825", "#1e1e2e", "#313244", "#45475a", "#cdd6f4", "#a6adc8", "#cba6f7", "#1e1e2e"],
    ["dracula", "Dracula", "classic", "dark", "#21222c", "#282a36", "#343746", "#4b4f66", "#f8f8f2", "#b5b9cf", "#bd93f9", "#21222c"],
    ["warli-earth", "Warli Earth", "heritage", "dark", "#171312", "#1e1917", "#29221f", "#3d322d", "#efe7de", "#baa99c", "#df9472", "#171312"],
    ["warli-night", "Warli Night", "heritage", "dark", "#11100f", "#171514", "#221f1d", "#36312e", "#f1ece5", "#ada49b", "#d9cab3", "#11100f"],
    ["madhubani-indigo", "Madhubani Indigo", "heritage", "dark", "#0f1626", "#141d31", "#1e2a45", "#314266", "#edf0f7", "#a6b3cc", "#8ab4f8", "#0f1626"],
    ["madhubani-lotus", "Madhubani Lotus", "heritage", "light", "#e6e0d4", "#f1ede5", "#ffffff", "#d5cdc0", "#241f1c", "#5b514a", "#9e3a5c", "#ffffff"],
    ["pattachitra", "Pattachitra", "heritage", "dark", "#131110", "#191614", "#24201d", "#3a332d", "#f0e8da", "#b4a796", "#dca954", "#131110"],
    ["jaipur-blue", "Jaipur Blue", "heritage", "light", "#dce6ee", "#e9f0f5", "#ffffff", "#c8d5e0", "#192836", "#4b5f70", "#1b6d7a", "#ffffff"],
    ["chanderi-silk", "Chanderi Silk", "heritage", "dark", "#141013", "#1b1519", "#261e24", "#3c2f38", "#efe9ec", "#b5a3ad", "#d9b37c", "#141013"],
    ["kalamkari", "Kalamkari", "heritage", "light", "#eae5db", "#f4f0e8", "#fdfbf7", "#d7cfc0", "#26221e", "#5e554c", "#944234", "#ffffff"],
    ["frosted-glass", "Frosted Glass", "muted", "dark", "#101012", "#101012", "#1b1b1e", "#36363c", "#f4f4f5", "#b0b0b8", "#e4e4e7", "#101012"],
  ];
  const THEME_MAP = new Map(THEME_DEFS.map((t) => [t[0], t]));
  let activeThemeCat = "all";

  function hexRgb(hex) {
    const h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbHex(r, g, b) {
    return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  }
  function mixHex(a, b, t) {
    const [ar, ag, ab] = hexRgb(a);
    const [br, bg, bb] = hexRgb(b);
    return rgbHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
  }
  function relLum(hex) {
    const [r, g, b] = hexRgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrastRatio(a, b) {
    const la = relLum(a), lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function ensureAA(fg, bgs, toward, target = 4.55) {
    let col = fg;
    for (let step = 0; step <= 14; step++) {
      if (bgs.every((bg) => contrastRatio(col, bg) >= target)) return col;
      col = mixHex(fg, toward, (step + 1) * 0.06);
    }
    return toward;
  }
  function rgba(hex, a) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  function deriveThemeVars(def) {
    const [, , , scheme, tc, bg, surf, bdr, txt, mut, acc, onAcc] = def;
    const isLight = scheme === "light";
    // M3E Tonal Surface Container Scale (solid opaque hierarchy, zero muddy blur)
    const surfLowest = isLight ? "#ffffff" : mixHex(tc, "#000000", 0.30);
    const surfLow = isLight ? mixHex(bg, surf, 0.45) : mixHex(bg, surf, 0.35);
    const surfCont = isLight ? mixHex(bg, surf, 0.72) : mixHex(bg, surf, 0.78);
    const surfHigh = isLight ? mixHex(bg, bdr, 0.28) : mixHex(surf, txt, 0.06);
    const surfHighest = isLight ? mixHex(bg, bdr, 0.50) : mixHex(surf, txt, 0.12);
    // M3E Expressive Container Roles with guaranteed WCAG AA foregrounds
    const primaryCont = isLight ? mixHex(surf, acc, 0.18) : mixHex(bg, acc, 0.28);
    const onPrimaryCont = ensureAA(isLight ? mixHex(acc, txt, 0.45) : mixHex(acc, "#ffffff", 0.72), [primaryCont], isLight ? "#0b0e14" : "#ffffff");
    const secondaryCont = isLight ? mixHex(bg, bdr, 0.38) : mixHex(surf, txt, 0.09);
    const onSecondaryCont = ensureAA(txt, [secondaryCont], isLight ? "#000000" : "#ffffff");
    const tertiaryCont = isLight ? "#ffd9e3" : "#4a2335";
    const onTertiaryCont = isLight ? "#3e001f" : "#ffd8e4";
    const invSurf = txt;
    const invOnSurf = ensureAA(bg, [invSurf], isLight ? "#ffffff" : "#000000");

    const softAlpha = isLight ? 0.14 : 0.17;
    const accSoftBg = mixHex(bg, acc, softAlpha);
    const accSoftSurf = mixHex(surf, acc, softAlpha);
    const textDim = ensureAA(mut, [bg, surf, surfCont, surfHigh], txt);
    const accentFg = ensureAA(acc, [bg, surf, surfCont, surfLow, accSoftBg, accSoftSurf], txt);

    return {
      "--bg": bg,
      "--surface": surfCont,
      "--surface-solid": surf,
      "--surface-hover": surfHighest,
      "--surface-subtle": surfHigh,
      "--border": bdr,
      "--border-hover": mixHex(bdr, acc, 0.45),
      "--text": txt,
      "--text-muted": mut,
      "--text-dim": textDim,
      "--accent": acc,
      "--accent-soft": primaryCont,
      "--accent-ink": onAcc,
      "--accent-fg": accentFg,
      "--md-surface-lowest": surfLowest,
      "--md-surface-low": surfLow,
      "--md-surface-container": surfCont,
      "--md-surface-high": surfHigh,
      "--md-surface-highest": surfHighest,
      "--md-primary-container": primaryCont,
      "--md-on-primary-container": onPrimaryCont,
      "--md-secondary-container": secondaryCont,
      "--md-on-secondary-container": onSecondaryCont,
      "--md-tertiary-container": tertiaryCont,
      "--md-on-tertiary-container": onTertiaryCont,
      "--md-outline-variant": rgba(txt, isLight ? 0.12 : 0.11),
      "--md-inverse-surface": invSurf,
      "--md-inverse-on-surface": invOnSurf,
      "--header-bg": rgba(surfLow, isLight ? 0.94 : 0.94),
      "--drawer-bg": surfLow,
      "--nav-bg": surfCont,
      "--modal-bg": surfLow,
      "--modal-backdrop": isLight ? "rgba(15, 23, 42, 0.42)" : "rgba(4, 6, 10, 0.68)",
      "--suggest-bg": surfHigh,
      "--toast-bg": invSurf,
      "--toast-ink": invOnSurf,
      "--input-bg": surfHigh,
      "--input-focus-bg": surfHighest,
      "--chip-bg": surfCont,
      "--chip-hover-bg": surfHighest,
      "--chip-active-bg": primaryCont,
      "--chip-active-ink": onPrimaryCont,
      "--btn-primary-bg": acc,
      "--btn-primary-hover": isLight ? mixHex(acc, "#000000", 0.08) : mixHex(acc, "#ffffff", 0.12),
      "--btn-primary-ink": onAcc,
      "--card-bg": surfLowest,
      "--card-shimmer": surfHigh,
      "--dot-ring": rgba(txt, isLight ? 0.25 : 0.24),
      "--dot-active": txt,
    };
  }

  function themeDotsHTML(bg, surf, acc) {
    return `<i style="background:${bg}"></i><i style="background:${surf}"></i><i style="background:${acc}"></i>`;
  }

  const mqLightScheme = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
  const mqDesktopPointer = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)") : null;
  const mqReducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  let lastAppliedMeta = "";
  let draftThemeId = null;
  let tpRaf = 0;
  let tpMediaReady = false;
  let tpFrameMode = window.innerWidth >= 860 ? "desktop" : "mobile";

  function getSavedThemeChoice() {
    try { return localStorage.getItem(THEME_KEY) || "dark"; } catch { return "dark"; }
  }
  function getEffectiveThemeId(choice) {
    if (choice === "system") {
      const { darkId, lightId } = getSysPair();
      return mqLightScheme && mqLightScheme.matches ? lightId : darkId;
    }
    return THEME_MAP.has(choice) ? choice : "dark";
  }
  function populateThemePreviewMedia() {
    if (tpMediaReady) return;
    const pool = [...(loadedSources.mobile || []), ...(loadedSources.pc || []), ...activeItems, ...filtered];
    if (!pool.length) return;
    const seen = new Set();
    const picks = [];
    for (const it of pool) {
      if (!it || !it.file_cache_name) continue;
      const k = itemKey(it);
      if (seen.has(k)) continue;
      seen.add(k);
      picks.push(it);
      if (picks.length >= 4) break;
    }
    if (!picks.length) return;
    picks.forEach((it, idx) => {
      const img = $(`tpImg${idx}`);
      if (!img) return;
      const primary = thumbUrl(it);
      const fallback = thumbFallbackUrl(it);
      img.hidden = false;
      const cardEl = img.parentElement;
      if (cardEl) cardEl.classList.remove("has-img");
      let triedFallback = false;
      img.onload = () => { if (cardEl) cardEl.classList.add("has-img"); };
      img.onerror = () => {
        if (!triedFallback && fallback !== primary) {
          triedFallback = true;
          img.src = fallback;
        } else {
          img.hidden = true;
          if (cardEl) cardEl.classList.remove("has-img");
        }
      };
      img.src = primary;
      if (img.complete && img.naturalWidth > 0 && cardEl) cardEl.classList.add("has-img");
    });
    tpMediaReady = true;
  }
  function setPreviewFrame(frame) {
    tpFrameMode = frame === "mobile" ? "mobile" : "desktop";
    const stage = $("themePreviewStage");
    if (stage) stage.dataset.previewFrame = tpFrameMode;
    document.querySelectorAll("[data-tp-frame]").forEach((b) => {
      const on = b.dataset.tpFrame === tpFrameMode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  function previewTheme(id) {
    const def = THEME_MAP.get(id) || THEME_MAP.get("dark");
    const [effId, label, , scheme, , bg, surf, , , , acc] = def;
    draftThemeId = effId;
    const savedChoice = getSavedThemeChoice();
    const savedEff = getEffectiveThemeId(savedChoice);
    const isDirty = effId !== savedChoice && !(savedChoice === "system" && effId === savedEff);

    if (tpRaf) cancelAnimationFrame(tpRaf);
    tpRaf = requestAnimationFrame(() => {
      tpRaf = 0;
      const stage = $("themePreviewStage");
      if (stage) {
        stage.dataset.previewTheme = effId;
        stage.dataset.previewScheme = scheme;
        const vars = deriveThemeVars(def);
        for (const [k, v] of Object.entries(vars)) stage.style.setProperty(k, v);
      }
      const tpName = $("tpThemeName");
      if (tpName) tpName.textContent = label;
      const tpSw = $("tpSwatches");
      if (tpSw) tpSw.innerHTML = themeDotsHTML(bg, surf, acc);
      const badge = $("tpSchemeBadge");
      if (badge) {
        badge.textContent = effId === "frosted-glass" ? "Live Blur" : (scheme === "light" ? "Light" : "Dark");
        badge.classList.toggle("is-blur", effId === "frosted-glass");
      }
      const blurNote = $("tpBlurNote");
      if (blurNote) blurNote.hidden = effId !== "frosted-glass";
      const status = $("tpStatus");
      if (status) status.textContent = isDirty ? `Previewing: ${label}` : `Current: ${label}`;
      const applyBtn = $("tpApplyBtn");
      if (applyBtn) {
        applyBtn.disabled = !isDirty;
        applyBtn.textContent = isDirty ? "Apply theme" : "Applied";
      }
      const cancelBtn = $("tpCancelBtn");
      if (cancelBtn) cancelBtn.textContent = isDirty ? "Cancel" : "Close";
    });

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      const on = btn.dataset.themeChoice === effId;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    });
  }
  function triggerThemeWipe(originEl, nextBg) {
    if (!originEl || prefersReducedMotion()) return;
    const rect = originEl.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    const endR = Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y)));
    const wipe = document.createElement("div");
    wipe.className = "theme-wipe-overlay";
    wipe.style.background = nextBg;
    wipe.style.setProperty("--wx", `${x}px`);
    wipe.style.setProperty("--wy", `${y}px`);
    wipe.style.setProperty("--wr", `${endR}px`);
    document.body.appendChild(wipe);
    setTimeout(() => wipe.remove(), 420);
  }
  function commitDraftTheme() {
    if (!draftThemeId) return;
    const saved = getSavedThemeChoice();
    if (draftThemeId === "frosted-glass" && saved !== "frosted-glass") {
      const ok = confirm(
        "Enable Frosted Glass theme?\n\n" +
        "This theme uses live frosted blur effects and can be heavier on performance and battery, especially on older or budget devices.\n\n" +
        "Switch to Frosted Glass anyway?"
      );
      if (!ok) return;
    }
    const def = THEME_MAP.get(draftThemeId);
    if (def) triggerThemeWipe($("tpApplyBtn"), def[5]);
    applyTheme(draftThemeId);
    previewTheme(draftThemeId);
    const label = (def || [])[1] || "Theme";
    showToast(`Applied ${label}`);
  }

  function renderThemeGrid() {
    const gridEl = $("themeGrid");
    if (!gridEl) return;
    const activeId = draftThemeId || getEffectiveThemeId(getSavedThemeChoice());
    const frag = document.createDocumentFragment();
    const list = activeThemeCat === "all"
      ? THEME_DEFS
      : THEME_DEFS.filter((t) => t[2] === activeThemeCat);
    for (const t of list) {
      const [id, label, , , , bg, surf, , , , acc] = t;
      const btn = document.createElement("button");
      btn.type = "button";
      const on = id === activeId;
      btn.className = `theme-card${on ? " active" : ""}`;
      btn.dataset.themeChoice = id;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(on));
      btn.innerHTML = `<span class="theme-dots" aria-hidden="true">${themeDotsHTML(bg, surf, acc)}</span><span class="theme-name">${label}</span>`;
      btn.addEventListener("click", () => previewTheme(id));
      btn.addEventListener("dblclick", () => { previewTheme(id); commitDraftTheme(); });
      frag.appendChild(btn);
    }
    gridEl.innerHTML = "";
    gridEl.appendChild(frag);
  }

  function getSysPair() {
    let darkId = "dark";
    let lightId = "light";
    try {
      const sd = localStorage.getItem(SYS_DARK_KEY);
      const sl = localStorage.getItem(SYS_LIGHT_KEY);
      if (sd && THEME_MAP.has(sd) && THEME_MAP.get(sd)[3] === "dark") darkId = sd;
      if (sl && THEME_MAP.has(sl) && THEME_MAP.get(sl)[3] === "light") lightId = sl;
    } catch {}
    return { darkId, lightId };
  }

  function renderSystemPairSelects() {
    if (!sysDarkSelect || !sysLightSelect) return;
    const { darkId, lightId } = getSysPair();
    sysDarkSelect.innerHTML = THEME_DEFS.filter((t) => t[3] === "dark")
      .map(([id, label]) => `<option value="${esc(id)}">${esc(label)}</option>`).join("");
    sysLightSelect.innerHTML = THEME_DEFS.filter((t) => t[3] === "light")
      .map(([id, label]) => `<option value="${esc(id)}">${esc(label)}</option>`).join("");
    sysDarkSelect.value = darkId;
    sysLightSelect.value = lightId;
  }

  function applyTheme(choice) {
    const valid = choice === "system" || THEME_MAP.has(choice) ? choice : "dark";
    try { localStorage.setItem(THEME_KEY, valid); } catch {}
    const { darkId, lightId } = getSysPair();
    const effective = valid === "system"
      ? (mqLightScheme && mqLightScheme.matches ? lightId : darkId)
      : valid;
    const def = THEME_MAP.get(effective) || THEME_MAP.get("dark");
    const [, label, , scheme, tc, bg, surf, , , , acc] = def;
    const vars = deriveThemeVars(def);
    const root = document.documentElement;
    root.dataset.theme = effective;
    root.dataset.scheme = scheme;
    root.style.colorScheme = scheme;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    try {
      localStorage.setItem(THEME_VARS_KEY, JSON.stringify({ theme: effective, scheme, meta: tc, vars }));
    } catch {}
    currentThemeMeta = tc;
    syncStatusBarMeta();

    if (systemPairRow) systemPairRow.hidden = valid !== "system";
    if (sysDarkSelect) sysDarkSelect.value = darkId;
    if (sysLightSelect) sysLightSelect.value = lightId;

    const lbl = $("currentThemeLabel");
    if (lbl) lbl.textContent = valid === "system" ? `System (${label})` : label;
    const sub = $("activeThemeSubtitle");
    if (sub) sub.textContent = valid === "system" ? `System (${label})` : label;
    const dots = $("currentThemeDots");
    if (dots) dots.innerHTML = themeDotsHTML(bg, surf, acc);
    const gqRow = $("glassQualityRow");
    if (gqRow) gqRow.hidden = effective !== "frosted-glass";
    document.documentElement.dataset.glassQuality = glassBlurEnabled ? "full" : "light";

    document.querySelectorAll("[data-quick-theme]").forEach((btn) => {
      const q = btn.dataset.quickTheme;
      const on = (q === "system" && valid === "system") || (q === scheme && valid !== "system");
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      const on = btn.dataset.themeChoice === (draftThemeId || effective);
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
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

  function getSearchText(item) {
    if (!item._q) item._q = buildSearchText(item);
    return item._q;
  }

  async function fetchIndexJson(src) {
    const raw = baseRaw(src);
    const cdn = baseCdn(src);
    if (cdn !== raw) {
      try {
        const edge = await fetch(`${cdn}/index-lite.json`);
        if (edge.ok) return await edge.json();
      } catch {}
    }
    try {
      const lite = await fetch(`${raw}/index-lite.json`);
      if (lite.ok) return await lite.json();
    } catch {}
    const full = await fetch(`${raw}/index.json`);
    if (!full.ok) throw new Error(`HTTP ${full.status}`);
    return await full.json();
  }

  async function ensureSource(src) {
    if (loadedSources[src]) return loadedSources[src];
    const json = await fetchIndexJson(src);
    loadedSources[src] = json.map((item) => {
      const d = item.data || {};
      return {
        ...item,
        _src: src,
        _q: "",
        _aspect: aspectBucket(item.width, item.height),
        _mood: String(d.mood || "").toLowerCase(),
        _style: String(d.art_style || "").toLowerCase(),
        _ts: item.timestamp ? (Date.parse(item.timestamp) || 0) : 0,
        _title: String(item.file_name || "").replace(/-/g, " "),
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
  let detailsHistoryPushed = false;
  let settingsHistoryPushed = false;
  let themesHistoryPushed = false;
  let searchHistoryPushed = false;
  let popClosingViewerAll = false;
  let popClosingSettingsAll = false;
  let nonHomeDepth = 0;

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
        .map(([m]) => `<option value="${esc(m)}">${esc(m)}</option>`).join("");
    styleFilter.innerHTML = `<option value="ALL">All styles</option>` +
      [...styles.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)
        .map(([s]) => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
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
  let currentThemeMeta = "#0c0e13";
  function syncStatusBarMeta() {
    if (!themeColorMeta) return;
    const isSolid = document.body.classList.contains("header-solid");
    const isMobile = window.innerWidth <= 760;
    const isViewerOpen = modalBackdrop && modalBackdrop.classList.contains("open");
    const nextMeta = (isViewerOpen || (isMobile && !isSolid)) ? "#000000" : currentThemeMeta;
    if (nextMeta === lastAppliedMeta) return;
    lastAppliedMeta = nextMeta;
    themeColorMeta.setAttribute("content", nextMeta);
  }

  function syncHeaderSolid() {
    const noHero = document.body.classList.contains("no-hero");
    const drawerOpen = searchDrawer && searchDrawer.classList.contains("open");
    document.body.classList.toggle("header-solid", noHero || drawerOpen || window.scrollY > 40);
    document.body.classList.toggle("is-scrolled", window.scrollY > 8);
    syncStatusBarMeta();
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
    grid.className = `grid ${isDesktopJustified() ? "is-justified" : "is-masonry"} mode-${currentMode}`;
  }
  let heroCardHeight = 0;
  const heroFooterEl = heroCard ? heroCard.querySelector(".hero-footer") : null;
  function refreshHeroHeight() {
    heroCardHeight = heroCard && !heroCard.hidden ? heroCard.offsetHeight : 0;
  }
  function resetHeroParallax() {
    if (heroTrack) heroTrack.style.transform = "";
    if (heroFooterEl) { heroFooterEl.style.transform = ""; heroFooterEl.style.opacity = ""; }
    if (heroCard) heroCard.style.opacity = "";
  }
  function updateHeroParallax() {
    if (prefersReducedMotion() || window.innerWidth > 760) { resetHeroParallax(); return; }
    const y = window.scrollY;
    if (y <= 1) { resetHeroParallax(); return; }
    if (!heroCard || heroCard.hidden) { resetHeroParallax(); return; }
    if (!heroCardHeight) refreshHeroHeight();
    const h = heroCardHeight || 300;
    if (y > h + 80) return;
    const p = Math.min(1, y / h);
    if (heroTrack) heroTrack.style.transform = `translate3d(0, ${(p * 62).toFixed(1)}px, 0) scale(${(1 + p * 0.065).toFixed(4)})`;
    if (heroFooterEl) {
      heroFooterEl.style.opacity = String(Math.max(0, 1 - p * 1.45).toFixed(3));
      heroFooterEl.style.transform = `translate3d(0, ${(-p * 18).toFixed(1)}px, 0)`;
    }
    heroCard.style.opacity = String((1 - p * 0.22).toFixed(3));
  }

  let resizeRaf = 0;
  window.addEventListener("resize", () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      syncStatusBarMeta();
      refreshHeroHeight();
      updateHeroParallax();
      relayoutGridIfNeeded();
      if (searchDrawer && searchDrawer.classList.contains("open")) {
        document.documentElement.style.setProperty("--drawer-h", `${searchDrawer.scrollHeight}px`);
      }
      if (settingsThemesView && !settingsThemesView.hidden && window.innerWidth < 860 && tpFrameMode !== "mobile") {
        setPreviewFrame("mobile");
      }
    });
  }, { passive: true });

  function setSearchDrawerOpen(open, opts = {}) {
    if (!searchDrawer) return;
    const wasOpen = searchDrawer.classList.contains("open");
    if (open && !wasOpen && !opts.fromPopstate && !searchHistoryPushed) {
      history.pushState({ mywallsOverlay: "search" }, "", location.href);
      searchHistoryPushed = true;
    } else if (!open && wasOpen && !opts.fromPopstate && searchHistoryPushed) {
      history.back();
      return;
    }
    clearTimeout(drawerOverflowTimer);
    searchDrawer.classList.toggle("open", open);
    if (open) {
      document.documentElement.style.setProperty("--drawer-h", `${searchDrawer.scrollHeight}px`);
    } else {
      document.documentElement.style.removeProperty("--drawer-h");
    }
    for (const btn of [searchToggleBtn, dockSearchBtn, deskFilterBtn]) {
      if (!btn) continue;
      btn.classList.toggle("is-open", open);
      btn.setAttribute("aria-expanded", String(open));
    }
    syncHeaderSolid();
    if (open) {
      drawerOverflowTimer = setTimeout(() => {
        if (searchDrawer.classList.contains("open")) searchDrawer.classList.add("allow-overflow");
      }, 290);
      requestAnimationFrame(() => {
        if (deskSearchInput && window.innerWidth >= 1024) moodFilter?.focus({ preventScroll: true });
        else searchInput.focus();
      });
    } else {
      searchDrawer.classList.remove("allow-overflow");
      suggestList.classList.remove("open");
    }
  }
  document.addEventListener("pointerdown", (e) => {
    if (!searchDrawer || !searchDrawer.classList.contains("open")) return;
    if (searchDrawer.contains(e.target)) return;
    for (const btn of [searchToggleBtn, dockSearchBtn, deskFilterBtn]) {
      if (btn && btn.contains(e.target)) return;
    }
    setSearchDrawerOpen(false);
  });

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

    const cacheUrl = thumbUrl(pick);
    const fallbackUrl = thumbFallbackUrl(pick);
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
      // Use lightweight Cloudflare CDN cache/ thumbnail for hero (only load full main/ inside fullscreen viewer)
      heroImg.onerror = fallbackUrl !== cacheUrl ? () => { heroImg.onerror = null; heroImg.src = fallbackUrl; } : null;
      heroImg.src = cacheUrl;
      if (heroHiRes) { heroHiRes.onload = null; heroHiRes = null; }
      // Preload next hero slide silently so auto-advance & swipes feel instant
      if (heroItems.length > 1) {
        const nextPick = heroItems[(targetIdx + 1) % heroItems.length];
        if (nextPick) {
          const p = new Image();
          p.decoding = "async";
          p.src = thumbUrl(nextPick);
        }
      }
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
      const ease = "transform 0.52s cubic-bezier(0.32, 0.72, 0, 1)";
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

  function pickFromPool(pool, count, seed, seen) {
    const out = [];
    if (!pool.length) return out;
    for (let step = 0; step < count * 5 && out.length < count; step++) {
      const idx = seededHash(`bento:${seed}:${step}`, seed + step * 37) % pool.length;
      const cand = pool[idx];
      const k = itemKey(cand);
      if (!seen.has(k)) { seen.add(k); out.push(cand); }
    }
    return out;
  }

  function renderBento(show) {
    if (!bentoShowcase || !bentoGrid) return;
    if (!show || currentMode !== "all" || !filtered.length) {
      bentoShowcase.hidden = true;
      if (feedEyebrow) feedEyebrow.hidden = true;
      bentoGrid.innerHTML = "";
      return;
    }
    const pcWide = filtered.filter((it) => it._src === "pc" && (it._aspect === "wide" || it._aspect === "ultrawide"));
    const mobTall = filtered.filter((it) => it._src === "mobile" && it._aspect === "tall");
    const mobAny = mobTall.length ? mobTall : filtered.filter((it) => it._src === "mobile");
    const pcAny = pcWide.length ? pcWide : filtered.filter((it) => it._src === "pc");
    if (!pcAny.length || !mobAny.length) {
      bentoShowcase.hidden = true;
      if (feedEyebrow) feedEyebrow.hidden = true;
      return;
    }
    const now = new Date();
    const seed = bentoSeed || (now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate());
    const seen = new Set();
    const pcPicks = pickFromPool(pcAny, 2, seed + 11, seen);
    const mobPicks = pickFromPool(mobAny, 2, seed + 73, seen);
    const ordered = [pcPicks[0], mobPicks[0], mobPicks[1], pcPicks[1]].filter(Boolean);
    if (ordered.length < 3) { bentoShowcase.hidden = true; if (feedEyebrow) feedEyebrow.hidden = true; return; }

    const frag = document.createDocumentFragment();
    ordered.forEach((it) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bento-tile";
      btn.dataset.key = itemKey(it);
      btn.setAttribute("aria-label", `Preview ${it._title}`);
      const firstCol = it.data && Array.isArray(it.data.primary_colors) ? it.data.primary_colors[0] : "";
      const domHex = firstCol ? COLOR_HEX[String(firstCol).toLowerCase()] : "";
      if (domHex) btn.style.backgroundColor = domHex;
      const img = document.createElement("img");
      img.decoding = "async";
      img.fetchPriority = "high";
      img.alt = (it.data && it.data.scene_description) || it._title;
      const cUrl = thumbUrl(it);
      const rUrl = thumbFallbackUrl(it);
      img.addEventListener("load", () => { img.classList.add("loaded"); btn.style.backgroundColor = ""; }, { once: true });
      img.addEventListener("error", () => {
        if (rUrl !== cUrl && img.src !== rUrl) img.src = rUrl;
      }, { once: true });
      img.src = cUrl;
      if (img.complete && img.naturalWidth > 0) { img.classList.add("loaded"); btn.style.backgroundColor = ""; }
      btn.appendChild(img);

      const scrim = document.createElement("span");
      scrim.className = "bento-tile-scrim";
      scrim.innerHTML = `<span class="bento-tile-title">${esc(it._title)}</span><span class="bento-tile-tag">${it._src === "pc" ? "PC" : "Mobile"}</span>`;
      btn.appendChild(scrim);

      btn.addEventListener("click", () => {
        const idx = filtered.findIndex((x) => itemKey(x) === itemKey(it));
        if (idx >= 0) openModal(idx);
      });
      frag.appendChild(btn);
    });
    bentoGrid.innerHTML = "";
    bentoGrid.appendChild(frag);
    bentoShowcase.hidden = false;
    if (feedEyebrow) feedEyebrow.hidden = false;
  }

  function renderHero(show) {
    renderBento(show);
    if (!heroCard || !heroImg) return;
    if (!show || !filtered.length || currentMode !== "all") {
      stopHeroTimer();
      resetHeroParallax();
      heroCard.hidden = true;
      heroItem = null;
      heroItems = [];
      document.body.classList.add("no-hero");
      syncHeaderSolid();
      return;
    }
    // Always show PC wallpapers only in the Home hero carousel
    const pcWide = filtered.filter((it) => it._src === "pc" && (it._aspect === "wide" || it._aspect === "ultrawide"));
    const pcAny = filtered.filter((it) => it._src === "pc");
    const candidates = pcWide.length ? pcWide : pcAny;
    if (!candidates.length) {
      stopHeroTimer();
      resetHeroParallax();
      heroCard.hidden = true;
      heroItem = null;
      heroItems = [];
      document.body.classList.add("no-hero");
      syncHeaderSolid();
      return;
    }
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
    refreshHeroHeight();
    updateHeroParallax();
    syncHeaderSolid();
    showHeroSlide(0, 0);
    startHeroTimer();
  }

  function recordRecentSearch(q) {
    const clean = String(q || "").trim();
    if (clean.length < 2) return;
    recentSearches = [clean, ...recentSearches.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT_SEARCHES);
    try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches)); } catch {}
    renderQuickSearches();
  }

  function renderQuickSearches() {
    if (recentSearchesEl) {
      if (!recentSearches.length) {
        recentSearchesEl.hidden = true;
        recentSearchesEl.innerHTML = "";
      } else {
        recentSearchesEl.hidden = false;
        const frag = document.createDocumentFragment();
        const lbl = document.createElement("span");
        lbl.className = "quick-chip-label";
        lbl.textContent = "Recent";
        frag.appendChild(lbl);
        for (const term of recentSearches) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "quick-chip";
          b.textContent = term;
          b.addEventListener("click", () => {
            moreLikeItem = null; moreLikeList = null;
            searchInput.value = term;
            suggestList.classList.remove("open");
            recordRecentSearch(term);
            applyFilters();
          });
          frag.appendChild(b);
        }
        const clr = document.createElement("button");
        clr.type = "button";
        clr.className = "quick-chip-clear";
        clr.textContent = "Clear";
        clr.addEventListener("click", () => {
          recentSearches = [];
          try { localStorage.removeItem(RECENT_SEARCHES_KEY); } catch {}
          renderQuickSearches();
        });
        frag.appendChild(clr);
        recentSearchesEl.innerHTML = "";
        recentSearchesEl.appendChild(frag);
      }
    }
    if (popularSearchesEl && !popularSearchesEl.childNodes.length) {
      const frag = document.createDocumentFragment();
      const lbl = document.createElement("span");
      lbl.className = "quick-chip-label";
      lbl.textContent = "Quick";
      frag.appendChild(lbl);
      for (const term of POPULAR_SEARCHES) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "quick-chip";
        b.textContent = term;
        b.addEventListener("click", () => {
          moreLikeItem = null; moreLikeList = null;
          searchInput.value = term;
          suggestList.classList.remove("open");
          recordRecentSearch(term);
          applyFilters();
        });
        frag.appendChild(b);
      }
      popularSearchesEl.appendChild(frag);
    }
  }

  function syncDeskAiBtn() {
    if (!deskAiBtn || !deskAiLabel) return;
    if (aiFilterMode === "gen") deskAiLabel.textContent = "AI : Gen";
    else if (aiFilterMode === "sus") deskAiLabel.textContent = "AI : Sus";
    else deskAiLabel.textContent = "AI : All";
    deskAiBtn.dataset.ai = aiFilterMode;
    deskAiBtn.classList.toggle("active", aiFilterMode !== "all");
    deskAiBtn.setAttribute("aria-pressed", String(aiFilterMode !== "all"));
  }
  function syncDeskControls() {
    if (deskSearchInput && document.activeElement !== deskSearchInput) deskSearchInput.value = searchInput.value;
    if (deskSearchClear) deskSearchClear.hidden = searchInput.value.trim().length === 0;
    if (deskSortSelect) deskSortSelect.value = sortSelect.value;
    if (deskAspectSelect) deskAspectSelect.value = aspectFilter.value;
    syncDeskAiBtn();
  }
  function resetAllFilters() {
    moreLikeItem = null;
    moreLikeList = null;
    scrollBeforeMoreLike = null;
    pendingSimilarKey = "";
    searchInput.value = "";
    aspectFilter.value = "ALL";
    moodFilter.value = "ALL";
    styleFilter.value = "ALL";
    sortSelect.value = "random";
    aiFilterMode = "all";
    try { localStorage.setItem(AI_FILTER_KEY, "all"); } catch {}
    activeCategory = "ALL";
    activeColors.clear();
    renderColorDots();
    renderCategoryChips();
    syncDeskControls();
    applyFilters();
  }

  function syncFilterUrl() {
    const url = new URL(location.href);
    if (currentMode === "all") url.searchParams.delete("c");
    else url.searchParams.set("c", currentMode);
    if (!modalBackdrop.classList.contains("open") && !pendingDeepLink) url.searchParams.delete("w");
    if (!moreLikeItem) url.searchParams.delete("similar");
    const q = searchInput.value.trim();
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    if (activeCategory !== "ALL") url.searchParams.set("cat", activeCategory); else url.searchParams.delete("cat");
    if (activeColors.size) url.searchParams.set("color", [...activeColors].join(",")); else url.searchParams.delete("color");
    if (moodFilter.value !== "ALL") url.searchParams.set("mood", moodFilter.value); else url.searchParams.delete("mood");
    if (styleFilter.value !== "ALL") url.searchParams.set("style", styleFilter.value); else url.searchParams.delete("style");
    if (aspectFilter.value !== "ALL") url.searchParams.set("aspect", aspectFilter.value); else url.searchParams.delete("aspect");
    const nextState = modalBackdrop.classList.contains("open")
      ? { mywallsOverlay: "viewer" }
      : (history.state && history.state.mywallsView === "morelike" && !moreLikeItem ? null : history.state);
    history.replaceState(nextState, "", url);
  }

  function applyPendingFilterParams() {
    if (!hasInitialFilterParams) return;
    hasInitialFilterParams = false;
    if (initialFilterParams.q) searchInput.value = initialFilterParams.q;
    if (initialFilterParams.cat && initialFilterParams.cat !== "ALL") activeCategory = initialFilterParams.cat;
    if (initialFilterParams.colors.length) {
      activeColors = new Set(initialFilterParams.colors.filter((c) => c !== "all" && COLOR_FILTERS.some((cf) => cf.id === c)));
      renderColorDots();
    }
    if (initialFilterParams.aspect && [...aspectFilter.options].some((o) => o.value === initialFilterParams.aspect)) {
      aspectFilter.value = initialFilterParams.aspect;
    }
    if (initialFilterParams.mood && [...moodFilter.options].some((o) => o.value === initialFilterParams.mood)) {
      moodFilter.value = initialFilterParams.mood;
    }
    if (initialFilterParams.style && [...styleFilter.options].some((o) => o.value === initialFilterParams.style)) {
      styleFilter.value = initialFilterParams.style;
    }
  }

  function maybeOpenPendingDeepLinkOrRandom() {
    if (pendingSimilarKey) {
      const pool = [...(loadedSources.mobile || []), ...(loadedSources.pc || []), ...activeItems];
      const found = pool.find((x) => itemKey(x) === pendingSimilarKey);
      if (found) {
        pendingSimilarKey = "";
        moreLikeItem = found;
        moreLikeList = rankSimilarAll(found);
        applyFilters();
        return;
      }
    }
    if (pendingDeepLink) {
      const target = pendingDeepLink;
      const idx = filtered.findIndex((it) => it.file_name === target.w && (it._src === target.c || target.c === "all" || target.c === "favorites" || target.c === "recent"));
      if (idx >= 0) { pendingDeepLink = null; openModal(idx); return; }
    }
    if (pendingRandomOpen && filtered.length) {
      pendingRandomOpen = false;
      const rIdx = Math.floor(Math.random() * filtered.length);
      openModal(rIdx);
    }
  }

  function restorePendingScroll() {
    if (pendingRestoreScroll === null) return;
    const y = pendingRestoreScroll;
    pendingRestoreScroll = null;
    requestAnimationFrame(() => window.scrollTo({ top: y }));
  }

  async function loadMode(mode, opts = {}) {
    currentMode = mode;
    moreLikeItem = null;
    moreLikeList = null;
    updateTabUI();

    if (!hasInitialFilterParams && !opts.fromPopstate) {
      activeCategory = "ALL";
      activeColors.clear();
      moodFilter.value = "ALL";
      styleFilter.value = "ALL";
      aspectFilter.value = "ALL";
      renderColorDots();
      const url = new URL(location.href);
      if (mode === "all") url.searchParams.delete("c");
      else url.searchParams.set("c", mode);
      if (!pendingDeepLink) url.searchParams.delete("w");
      url.searchParams.delete("q");
      url.searchParams.delete("cat");
      url.searchParams.delete("color");
      url.searchParams.delete("mood");
      url.searchParams.delete("style");
      url.searchParams.delete("aspect");
      url.searchParams.delete("similar");
      if (opts.pushHistory) {
        history.pushState({ mywallsMode: mode, depth: nonHomeDepth }, "", url);
      } else {
        history.replaceState({ mywallsMode: mode, depth: nonHomeDepth }, "", url);
      }
    } else if (opts.fromPopstate) {
      activeCategory = "ALL";
      activeColors.clear();
      moodFilter.value = "ALL";
      styleFilter.value = "ALL";
      aspectFilter.value = "ALL";
      renderColorDots();
    }

    grid.hidden = true;
    sentinel.hidden = true;
    if (heroCard) heroCard.hidden = true;
    if (bentoShowcase) bentoShowcase.hidden = true;
    if (feedEyebrow) feedEyebrow.hidden = true;
    if (metaBar) metaBar.hidden = true;
    stateBox.hidden = false;
    const M3E_LOADER = `<div class="m3e-loader-wrap" aria-hidden="true"><svg class="m3e-loader-svg" viewBox="0 0 48 48"><path class="m3e-loader-shape" d="M24 4c2.8 0 4.8 3.2 7.4 4.3 2.6 1.1 6.3-.1 8.3 1.9 2 2 .8 5.7 1.9 8.3 1.1 2.6 4.4 4.6 4.4 7.5 0 2.8-3.3 4.8-4.4 7.4-1.1 2.6.1 6.3-1.9 8.3-2 2-5.7.8-8.3 1.9-2.6 1.1-4.6 4.4-7.4 4.4-2.8 0-4.8-3.3-7.4-4.4-2.6-1.1-6.3.1-8.3-1.9-2-2-.8-5.7-1.9-8.3C5.3 30.8 2 28.8 2 26c0-2.9 3.3-4.9 4.4-7.5 1.1-2.6-.1-6.3 1.9-8.3 2-2 5.7-.8 8.3-1.9C19.2 7.2 21.2 4 24 4Z" transform="translate(0 -1)"/></svg></div>`;
    stateBox.innerHTML = `${M3E_LOADER}Loading ${mode === "all" ? "all" : mode} wallpapers…`;

    try {
      if (mode === "mobile" || mode === "pc") {
        activeItems = await ensureSource(mode);
      } else if (mode === "all") {
        // Progressive boot: render whichever compact index arrives first, then merge the second seamlessly!
        const mobP = ensureSource("mobile");
        const pcP = ensureSource("pc");
        const firstReady = await Promise.race([
          mobP.then((items) => ({ src: "mobile", items })),
          pcP.then((items) => ({ src: "pc", items })),
        ]);
        if (currentMode !== "all") return;
        activeItems = firstReady.items;
        populateDynamicFilters(activeItems);
        applyPendingFilterParams();
        renderCategoryChips();
        applyFilters();
        restorePendingScroll();
        maybeOpenPendingDeepLinkOrRandom();
        const [mob, pc] = await Promise.all([mobP, pcP]);
        if (currentMode !== "all") return;
        activeItems = [...mob, ...pc];
        populateDynamicFilters(activeItems);
        renderCategoryChips();
        if (window.scrollY < 180 && !modalBackdrop.classList.contains("open")) {
          applyFilters();
        } else {
          // Avoid disrupting active scrolling/viewing; append new items behind the fold
          const existingKeys = new Set(filtered.map(itemKey));
          const extras = activeItems.filter((it) => !existingKeys.has(itemKey(it)));
          if (extras.length) {
            filtered.push(...extras);
            sentinel.hidden = renderedCount >= filtered.length;
          }
        }
        maybeOpenPendingDeepLinkOrRandom();
        pendingDeepLink = null;
        return;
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
      applyPendingFilterParams();
      renderCategoryChips();
      applyFilters();
      restorePendingScroll();
      maybeOpenPendingDeepLinkOrRandom();
      pendingDeepLink = null;
    } catch (err) {
      stateBox.innerHTML = `Could not load index.json (${esc(err.message)}).<br /><br /><button class="btn" type="button" id="reloadRetryBtn">Retry</button>`;
      const rb = $("reloadRetryBtn");
      if (rb) rb.addEventListener("click", () => location.reload());
    }
  }

  function renderColorDots() {
    colorRow.innerHTML = "";
    for (const cf of COLOR_FILTERS) {
      const isActive = cf.id === "ALL" ? activeColors.size === 0 : activeColors.has(cf.id);
      const b = document.createElement("button");
      b.type = "button";
      b.className = `color-dot${isActive ? " active" : ""}`;
      b.dataset.color = cf.id;
      b.title = cf.id === "ALL" ? cf.label : `${cf.label} (multi-select)`;
      b.setAttribute("aria-label", cf.label);
      b.setAttribute("aria-pressed", String(isActive));
      if (cf.hex) b.style.background = cf.hex;
      b.addEventListener("click", () => {
        moreLikeItem = null; moreLikeList = null;
        if (cf.id === "ALL") {
          activeColors.clear();
        } else if (activeColors.has(cf.id)) {
          activeColors.delete(cf.id);
        } else {
          activeColors.add(cf.id);
        }
        for (const el of colorRow.children) {
          const id = el.dataset.color;
          const on = id === "ALL" ? activeColors.size === 0 : activeColors.has(id);
          el.classList.toggle("active", on);
          el.setAttribute("aria-pressed", String(on));
        }
        applyFilters();
      });
      colorRow.appendChild(b);
    }
  }

  function formatCatLabel(cat) {
    const clean = String(cat || "").replace(/^#/, "").trim();
    if (!clean) return String(cat || "");
    if (clean.toLowerCase() === "amoled") return "AMOLED";
    return clean.charAt(0).toUpperCase() + clean.slice(1);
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
      b.type = "button";
      b.className = `chip${activeCategory === value ? " active" : ""}`;
      b.textContent = label;
      b.addEventListener("click", () => {
        moreLikeItem = null; moreLikeList = null;
        activeCategory = value;
        for (const el of categoryChips.children) el.classList.remove("active");
        b.classList.add("active");
        applyFilters();
      });
      categoryChips.appendChild(b);
    };
    addChip("All", "ALL");
    for (const [cat] of sorted) addChip(formatCatLabel(cat), cat);
  }

  function matchesScreenFit(it) {
    const w = Number(it.width);
    const h = Number(it.height);
    if (!w || !h) return false;
    const screenRatio = window.innerWidth / Math.max(1, window.innerHeight);
    const itemRatio = w / h;
    const sameOrient = (screenRatio >= 1 && itemRatio >= 1) || (screenRatio < 1 && itemRatio < 1);
    if (!sameOrient) return false;
    return Math.abs(Math.log(itemRatio / screenRatio)) <= 0.36;
  }

  function applyFilters() {
    const query = searchInput.value.trim().toLowerCase();
    // Exact AI tag filters (prevents substring false hits like "main"+"gentle" for "ai gen")
    const reqAiTags = [];
    const excAiTags = [];
    let cleanQuery = query.replace(/(^|\s)(-?)ai\s+(gen|sus)(?=\s|$)/gi, (_, sp, neg, kind) => {
      (neg ? excAiTags : reqAiTags).push(`ai ${kind.toLowerCase()}`);
      return sp;
    }).trim();
    const tokens = cleanQuery ? cleanQuery.split(/\s+/).filter(Boolean) : [];
    const includeTokens = [];
    const excludeTokens = [];
    for (const t of tokens) {
      if (t.startsWith("-") && t.length > 1) excludeTokens.push(t.slice(1));
      else includeTokens.push(t);
    }
    const aspect = aspectFilter.value;
    const mood = moodFilter.value;
    const style = styleFilter.value;
    const sort = sortSelect.value;
    const colorMatchTerms = new Set();
    for (const cid of activeColors) {
      const spec = COLOR_FILTERS.find((c) => c.id === cid);
      if (spec) for (const m of spec.match) colorMatchTerms.add(m);
    }
    clearSearch.classList.toggle("visible", query.length > 0);

    if (moreLikeItem && Array.isArray(moreLikeList)) {
      filtered = moreLikeList.slice();
    } else {
      filtered = activeItems.filter((it) => {
        if (activeCategory !== "ALL" && it.category !== activeCategory) return false;
        if (aspect === "fit") { if (!matchesScreenFit(it)) return false; }
        else if (aspect !== "ALL" && it._aspect !== aspect) return false;
        if (mood !== "ALL" && it._mood !== mood) return false;
        if (style !== "ALL" && it._style !== style) return false;
        if (colorMatchTerms.size) {
          let hit = false;
          for (const m of colorMatchTerms) if (it._colors.has(m)) { hit = true; break; }
          if (!hit) return false;
        }
        if (reqAiTags.length || excAiTags.length || aiFilterMode !== "all") {
          const itemTags = new Set(((it.data && it.data.tags) || []).map((x) => String(x).toLowerCase()));
          if (aiFilterMode === "gen" && !itemTags.has("ai gen")) return false;
          if (aiFilterMode === "sus" && !itemTags.has("ai sus")) return false;
          for (const at of reqAiTags) if (!itemTags.has(at)) return false;
          for (const at of excAiTags) if (itemTags.has(at)) return false;
        }
        if (includeTokens.length || excludeTokens.length) {
          const q = getSearchText(it);
          for (const t of includeTokens) if (!q.includes(t)) return false;
          for (const x of excludeTokens) if (q.includes(x)) return false;
        }
        return true;
      });

      if (currentMode !== "recent") {
        if (sort === "newest") filtered.sort((a, b) => b._ts - a._ts);
        else if (sort === "name") filtered.sort((a, b) => (a._title < b._title ? -1 : a._title > b._title ? 1 : 0));
        else if (sort === "random") {
          if (!shuffleSeed) shuffleSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
          filtered.sort((a, b) => seededHash(itemKey(a), shuffleSeed) - seededHash(itemKey(b), shuffleSeed));
        }
      } else if (sort === "name") {
        filtered.sort((a, b) => (a._title < b._title ? -1 : a._title > b._title ? 1 : 0));
      }
    }

    const hasActiveFilter = Boolean(moreLikeItem) || query.length > 0 || activeCategory !== "ALL" || activeColors.size > 0 || aspect !== "ALL" || mood !== "ALL" || style !== "ALL" || aiFilterMode !== "all";
    const hasTrayFilter = query.length > 0 || activeColors.size > 0 || aspect !== "ALL" || mood !== "ALL" || style !== "ALL" || sort !== "random";
    const hasAdvFilter = activeColors.size > 0 || mood !== "ALL" || style !== "ALL";
    const dot = $("filterActiveDot");
    if (dot) dot.hidden = !hasTrayFilter;
    if (deskFilterDot) deskFilterDot.hidden = !hasAdvFilter;
    if (dockFilterDot) dockFilterDot.hidden = !hasTrayFilter;
    syncDeskControls();
    if (metaBar) metaBar.hidden = !hasActiveFilter;
    if (resultsCount) {
      if (moreLikeItem) resultsCount.textContent = `Similar to ${moreLikeItem._title}`;
      else if (activeCategory !== "ALL") resultsCount.textContent = formatCatLabel(activeCategory);
      else if (aspect === "fit") resultsCount.textContent = "Fits your screen";
      else if (aiFilterMode === "gen") resultsCount.textContent = "AI : Gen";
      else if (aiFilterMode === "sus") resultsCount.textContent = "AI : Sus";
      else resultsCount.textContent = "Filtered view";
    }
    if (!moreLikeItem) syncFilterUrl();

    renderHero(!hasActiveFilter);

    grid.innerHTML = "";
    masonryCols = [];
    masonryHeights = [];
    masonryNodes = [];
    masonryColCount = 0;
    lastLayoutMode = "";
    lastJustifiedWidth = 0;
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
    const cacheUrl = thumbUrl(it);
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
      btnEl.setAttribute("aria-pressed", String(added));
      btnEl.classList.remove("heart-pop");
      void btnEl.offsetWidth;
      if (added) btnEl.classList.add("heart-pop");
    }
    if (activeModalIdx >= 0 && filtered[activeModalIdx] && itemKey(filtered[activeModalIdx]) === k) {
      for (const id of ["modalFavBtn", "modalTopFavBtn"]) {
        const mBtn = $(id);
        if (!mBtn) continue;
        mBtn.classList.toggle("fav-active", added);
        mBtn.setAttribute("aria-pressed", String(added));
        mBtn.classList.remove("heart-pop");
        void mBtn.offsetWidth;
        if (added) mBtn.classList.add("heart-pop");
      }
      syncVisibleFavStates();
    }

    if (added && navigator.vibrate) try { navigator.vibrate(8); } catch {}
    showToast(added ? "Saved to Favorites (cached offline)" : "Removed from Favorites");
    if (currentMode === "favorites" && !added) {
      activeItems = activeItems.filter((x) => itemKey(x) !== k);
      renderCategoryChips();
      applyFilters();
    }
  }

  function syncVisibleFavStates() {
    grid.querySelectorAll(".card[data-key]").forEach((card) => {
      const isFav = favorites.has(card.dataset.key);
      card.classList.toggle("is-fav", isFav);
      const fb = card.querySelector(".card-fav-btn");
      if (fb) {
        fb.classList.toggle("fav-active", isFav);
        fb.setAttribute("aria-pressed", String(isFav));
      }
    });
  }

  let masonryCols = [];
  let masonryHeights = [];
  let masonryNodes = [];
  let masonryColCount = 0;
  let lastLayoutMode = "";
  let lastJustifiedWidth = 0;
  const GP_GAP = 4;

  function isDesktopJustified() {
    return window.innerWidth > 760;
  }

  let gridDensity = "default";
  try {
    const savedDen = localStorage.getItem(GRID_DENSITY_KEY);
    if (savedDen === "compact" || savedDen === "large") gridDensity = savedDen;
  } catch {}
  function getTargetRowHeight(cw) {
    if (gridDensity === "compact") {
      if (cw >= 1920) return 240;
      if (cw >= 1440) return 208;
      if (cw >= 1080) return 188;
      return 168;
    }
    if (gridDensity === "large") {
      if (cw >= 1920) return 352;
      if (cw >= 1440) return 312;
      if (cw >= 1080) return 278;
      return 244;
    }
    if (cw >= 1920) return 288;
    if (cw >= 1440) return 248;
    if (cw >= 1080) return 224;
    return 198;
  }
  function setGridDensity(mode) {
    if (mode !== "compact" && mode !== "default" && mode !== "large") return;
    gridDensity = mode;
    try { localStorage.setItem(GRID_DENSITY_KEY, mode); } catch {}
    document.querySelectorAll(".density-btn").forEach((b) => {
      const on = b.dataset.density === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    if (isDesktopJustified() && masonryNodes.length) renderJustifiedLayout();
  }

  function getMasonryColCount() {
    const w = window.innerWidth;
    if (currentMode === "pc") return w < 600 ? 1 : 2;
    return w < 600 ? 2 : 3;
  }

  function getCardRatio(it, forJustified = false) {
    const w = Number(it.width);
    const h = Number(it.height);
    const raw = w > 0 && h > 0 ? w / h : (it._src === "pc" ? 16 / 9 : 9 / 19);
    // Desktop justified rows balance mixed PC/mobile ratios so portrait cards never crush into thin slivers
    return forJustified ? Math.max(0.68, Math.min(2.35, raw)) : Math.max(0.50, Math.min(1.85, raw));
  }

  function shortestColIdx() {
    let best = 0;
    for (let c = 1; c < masonryHeights.length; c++) {
      if (masonryHeights[c] < masonryHeights[best]) best = c;
    }
    return best;
  }

  function ensureMasonryCols() {
    const count = getMasonryColCount();
    if (masonryCols.length === count) return;
    masonryColCount = count;
    masonryCols = [];
    masonryHeights = new Array(count).fill(0);
    const frag = document.createDocumentFragment();
    for (let c = 0; c < count; c++) {
      const col = document.createElement("div");
      col.className = "masonry-col";
      masonryCols.push(col);
      frag.appendChild(col);
    }
    grid.innerHTML = "";
    grid.appendChild(frag);
  }

  function renderJustifiedLayout() {
    const cw = grid.clientWidth || (window.innerWidth - 24);
    lastJustifiedWidth = cw;
    const targetH = getTargetRowHeight(cw);
    const frag = document.createDocumentFragment();
    let row = [];
    let rowRatioSum = 0;

    const flushRow = (isLast) => {
      if (!row.length) return;
      const gapTotal = GP_GAP * (row.length - 1);
      const naturalH = (cw - gapTotal) / rowRatioSum;
      const rowH = isLast ? Math.min(targetH * 1.15, naturalH) : naturalH;
      const rowEl = document.createElement("div");
      rowEl.className = "gp-row";
      let usedW = 0;
      row.forEach((entry, idx) => {
        let w = Math.floor(rowH * entry.jRatio);
        if (!isLast && idx === row.length - 1) w = Math.max(40, cw - gapTotal - usedW);
        usedW += w;
        const el = entry.el;
        el.style.aspectRatio = "";
        el.style.width = `${w}px`;
        el.style.height = `${Math.round(rowH)}px`;
        el.style.containIntrinsicSize = `${w}px ${Math.round(rowH)}px`;
        el.classList.toggle("card-narrow", w < 176);
        rowEl.appendChild(el);
      });
      frag.appendChild(rowEl);
      row = [];
      rowRatioSum = 0;
    };

    for (const entry of masonryNodes) {
      row.push(entry);
      rowRatioSum += entry.jRatio;
      const gapTotal = GP_GAP * (row.length - 1);
      if (rowRatioSum * targetH + gapTotal >= cw) flushRow(false);
    }
    flushRow(true);
    grid.innerHTML = "";
    grid.appendChild(frag);
  }

  function relayoutGridIfNeeded() {
    if (!masonryNodes.length || grid.hidden) return;
    const justified = isDesktopJustified();
    const modeName = justified ? "justified" : "masonry";
    if (modeName !== lastLayoutMode) {
      lastLayoutMode = modeName;
      grid.className = `grid ${justified ? "is-justified" : "is-masonry"} mode-${currentMode}`;
      masonryCols = [];
      masonryColCount = 0;
      if (justified) {
        renderJustifiedLayout();
      } else {
        for (const entry of masonryNodes) {
          entry.el.style.width = "";
          entry.el.style.height = "";
          entry.el.style.aspectRatio = entry.ratio.toFixed(4);
          entry.el.style.containIntrinsicSize = `auto 240px auto ${Math.round(240 / entry.ratio)}px`;
        }
        relayoutMasonryIfNeeded();
      }
      return;
    }
    if (justified) {
      const cw = grid.clientWidth || (window.innerWidth - 24);
      if (Math.abs(cw - lastJustifiedWidth) > 16) renderJustifiedLayout();
    } else {
      relayoutMasonryIfNeeded();
    }
  }

  function isHybridMasonry() {
    return !isDesktopJustified() && getMasonryColCount() >= 2 && ["all", "favorites", "recent"].includes(currentMode);
  }

  function appendHybridBatch(entries, cols, targetParent) {
    const hybrid = isHybridMasonry();
    const frag = document.createDocumentFragment();
    if (!hybrid) {
      const band = document.createElement("div");
      band.className = "masonry-band";
      const localCols = [];
      const localH = new Array(cols).fill(0);
      for (let c = 0; c < cols; c++) {
        const col = document.createElement("div");
        col.className = "masonry-col";
        localCols.push(col);
        band.appendChild(col);
      }
      for (const entry of entries) {
        entry.el.classList.remove("card-wide", "m-row-item");
        entry.el.style.flex = "";
        entry.el.style.aspectRatio = entry.ratio.toFixed(4);
        let best = 0;
        for (let c = 1; c < localH.length; c++) if (localH[c] < localH[best]) best = c;
        localCols[best].appendChild(entry.el);
        localH[best] += 1 / entry.ratio + 0.04;
      }
      frag.appendChild(band);
      targetParent.appendChild(frag);
      return;
    }

    // Zero-gap justified mobile rows + full-width PC showcase cards (exact same height per row, zero blank holes!)
    const pairBuf = [];
    const wideBuf = [];
    let rowsSinceWide = 0;
    const flushRow = () => {
      if (!pairBuf.length) return;
      const chunk = pairBuf.splice(0, cols);
      if (chunk.length === 1 && !pairBuf.length && wideBuf.length) {
        // Avoid a lone giant portrait card right above a wide card: put wide card first if it exists
        pairBuf.unshift(chunk[0]);
        return;
      }
      const row = document.createElement("div");
      row.className = "m-row";
      for (const entry of chunk) {
        entry.el.classList.remove("card-wide");
        entry.el.classList.add("m-row-item");
        const r = Math.max(0.46, Math.min(1.6, entry.ratio));
        entry.el.style.flex = `${r.toFixed(4)} 1 0%`;
        entry.el.style.aspectRatio = r.toFixed(4);
        row.appendChild(entry.el);
      }
      frag.appendChild(row);
      rowsSinceWide++;
    };
    const flushOneWide = () => {
      if (!wideBuf.length) return;
      const w = wideBuf.shift();
      w.el.classList.remove("m-row-item");
      w.el.classList.add("card-wide");
      w.el.style.flex = "";
      w.el.style.aspectRatio = Math.max(1.25, Math.min(2.2, w.ratio)).toFixed(4);
      frag.appendChild(w.el);
      rowsSinceWide = 0;
    };

    for (const entry of entries) {
      if (entry.wide) wideBuf.push(entry);
      else pairBuf.push(entry);
      if (pairBuf.length >= cols) flushRow();
      if (wideBuf.length && rowsSinceWide >= 2) flushOneWide();
    }
    while (pairBuf.length >= cols) flushRow();
    while (wideBuf.length) flushOneWide();
    if (pairBuf.length) {
      const row = document.createElement("div");
      row.className = "m-row";
      for (const entry of pairBuf) {
        entry.el.classList.remove("card-wide");
        entry.el.classList.add("m-row-item");
        const r = Math.max(0.46, Math.min(1.6, entry.ratio));
        entry.el.style.flex = `${r.toFixed(4)} 1 0%`;
        entry.el.style.aspectRatio = r.toFixed(4);
        row.appendChild(entry.el);
      }
      frag.appendChild(row);
    }
    targetParent.appendChild(frag);
  }

  function relayoutMasonryIfNeeded() {
    if (!masonryNodes.length || grid.hidden) return;
    const needed = getMasonryColCount();
    if (needed === masonryColCount) return;
    masonryColCount = needed;
    masonryCols = [];
    masonryHeights = new Array(needed).fill(0);
    grid.innerHTML = "";
    appendHybridBatch(masonryNodes, needed, grid);
  }

  function renderMore() {
    if (renderedCount >= filtered.length) { sentinel.hidden = true; return; }
    const justified = isDesktopJustified();
    const targetMode = justified ? "justified" : "masonry";
    if (lastLayoutMode !== targetMode) {
      lastLayoutMode = targetMode;
      grid.className = `grid ${justified ? "is-justified" : "is-masonry"} mode-${currentMode}`;
    }
    const cols = justified ? 0 : getMasonryColCount();
    if (!justified) masonryColCount = cols;
    const batchEntries = [];
    const end = Math.min(renderedCount + PAGE_SIZE, filtered.length);
    const showSrcBadge = currentMode === "all" || currentMode === "favorites" || currentMode === "recent";
    const highPriorityLimit = justified ? 12 : 6;

    for (let i = renderedCount; i < end; i++) {
      const it = filtered[i];
      const raw = baseRaw(it._src);
      const cacheUrl = thumbUrl(it);
      const rawCacheUrl = thumbFallbackUrl(it);
      const mainUrl = `${raw}/main/${encodeURIComponent(it.file_main_name)}`;
      const isFav = favorites.has(itemKey(it));
      const ratio = getCardRatio(it, false);
      const jRatio = getCardRatio(it, true);

      const card = document.createElement("div");
      card.className = `card${isFav ? " is-fav" : ""}`;
      card.dataset.key = itemKey(it);
      const firstCol = it.data && Array.isArray(it.data.primary_colors) ? it.data.primary_colors[0] : "";
      const domHex = firstCol ? COLOR_HEX[String(firstCol).toLowerCase()] : "";
      if (domHex) card.style.backgroundColor = domHex;
      if (!justified) {
        card.style.aspectRatio = ratio.toFixed(4);
        card.style.containIntrinsicSize = `auto 240px auto ${Math.round(240 / ratio)}px`;
        if (renderedCount === 0 && i < 8) card.style.animationDelay = `${i * 16}ms`;
      }

      const openBtn = document.createElement("button");
      openBtn.className = "card-open";
      openBtn.type = "button";
      openBtn.setAttribute("aria-label", `Preview ${it.file_name}`);

      const img = document.createElement("img");
      img.loading = "lazy";
      img.decoding = "async";
      img.fetchPriority = i < highPriorityLimit ? "high" : "low";
      img.alt = (it.data && it.data.scene_description) || it.file_name;
      let fellBackToRaw = false;
      const markReady = () => {
        img.removeEventListener("error", onImgError);
        img.classList.add("loaded");
        card.classList.add("img-ready");
        card.style.backgroundColor = "";
        const oldRetry = card.querySelector(".card-retry");
        if (oldRetry) oldRetry.remove();
      };
      const showRetry = () => {
        card.classList.add("img-ready");
        if (card.querySelector(".card-retry")) return;
        const retryBtn = document.createElement("button");
        retryBtn.type = "button";
        retryBtn.className = "card-retry";
        retryBtn.setAttribute("aria-label", `Retry loading ${it._title}`);
        retryBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg><span>Retry</span>`;
        retryBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          retryBtn.remove();
          card.classList.remove("img-ready");
          img.classList.remove("loaded");
          if (domHex) card.style.backgroundColor = domHex;
          fellBackToRaw = false;
          img.removeEventListener("load", markReady);
          img.removeEventListener("error", onImgError);
          img.addEventListener("load", markReady, { once: true });
          img.addEventListener("error", onImgError, { once: true });
          img.src = `${cacheUrl}${cacheUrl.includes("?") ? "&" : "?"}r=${Date.now()}`;
        });
        card.appendChild(retryBtn);
      };
      const onImgError = () => {
        if (!fellBackToRaw && rawCacheUrl !== cacheUrl) {
          fellBackToRaw = true;
          img.addEventListener("error", onImgError, { once: true });
          img.src = rawCacheUrl;
          return;
        }
        showRetry();
      };
      img.addEventListener("load", markReady, { once: true });
      img.addEventListener("error", onImgError, { once: true });
      img.src = cacheUrl;
      if (img.complete && img.naturalWidth > 0) markReady();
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

      const quickAct = document.createElement("div");
      quickAct.className = "card-quick-acts";
      const copyQuick = document.createElement("button");
      copyQuick.type = "button";
      copyQuick.className = "card-quick-btn";
      copyQuick.title = "Copy image";
      copyQuick.setAttribute("aria-label", `Copy image ${it._title}`);
      copyQuick.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2.5"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
      copyQuick.addEventListener("click", (e) => { e.stopPropagation(); copyViewerImage(it, mainUrl, cacheUrl); });
      const simQuick = document.createElement("button");
      simQuick.type = "button";
      simQuick.className = "card-quick-btn";
      simQuick.title = "More like this";
      simQuick.setAttribute("aria-label", `Similar to ${it._title}`);
      simQuick.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`;
      simQuick.addEventListener("click", (e) => {
        e.stopPropagation();
        scrollBeforeMoreLike = window.scrollY;
        moreLikeItem = it;
        moreLikeList = rankSimilarAll(it);
        history.pushState({ mywallsView: "morelike", key: itemKey(it) }, "", location.href);
        applyFilters();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      quickAct.append(copyQuick, simQuick);
      card.appendChild(quickAct);

      const favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = `card-fav-btn${isFav ? " fav-active" : ""}`;
      favBtn.title = "Save to Favorites";
      favBtn.setAttribute("aria-label", `Toggle favorite for ${it._title}`);
      favBtn.setAttribute("aria-pressed", String(isFav));
      favBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
      favBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleFavorite(it, card, favBtn); });
      card.appendChild(favBtn);

      const ov = document.createElement("div");
      ov.className = "card-overlay";
      ov.innerHTML = `<span class="card-title">${esc(it._title)}</span>`;
      card.appendChild(ov);

      const entry = { el: card, ratio, jRatio, wide: it._src === "pc" && ratio >= 1.25 };
      masonryNodes.push(entry);
      if (!justified) batchEntries.push(entry);
    }

    if (justified) {
      renderJustifiedLayout();
    } else {
      appendHybridBatch(batchEntries, cols, grid);
    }
    renderedCount = end;
    sentinel.hidden = renderedCount >= filtered.length;
    if (!sentinel.hidden) sentinel.textContent = "Loading more…";
  }

  function scoreSimilarPool(target, pool, limit = 0) {
    const k0 = itemKey(target);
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
    const list = scored.map((x) => x[1]);
    return limit > 0 ? list.slice(0, limit) : list;
  }

  function findSimilar(target) {
    const pool = (loadedSources[target._src] || activeItems);
    return scoreSimilarPool(target, pool, 6);
  }

  function rankSimilarAll(target) {
    const pool = [...(loadedSources.mobile || []), ...(loadedSources.pc || [])];
    return scoreSimilarPool(target, pool.length ? pool : activeItems, 0);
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
    modalImg.style.transform = "";
  }

  const isDesktopPointer = () => Boolean(mqDesktopPointer && mqDesktopPointer.matches);

  function syncFullscreenBtn() {
    const btn = $("deskFullscreenBtn");
    if (!btn) return;
    const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    btn.setAttribute("aria-pressed", String(active));
    btn.title = active ? "Exit fullscreen" : "Fullscreen";
    btn.setAttribute("aria-label", active ? "Exit fullscreen" : "Enter fullscreen");
    const enterIc = btn.querySelector(".fs-enter-icon");
    const exitIc = btn.querySelector(".fs-exit-icon");
    if (enterIc) enterIc.hidden = active;
    if (exitIc) exitIc.hidden = !active;
  }
  document.addEventListener("fullscreenchange", syncFullscreenBtn);
  document.addEventListener("webkitfullscreenchange", syncFullscreenBtn);

  function toggleTrueFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) exitTrueFullscreen();
    else enterTrueFullscreen();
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
  const SWIPE_EASE = "transform 0.42s cubic-bezier(0.32, 0.72, 0, 1)";
  const prefersReducedMotion = () => Boolean(mqReducedMotion && mqReducedMotion.matches);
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
    clearTimeout(tapTimer);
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
    outGhost.decoding = "async";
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
    }, 440);
  }

  const preloadedCacheUrls = new Set();
  function preloadAdjacent(idx) {
    if (filtered.length <= 1) return;
    for (const off of [-1, 1]) {
      const nb = filtered[(idx + off + filtered.length) % filtered.length];
      if (!nb) continue;
      const u = thumbUrl(nb);
      if (preloadedCacheUrls.has(u)) continue;
      if (preloadedCacheUrls.size > 80) preloadedCacheUrls.clear();
      preloadedCacheUrls.add(u);
      const p = new Image();
      p.decoding = "async";
      p.src = u;
    }
  }

  let pendingDetailsItem = null;
  let detailsPrefetchTimer = null;
  let preloadTimer = null;
  function populateDetailsSheet(it) {
    if (!it) return;
    pendingDetailsItem = null;
    const d = it.data || {};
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
      .map(([k, v, noCap]) => `<div class="detail-tile"><div class="detail-label">${esc(k)}</div><div class="detail-val${noCap ? " no-cap" : ""}">${esc(v)}</div></div>`)
      .join("");

    // Interactive contiguous color palette strip (tap any swatch to copy hex!)
    const colorsSec = $("colorsSection");
    const colorsEl = $("modalColors");
    const mergedCols = [...new Set([...(d.primary_colors || []), ...(d.secondary_colors || [])].map((c) => String(c).toLowerCase()).filter(Boolean))].slice(0, 5);
    if (mergedCols.length) {
      const cFrag = document.createDocumentFragment();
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
        cFrag.appendChild(sw);
      }
      colorsEl.innerHTML = "";
      colorsEl.appendChild(cFrag);
      colorsSec.hidden = false;
    } else colorsSec.hidden = true;

    const tagsSec = $("tagsSection");
    const tagsEl = $("modalTags");
    const tags = (d.tags || []).slice(0, 14);
    if (tags.length) {
      const tFrag = document.createDocumentFragment();
      for (const t of tags) {
        const b = document.createElement("button");
        const tl = String(t).trim().toLowerCase();
        b.type = "button";
        b.className = "tag-btn" + (tl === "ai gen" ? " tag-ai-gen" : tl === "ai sus" ? " tag-ai-sus" : "");
        b.textContent = t;
        b.addEventListener("click", () => {
          closeModalThen(() => {
            moreLikeItem = null; moreLikeList = null;
            searchInput.value = t;
            recordRecentSearch(t);
            activeCategory = "ALL";
            renderCategoryChips();
            applyFilters();
            window.scrollTo({ top: 0, behavior: "smooth" });
          });
        });
        tFrag.appendChild(b);
      }
      tagsEl.innerHTML = "";
      tagsEl.appendChild(tFrag);
      tagsSec.hidden = false;
    } else tagsSec.hidden = true;

    // Similar wallpapers strip
    const simSec = $("similarSection");
    const simGrid = $("similarGrid");
    const sims = findSimilar(it);
    if (sims.length) {
      const sFrag = document.createDocumentFragment();
      for (const s of sims) {
        const sb = document.createElement("button");
        sb.type = "button"; sb.className = "similar-item"; sb.title = s._title;
        const simg = document.createElement("img");
        simg.loading = "lazy"; simg.decoding = "async"; simg.alt = s.file_name;
        const sCdn = thumbUrl(s);
        const sRaw = thumbFallbackUrl(s);
        if (sRaw !== sCdn) simg.addEventListener("error", () => { simg.src = sRaw; }, { once: true });
        simg.src = sCdn;
        sb.appendChild(simg);
        sb.addEventListener("click", () => {
          let sIdx = filtered.findIndex((x) => itemKey(x) === itemKey(s));
          if (sIdx >= 0) openModal(sIdx);
          else {
            pendingDeepLink = { c: s._src, w: s.file_name };
            closeModalThen(() => {
              searchInput.value = "";
              loadMode(s._src);
            });
          }
        });
        sFrag.appendChild(sb);
      }
      simGrid.innerHTML = "";
      simGrid.appendChild(sFrag);
      simSec.hidden = false;
    } else simSec.hidden = true;
  }

  function scheduleDetailsPopulate(it, immediate) {
    clearTimeout(detailsPrefetchTimer);
    if (immediate) {
      populateDetailsSheet(it);
      return;
    }
    pendingDetailsItem = it;
    detailsPrefetchTimer = setTimeout(() => {
      if (pendingDetailsItem === it && modalBackdrop.classList.contains("open")) {
        populateDetailsSheet(it);
      }
    }, 460);
  }

  // True Shared-Element (FLIP) Open & Close Morph between grid tile and fullscreen viewer
  let activeMorphFlyer = null;
  let activeMorphTimer = null;
  const MORPH_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  function clearActiveMorph() {
    if (activeMorphTimer) { clearTimeout(activeMorphTimer); activeMorphTimer = null; }
    if (activeMorphFlyer) { activeMorphFlyer.remove(); activeMorphFlyer = null; }
    modalBackdrop.classList.remove("morphing", "morph-closing");
    modalImg.style.opacity = "";
  }
  function computeContainRect(natW, natH, boxW, boxH, leftOff = 0, topOff = 0) {
    if (!natW || !natH || !boxW || !boxH) return { left: leftOff, top: topOff, width: boxW, height: boxH };
    const ratio = natW / natH;
    const boxRatio = boxW / boxH;
    let w, h;
    if (ratio > boxRatio) { w = boxW; h = boxW / ratio; }
    else { h = boxH; w = boxH * ratio; }
    return { left: leftOff + (boxW - w) / 2, top: topOff + (boxH - h) / 2, width: w, height: h };
  }
  function findVisibleCardImg(it) {
    if (!it || !grid || grid.hidden) return null;
    const key = itemKey(it);
    const safeKey = (typeof CSS !== "undefined" && CSS.escape) ? CSS.escape(key) : key.replace(/"/g, '\\"');
    let el = grid.querySelector(`.card[data-key="${safeKey}"]`);
    if (!el && bentoGrid && bentoShowcase && !bentoShowcase.hidden && window.innerWidth > 760) {
      el = bentoGrid.querySelector(`.bento-tile[data-key="${safeKey}"]`);
    }
    if (!el) return null;
    const img = el.querySelector("img");
    if (!img) return null;
    const r = img.getBoundingClientRect();
    if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > window.innerHeight) return null;
    return { img, rect: r };
  }
  function cardCornerRadius() {
    return isDesktopJustified() ? 4 : 10;
  }

  function openModal(idx, keepScroll = false) {
    if (idx < 0 || idx >= filtered.length) return;
    const wasOpen = modalBackdrop.classList.contains("open");
    activeModalIdx = idx;
    resetZoom();
    if (!keepScroll) clearSwipeGhosts();
    const it = filtered[idx];
    recordRecent(it);
    const openOrigin = !keepScroll && !wasOpen && !prefersReducedMotion() ? findVisibleCardImg(it) : null;

    const raw = baseRaw(it._src);
    const cacheUrl = thumbUrl(it);
    const rawCacheUrl = thumbFallbackUrl(it);
    const mainUrl = `${raw}/main/${encodeURIComponent(it.file_main_name)}`;
    const d = it.data || {};

    const titleText = it._title;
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
    applyViewerDynamicTheme(it);

    const topFav = $("modalTopFavBtn");
    if (topFav) { topFav.classList.toggle("fav-active", isFavNow); topFav.setAttribute("aria-pressed", String(isFavNow)); }
    $("modalFavBtn").classList.toggle("fav-active", isFavNow);
    $("modalFavBtn").setAttribute("aria-pressed", String(isFavNow));
    modalImg.alt = d.scene_description || it.file_name;

    modalImg.onerror = rawCacheUrl !== cacheUrl ? () => { modalImg.onerror = null; modalImg.src = rawCacheUrl; } : null;
    modalImg.src = cacheUrl;
    if (activeHiRes) { activeHiRes.onload = null; activeHiRes = null; }
    modalImg.fetchPriority = "high";
    const startHiResLoad = () => {
      if (activeModalIdx !== idx) return;
      const hi = new Image();
      hi.decoding = "async";
      activeHiRes = hi;
      hi.onload = () => {
        if (activeModalIdx !== idx || activeHiRes !== hi) return;
        const swap = () => { if (activeModalIdx === idx && activeHiRes === hi) modalImg.src = mainUrl; };
        if (typeof hi.decode === "function") hi.decode().then(swap, swap);
        else swap();
      };
      hi.src = mainUrl;
    };
    clearTimeout(preloadTimer);
    if (openOrigin) {
      // Defer heavy full-res fetch/decode & neighbor preload until the 340ms morph completes (butter-smooth 120fps!)
      preloadTimer = setTimeout(() => {
        if (activeModalIdx !== idx) return;
        startHiResLoad();
        preloadAdjacent(idx);
      }, 390);
    } else {
      startHiResLoad();
      preloadTimer = setTimeout(() => { if (activeModalIdx === idx) preloadAdjacent(idx); }, 200);
    }

    // Defer heavy details/similar scan until Info drawer is opened for instant full-bleed open
    scheduleDetailsPopulate(it, modalBackdrop.classList.contains("in-details"));

    const doDownload = () => downloadFile(mainUrl, it.file_main_name);
    const doApply = () => applyWallpaper(it, mainUrl);
    const doFav = () => toggleFavorite(it, null, null);
    const doCopyImg = () => copyViewerImage(it, mainUrl, cacheUrl);
    const doShare = () => shareViewerItem(it);
    $("downloadBtn").onclick = doDownload;
    const sheetDl = $("sheetDownloadBtn");
    if (sheetDl) sheetDl.onclick = doDownload;
    const deskDl = $("deskDownloadBtn");
    if (deskDl) deskDl.onclick = doDownload;
    const copyImgBtn = $("copyImgBtn");
    if (copyImgBtn) copyImgBtn.onclick = doCopyImg;
    const sheetCopyImgBtn = $("sheetCopyImgBtn");
    if (sheetCopyImgBtn) sheetCopyImgBtn.onclick = doCopyImg;
    const deskCopyImgBtn = $("deskCopyImgBtn");
    if (deskCopyImgBtn) deskCopyImgBtn.onclick = doCopyImg;
    const applyBtn = $("applyBtn");
    if (applyBtn) applyBtn.onclick = doApply;
    const sheetApplyBtn = $("sheetApplyBtn");
    if (sheetApplyBtn) sheetApplyBtn.onclick = doApply;
    $("modalFavBtn").onclick = doFav;
    const topFavBtn = $("modalTopFavBtn");
    if (topFavBtn) topFavBtn.onclick = doFav;
    $("shareBtn").onclick = doShare;
    const sheetSh = $("sheetShareBtn");
    if (sheetSh) sheetSh.onclick = doShare;
    const deskSh = $("deskShareBtn");
    if (deskSh) deskSh.onclick = doShare;
    const moreLikeBtn = $("moreLikeBtn");
    if (moreLikeBtn) {
      moreLikeBtn.onclick = () => {
        const list = rankSimilarAll(it);
        if (!list.length) { showToast("No similar wallpapers found"); return; }
        const prevY = window.scrollY;
        closeModalThen(() => {
          scrollBeforeMoreLike = prevY;
          moreLikeItem = it;
          moreLikeList = list;
          const mlUrl = new URL(location.href);
          mlUrl.searchParams.delete("w");
          mlUrl.searchParams.set("similar", itemKey(it));
          history.pushState({ mywallsView: "morelike", key: itemKey(it) }, "", mlUrl);
          applyFilters();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      };
    }

    const url = new URL(location.href);
    url.searchParams.set("c", it._src);
    url.searchParams.set("w", it.file_name);
    if (!viewerHistoryPushed) {
      history.pushState({ mywallsOverlay: "viewer" }, "", url);
      viewerHistoryPushed = true;
    } else {
      history.replaceState({ mywallsOverlay: "viewer" }, "", url);
    }

    // Preserve chrome-hidden fullscreen state when swiping horizontally!
    if (!keepScroll) {
      lastViewerFocus = document.activeElement;
      if (wasOpen && detailsHistoryPushed) {
        // Switching to a similar wallpaper inside Details collapses Details cleanly while staying in Viewer
        detailsHistoryPushed = false;
        modalBackdrop.classList.remove("in-details");
        syncDeskInfoBtn(false);
        history.replaceState({ mywallsOverlay: "viewer" }, "", url);
      } else {
        modalBackdrop.classList.remove("chrome-hidden", "in-details");
      }
      const sh = $("viewerSheet");
      if (sh) sh.scrollTop = 0;
    }
    clearActiveMorph();
    if (openOrigin) {
      const fromRect = openOrigin.rect;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const toRect = computeContainRect(
        Number(it.width) || openOrigin.img.naturalWidth,
        Number(it.height) || openOrigin.img.naturalHeight,
        vw, vh
      );
      const flyer = document.createElement("img");
      flyer.className = "morph-flyer";
      flyer.alt = "";
      flyer.decoding = "async";
      flyer.setAttribute("aria-hidden", "true");
      flyer.src = openOrigin.img.currentSrc || openOrigin.img.src || cacheUrl;
      flyer.style.left = `${toRect.left}px`;
      flyer.style.top = `${toRect.top}px`;
      flyer.style.width = `${toRect.width}px`;
      flyer.style.height = `${toRect.height}px`;
      const dx = fromRect.left - toRect.left;
      const dy = fromRect.top - toRect.top;
      const sx = fromRect.width / Math.max(1, toRect.width);
      const sy = fromRect.height / Math.max(1, toRect.height);
      const fromTf = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      const toTf = "translate3d(0, 0, 0) scale(1, 1)";
      flyer.style.transform = fromTf;
      modalImg.style.opacity = "0";
      modalBackdrop.classList.add("morphing");
      document.body.appendChild(flyer);
      activeMorphFlyer = flyer;
      modalBackdrop.classList.add("open");
      if (typeof flyer.animate === "function") {
        const anim = flyer.animate(
          [{ transform: fromTf }, { transform: toTf }],
          { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
        );
        anim.onfinish = () => { if (activeMorphFlyer === flyer) clearActiveMorph(); };
      } else {
        requestAnimationFrame(() => {
          flyer.style.transition = `transform 0.32s ${MORPH_EASE}`;
          flyer.style.transform = toTf;
        });
      }
      activeMorphTimer = setTimeout(() => {
        if (activeMorphFlyer === flyer) clearActiveMorph();
      }, 360);
    } else {
      modalBackdrop.classList.add("open");
    }
    document.body.style.overflow = "hidden";
    syncStatusBarMeta();
    if (!keepScroll) {
      // Avoid auto-entering OS requestFullscreen so Android Chrome doesn't show the persistent "exit full screen" banner over action buttons
      setTimeout(() => { try { $("closeModal").focus(); } catch {} }, openOrigin ? 380 : 60);
    }
  }

  let lastViewerFocus = null;
  function finishCloseModalUI() {
    stopSlideshow(true);
    setOsMockup("off", true);
    clearActiveMorph();
    modalImg.style.transition = "";
    modalImg.style.transform = "";
    if (activeHiRes) { activeHiRes.onload = null; activeHiRes = null; }
    modalBackdrop.classList.remove("open", "chrome-hidden", "in-details");
    viewerHistoryPushed = false;
    detailsHistoryPushed = false;
    popClosingViewerAll = false;
    const deskInfoBtnEl = $("deskInfoBtn");
    if (deskInfoBtnEl) { deskInfoBtnEl.classList.remove("active"); deskInfoBtnEl.setAttribute("aria-pressed", "false"); }
    document.body.style.overflow = "";
    activeModalIdx = -1;
    syncStatusBarMeta();
    if (lastViewerFocus && typeof lastViewerFocus.focus === "function") {
      try { lastViewerFocus.focus(); } catch {}
      lastViewerFocus = null;
    }
  }
  function closeModalUI(skipMorph = false) {
    clearTimeout(tapTimer);
    clearActiveMorph();
    const curItem = activeModalIdx >= 0 ? filtered[activeModalIdx] : null;
    const canMorph = !skipMorph && !prefersReducedMotion() && !zoomPan.zoomed && curItem && modalBackdrop.classList.contains("open");
    const targetCard = canMorph ? findVisibleCardImg(curItem) : null;
    exitTrueFullscreen();
    resetZoom();
    clearSwipeGhosts();
    slideBusy = false;
    if (targetCard) {
      const stageRect = ($("modalMedia") || modalBackdrop).getBoundingClientRect();
      const fromRect = computeContainRect(
        Number(curItem.width) || modalImg.naturalWidth,
        Number(curItem.height) || modalImg.naturalHeight,
        stageRect.width, stageRect.height, stageRect.left, stageRect.top
      );
      const toRect = targetCard.rect;
      const toR = cardCornerRadius();
      const flyer = document.createElement("img");
      flyer.className = "morph-flyer";
      flyer.alt = "";
      flyer.setAttribute("aria-hidden", "true");
      flyer.src = modalImg.currentSrc || modalImg.src;
      flyer.style.left = `${fromRect.left}px`;
      flyer.style.top = `${fromRect.top}px`;
      flyer.style.width = `${fromRect.width}px`;
      flyer.style.height = `${fromRect.height}px`;
      const dx = toRect.left - fromRect.left;
      const dy = toRect.top - fromRect.top;
      const sx = toRect.width / Math.max(1, fromRect.width);
      const sy = toRect.height / Math.max(1, fromRect.height);
      const fromTf = "translate3d(0, 0, 0) scale(1, 1)";
      const toTf = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      flyer.style.transform = fromTf;
      modalImg.style.opacity = "0";
      modalBackdrop.classList.add("morph-closing");
      document.body.appendChild(flyer);
      activeMorphFlyer = flyer;
      if (typeof flyer.animate === "function") {
        const anim = flyer.animate(
          [{ transform: fromTf }, { transform: toTf }],
          { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
        );
        anim.onfinish = () => { if (activeMorphFlyer === flyer) finishCloseModalUI(); };
      } else {
        requestAnimationFrame(() => {
          flyer.style.transition = `transform 0.28s ${MORPH_EASE}`;
          flyer.style.transform = toTf;
        });
      }
      activeMorphTimer = setTimeout(finishCloseModalUI, 310);
      return;
    }
    finishCloseModalUI();
  }

  let afterViewerClose = null;
  function closeModalThen(fn) {
    if (viewerHistoryPushed) {
      afterViewerClose = fn;
      const steps = detailsHistoryPushed ? -2 : -1;
      popClosingViewerAll = true;
      detailsHistoryPushed = false;
      viewerHistoryPushed = false;
      history.go(steps);
      return;
    }
    detailsHistoryPushed = false;
    closeModalUI(Boolean(fn));
    const url = new URL(location.href);
    url.searchParams.delete("w");
    if (currentMode === "all") url.searchParams.delete("c");
    else url.searchParams.set("c", currentMode);
    history.replaceState({ mywallsMode: currentMode, depth: nonHomeDepth }, "", url);
    if (fn) fn();
  }

  function closeModal() {
    closeModalThen(null);
  }

  async function applyWallpaper(it, url) {
    // Web apps can't bypass OS chooser, so share the actual image file on Android
    // to launch the native chooser (Set as wallpaper / Photos / Gallery).
    if (navigator.share && navigator.canShare) {
      showToast("Opening wallpaper chooser…");
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error("fetch failed");
        const blob = await resp.blob();
        const file = new File([blob], it.file_main_name, { type: blob.type || "image/jpeg" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ title: it._title || "Wallpaper", files: [file] });
          return;
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    await downloadFile(url, it.file_main_name);
    showToast("Saved — open in Gallery to set as wallpaper");
  }

  async function shareViewerItem(it) {
    if (!it) return;
    const shareUrl = `${location.origin}${location.pathname.replace(/admin\.html$/, "")}?c=${it._src}&w=${encodeURIComponent(it.file_name)}`;
    try {
      if (navigator.share) await navigator.share({ title: it._title, url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); showToast("Share link copied!"); }
    } catch {
      try { await navigator.clipboard.writeText(shareUrl); showToast("Share link copied!"); } catch {}
    }
  }

  async function blobToPng(blob) {
    if (blob.type === "image/png") return blob;
    const bmp = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bmp, 0, 0);
    if (typeof bmp.close === "function") bmp.close();
    return await new Promise((resolve, reject) => {
      canvas.toBlob((out) => out ? resolve(out) : reject(new Error("PNG encode failed")), "image/png");
    });
  }

  async function copyViewerImage(it, mainUrl, cacheUrl) {
    if (!it) return;
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      showToast("Copy image isn't supported on this browser");
      return;
    }
    showToast("Copying image…");
    try {
      const fetchPng = async () => {
        let resp = await fetch(mainUrl);
        if (!resp.ok && cacheUrl) resp = await fetch(cacheUrl);
        if (!resp.ok) throw new Error("fetch failed");
        const blob = await resp.blob();
        return await blobToPng(blob);
      };
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": fetchPng() })]);
      } catch {
        const pngBlob = await fetchPng();
        await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
      }
      showToast("Image copied to clipboard!");
    } catch {
      showToast("Couldn't copy image — try Download instead");
    }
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
    suggestActive = -1;
    suggestList.innerHTML = "";
    hits.forEach((h, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = `suggest-item${i === suggestActive ? " active" : ""}`;
      b.innerHTML = `<span>${esc(h.term)}</span>`;
      b.addEventListener("mousedown", (e) => {
        e.preventDefault();
        moreLikeItem = null; moreLikeList = null;
        searchInput.value = h.term;
        suggestList.classList.remove("open");
        recordRecentSearch(h.term);
        applyFilters();
      });
      suggestList.appendChild(b);
    });
    suggestList.classList.add("open");
  }

  // Settings modal + separate Themes sub-panel (with native Back gesture support)
  const settingsMainView = $("settingsMainView");
  const settingsThemesView = $("settingsThemesView");
  const settingsModalEl = settingsBackdrop.querySelector(".settings-modal");
  const showSettingsView = (view, opts = {}) => {
    const showThemes = view === "themes";
    if (showThemes && !themesHistoryPushed && !opts.fromPopstate && settingsBackdrop.classList.contains("open")) {
      history.pushState({ mywallsOverlay: "themes" }, "", location.href);
      themesHistoryPushed = true;
    }
    if (settingsMainView) settingsMainView.hidden = showThemes;
    if (settingsThemesView) settingsThemesView.hidden = !showThemes;
    if (settingsModalEl) settingsModalEl.classList.toggle("is-themes-studio", showThemes);
    settingsBackdrop.classList.toggle("is-themes-open", showThemes);
    if (showThemes) {
      draftThemeId = getEffectiveThemeId(getSavedThemeChoice());
      setPreviewFrame(window.innerWidth >= 860 ? tpFrameMode : "mobile");
      populateThemePreviewMedia();
      renderThemeGrid();
      previewTheme(draftThemeId);
    } else {
      draftThemeId = null;
    }
  };
  let lastSettingsFocus = null;
  const closeSettingsUI = () => {
    settingsBackdrop.classList.remove("open");
    document.body.style.overflow = "";
    showSettingsView("main", { fromPopstate: true });
    if (lastSettingsFocus && typeof lastSettingsFocus.focus === "function") {
      try { lastSettingsFocus.focus(); } catch {}
      lastSettingsFocus = null;
    }
  };
  const backToSettingsMain = () => {
    if (themesHistoryPushed) {
      history.back();
      return;
    }
    showSettingsView("main", { fromPopstate: true });
  };
  const closeSettings = () => {
    const steps = (themesHistoryPushed ? 1 : 0) + (settingsHistoryPushed ? 1 : 0);
    if (steps > 0) {
      popClosingSettingsAll = true;
      themesHistoryPushed = false;
      settingsHistoryPushed = false;
      history.go(-steps);
      return;
    }
    closeSettingsUI();
  };
  $("settingsBtn").addEventListener("click", () => {
    lastSettingsFocus = document.activeElement;
    if (settingsFavCount) settingsFavCount.textContent = String(favorites.size);
    showSettingsView("main", { fromPopstate: true });
    if (!settingsHistoryPushed) {
      history.pushState({ mywallsOverlay: "settings" }, "", location.href);
      settingsHistoryPushed = true;
    }
    settingsBackdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    setTimeout(() => { try { $("closeSettings").focus(); } catch {} }, 60);
  });
  const openThemesBtn = $("openThemesBtn");
  const backToSettingsBtn = $("backToSettingsBtn");
  const closeSettingsThemes = $("closeSettingsThemes");
  const tpApplyBtn = $("tpApplyBtn");
  const tpCancelBtn = $("tpCancelBtn");
  const themeGridEl = $("themeGrid");
  if (openThemesBtn) openThemesBtn.addEventListener("click", () => showSettingsView("themes"));
  if (backToSettingsBtn) backToSettingsBtn.addEventListener("click", backToSettingsMain);
  if (closeSettingsThemes) closeSettingsThemes.addEventListener("click", closeSettings);
  if (tpApplyBtn) tpApplyBtn.addEventListener("click", commitDraftTheme);
  if (tpCancelBtn) tpCancelBtn.addEventListener("click", backToSettingsMain);
  document.querySelectorAll("[data-tp-frame]").forEach((btn) => {
    btn.addEventListener("click", () => setPreviewFrame(btn.dataset.tpFrame));
  });
  if (themeGridEl) {
    themeGridEl.addEventListener("keydown", (e) => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Enter"].includes(e.key)) return;
      const cards = [...themeGridEl.querySelectorAll("[data-theme-choice]")];
      if (!cards.length) return;
      if (e.key === "Enter") {
        e.preventDefault();
        commitDraftTheme();
        return;
      }
      e.preventDefault();
      const idx = Math.max(0, cards.findIndex((c) => c.dataset.themeChoice === draftThemeId));
      const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? 2 : -2;
      const next = cards[Math.min(cards.length - 1, Math.max(0, idx + delta))];
      if (next) {
        previewTheme(next.dataset.themeChoice);
        next.focus();
      }
    });
  }
  const dynViewerToggle = $("dynViewerToggle");
  if (dynViewerToggle) {
    dynViewerToggle.setAttribute("aria-checked", String(dynamicViewerEnabled));
    dynViewerToggle.addEventListener("click", () => {
      dynamicViewerEnabled = !dynamicViewerEnabled;
      dynViewerToggle.setAttribute("aria-checked", String(dynamicViewerEnabled));
      try { localStorage.setItem(DYN_VIEWER_KEY, dynamicViewerEnabled ? "1" : "0"); } catch {}
      if (activeModalIdx >= 0 && filtered[activeModalIdx]) applyViewerDynamicTheme(filtered[activeModalIdx]);
      else clearViewerDynamicTheme();
      showToast(dynamicViewerEnabled ? "Dynamic viewer colors enabled" : "Viewer uses app theme");
    });
  }
  const glassBlurToggle = $("glassBlurToggle");
  if (glassBlurToggle) {
    glassBlurToggle.setAttribute("aria-checked", String(glassBlurEnabled));
    glassBlurToggle.addEventListener("click", () => {
      glassBlurEnabled = !glassBlurEnabled;
      glassBlurToggle.setAttribute("aria-checked", String(glassBlurEnabled));
      document.documentElement.dataset.glassQuality = glassBlurEnabled ? "full" : "light";
      try { localStorage.setItem(GLASS_QUALITY_KEY, glassBlurEnabled ? "full" : "light"); } catch {}
      showToast(glassBlurEnabled ? "Live frosted blur enabled" : "Light glass mode enabled (faster)");
    });
  }
  if (sysDarkSelect) {
    sysDarkSelect.addEventListener("change", () => {
      if (sysDarkSelect.value === "frosted-glass") {
        const ok = confirm(
          "Use Frosted Glass for System Dark?\n\n" +
          "This theme uses live frosted blur effects and can be heavier on performance and battery on older or budget devices."
        );
        if (!ok) {
          sysDarkSelect.value = getSysPair().darkId;
          return;
        }
      }
      try { localStorage.setItem(SYS_DARK_KEY, sysDarkSelect.value); } catch {}
      applyTheme("system");
    });
  }
  if (sysLightSelect) {
    sysLightSelect.addEventListener("change", () => {
      try { localStorage.setItem(SYS_LIGHT_KEY, sysLightSelect.value); } catch {}
      applyTheme("system");
    });
  }
  document.querySelectorAll("[data-quick-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.dataset.quickTheme;
      const eff = getEffectiveThemeId(q);
      const def = THEME_MAP.get(eff);
      if (def) triggerThemeWipe(btn, def[5]);
      applyTheme(q);
    });
  });
  document.querySelectorAll("[data-theme-cat]").forEach((chip) => {
    chip.addEventListener("click", () => {
      activeThemeCat = chip.dataset.themeCat;
      document.querySelectorAll("[data-theme-cat]").forEach((c) => {
        const on = c === chip;
        c.classList.toggle("active", on);
        c.setAttribute("aria-selected", String(on));
      });
      renderThemeGrid();
    });
  });
  $("closeSettings").addEventListener("click", closeSettings);
  settingsBackdrop.addEventListener("click", (e) => { if (e.target === settingsBackdrop) closeSettings(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (fontBrowserBackdrop && fontBrowserBackdrop.classList.contains("open")) {
        closeFontBrowser();
        return;
      }
      if (settingsBackdrop.classList.contains("open")) {
        if (settingsThemesView && !settingsThemesView.hidden) backToSettingsMain();
        else closeSettings();
      }
    }
  });

  // Intercept Android/browser/Mouse4/Mouse5 Back & Forward gestures cleanly across every layer until Home (then exit)
  window.addEventListener("popstate", (e) => {
    if (settingsBackdrop.classList.contains("open")) {
      if (!popClosingSettingsAll && settingsThemesView && !settingsThemesView.hidden && themesHistoryPushed) {
        themesHistoryPushed = false;
        showSettingsView("main", { fromPopstate: true });
        return;
      }
      popClosingSettingsAll = false;
      themesHistoryPushed = false;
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
      const targetOverlay = e.state && e.state.mywallsOverlay;
      if (!popClosingViewerAll && modalBackdrop.classList.contains("in-details") && targetOverlay === "viewer") {
        detailsHistoryPushed = false;
        closeDetailsSheet({ fromPopstate: true });
        return;
      }
      popClosingViewerAll = false;
      detailsHistoryPushed = false;
      viewerHistoryPushed = false;
      const fn = afterViewerClose;
      afterViewerClose = null;
      closeModalUI(Boolean(fn));
      if (fn) fn();
      return;
    }
    if (searchDrawer && searchDrawer.classList.contains("open") && searchHistoryPushed) {
      searchHistoryPushed = false;
      setSearchDrawerOpen(false, { fromPopstate: true });
      return;
    }
    const st = e.state;
    if (st && st.mywallsView === "morelike" && st.key) {
      const pool = [...(loadedSources.mobile || []), ...(loadedSources.pc || []), ...activeItems];
      const found = pool.find((x) => itemKey(x) === st.key);
      if (found) {
        moreLikeItem = found;
        moreLikeList = rankSimilarAll(found);
        applyFilters();
        window.scrollTo({ top: 0 });
      }
      return;
    }
    if (moreLikeItem) {
      moreLikeItem = null;
      moreLikeList = null;
      applyFilters();
      if (typeof scrollBeforeMoreLike === "number") {
        const y = scrollBeforeMoreLike;
        scrollBeforeMoreLike = null;
        requestAnimationFrame(() => window.scrollTo({ top: y }));
      }
      return;
    }
    const nextMode = (st && st.mywallsMode) ? st.mywallsMode : "all";
    nonHomeDepth = (st && typeof st.depth === "number") ? st.depth : 0;
    if (nextMode !== currentMode) {
      switchMode(nextMode, { fromPopstate: true });
    }
  });
  if (mqLightScheme) mqLightScheme.addEventListener("change", () => {
    let saved = "dark";
    try { saved = localStorage.getItem(THEME_KEY) || "dark"; } catch {}
    if (saved === "system") applyTheme("system");
  });

  // Favorites Backup / Restore
  $("exportFavsBtn").addEventListener("click", () => {
    if (!favorites.size) { showToast("No favorites to back up yet"); return; }
    const blob = new Blob([JSON.stringify([...favorites], null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const dlUrl = URL.createObjectURL(blob);
    a.href = dlUrl; a.download = "mywalls-favorites.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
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
      syncVisibleFavStates();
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
      favorites.clear(); saveFavs(); syncVisibleFavStates();
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "CLEAR_FAVS" });
      }
      if (currentMode === "favorites") { activeItems = []; renderCategoryChips(); applyFilters(); }
      showToast("Cleared favorites");
    }
  });

  const TAB_ORDER = { all: 0, mobile: 1, pc: 2, favorites: 3, recent: 4 };
  let tabAnimTimer = null;
  function animateTabTransition(fromMode, toMode) {
    if (prefersReducedMotion() || fromMode === toMode) return;
    const cls = (TAB_ORDER[toMode] ?? 0) >= (TAB_ORDER[fromMode] ?? 0) ? "tab-enter-right" : "tab-enter-left";
    const targets = [$("mainContent"), bentoShowcase, heroCard].filter(Boolean);
    clearTimeout(tabAnimTimer);
    for (const el of targets) {
      el.classList.remove("tab-enter-right", "tab-enter-left");
    }
    requestAnimationFrame(() => {
      for (const el of targets) {
        if (!el.hidden) el.classList.add(cls);
      }
      tabAnimTimer = setTimeout(() => {
        for (const el of targets) el.classList.remove("tab-enter-right", "tab-enter-left");
      }, 340);
    });
  }

  // Wire navigation (desktop tabs + mobile scope pill + floating split bottom dock) with per-tab scroll memory & side-by-side slide transition
  const switchMode = (m, opts = {}) => {
    if (currentMode !== m) {
      const prevMode = currentMode;
      tabScrollY[prevMode] = window.scrollY;
      pendingRestoreScroll = typeof tabScrollY[m] === "number" ? tabScrollY[m] : 0;
      if (!opts.fromPopstate && m === "all" && nonHomeDepth > 0 && !searchHistoryPushed) {
        const backSteps = -nonHomeDepth;
        nonHomeDepth = 0;
        history.go(backSteps);
        return;
      }
      const pushHistory = !opts.fromPopstate && m !== "all";
      if (pushHistory) nonHomeDepth++;
      loadMode(m, { fromPopstate: opts.fromPopstate, pushHistory });
      animateTabTransition(prevMode, m);
    } else if (!opts.fromPopstate && window.scrollY > 40) {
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

  // Hero click + arrow buttons + touch swipe carousel
  if (heroCard) {
    const heroPrevBtn = $("heroPrevBtn");
    const heroNextBtn = $("heroNextBtn");
    if (heroPrevBtn) {
      heroPrevBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (heroItems.length > 1) {
          showHeroSlide(heroSlideIdx - 1, -1);
          startHeroTimer();
        }
      });
    }
    if (heroNextBtn) {
      heroNextBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (heroItems.length > 1) {
          showHeroSlide(heroSlideIdx + 1, 1);
          startHeroTimer();
        }
      });
    }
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
    heroCard.addEventListener("mouseenter", stopHeroTimer);
    heroCard.addEventListener("mouseleave", startHeroTimer);
    heroCard.addEventListener("focusin", stopHeroTimer);
    heroCard.addEventListener("focusout", startHeroTimer);
    heroCard.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" && heroItems.length > 1) {
        e.preventDefault();
        showHeroSlide(heroSlideIdx + 1, 1);
      } else if (e.key === "ArrowLeft" && heroItems.length > 1) {
        e.preventDefault();
        showHeroSlide(heroSlideIdx - 1, -1);
      } else if ((e.key === "Enter" || e.key === " ") && e.target === heroCard && heroItem) {
        e.preventDefault();
        const idx = filtered.findIndex((it) => itemKey(it) === itemKey(heroItem));
        if (idx >= 0) openModal(idx);
      }
    });
    heroCard.addEventListener("click", (e) => {
      if (hSwiped || e.target.closest(".hero-dot, .hero-nav-btn")) { hSwiped = false; return; }
      if (!heroItem) return;
      const idx = filtered.findIndex((it) => itemKey(it) === itemKey(heroItem));
      if (idx >= 0) openModal(idx);
    });
  }
  if (bentoShuffleBtn) {
    bentoShuffleBtn.addEventListener("click", () => {
      bentoSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
      renderBento(true);
    });
  }
  if (dockSearchBtn && searchDrawer) {
    dockSearchBtn.addEventListener("click", () => {
      setSearchDrawerOpen(!searchDrawer.classList.contains("open"));
    });
  }
  if (reshuffleBtn) {
    reshuffleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      moreLikeItem = null; moreLikeList = null; scrollBeforeMoreLike = null;
      shuffleSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
      sortSelect.value = "random";
      applyFilters();
      showToast("Shuffled!");
    });
  }
  if (copyFilterLinkBtn) {
    copyFilterLinkBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const url = new URL(location.href);
      url.searchParams.delete("w");
      const flashCopied = () => {
        copyFilterLinkBtn.classList.add("is-copied");
        copyFilterLinkBtn.textContent = "Copied!";
        clearTimeout(copyFilterLinkBtn._t);
        copyFilterLinkBtn._t = setTimeout(() => {
          copyFilterLinkBtn.classList.remove("is-copied");
          copyFilterLinkBtn.textContent = "Share view";
        }, 1600);
      };
      try {
        await navigator.clipboard.writeText(url.toString());
        flashCopied();
        showToast("View link copied!");
      } catch {
        prompt("Copy filtered view URL:", url.toString());
      }
    });
  }
  if (quickResetBtn) {
    quickResetBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      resetAllFilters();
    });
  }

  let searchTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    moreLikeItem = null; moreLikeList = null;
    renderSuggestions();
    searchTimer = setTimeout(applyFilters, 150);
  });
  searchInput.addEventListener("keydown", (e) => {
    const items = suggestList.querySelectorAll(".suggest-item");
    if (e.key === "Enter" && (!suggestList.classList.contains("open") || suggestActive < 0)) {
      recordRecentSearch(searchInput.value);
      suggestList.classList.remove("open");
      applyFilters();
      return;
    }
    if (!suggestList.classList.contains("open") || !items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      suggestActive = (suggestActive + 1) % items.length;
      items.forEach((el, i) => el.classList.toggle("active", i === suggestActive));
      items[suggestActive].scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      suggestActive = (suggestActive - 1 + items.length) % items.length;
      items.forEach((el, i) => el.classList.toggle("active", i === suggestActive));
      items[suggestActive].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && suggestActive >= 0 && items[suggestActive]) {
      e.preventDefault();
      searchInput.value = items[suggestActive].textContent.trim();
      suggestList.classList.remove("open");
      suggestActive = -1;
      recordRecentSearch(searchInput.value);
      applyFilters();
    } else if (e.key === "Escape") {
      suggestList.classList.remove("open");
      suggestActive = -1;
    }
  });
  searchInput.addEventListener("blur", () => {
    if (searchInput.value.trim().length >= 2) recordRecentSearch(searchInput.value);
    setTimeout(() => suggestList.classList.remove("open"), 150);
  });
  clearSearch.addEventListener("click", () => { moreLikeItem = null; moreLikeList = null; searchInput.value = ""; suggestList.classList.remove("open"); applyFilters(); searchInput.focus(); });

  if (searchToggleBtn && searchDrawer) {
    searchToggleBtn.addEventListener("click", () => {
      setSearchDrawerOpen(!searchDrawer.classList.contains("open"));
    });
  }
  if (deskFilterBtn && searchDrawer) {
    deskFilterBtn.addEventListener("click", () => {
      setSearchDrawerOpen(!searchDrawer.classList.contains("open"));
    });
  }
  if (deskSearchInput) {
    deskSearchInput.addEventListener("input", () => {
      searchInput.value = deskSearchInput.value;
      if (deskSearchClear) deskSearchClear.hidden = deskSearchInput.value.trim().length === 0;
      clearTimeout(searchTimer);
      moreLikeItem = null; moreLikeList = null;
      searchTimer = setTimeout(applyFilters, 150);
    });
    deskSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        searchInput.value = deskSearchInput.value;
        recordRecentSearch(deskSearchInput.value);
        applyFilters();
      } else if (e.key === "Escape") {
        if (deskSearchInput.value) {
          deskSearchInput.value = "";
          searchInput.value = "";
          if (deskSearchClear) deskSearchClear.hidden = true;
          applyFilters();
        } else {
          deskSearchInput.blur();
        }
      }
    });
  }
  if (deskSearchClear) {
    deskSearchClear.addEventListener("click", () => {
      moreLikeItem = null; moreLikeList = null;
      searchInput.value = "";
      if (deskSearchInput) { deskSearchInput.value = ""; deskSearchInput.focus(); }
      deskSearchClear.hidden = true;
      applyFilters();
    });
  }
  if (deskSortSelect) {
    deskSortSelect.addEventListener("change", () => {
      sortSelect.value = deskSortSelect.value;
      if (sortSelect.value === "random") shuffleSeed = ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0) || 1;
      applyFilters();
    });
  }
  if (deskAspectSelect) {
    deskAspectSelect.addEventListener("change", () => {
      aspectFilter.value = deskAspectSelect.value;
      applyFilters();
    });
  }
  if (deskAiBtn) {
    syncDeskAiBtn();
    deskAiBtn.addEventListener("click", () => {
      aiFilterMode = aiFilterMode === "all" ? "gen" : aiFilterMode === "gen" ? "sus" : "all";
      try { localStorage.setItem(AI_FILTER_KEY, aiFilterMode); } catch {}
      syncDeskAiBtn();
      applyFilters();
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
  const railPrevBtn = $("railPrevBtn");
  const railNextBtn = $("railNextBtn");
  if (railPrevBtn) railPrevBtn.addEventListener("click", () => stepModal(-1));
  if (railNextBtn) railNextBtn.addEventListener("click", () => stepModal(1));
  const deskPrevBtn = $("deskPrevBtn");
  const deskNextBtn = $("deskNextBtn");
  if (deskPrevBtn) deskPrevBtn.addEventListener("click", (e) => { e.stopPropagation(); stepModal(-1); });
  if (deskNextBtn) deskNextBtn.addEventListener("click", (e) => { e.stopPropagation(); stepModal(1); });

  // True Slide-Up Details Sheet / Desktop Info Drawer controls
  const viewerSheet = $("viewerSheet");
  const viewerSheetScrim = $("viewerSheetScrim");
  const deskInfoBtn = $("deskInfoBtn");
  const syncDeskInfoBtn = (open) => {
    if (!deskInfoBtn) return;
    deskInfoBtn.classList.toggle("active", open);
    deskInfoBtn.setAttribute("aria-pressed", String(open));
  };
  const openDetailsSheet = () => {
    if (pendingDetailsItem) populateDetailsSheet(pendingDetailsItem);
    const wasOpen = modalBackdrop.classList.contains("in-details");
    modalBackdrop.classList.remove("chrome-hidden");
    modalBackdrop.classList.add("in-details");
    syncDeskInfoBtn(true);
    if (viewerSheet) viewerSheet.scrollTop = 0;
    if (!wasOpen && !detailsHistoryPushed) {
      history.pushState({ mywallsOverlay: "details" }, "", location.href);
      detailsHistoryPushed = true;
    }
  };
  const closeDetailsSheet = (opts = {}) => {
    const isFromPop = Boolean(opts && opts.fromPopstate);
    if (!isFromPop && detailsHistoryPushed) {
      history.back();
      return;
    }
    detailsHistoryPushed = false;
    modalBackdrop.classList.remove("in-details");
    syncDeskInfoBtn(false);
  };
  const scrollToDetails = () => {
    if (modalBackdrop.classList.contains("in-details")) closeDetailsSheet();
    else openDetailsSheet();
  };
  const deskFullscreenBtn = $("deskFullscreenBtn");
  if (deskFullscreenBtn) deskFullscreenBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleTrueFullscreen(); });

  // Desktop OS Taskbar / Dock Mockup Preview (Off → Windows 11 → macOS)
  const osMockup = $("osMockup");
  const deskMockupBtn = $("deskMockupBtn");
  let osMockupMode = "off";
  function setOsMockup(mode, silent = false) {
    osMockupMode = mode === "win11" || mode === "macos" ? mode : "off";
    if (osMockup) osMockup.dataset.os = osMockupMode;
    if (deskMockupBtn) {
      deskMockupBtn.classList.toggle("active", osMockupMode !== "off");
      deskMockupBtn.setAttribute("aria-pressed", String(osMockupMode !== "off"));
      deskMockupBtn.title = osMockupMode === "win11" ? "Mockup: Windows 11" : osMockupMode === "macos" ? "Mockup: macOS" : "Taskbar preview";
    }
    if (!silent && osMockupMode !== "off") {
      showToast(osMockupMode === "win11" ? "Preview: Windows 11 taskbar" : "Preview: macOS dock");
    }
  }
  function cycleOsMockup() {
    setOsMockup(osMockupMode === "off" ? "win11" : osMockupMode === "win11" ? "macos" : "off");
  }
  if (deskMockupBtn) deskMockupBtn.addEventListener("click", (e) => { e.stopPropagation(); cycleOsMockup(); });

  // Desktop Viewer Slideshow / Ambient Mode (10s interval with GPU scaleX progress bar)
  const deskSlideshowBtn = $("deskSlideshowBtn");
  const slideshowBar = $("slideshowBar");
  const slideshowFill = $("slideshowFill");
  const SLIDESHOW_MS = 10000;
  let slideshowTimer = null;
  let slideshowActive = false;
  function restartSlideshowBar() {
    if (!slideshowFill) return;
    slideshowFill.classList.remove("is-running");
    void slideshowFill.getBoundingClientRect();
    if (slideshowActive) slideshowFill.classList.add("is-running");
  }
  function syncSlideshowBtn() {
    if (!deskSlideshowBtn) return;
    deskSlideshowBtn.classList.toggle("active", slideshowActive);
    deskSlideshowBtn.setAttribute("aria-pressed", String(slideshowActive));
    const play = deskSlideshowBtn.querySelector(".ss-play-icon");
    const pause = deskSlideshowBtn.querySelector(".ss-pause-icon");
    if (play) play.hidden = slideshowActive;
    if (pause) pause.hidden = !slideshowActive;
  }
  function stopSlideshow(silent = false) {
    if (!slideshowActive && !slideshowTimer) return;
    slideshowActive = false;
    clearInterval(slideshowTimer);
    slideshowTimer = null;
    if (slideshowBar) slideshowBar.hidden = true;
    if (slideshowFill) slideshowFill.classList.remove("is-running");
    syncSlideshowBtn();
    if (!silent) showToast("Slideshow paused");
  }
  function startSlideshow() {
    if (!modalBackdrop.classList.contains("open") || filtered.length < 2) return;
    slideshowActive = true;
    if (modalBackdrop.classList.contains("in-details")) closeDetailsSheet();
    modalBackdrop.classList.add("chrome-hidden");
    if (slideshowBar) slideshowBar.hidden = false;
    syncSlideshowBtn();
    restartSlideshowBar();
    clearInterval(slideshowTimer);
    slideshowTimer = setInterval(() => {
      if (!slideshowActive || !modalBackdrop.classList.contains("open")) { stopSlideshow(true); return; }
      stepModal(1);
      restartSlideshowBar();
    }, SLIDESHOW_MS);
    showToast("Slideshow playing");
  }
  function toggleSlideshow() {
    if (slideshowActive) stopSlideshow();
    else startSlideshow();
  }
  if (deskSlideshowBtn) deskSlideshowBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleSlideshow(); });

  // Grid Density buttons inside Settings (persisted, desktop-only)
  document.querySelectorAll(".density-btn").forEach((btn) => {
    const on = btn.dataset.density === gridDensity;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.addEventListener("click", () => setGridDensity(btn.dataset.density));
  });

  // Clean up removed Design Styles state for returning users + Google Fonts loader
  try { localStorage.removeItem("mywalls_design_v1"); delete document.documentElement.dataset.design; } catch {}
  const fontPresetSelect = $("fontPresetSelect");
  const customFontInput = $("customFontInput");
  const applyFontBtn = $("applyFontBtn");
  const resetFontBtn = $("resetFontBtn");

  function syncFontUI(name) {
    if (fontPresetSelect) {
      const hasOpt = [...fontPresetSelect.options].some((o) => o.value === name);
      fontPresetSelect.value = hasOpt ? name : "";
    }
    if (customFontInput) customFontInput.value = name || "";
  }
  async function applyGoogleFont(rawName, opts = {}) {
    const name = String(rawName || "").trim().replace(/['"<>]/g, "");
    const existing = document.getElementById("customGoogleFontLink");
    if (!name) {
      if (existing) existing.remove();
      document.documentElement.style.removeProperty("--font");
      try { localStorage.removeItem(CUSTOM_FONT_KEY); } catch {}
      syncFontUI("");
      if (!opts.silent) showToast("Font reset to Plus Jakarta Sans");
      return;
    }
    const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, "+")}:wght@400;500;600;700;800&display=swap`;
    let link = existing;
    if (!link) {
      link = document.createElement("link");
      link.id = "customGoogleFontLink";
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    const sameHref = link.getAttribute("href") === href;
    const loadDone = sameHref
      ? Promise.resolve(true)
      : new Promise((resolve) => {
          link.onload = () => resolve(true);
          link.onerror = () => resolve(false);
        });
    if (!sameHref) link.href = href;
    document.documentElement.style.setProperty("--font", `${JSON.stringify(name)}, "Plus Jakarta Sans", system-ui, sans-serif`);
    try { localStorage.setItem(CUSTOM_FONT_KEY, name); } catch {}
    syncFontUI(name);
    if (!opts.silent) {
      const ok = await Promise.race([loadDone, new Promise((r) => setTimeout(() => r(null), 4000))]);
      if (ok === false) {
        showToast(`Font "${name}" not found on Google Fonts`);
      } else {
        showToast(`Font: ${name}`);
      }
    }
  }
  try { syncFontUI(localStorage.getItem(CUSTOM_FONT_KEY) || ""); } catch {}
  if (fontPresetSelect) {
    fontPresetSelect.addEventListener("change", () => applyGoogleFont(fontPresetSelect.value));
  }
  if (applyFontBtn && customFontInput) {
    applyFontBtn.addEventListener("click", () => applyGoogleFont(customFontInput.value));
    customFontInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); applyGoogleFont(customFontInput.value); }
    });
  }
  if (resetFontBtn) {
    resetFontBtn.addEventListener("click", () => applyGoogleFont(""));
  }

  // Full Google Fonts Browser (lazy-loads all 1,961 families from ./google-fonts.json?v=101 on open)
  const browseFontsBtn = $("browseFontsBtn");
  const fontBrowserBackdrop = $("fontBrowserBackdrop");
  const closeFontBrowserBtn = $("closeFontBrowser");
  const fontBrowserSearch = $("fontBrowserSearch");
  const fontBrowserList = $("fontBrowserList");
  const fontBrowserCount = $("fontBrowserCount");
  const fontBrowserMore = $("fontBrowserMore");
  const fontBrowserReset = $("fontBrowserReset");
  const FONT_CAT_NAMES = { s: "Sans", e: "Serif", d: "Display", m: "Mono", h: "Script" };
  let allGoogleFonts = null;
  let fontBrowserCat = "";
  let fontBrowserShown = 48;
  let fontBrowserFiltered = [];
  const loadedPreviewFonts = new Set();
  let pendingPreviewQueue = new Set();
  let previewFlushTimer = null;
  let fontRowObserver = null;

  function flushFontPreviews() {
    previewFlushTimer = null;
    if (!pendingPreviewQueue.size) return;
    const batch = [...pendingPreviewQueue];
    pendingPreviewQueue.clear();
    const families = batch.map((n) => `family=${encodeURIComponent(n).replace(/%20/g, "+")}`).join("&");
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${families}&text=${encodeURIComponent("MyWallsAaBb123")}&display=swap`;
    document.head.appendChild(link);
  }
  function queueFontPreview(name) {
    if (!name || loadedPreviewFonts.has(name)) return;
    loadedPreviewFonts.add(name);
    pendingPreviewQueue.add(name);
    if (!previewFlushTimer) previewFlushTimer = setTimeout(flushFontPreviews, 90);
  }
  function getActiveFontName() {
    try { return localStorage.getItem(CUSTOM_FONT_KEY) || ""; } catch { return ""; }
  }
  function renderFontBrowserList(resetScroll = false) {
    if (!fontBrowserList || !allGoogleFonts) return;
    const q = (fontBrowserSearch ? fontBrowserSearch.value : "").trim().toLowerCase();
    fontBrowserFiltered = allGoogleFonts.filter((item) => {
      if (fontBrowserCat && item.c !== fontBrowserCat) return false;
      if (q && !item.n.toLowerCase().includes(q)) return false;
      return true;
    });
    if (fontBrowserCount) {
      fontBrowserCount.textContent = `${fontBrowserFiltered.length} of ${allGoogleFonts.length} Google Fonts`;
    }
    if (fontRowObserver) fontRowObserver.disconnect();
    fontRowObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const name = entry.target.dataset.font;
        if (name) queueFontPreview(name);
        fontRowObserver.unobserve(entry.target);
      }
    }, { root: fontBrowserList, rootMargin: "180px" });

    const slice = fontBrowserFiltered.slice(0, fontBrowserShown);
    const active = getActiveFontName();
    fontBrowserList.innerHTML = "";
    if (!slice.length) {
      const empty = document.createElement("div");
      empty.className = "font-browser-empty";
      empty.textContent = "No matching fonts found.";
      fontBrowserList.appendChild(empty);
    } else {
      const frag = document.createDocumentFragment();
      for (const item of slice) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `font-row${active === item.n ? " active" : ""}`;
        btn.dataset.font = item.n;
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", String(active === item.n));

        const head = document.createElement("div");
        head.className = "font-row-head";
        const nameEl = document.createElement("span");
        nameEl.className = "font-row-name";
        nameEl.textContent = item.n;
        const catEl = document.createElement("span");
        catEl.className = "font-row-cat";
        catEl.textContent = FONT_CAT_NAMES[item.c] || "Sans";
        head.append(nameEl, catEl);

        const sample = document.createElement("span");
        sample.className = "font-row-sample";
        sample.style.fontFamily = `${JSON.stringify(item.n)}, "Plus Jakarta Sans", sans-serif`;
        sample.textContent = "MyWalls Aa Bb 123";

        btn.append(head, sample);
        btn.addEventListener("click", () => {
          applyGoogleFont(item.n);
          fontBrowserList.querySelectorAll(".font-row.active").forEach((el) => {
            el.classList.remove("active");
            el.setAttribute("aria-selected", "false");
          });
          btn.classList.add("active");
          btn.setAttribute("aria-selected", "true");
        });
        frag.appendChild(btn);
        fontRowObserver.observe(btn);
      }
      fontBrowserList.appendChild(frag);
    }
    if (fontBrowserMore) {
      const rem = fontBrowserFiltered.length - slice.length;
      fontBrowserMore.hidden = rem <= 0;
      if (rem > 0) fontBrowserMore.textContent = `Show more (${rem} left)`;
    }
    if (resetScroll) fontBrowserList.scrollTop = 0;
  }
  async function openFontBrowser() {
    if (!fontBrowserBackdrop) return;
    fontBrowserBackdrop.classList.add("open");
    fontBrowserBackdrop.setAttribute("aria-hidden", "false");
    setTimeout(() => { try { fontBrowserSearch && fontBrowserSearch.focus(); } catch {} }, 40);
    if (!allGoogleFonts) {
      if (fontBrowserCount) fontBrowserCount.textContent = "Loading catalog…";
      try {
        const res = await fetch("./google-fonts.json?v=101");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        allGoogleFonts = await res.json();
      } catch {
        if (fontBrowserCount) fontBrowserCount.textContent = "Could not load catalog";
        return;
      }
    }
    fontBrowserShown = 48;
    renderFontBrowserList(true);
  }
  function closeFontBrowser() {
    if (!fontBrowserBackdrop) return;
    fontBrowserBackdrop.classList.remove("open");
    fontBrowserBackdrop.setAttribute("aria-hidden", "true");
    if (previewFlushTimer) {
      clearTimeout(previewFlushTimer);
      previewFlushTimer = null;
      for (const n of pendingPreviewQueue) loadedPreviewFonts.delete(n);
      pendingPreviewQueue.clear();
    }
    if (fontRowObserver) { fontRowObserver.disconnect(); fontRowObserver = null; }
  }
  if (browseFontsBtn) browseFontsBtn.addEventListener("click", openFontBrowser);
  if (closeFontBrowserBtn) closeFontBrowserBtn.addEventListener("click", closeFontBrowser);
  if (fontBrowserBackdrop) {
    fontBrowserBackdrop.addEventListener("click", (e) => { if (e.target === fontBrowserBackdrop) closeFontBrowser(); });
  }
  if (fontBrowserSearch) {
    let fTimer = null;
    fontBrowserSearch.addEventListener("input", () => {
      clearTimeout(fTimer);
      fTimer = setTimeout(() => { fontBrowserShown = 48; renderFontBrowserList(true); }, 100);
    });
  }
  if (fontBrowserMore) {
    fontBrowserMore.addEventListener("click", () => { fontBrowserShown += 48; renderFontBrowserList(false); });
  }
  if (fontBrowserReset) {
    fontBrowserReset.addEventListener("click", () => {
      applyGoogleFont("");
      if (fontBrowserList) {
        fontBrowserList.querySelectorAll(".font-row.active").forEach((el) => {
          el.classList.remove("active");
          el.setAttribute("aria-selected", "false");
        });
      }
    });
  }
  document.querySelectorAll(".font-cat-row [data-fcat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      fontBrowserCat = btn.dataset.fcat || "";
      document.querySelectorAll(".font-cat-row [data-fcat]").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      fontBrowserShown = 48;
      renderFontBrowserList(true);
    });
  });

  if (deskInfoBtn) deskInfoBtn.addEventListener("click", scrollToDetails);
  $("detailsBtn").addEventListener("click", openDetailsSheet);
  $("swipeCue").addEventListener("click", openDetailsSheet);
  if (viewerSheetScrim) viewerSheetScrim.addEventListener("click", () => closeDetailsSheet());
  const collapseDetailsBtn = $("collapseDetailsBtn");
  const collapseSheetHandle = $("collapseSheetHandle");
  if (collapseDetailsBtn) collapseDetailsBtn.addEventListener("click", () => closeDetailsSheet());
  if (collapseSheetHandle) collapseSheetHandle.addEventListener("click", () => closeDetailsSheet());

  // Swipe UP on bottom viewer card to open Details sheet
  const viewerCardEl = $("viewerCard");
  if (viewerCardEl) {
    let vcY = 0;
    viewerCardEl.addEventListener("touchstart", (e) => { if (e.touches.length === 1) vcY = e.touches[0].clientY; }, { passive: true });
    viewerCardEl.addEventListener("touchend", (e) => {
      if (e.changedTouches.length === 1 && vcY - e.changedTouches[0].clientY > 42) openDetailsSheet();
    }, { passive: true });
  }
  // Swipe DOWN at top of Details sheet to dismiss
  if (viewerSheet) {
    let vsY = 0;
    viewerSheet.addEventListener("touchstart", (e) => { if (e.touches.length === 1) vsY = e.touches[0].clientY; }, { passive: true });
    viewerSheet.addEventListener("touchend", (e) => {
      if (viewerSheet.scrollTop <= 2 && e.changedTouches[0].clientY - vsY > 64) closeDetailsSheet();
    }, { passive: true });
  }

  // Instant, zero-double-tap stage handler (handles clean touch taps on touchend, mouse clicks on click)
  let tapTimer = null;
  let lastTapAt = 0;
  let lastTouchTapHandledAt = 0;
  let touchMovedThisGesture = false;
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
  function handleStageTap(clientX, clientY) {
    if (modalBackdrop.classList.contains("in-details")) {
      clearTimeout(tapTimer);
      lastTapAt = 0;
      closeDetailsSheet();
      return;
    }
    const now = Date.now();
    if (lastTapAt && now - lastTapAt < 220) {
      clearTimeout(tapTimer);
      lastTapAt = 0;
      toggleZoom(clientX, clientY);
      return;
    }
    lastTapAt = now;
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => {
      lastTapAt = 0;
      modalBackdrop.classList.toggle("chrome-hidden");
    }, 220);
  }
  const mediaStageTap = $("modalMedia");
  mediaStageTap.addEventListener("click", (e) => {
    // Skip synthetic click fired right after a touch tap/swipe already handled on touchend
    if (Date.now() - lastTouchTapHandledAt < 500) return;
    if (zoomPan.dragging || zoomPan.pinching || touchDraggingX) return;
    handleStageTap(e.clientX, e.clientY);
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

  // Trackpad pinch-to-zoom on desktop (ctrl + wheel) + horizontal/Shift wheel step between wallpapers
  const mediaEl = $("modalMedia");
  let lastWheelStepAt = 0;
  mediaEl.addEventListener("wheel", (e) => {
    if (!modalBackdrop.classList.contains("open")) return;
    if (e.ctrlKey) {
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
      return;
    }
    if (!zoomPan.zoomed && filtered.length > 1) {
      const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2 ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
      if (Math.abs(horiz) >= 24 && Date.now() - lastWheelStepAt > 340) {
        e.preventDefault();
        lastWheelStepAt = Date.now();
        stepModal(horiz > 0 ? 1 : -1);
      }
    }
  }, { passive: false });

  // Two-finger pinch zoom + 1-finger pan when zoomed + live horizontal swipe carousel + swipe DOWN to close
  let touchStartX = 0;
  let touchStartY = 0;
  let touchDraggingX = false;
  let touchDraggingY = false;
  let touchDraggingUp = false;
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
    g.decoding = "async";
    const gCdn = thumbUrl(nb);
    const gRaw = thumbFallbackUrl(nb);
    if (gRaw !== gCdn) g.addEventListener("error", () => { g.src = gRaw; }, { once: true });
    g.src = gCdn;
    mediaEl.insertBefore(g, modalImg.nextSibling);
    dragGhost = g;
    dragGhostDir = dir;
    return g;
  }

  mediaEl.addEventListener("touchstart", (e) => {
    if (slideBusy) return;
    if (e.touches.length === 2) {
      touchMovedThisGesture = true;
      lastTouchTapHandledAt = Date.now();
      // Cancel any active horizontal swipe immediately when starting pinch
      if (touchDraggingX) {
        touchDraggingX = false;
        clearSwipeGhosts();
      }
      clearTimeout(tapTimer);
      lastTapAt = 0;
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
      touchMovedThisGesture = false;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchDraggingX = false;
      touchDraggingY = false;
      touchDraggingUp = false;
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
      const dx = e.touches[0].clientX - panStartX;
      const dy = e.touches[0].clientY - panStartY;
      if (Math.hypot(dx, dy) > 8) {
        zoomPan.dragging = true;
        touchMovedThisGesture = true;
      }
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
    if (Math.abs(dy) > 18) touchMovedThisGesture = true;
    if (!touchDraggingX && !touchDraggingY && !touchDraggingUp && !modalBackdrop.classList.contains("in-details") && dy > 22 && dy > Math.abs(dx) * 1.3) {
      touchDraggingY = true;
      touchMovedThisGesture = true;
      lastTouchTapHandledAt = Date.now();
      clearTimeout(tapTimer);
      lastTapAt = 0;
      modalImg.classList.add("dragging");
      modalImg.style.transition = "none";
    }
    if (!touchDraggingX && !touchDraggingY && !touchDraggingUp && !modalBackdrop.classList.contains("in-details") && dy < -22 && Math.abs(dy) > Math.abs(dx) * 1.3) {
      touchDraggingUp = true;
      touchMovedThisGesture = true;
      lastTouchTapHandledAt = Date.now();
      clearTimeout(tapTimer);
      lastTapAt = 0;
      modalImg.classList.add("dragging");
      modalImg.style.transition = "none";
    }
    if (touchDraggingUp) {
      const lift = Math.max(-52, dy * 0.25);
      modalImg.style.transform = `translate3d(0, ${lift}px, 0)`;
      return;
    }
    if (touchDraggingY) {
      const clampedDy = Math.max(0, dy);
      const scale = Math.max(0.84, 1 - clampedDy / 920);
      modalImg.style.transform = `translate3d(0, ${clampedDy}px, 0) scale(${scale})`;
      modalBackdrop.style.backgroundColor = `rgba(0, 0, 0, ${Math.max(0.25, 1 - clampedDy / 420).toFixed(3)})`;
      return;
    }
    if (!touchDraggingX && Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      touchDraggingX = true;
      touchMovedThisGesture = true;
      lastTouchTapHandledAt = Date.now();
      clearTimeout(tapTimer);
      lastTapAt = 0;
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
        lastTouchTapHandledAt = Date.now();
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
      const wasDrag = zoomPan.dragging || touchMovedThisGesture;
      lastTouchTapHandledAt = Date.now();
      setTimeout(() => { zoomPan.dragging = false; }, 0);
      if (!wasDrag && e.changedTouches.length === 1) {
        handleStageTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
      return;
    }
    if (slideBusy) {
      lastTouchTapHandledAt = Date.now();
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (touchDraggingX || touchDraggingY || touchDraggingUp) lastTouchTapHandledAt = Date.now();
    if (touchDraggingUp) {
      touchDraggingUp = false;
      modalImg.classList.remove("dragging");
      modalImg.style.transition = SWIPE_EASE;
      modalImg.style.transform = "translate3d(0, 0, 0)";
      setTimeout(() => { if (!touchDraggingY && !touchDraggingX && !touchDraggingUp && !slideBusy) modalImg.style.transition = ""; }, 440);
      if (dy < -65) openDetailsSheet();
      return;
    }
    if (touchDraggingY) {
      touchDraggingY = false;
      modalImg.classList.remove("dragging");
      if (dy > 110) {
        modalImg.style.transition = "transform 0.18s ease";
        modalImg.style.transform = `translate3d(0, ${Math.max(dy + 120, 260)}px, 0) scale(0.85)`;
        setTimeout(() => {
          modalBackdrop.style.backgroundColor = "";
          modalImg.style.transition = "";
          modalImg.style.transform = "";
          closeModal();
        }, 120);
      } else {
        modalImg.style.transition = SWIPE_EASE;
        modalImg.style.transform = "translate3d(0, 0, 0)";
        modalBackdrop.style.backgroundColor = "";
        setTimeout(() => { if (!touchDraggingY && !touchDraggingX && !slideBusy) modalImg.style.transition = ""; }, 440);
      }
      return;
    }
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
        setTimeout(() => { g.remove(); }, 440);
        dragGhost = null;
        dragGhostDir = 0;
      }
      setTimeout(() => { if (!touchDraggingX && !slideBusy) modalImg.style.transition = ""; }, 440);
      touchDraggingX = false;
    } else if (!touchMovedThisGesture && e.changedTouches.length === 1) {
      // Clean intentional tap: fire immediately without waiting for Android's delayed click event
      lastTouchTapHandledAt = Date.now();
      handleStageTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }
  }, { passive: true });
  mediaEl.addEventListener("touchcancel", () => {
    if (zoomPan.pinching) {
      zoomPan.pinching = false;
      applyZoomTransform(true);
      return;
    }
    if (touchDraggingY) {
      touchDraggingY = false;
      modalImg.classList.remove("dragging");
      modalImg.style.transition = SWIPE_EASE;
      modalImg.style.transform = "translate3d(0, 0, 0)";
      modalBackdrop.style.backgroundColor = "";
      return;
    }
    if (!touchDraggingX) return;
    modalImg.classList.remove("dragging");
    modalImg.style.transition = SWIPE_EASE;
    modalImg.style.transform = "translate3d(0, 0, 0)";
    clearSwipeGhosts();
    touchDraggingX = false;
  }, { passive: true });

  // Escape + viewer Left/Right arrow navigation only (keeps all system/browser shortcuts untouched)
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const uploadBackdrop = $("uploadBackdrop");
    if (settingsBackdrop.classList.contains("open") || (uploadBackdrop && uploadBackdrop.classList.contains("open"))) return;
    const tag = document.activeElement && document.activeElement.tagName;
    const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (modalBackdrop.classList.contains("open")) {
      if (e.key === "Escape") {
        if (slideshowActive) { stopSlideshow(); return; }
        if (modalBackdrop.classList.contains("in-details")) closeDetailsSheet();
        else closeModal();
      } else if (!inField && e.key === "ArrowLeft") {
        if (slideshowActive) restartSlideshowBar();
        stepModal(-1);
      } else if (!inField && e.key === "ArrowRight") {
        if (slideshowActive) restartSlideshowBar();
        stepModal(1);
      }
    } else if (e.key === "Escape" && searchDrawer && searchDrawer.classList.contains("open")) {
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
      updateHeroParallax();
      scrollTick = false;
    });
  }, { passive: true });
  toTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  // Launch splash controller (plays once per session, tap-to-skip, auto-removes from DOM)
  const mwSplash = document.getElementById("mwSplash");
  if (mwSplash) {
    if (document.documentElement.dataset.noSplash === "1") {
      mwSplash.remove();
    } else {
      try { sessionStorage.setItem("mywalls_intro_v1", "1"); } catch {}
      let dismissed = false;
      const dismissSplash = () => {
        if (dismissed) return;
        dismissed = true;
        mwSplash.classList.add("is-leaving");
        setTimeout(() => mwSplash.remove(), 380);
      };
      mwSplash.addEventListener("pointerdown", dismissSplash, { once: true });
      setTimeout(dismissSplash, 1180);
    }
  }

  // PWA Install (Android/Desktop prompt + iOS/iPadOS Share tip) + Service Worker
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  if (isIOS && !isStandalone) $("installBtn").hidden = false;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstallPrompt = e; $("installBtn").hidden = false; });
  $("installBtn").addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      if (isIOS && !isStandalone) showToast("Tap Share → Add to Home Screen to install");
      return;
    }
    deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null; $("installBtn").hidden = true;
  });
  // Service Worker + Update Snackbar ("New version ready — Refresh")
  if ("serviceWorker" in navigator) {
    const updateBanner = $("updateBanner");
    const updateReloadBtn = $("updateReloadBtn");
    let pendingWorker = null;
    let swReloading = false;
    const showUpdateBanner = (worker) => {
      if (!worker || !updateBanner) return;
      pendingWorker = worker;
      updateBanner.hidden = false;
    };
    if (updateReloadBtn) {
      updateReloadBtn.addEventListener("click", () => {
        if (pendingWorker) pendingWorker.postMessage({ type: "SKIP_WAITING" });
        else location.reload();
      });
    }
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (swReloading) return;
      swReloading = true;
      location.reload();
    });
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) showUpdateBanner(nw);
          });
        });
        let lastSwCheck = Date.now();
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible" && Date.now() - lastSwCheck > 1800000) {
            lastSwCheck = Date.now();
            reg.update().catch(() => {});
          }
        });
      }).catch(() => {});
    });
  }

  // Zero-reflow M3E GPU ink ripple (transform + opacity only, honors reduced motion)
  const RIPPLE_SEL = ".icon-action, .chip, .quick-chip, .more-like-btn, .mode-pill-btn, .desk-nav button, .bnav-btn, .dock-search-btn, .btn, .theme-card, .theme-trigger, .theme-quick-btn, .theme-filter-chip, .ts-frame-btn, .viewer-circle-btn, .viewer-circle-sm, .viewer-download-cta, .viewer-details-pill, .desk-dl-pill, .desk-stage-nav, .palette-swatch, .tag-btn, .card-fav-btn, .target-btn, .close-btn, .settings-back-btn, .meta-reset";
  const POS_SET_SEL = ".card-fav-btn, .to-top, .clear-search, .dock-search-btn, .icon-action, .bnav-btn, .mode-pill-btn, .desk-nav button";
  document.addEventListener("pointerdown", (e) => {
    if (prefersReducedMotion()) return;
    const host = e.target.closest(RIPPLE_SEL);
    if (!host || host.disabled) return;
    const prev = host.querySelector(".m3e-ripple");
    if (prev) prev.remove();
    const rect = host.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.1;
    const rip = document.createElement("span");
    rip.className = "m3e-ripple";
    rip.style.width = `${size}px`;
    rip.style.height = `${size}px`;
    rip.style.left = `${e.clientX - rect.left - size / 2}px`;
    rip.style.top = `${e.clientY - rect.top - size / 2}px`;
    if (!host.matches(POS_SET_SEL)) host.classList.add("m3e-ripple-rel");
    host.classList.add("m3e-ripple-host");
    host.appendChild(rip);
    const cleanup = () => rip.remove();
    rip.addEventListener("animationend", cleanup, { once: true });
    setTimeout(cleanup, 460);
  }, { passive: true });

  window.wallwidgyGetActiveItem = () => (activeModalIdx >= 0 ? filtered[activeModalIdx] : null);
  window.wallwidgyRemoveItem = (it) => {
    if (!it) return;
    const k = itemKey(it);
    if (loadedSources[it._src]) loadedSources[it._src] = loadedSources[it._src].filter((x) => itemKey(x) !== k);
    activeItems = activeItems.filter((x) => itemKey(x) !== k);
    if (favorites.delete(k)) saveFavs();
    recentKeys = recentKeys.filter((x) => x !== k);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recentKeys)); } catch {}
    if (moreLikeList) moreLikeList = moreLikeList.filter((x) => itemKey(x) !== k);
    if (moreLikeItem && itemKey(moreLikeItem) === k) { moreLikeItem = null; moreLikeList = null; }
    const oldIdx = activeModalIdx;
    const wasOpen = modalBackdrop.classList.contains("open");
    const domCard = [...grid.querySelectorAll(".card")].find((c) => c.dataset.key === k);
    const finishRemove = () => {
      renderCategoryChips();
      applyFilters();
      if (wasOpen) {
        if (filtered.length > 0) {
          openModal(Math.min(Math.max(0, oldIdx), filtered.length - 1), true);
        } else {
          closeModalThen(null);
        }
      }
    };
    if (domCard && !prefersReducedMotion()) {
      domCard.classList.add("is-deleting");
      setTimeout(finishRemove, 220);
    } else {
      finishRemove();
    }
  };

  // Instant floating desktop tooltips (replaces slow native title delay, zero overflow clipping)
  if (mqDesktopPointer && mqDesktopPointer.matches) {
    const tipEl = document.createElement("div");
    tipEl.className = "m3e-tip";
    tipEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(tipEl);
    let tipTimer = 0;
    let tipTarget = null;
    const hideTip = () => {
      clearTimeout(tipTimer);
      tipTimer = 0;
      tipEl.classList.remove("show");
      if (tipTarget && tipTarget.dataset.savedTitle) {
        tipTarget.setAttribute("title", tipTarget.dataset.savedTitle);
        delete tipTarget.dataset.savedTitle;
      }
      tipTarget = null;
    };
    document.addEventListener("pointerover", (e) => {
      const el = e.target.closest ? e.target.closest("[title]") : null;
      if (!el || el === tipTarget) return;
      const txt = (el.getAttribute("title") || "").trim();
      if (!txt) return;
      hideTip();
      tipTarget = el;
      el.dataset.savedTitle = txt;
      el.removeAttribute("title");
      tipTimer = setTimeout(() => {
        if (!tipTarget || !tipTarget.isConnected) { hideTip(); return; }
        tipEl.textContent = txt;
        tipEl.classList.add("show");
        const r = tipTarget.getBoundingClientRect();
        const tw = tipEl.offsetWidth;
        const th = tipEl.offsetHeight;
        let left = Math.round(r.left + r.width / 2 - tw / 2);
        left = Math.max(8, Math.min(window.innerWidth - tw - 8, left));
        const top = r.top >= th + 12 ? Math.round(r.top - th - 8) : Math.round(r.bottom + 8);
        tipEl.style.left = `${left}px`;
        tipEl.style.top = `${top}px`;
      }, 130);
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      if (tipTarget && !tipTarget.contains(e.relatedTarget)) hideTip();
    }, { passive: true });
    document.addEventListener("pointerdown", hideTip, { passive: true });
    window.addEventListener("scroll", hideTip, { passive: true });
  }

  saveFavs();
  renderQuickSearches();
  renderSystemPairSelects();
  renderThemeGrid();
  try { applyTheme(localStorage.getItem(THEME_KEY) || "dark"); } catch { applyTheme("dark"); }
  renderColorDots();
  loadMode(currentMode);
})();
