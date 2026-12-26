(() => {
  const TOKEN_KEY = "wallwidgy_admin_gh_token_v1";
  const SOURCES = window.WALLWIDGY_SOURCES || {
    mobile: { label: "Mobile", repo: "Hurican9ja/WallwidgyCustom", branch: "main" },
    pc: { label: "PC", repo: "Hurican9ja/WallwidgyCustomPC", branch: "main" },
  };
  const MAX_BYTES = 25 * 1024 * 1024;
  const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "bmp", "heic", "heif", "avif"]);

  const $ = (id) => document.getElementById(id);
  const uploadBtn = $("uploadOpenBtn");
  const backdrop = $("uploadBackdrop");
  if (!uploadBtn || !backdrop) return;

  let target = "mobile";
  const closeBtn = $("closeUpload");
  const tokenInput = $("ghTokenInput");
  const saveTokenBtn = $("saveTokenBtn");
  const clearTokenBtn = $("clearTokenBtn");
  const tokenStatus = $("tokenStatus");
  const dropzone = $("uploadDropzone");
  const fileInput = $("uploadFileInput");
  const listEl = $("uploadList");
  const fallbackLink = $("githubFallbackLink");
  const actionsLink = $("githubActionsLink");
  const actionsStatusPill = $("actionsStatusPill");
  let actionsPollTimer = null;

  function pollActionsStatus(repo, label) {
    if (!actionsStatusPill) return;
    clearInterval(actionsPollTimer);
    actionsStatusPill.hidden = false;
    actionsStatusPill.classList.remove("is-done");
    actionsStatusPill.textContent = `Indexing ${label} wallpaper on GitHub Actions…`;
    const started = Date.now();
    const check = async () => {
      if (Date.now() - started > 180000) {
        clearInterval(actionsPollTimer);
        actionsStatusPill.textContent = `Still running — check Actions tab`;
        return;
      }
      try {
        const resp = await fetch(`https://api.github.com/repos/${repo}/actions/runs?per_page=1`, { headers: { Accept: "application/vnd.github+json" } });
        if (!resp.ok) return;
        const data = await resp.json();
        const run = data.workflow_runs && data.workflow_runs[0];
        if (!run) return;
        if (run.status === "completed") {
          clearInterval(actionsPollTimer);
          if (run.conclusion === "success") {
            actionsStatusPill.classList.add("is-done");
            actionsStatusPill.textContent = `${label} indexing complete ✓ Refresh to view`;
          } else {
            actionsStatusPill.textContent = `${label} run finished (${run.conclusion || "check Actions"})`;
          }
        } else {
          actionsStatusPill.textContent = `Indexing ${label} wallpaper (${run.status})…`;
        }
      } catch {}
    };
    setTimeout(check, 6000);
    actionsPollTimer = setInterval(check, 12000);
  }

  function getToken() {
    try { return (localStorage.getItem(TOKEN_KEY) || "").trim(); } catch { return ""; }
  }

  function refreshTokenUI() {
    const t = getToken();
    tokenInput.value = t ? "•••••••••••• (saved locally)" : "";
    tokenInput.dataset.hasToken = t ? "1" : "0";
    clearTokenBtn.hidden = !t;
    tokenStatus.textContent = t
      ? "Token saved locally in this browser only."
      : "Optional: add a fine-grained GitHub token (Contents: Read & write on both wallpaper repos) to upload directly from here.";
  }

  function updateTargetUI(newTarget) {
    target = newTarget;
    $("targetMobile").classList.toggle("active", target === "mobile");
    $("targetPc").classList.toggle("active", target === "pc");
    const repo = SOURCES[target].repo;
    fallbackLink.href = `https://github.com/${repo}/upload/main/new`;
    fallbackLink.textContent = `Open ${SOURCES[target].label} GitHub upload`;
    actionsLink.href = `https://github.com/${repo}/actions`;
  }

  function sanitizeFilename(name) {
    const parts = name.split(".");
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : "jpg";
    const safeExt = ALLOWED_EXT.has(ext) ? ext : "jpg";
    const stem = parts.join(".").toLowerCase().replace(/[^a-z0-9\-_]+/g, "-").replace(/-{2,}/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "wall";
    const stamp = Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    return `${stem}-${stamp}.${safeExt}`;
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        const idx = res.indexOf(",");
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(reader.error || new Error("Read failed"));
      reader.readAsDataURL(file);
    });
  }

  async function uploadFiles(files) {
    const arr = [...files].filter((f) => f && f.size > 0);
    if (!arr.length) return;
    const token = getToken();
    if (!token) {
      window.wallwidgyToast?.("Save your GitHub token first (or use GitHub upload link below)");
      tokenInput.focus();
      return;
    }

    const repo = SOURCES[target].repo;
    listEl.hidden = false;

    for (const file of arr) {
      const row = document.createElement("div");
      row.className = "upload-row";
      const nm = document.createElement("span");
      nm.className = "upload-name";
      nm.textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
      const st = document.createElement("span");
      st.className = "status-wait";
      st.textContent = "Uploading…";
      row.appendChild(nm);
      row.appendChild(st);
      listEl.prepend(row);

      if (file.size > MAX_BYTES) {
        st.className = "status-err";
        st.textContent = "Too large (>25 MB)";
        continue;
      }

      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!ALLOWED_EXT.has(ext) && !file.type.startsWith("image/")) {
        st.className = "status-err";
        st.textContent = "Unsupported file";
        continue;
      }

      try {
        const b64 = await fileToBase64(file);
        const destName = sanitizeFilename(file.name);
        const resp = await fetch(`https://api.github.com/repos/${repo}/contents/new/${encodeURIComponent(destName)}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: `Upload ${SOURCES[target].label.toLowerCase()} wallpaper via Admin PWA`,
            content: b64,
          }),
        });
        if (!resp.ok) {
          let errMsg = `HTTP ${resp.status}`;
          try { const j = await resp.json(); if (j.message) errMsg = j.message; } catch {}
          throw new Error(errMsg);
        }
        st.className = "status-ok";
        st.textContent = "Queued ✓";
      } catch (err) {
        st.className = "status-err";
        st.textContent = err.message.length > 48 ? `${err.message.slice(0, 45)}…` : err.message;
        st.title = err.message;
      }
    }

    const okCount = listEl.querySelectorAll(".status-ok").length;
    if (okCount > 0) {
      window.wallwidgyToast?.(`Uploaded to ${SOURCES[target].label} — Actions will index in ~1 min`);
      pollActionsStatus(repo, SOURCES[target].label);
    }
  }

  let uploadHistoryPushed = false;
  let lastTriggerEl = null;
  uploadBtn.addEventListener("click", () => {
    lastTriggerEl = document.activeElement;
    refreshTokenUI();
    updateTargetUI(target);
    if (!uploadHistoryPushed) {
      history.pushState({ mywallsOverlay: "upload" }, "", location.href);
      uploadHistoryPushed = true;
    }
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    setTimeout(() => closeBtn.focus(), 60);
  });
  const finishCloseUI = () => {
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      try { lastTriggerEl.focus(); } catch {}
    }
  };
  const closeModal = () => {
    if (uploadHistoryPushed) {
      uploadHistoryPushed = false;
      history.back();
      return;
    }
    finishCloseUI();
  };
  window.addEventListener("popstate", () => {
    if (uploadHistoryPushed) {
      uploadHistoryPushed = false;
      finishCloseUI();
    }
  });
  closeBtn.addEventListener("click", closeModal);
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && backdrop.classList.contains("open")) closeModal(); });

  $("targetMobile").addEventListener("click", () => updateTargetUI("mobile"));
  $("targetPc").addEventListener("click", () => updateTargetUI("pc"));

  tokenInput.addEventListener("focus", () => {
    if (tokenInput.dataset.hasToken === "1") tokenInput.value = "";
  });
  saveTokenBtn.addEventListener("click", () => {
    const val = tokenInput.value.trim();
    if (!val || val.startsWith("•••")) return;
    try { localStorage.setItem(TOKEN_KEY, val); } catch {}
    refreshTokenUI();
    window.wallwidgyToast?.("GitHub token saved locally");
  });
  clearTokenBtn.addEventListener("click", () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch {}
    refreshTokenUI();
    window.wallwidgyToast?.("Token cleared");
  });

  dropzone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => { uploadFiles(fileInput.files); fileInput.value = ""; });
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer?.files?.length) uploadFiles(e.dataTransfer.files);
  });
  dropzone.setAttribute("role", "button");
  dropzone.setAttribute("tabindex", "0");
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  // Ctrl+V paste image upload directly inside Admin
  document.addEventListener("paste", (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    const files = [];
    for (const item of items) {
      if (item.type && item.type.startsWith("image/")) {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (!files.length) return;
    e.preventDefault();
    if (!backdrop.classList.contains("open")) uploadBtn.click();
    uploadFiles(files);
  });

  // Android Web Share Target (?shared=1) & App Shortcut (?upload=1)
  function openSharedFromIDB() {
    const req = indexedDB.open("mywalls-share", 1);
    req.onsuccess = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("files")) { db.close(); return; }
      const tx = db.transaction("files", "readwrite");
      const store = tx.objectStore("files");
      const getAll = store.getAll();
      getAll.onsuccess = () => {
        const files = (getAll.result || []).filter(Boolean);
        store.clear();
        if (files.length) {
          uploadBtn.click();
          window.wallwidgyToast?.(`Received ${files.length} shared wallpaper${files.length > 1 ? "s" : ""} — ready to upload`);
          if (getToken()) uploadFiles(files);
        }
      };
      tx.oncomplete = () => db.close();
    };
  }
  // Atomic Wallpaper Deletion via GitHub Git Data API (works cleanly with 8+ MB index.json!)
  let deletingBusy = false;
  async function ghJson(url, token, opts = {}) {
    const resp = await fetch(url, {
      ...opts,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.headers || {}),
      },
    });
    if (!resp.ok) {
      const errTxt = await resp.text().catch(() => "");
      throw new Error(`HTTP ${resp.status}${errTxt ? `: ${errTxt.slice(0, 120)}` : ""}`);
    }
    return resp.status === 204 ? null : resp.json();
  }

  async function deleteActiveWallpaper() {
    if (deletingBusy) return;
    const it = window.wallwidgyGetActiveItem?.();
    if (!it) return;
    const token = getToken();
    if (!token) {
      if (confirm("Deleting wallpapers needs a GitHub Personal Access Token saved in this browser.\n\nOpen the token setup box now?")) {
        uploadBtn.click();
        setTimeout(() => tokenInput.focus(), 120);
      } else {
        window.wallwidgyToast?.("GitHub token required to delete wallpapers");
      }
      return;
    }
    const srcInfo = SOURCES[it._src];
    if (!srcInfo) return;
    const label = it._title || it.file_name;
    if (!confirm(`Permanently delete "${label}" from ${srcInfo.label}?\n\nThis removes the image, thumbnail, and index entry from GitHub and refreshes the CDN.`)) {
      return;
    }

    deletingBusy = true;
    const delBtns = ["deskDeleteBtn", "adminDeleteBtn", "sheetDeleteBtn"].map((id) => $(id)).filter(Boolean);
    delBtns.forEach((b) => { b.classList.add("is-busy"); b.disabled = true; });
    window.wallwidgyToast?.(`Deleting "${label}"…`);

    try {
      const { repo, branch } = srcInfo;
      const apiBase = `https://api.github.com/repos/${repo}`;

      // 1. Read HEAD commit + root tree
      const refData = await ghJson(`${apiBase}/git/ref/heads/${branch}`, token);
      const headSha = refData.object.sha;
      const commitData = await ghJson(`${apiBase}/git/commits/${headSha}`, token);
      const baseTreeSha = commitData.tree.sha;
      const rootTree = await ghJson(`${apiBase}/git/trees/${baseTreeSha}`, token);

      const entryOf = (p) => (rootTree.tree || []).find((x) => x.path === p);
      const idxEntry = entryOf("index.json");
      const liteEntry = entryOf("index-lite.json");
      const mainDir = entryOf("main");
      const cacheDir = entryOf("cache");
      if (!idxEntry) throw new Error("index.json missing in repo");

      // 2. Fetch fresh index JSON directly from Git blobs (bypasses 1 MB Contents API limit & CDN cache)
      const fetchBlobText = async (sha) => {
        const resp = await fetch(`${apiBase}/git/blobs/${sha}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github.raw" },
        });
        if (!resp.ok) throw new Error(`Blob read HTTP ${resp.status}`);
        return await resp.text();
      };

      const [idxText, liteText, mainTree, cacheTree] = await Promise.all([
        fetchBlobText(idxEntry.sha),
        liteEntry ? fetchBlobText(liteEntry.sha) : Promise.resolve(null),
        mainDir ? ghJson(`${apiBase}/git/trees/${mainDir.sha}`, token) : Promise.resolve({ tree: [] }),
        cacheDir ? ghJson(`${apiBase}/git/trees/${cacheDir.sha}`, token) : Promise.resolve({ tree: [] }),
      ]);

      const idxArr = JSON.parse(idxText);
      const nextIdx = idxArr.filter((x) => x.file_name !== it.file_name);
      const newIdxBlob = await ghJson(`${apiBase}/git/blobs`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: JSON.stringify(nextIdx, null, 2), encoding: "utf-8" }),
      });

      const treeChanges = [
        { path: "index.json", mode: "100644", type: "blob", sha: newIdxBlob.sha },
      ];

      if (liteText) {
        const liteArr = JSON.parse(liteText);
        const nextLite = liteArr.filter((x) => x.file_name !== it.file_name);
        const newLiteBlob = await ghJson(`${apiBase}/git/blobs`, token, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: JSON.stringify(nextLite), encoding: "utf-8" }),
        });
        treeChanges.push({ path: "index-lite.json", mode: "100644", type: "blob", sha: newLiteBlob.sha });
      }

      if (it.file_main_name && (mainTree.tree || []).some((x) => x.path === it.file_main_name)) {
        treeChanges.push({ path: `main/${it.file_main_name}`, mode: "100644", type: "blob", sha: null });
      }
      if (it.file_cache_name && (cacheTree.tree || []).some((x) => x.path === it.file_cache_name)) {
        treeChanges.push({ path: `cache/${it.file_cache_name}`, mode: "100644", type: "blob", sha: null });
      }

      // 3. Create one atomic commit deleting files & updating indexes
      const newTree = await ghJson(`${apiBase}/git/trees`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_tree: baseTreeSha, tree: treeChanges }),
      });
      const newCommit = await ghJson(`${apiBase}/git/commits`, token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Delete wallpaper: ${it.file_name} [skip ci]`,
          tree: newTree.sha,
          parents: [headSha],
        }),
      });
      await ghJson(`${apiBase}/git/refs/heads/${branch}`, token, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha: newCommit.sha, force: false }),
      });

      // 4. Update live UI immediately
      window.wallwidgyRemoveItem?.(it);

      // 5. Try to trigger Cloudflare Pages CDN sync automatically (requires Actions: write on token)
      let cdnTriggered = false;
      try {
        await fetch(`${apiBase}/actions/workflows/process-new-wallpapers.yml/dispatches`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ref: branch }),
        }).then((r) => { if (r.ok || r.status === 204) cdnTriggered = true; });
      } catch {}

      window.wallwidgyToast?.(
        cdnTriggered
          ? `Deleted "${label}" — CDN syncing in ~1 min`
          : `Deleted "${label}" from GitHub (run Actions to refresh CDN)`
      );
    } catch (err) {
      window.wallwidgyToast?.(`Delete failed: ${err.message}`);
    } finally {
      deletingBusy = false;
      delBtns.forEach((b) => { b.classList.remove("is-busy"); b.disabled = false; });
    }
  }

  // Hold-to-delete (650ms) with circular progress ring prevents accidental deletions
  const HOLD_MS = 650;
  for (const id of ["deskDeleteBtn", "adminDeleteBtn", "sheetDeleteBtn"]) {
    const el = $(id);
    if (!el) continue;
    let holdTimer = null;
    let holdRaf = 0;
    let holdStart = 0;
    let fired = false;
    const cancelHold = (showHint) => {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (holdRaf) { cancelAnimationFrame(holdRaf); holdRaf = 0; }
      el.classList.remove("is-holding");
      el.style.removeProperty("--hold-p");
      if (showHint && !fired) {
        el.classList.remove("is-error");
        void el.offsetWidth;
        el.classList.add("is-error");
        window.wallwidgyToast?.("Hold briefly to delete wallpaper");
      }
    };
    const tickHold = () => {
      const p = Math.min(1, (performance.now() - holdStart) / HOLD_MS);
      el.style.setProperty("--hold-p", String(p.toFixed(3)));
      if (p < 1 && holdTimer) holdRaf = requestAnimationFrame(tickHold);
    };
    el.addEventListener("pointerdown", (e) => {
      if (e.button && e.button !== 0) return;
      e.stopPropagation();
      fired = false;
      holdStart = performance.now();
      el.classList.add("is-holding");
      holdRaf = requestAnimationFrame(tickHold);
      holdTimer = setTimeout(() => {
        fired = true;
        cancelHold(false);
        deleteActiveWallpaper();
      }, HOLD_MS);
    });
    el.addEventListener("pointerup", () => cancelHold(true));
    el.addEventListener("pointerleave", () => cancelHold(false));
    el.addEventListener("pointercancel", () => cancelHold(false));
    el.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); });
  }

  const sp = new URLSearchParams(location.search);
  if (sp.get("upload") === "1") setTimeout(() => uploadBtn.click(), 120);
  if (sp.get("shared") === "1") {
    const clean = new URL(location.href);
    clean.searchParams.delete("shared");
    history.replaceState(null, "", clean);
    setTimeout(openSharedFromIDB, 180);
  }
})();
