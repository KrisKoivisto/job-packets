/* Jobs app runtime.
   The page was written to run inside Claude, where it asks window.claude.use("db") for its data.
   Here the same call is answered by the app's own server (/api/data), so the page code stays the same. */
(() => {
  window.JP_APP = true;
  // The iPhone app carries these screens inside it (scripts/bundle-ios.mjs sets JP_BASE to the server). On the web it is "".
  const BASE = window.JP_BASE || "";
  const KEY_LS = "jp_key", CACHE_LS = "jp_cache_v1";
  const urlKey = new URLSearchParams(location.search).get("k") || "";
  let stored = ""; try { stored = localStorage.getItem(KEY_LS) || ""; } catch { /* private mode: the key stays in the link */ }
  let key = urlKey || stored;
  // A saved link can carry an old key while the device still holds a good one (or the other way round): keep the other as a second try.
  let alt = urlKey && stored && stored !== urlKey ? stored : "";
  const keep = k => { try { localStorage.setItem(KEY_LS, k); } catch { /* private mode */ } };
  if (key && !alt) keep(key);
  window.JP_KEY = key;
  // A box to paste the install link, so a dead key is never a dead end (Dec 14, 2026: the Mac app sat on "Couldn't load your roles").
  window.jpUnlock = msg => {
    const st = document.querySelector("#status");
    if (msg && st) st.textContent = msg;
    if (document.getElementById("unlock") || !st) return;
    const box = document.createElement("form");
    box.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin-top:14px";
    box.innerHTML = '<input id="unlock" class="search" style="flex:1 1 220px" placeholder="Paste your install link" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Install link"><button class="ghostbtn">Unlock</button>';
    box.addEventListener("submit", e => {
      e.preventDefault();
      const v = box.querySelector("input").value.trim();
      let k = v; try { k = new URL(v).searchParams.get("k") || v; } catch { /* not a link: take it as the key */ }
      if (!k) return;
      // Inside the iPhone app there is no address to put the key in: keep it on the device and reload.
      if (window.JP_BASE) { keep(k); location.reload(); }
      else location.replace("/?k=" + encodeURIComponent(k));
    });
    st.after(box);
  };
  // The key stays in the address (?k=) on purpose: the manifest has no start_url, so Add to Home Screen saves
  // this exact link and the installed app opens already unlocked.
  if (!key) return; // no key: the page shows "open from your install link"
  // Logos and packet files are plain /_blob/ links in the page (images, CSS backgrounds, fetches). A first-party
  // cookie carries the key to them, so the page needs no rewriting.
  // Inside the iPhone app the page isn't on the server's address, so the cookie can't reach it: links carry ?k= instead.
  if (!BASE) { try { document.cookie = "jp_k=" + encodeURIComponent(key) + "; Path=/; Max-Age=31536000; SameSite=Strict; Secure"; } catch { /* cookies off: links still carry ?k= */ } }

  const err = (code, extra) => Object.assign(new Error(code), { code }, extra || {});
  async function api(path, opts = {}) {
    let r;
    try { r = await fetch(BASE + path, { ...opts, headers: { "x-jp-key": key, ...(opts.headers || {}) } }); } catch { throw err("network"); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw err(r.status === 403 ? "forbidden" : "http_" + r.status, { message: d.error || "" });
    return d;
  }

  const docs = new Map(); // "roles/<id>" -> data
  const subs = new Set();
  let rev = 0, fromCache = true, pending = 0, live = false;
  try { const c = JSON.parse(localStorage.getItem(CACHE_LS) || "null"); if (c && Array.isArray(c.docs)) for (const [p, d] of c.docs) docs.set(p, d); } catch { /* no cache */ }
  const saveCache = () => { try { localStorage.setItem(CACHE_LS, JSON.stringify({ docs: [...docs] })); } catch { /* full */ } };
  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));

  function snap(s) {
    const metadata = { fromCache, hasPendingWrites: pending > 0 };
    if (s.kind === "col") {
      const pre = s.path + "/";
      const list = [...docs].filter(([p]) => p.startsWith(pre)).map(([p, d]) => ({ id: p.slice(pre.length), exists: true, data: () => clone(d) }));
      return { docs: list, size: list.length, empty: !list.length, metadata };
    }
    const d = docs.get(s.path);
    return { id: s.path.split("/").pop(), exists: d !== undefined, data: () => clone(d), metadata };
  }
  const fire = () => subs.forEach(s => { try { s.cb(snap(s)); } catch (e) { console.error(e); } });

  let failed = false;
  async function pull() {
    if (!key) return;
    try {
      const d = await api("/api/data" + (rev ? "?rev=" + rev : ""));
      failed = false;
      if (d.same) { if (fromCache) { fromCache = false; fire(); } return; }
      if (pending) return; // a save is in flight; the next check catches up
      docs.clear();
      for (const x of d.docs || []) docs.set(x.path, x.data);
      rev = d.rev; fromCache = false; saveCache(); fire();
      if (key !== stored) { keep(key); stored = key; }
    } catch (e) {
      window.JP_LAST_ERR = e.code || "unknown";
      if (e.code === "forbidden") {
        // The other key (saved on the device, or in the link) may be the good one: try it once before giving up.
        if (alt) { key = alt; alt = ""; window.JP_KEY = key; return pull(); }
        // Dead key: forget it and the old copy of the roles, and ask for the install link.
        try { localStorage.removeItem(KEY_LS); localStorage.removeItem(CACHE_LS); } catch { /* private mode */ }
        try { document.cookie = "jp_k=; Path=/; Max-Age=0; SameSite=Strict; Secure"; } catch { /* cookies off */ }
        key = ""; window.JP_KEY = ""; docs.clear(); rev = 0; fire();
        if (!failed) { failed = true; subs.forEach(s => s.err && s.err(e)); }
        window.jpUnlock("That key didn't work. Paste your install link.");
      }
    }
  }
  function start() {
    if (live) return; live = true;
    pull();
    setInterval(() => { if (!document.hidden) pull(); }, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
    addEventListener("online", pull);
  }

  async function update(path, data) {
    const before = docs.get(path);
    if (before === undefined) throw err("not_found");
    docs.set(path, { ...before, ...clone(data) });
    pending++; fire();
    try {
      const r = await api("/api/data", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "update", path, data }) });
      if (r.rev === rev + 1) rev = r.rev;
      saveCache();
    } catch (e) { docs.set(path, before); throw e; }
    finally { pending--; fire(); }
  }

  const sub = (kind, path) => (cb, e) => { const s = { kind, path, cb, err: e }; subs.add(s); start(); queueMicrotask(() => cb(snap(s))); return () => subs.delete(s); };
  const docRef = path => ({ id: path.split("/").pop(), path, update: data => update(path, data), onSnapshot: sub("doc", path) });
  const db = { doc: docRef, collection: name => ({ doc: id => docRef(name + "/" + id), onSnapshot: sub("col", name) }) };

  // Saving a packet: the share sheet on a phone (Save to Files, Mail, AirDrop), a normal download elsewhere.
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const name = String(filename || "packet").replace(/[\\/:*?"<>|]+/g, " ");
      if (navigator.canShare && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
        const file = new File([blob], name, { type: blob.type });
        if (navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); return; }
          catch (x) { if (x && x.name === "AbortError") throw err("declined"); }
        }
      }
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };
  window.claude = { use: async name => { if (name === "db") return db; if (name === "downloads") return downloads; throw err("not_granted"); } };

  // Packet files open in the share sheet on a phone (Save to Files, Mail, AirDrop) instead of trapping the app on a PDF.
  const isBlob = h => /^\/_blob\//.test(h) || (BASE && h.startsWith(BASE + "/_blob/"));
  document.addEventListener("click", async e => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || !isBlob(a.getAttribute("href")) || a.hasAttribute("data-dl") || !navigator.canShare || !/iPhone|iPad|Android/i.test(navigator.userAgent)) return;
    e.preventDefault();
    try {
      const r = await fetch(BASE && a.getAttribute("href").startsWith("/") ? BASE + a.getAttribute("href") : a.getAttribute("href"));
      if (!r.ok) throw 0;
      const blob = await r.blob();
      const ext = { "application/pdf": ".pdf", "text/markdown": ".md", "text/plain": ".txt", "application/zip": ".zip" }[blob.type] || "";
      let name = (a.dataset.name || a.textContent || "packet").trim().replace(/[\\/:*?"<>|]+/g, " ");
      if (ext && !name.toLowerCase().endsWith(ext)) name += ext;
      const file = new File([blob], name, { type: blob.type });
      if (!navigator.canShare({ files: [file] })) throw 0;
      await navigator.share({ files: [file] });
    } catch (x) {
      if (!(x && x.name === "AbortError")) location.href = a.getAttribute("href");
    }
  });

  if (!BASE && "serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
})();
