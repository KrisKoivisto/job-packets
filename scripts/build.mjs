// Builds public/index.html (the Jobs app) from the page that runs inside Claude.
//   node scripts/build.mjs <path to the Claude page's index.html>
//
// The Claude page marks everything private (company lists, logo ids, contacts, note drafts, closed postings) with
//   /*@private*/ ... /*@/private*/
// The app's index.html is served without the key, so the build lifts every marked block
// out into seed/config.json (not committed). The refresh run sends that file to the app's own database, where it
// sits behind the key, and the app loads it from there.
//
// The build is stamped: <meta name="jp-build" content="..."> is a hash of the page and of everything in this folder
// that ships. The refresh run compares it with the live app and only deploys when it changed.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const srcPath = process.argv[2];
if (!srcPath) throw new Error("Pass the path to the Claude page's index.html");
const root = new URL("../", import.meta.url);
let src = readFileSync(srcPath, "utf8");
const runtime = readFileSync(new URL("src/runtime.js", root), "utf8");
const econ = f => readFileSync(new URL("economy/" + f, root), "utf8");

// Claude's host can wrap the page in a base document. Keep only the page's own.
const docs = [...src.matchAll(/<!doctype html>/gi)].map(m => m.index);
if (docs.length > 1) src = src.slice(docs[docs.length - 1]);
src = src.replace(/(<\/html>)[\s\S]*$/i, "$1\n");

const swap = (from, to, label, soft) => {
  const hit = typeof from === "string" ? src.includes(from) : from.test(src);
  if (!hit) { if (soft) { console.warn("Build: skipped " + label); return; } throw new Error("Build: couldn't find " + label); }
  src = src.replace(from, to);
};

/* ---- lift the private blocks out ---- */
const BLOCK = /\/\*@private\*\/([\s\S]*?)\/\*@\/private\*\//g;
const blocks = [...src.matchAll(BLOCK)].map(m => m[1]);
if (!blocks.length) throw new Error("Build: the page has no /*@private*/ blocks");
const names = [...new Set(blocks.flatMap(b => [...b.matchAll(/^\s*const\s+([A-Za-z_$][\w$]*)\s*=/gm)].map(m => m[1])))];
for (const need of ["SPRITE", "KEYS", "ALIAS", "PAUSED"]) if (!names.includes(need)) throw new Error("Build: private blocks are missing " + need);
const values = vm.runInNewContext(`(() => { ${blocks.join("\n")}\n; return { ${names.join(", ")} }; })()`, {}, { timeout: 2000 });

const ser = v => v instanceof RegExp || Object.prototype.toString.call(v) === "[object RegExp]" ? { $re: [v.source, v.flags] }
  : Array.isArray(v) ? v.map(ser)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ser(x)]))
  : v;
const priv = Object.fromEntries(names.map(n => [n, ser(values[n])]));
const empty = v => Object.prototype.toString.call(v) === "[object RegExp]" ? "/$^/" : Array.isArray(v) ? "[]"
  : v && typeof v === "object" ? "{}" : typeof v === "string" ? "''" : typeof v === "number" ? "0" : typeof v === "boolean" ? "false" : "undefined";

let first = true;
src = src.replace(BLOCK, (_, body) => {
  const here = [...body.matchAll(/^\s*const\s+([A-Za-z_$][\w$]*)\s*=/gm)].map(m => m[1]);
  let out = here.length ? `let ${here.map(n => `${n} = ${empty(values[n])}`).join(", ")};` : "";
  if (first) {
    first = false;
    out += `
/* The app loads these from its own database (config/app), behind the key. */
function applyPriv(p){
  p = p && typeof p === 'object' ? p : {};
  const rev = v => v && typeof v === 'object' && Array.isArray(v.$re) ? (() => { try { return new RegExp(v.$re[0], v.$re[1] || ''); } catch { return /$^/; } })()
    : Array.isArray(v) ? v.map(rev) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rev(x)])) : v;
${names.map(n => `  if ('${n}' in p) ${n} = rev(p.${n});`).join("\n")}
}`;
  }
  return out;
});
if (/@private/.test(src)) throw new Error("Build: a private marker survived");

/* ---- app behavior ---- */
// Packet files and logos are private: links carry the key too (the cookie set by runtime.js covers the rest).
// In the iPhone app the page sits inside the app, not on the server, so these links need the server's address in front
// (window.JP_BASE, set by scripts/bundle-ios.mjs; on the web it is empty and nothing changes).
swap("const safeUrl = u => (typeof u === 'string' && (u.startsWith('https://') || u.startsWith('/_blob/'))) ? u : '';",
  "const safeUrl = u => typeof u !== 'string' ? '' : u.startsWith('https://') ? u : /^\\/_blob\\/[0-9a-f]{32}$/.test(u) ? (window.JP_BASE || '') + u + '?k=' + encodeURIComponent(window.JP_KEY || '') : '';", "safeUrl", true);
// The packet buttons and the save step read f.url straight off the role, so hand them the full link.
swap("const files = r => Array.isArray(r.packet) ? r.packet.filter(f => safeUrl(f.url)) : [];",
  "const files = r => Array.isArray(r.packet) ? r.packet.filter(f => safeUrl(f.url)).map(f => Object.assign({}, f, { url: safeUrl(f.url) })) : [];", "files", true);
// The company logos (the sprite sheet and the extra logos) are /_blob/ links kept in the app's private config. In the iPhone app
// they need the server's address and the key too, or they show as blank squares (found Dec 10, 2026).
swap("const safeUrl = u =>", "const blobUrl = u => (window.JP_BASE && typeof u === 'string' && /^\\/_blob\\/[0-9a-f]{32}$/.test(u)) ? window.JP_BASE + u + '?k=' + encodeURIComponent(window.JP_KEY || '') : u;\nconst safeUrl = u =>", "blobUrl", true);
swap("background-image:url('${SPRITE}')", "background-image:url('${blobUrl(SPRITE)}')", "sprite url", true);
swap("<img src=\"${EXTRA[key]}\" alt=\"\">", "<img src=\"${blobUrl(EXTRA[key])}\" alt=\"\">", "extra logo url", true);
swap("'Sign in to see your roles.'", "'Open Jobs from your install link.'", "signed-out message", true);
swap("  DB = db;\n", "  DB = db;\n  db.doc('config/app').onSnapshot(s => { applyPriv(s.exists ? (s.data() || {}).priv : {}); render(); });\n", "DB = db");

/* ---- app shell: own icon, full screen, safe areas ---- */
const at = src.indexOf("<style>");
if (at < 0) throw new Error("Build: no <style>");

/* ---- stamp ---- */
const h = createHash("sha256");
h.update(src);
const walk = dir => readdirSync(new URL(dir, root)).sort().flatMap(f => {
  const rel = dir + f;
  if (f === "node_modules" || f === "index.html" || f.startsWith(".")) return [];
  return statSync(new URL(rel, root)).isDirectory() ? walk(rel + "/") : [rel];
});
for (const f of ["src/runtime.js", "scripts/build.mjs", "netlify.toml", "package.json", ...walk("economy/"), ...walk("netlify/"), ...walk("public/")]) h.update(f + "\0" + readFileSync(new URL(f, root)));
const stamp = h.digest("hex").slice(0, 16);

const head = `<!DOCTYPE html>
<html lang="en">
<head>
<!-- Built by scripts/build.mjs from the Jobs page in Claude. Edit that page or src/runtime.js, not this file. -->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="jp-build" content="${stamp}">
<title>Jobs</title>
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Jobs">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#111312">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<script>
// The manifest link carries the key when there is one, so the installed app starts unlocked (see netlify/functions/manifest.mjs).
(function(){var k=new URLSearchParams(location.search).get("k")||"";try{k=k||localStorage.getItem("jp_key")||""}catch(e){}
if(!window.JP_BASE)document.write('<link rel="manifest" href="'+(k?"/api/manifest?k="+encodeURIComponent(k):"/app.webmanifest")+'">')})();
<\/script>
<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Manrope:wght@500;700;800&display=swap" rel="stylesheet">
`;
const shellCss = `
/* app shell: the status bar sits on a dark band in both themes, and nothing hides under the notch or home bar */
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);background:#111312;z-index:20}
.wrap{padding-top:calc(env(safe-area-inset-top,0px) + clamp(18px,4vw,40px));padding-bottom:calc(80px + env(safe-area-inset-bottom,0px));padding-left:max(4vw,14px,env(safe-area-inset-left,0px));padding-right:max(4vw,14px,env(safe-area-inset-right,0px))}
html{-webkit-text-size-adjust:100%}
body{-webkit-tap-highlight-color:transparent;overscroll-behavior-y:none}
`;
let body = src.slice(at);
body = body.replace("</style>", shellCss + econ("app.css") + econ("economy.css") + "</style>");
// The Jobs | Economy switch and the Economy view sit at the top of the page, before the board.
const wrapAt = body.indexOf('<div class="wrap">');
if (wrapAt < 0) throw new Error("Build: no .wrap to put the Economy view in");
const wrapEnd = wrapAt + '<div class="wrap">'.length;
body = body.slice(0, wrapEnd) + `
  <div class="vt" id="vt" role="group" aria-label="Jobs or Economy"><button data-vt="board" aria-pressed="true" type="button">Jobs</button><button data-vt="econ" aria-pressed="false" type="button">Economy</button></div>
  <div id="econ-wrap" style="display:none"><div id="econ">${econ("markup.html")}</div></div>` + body.slice(wrapEnd);
const sAt = body.indexOf("<script>");
if (sAt < 0) throw new Error("Build: no <script>");
body = body.slice(0, sAt) + "<script>\n" + runtime + "</script>\n<script>\n" + econ("economy.js") + "</script>\n<script>\n" + econ("app.js") + "</script>\n" + body.slice(sAt);
// Locked out (no key on this device)? Offer a box to paste the install link, so it's never a dead end.
const unlock = `<script>
if (!window.JP_KEY) {
  const box = document.createElement('form');
  box.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:14px';
  box.innerHTML = '<input id="unlock" class="search" style="flex:1 1 220px" placeholder="Paste your install link" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Install link"><button class="ghostbtn">Unlock</button>';
  box.addEventListener('submit', e => {
    e.preventDefault();
    const v = box.querySelector('input').value.trim();
    let k = v; try { k = new URL(v).searchParams.get('k') || v; } catch {}
    if (!k) return;
    // Inside the iPhone app there is no address to put the key in: keep it on the phone and reload.
    if (window.JP_BASE) { try { localStorage.setItem('jp_key', k); } catch {} location.reload(); }
    else location.replace('/?k=' + encodeURIComponent(k));
  });
  document.querySelector('#status').after(box);
}
</script>
`;
// Text size (Dec 10, 2026: "why can't i increase the zoom on this on desktop"). A browser has its own zoom; the Mac and iPad app does not,
// so the page brings one: Cmd or Ctrl plus / minus / 0, and in the app a small A- A+ control. Remembered on the device.
// In the app on a wide window it starts a notch bigger.
const zoomer = `<script>
(function(){
  var KEY='jp_zoom', z=NaN, root=document.documentElement;
  try { z=parseFloat(localStorage.getItem(KEY)); } catch(e){}
  if(!(z>0)) z = (window.JP_BUNDLED && innerWidth>=1000) ? 1.25 : 1;
  function paint(){ if(z===1) root.style.removeProperty('zoom'); else root.style.zoom=String(z); var l=document.getElementById('zoomval'); if(l) l.textContent=Math.round(z*100)+'%'; }
  function set(n){ z=Math.max(.7,Math.min(2,Math.round(n*100)/100)); try{localStorage.setItem(KEY,String(z))}catch(e){} paint(); }
  addEventListener('keydown',function(e){
    if(!(e.metaKey||e.ctrlKey)||e.altKey) return;
    if(e.key==='='||e.key==='+'){ e.preventDefault(); set(z+.1); }
    else if(e.key==='-'||e.key==='_'){ e.preventDefault(); set(z-.1); }
    else if(e.key==='0'){ e.preventDefault(); set(1); }
  });
  if(window.JP_BUNDLED){
    var st=document.createElement('style');
    st.textContent='.zoomer{position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;align-items:center;gap:2px;background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--line,#ccc);border-radius:999px;padding:2px;box-shadow:0 2px 10px rgba(0,0,0,.25);font:600 13px/1 system-ui,sans-serif}.zoomer button{border:0;background:none;color:inherit;width:44px;height:36px;border-radius:999px;font:700 15px/1 system-ui,sans-serif}.zoomer button:active{background:var(--tint,#eee)}.zoomer span{min-width:40px;text-align:center;opacity:.7}';
    document.head.appendChild(st);
    var box=document.createElement('div'); box.className='zoomer'; box.setAttribute('role','group'); box.setAttribute('aria-label','Text size');
    box.innerHTML='<button type="button" aria-label="Smaller text">A\u2212</button><span id="zoomval"></span><button type="button" aria-label="Bigger text">A+</button>';
    box.children[0].onclick=function(){set(z-.1)}; box.children[2].onclick=function(){set(z+.1)};
    document.body.appendChild(box);
  }
  paint();
})();
<\/script>
`;
body = body.includes("</body>") ? body.replace("</body>", unlock + zoomer + "</body>") : body + unlock + zoomer;
const html = head + body;

/* ---- the config the app loads (also keeps the fields older builds read) ---- */
const P = values;
const config = {
  priv, build: stamp, builtAt: new Date().toISOString(),
  sprite: typeof P.SPRITE === "string" ? P.SPRITE : "",
  keys: Array.isArray(P.KEYS) ? P.KEYS : [],
  alias: Array.isArray(P.ALIAS) ? P.ALIAS.filter(a => Array.isArray(a) && a[0] && typeof a[0].source === "string").map(a => [a[0].source, a[0].flags, String(a[1])]) : [],
  paused: P.PAUSED ? P.PAUSED.source : "", pausedFlags: P.PAUSED ? P.PAUSED.flags : "", pausedAs: { aws: "Amazon" },
};

// Nothing private may reach the public file.
const leaks = [];
const scan = v => { if (typeof v === "string") { if (v.length >= 12 && html.includes(v)) leaks.push(v); } else if (Array.isArray(v)) v.forEach(scan); else if (v && typeof v === "object") Object.entries(v).forEach(([k, x]) => { scan(k); scan(x); }); };
for (const n of ["FOLLOW", "DRAFTS", "CLOSED", "LI", "EXTRA"]) if (n in values) scan(values[n]);
if (typeof P.SPRITE === "string" && P.SPRITE && html.includes(P.SPRITE)) leaks.push(P.SPRITE);
if (leaks.length) throw new Error("Build: private text would ship in the public page: " + leaks.slice(0, 3).map(s => JSON.stringify(s.slice(0, 40))).join(", "));

mkdirSync(new URL("seed/", root), { recursive: true });
writeFileSync(new URL("seed/config.json", root), JSON.stringify(config, null, 1));
mkdirSync(new URL("public/", root), { recursive: true });
writeFileSync(new URL("public/index.html", root), html);

/* ---- the code, packed ---- */
// The refresh run rebuilds and redeploys the app, but it can't open the repo (private; that run has no GitHub login).
// So every deploy carries its own code: netlify/functions/sync.mjs hands this file to the refresh key at /api/sync/src.
// Everything a rebuild and a deploy need, and nothing the build makes itself (public/index.html, seed/).
const pack = {};
for (const f of ["package.json", "package-lock.json", "netlify.toml", "scripts/build.mjs", "src/runtime.js", ...walk("economy/"), ...walk("netlify/"), ...walk("public/")]) pack[f] = readFileSync(new URL(f, root)).toString("base64");
mkdirSync(new URL(".bundle/", root), { recursive: true });
writeFileSync(new URL(".bundle/src.mjs", root), "export default " + JSON.stringify(pack) + ";\n");
console.log(JSON.stringify({ build: stamp, lifted: names, logoKeys: config.keys.length }));
