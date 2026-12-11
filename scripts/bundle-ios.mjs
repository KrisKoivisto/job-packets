// Puts Jobs' screens inside the iPhone app (the real-app job, Leftovers #10).
// Takes the built page (the same public/index.html the website serves, which has no private data in it) and copies it
// into jobs-ios/ios/App/App/public, which Xcode packs into the app. The app opens those files from its own address
// (capacitor://localhost) and talks to the server at SITE for the roles and the packet files.
//
// Run: node scripts/bundle-ios.mjs [path to the built index.html]
// With no path it takes the live site's page. (public/index.html is made from the Jobs page in Claude by the refresh run,
// which a rented Mac can't reach, so the live page is the source.) The two iOS workflows run it before they build.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const SITE = process.env.JP_SITE || "https://job-packets-kk.netlify.app"; // JP_SITE is for testing against a stand-in server
const root = new URL("../", import.meta.url);
const at = p => new URL(p, root).pathname;
const out = process.env.JP_OUT || at("jobs-ios/ios/App/App/public");

let html;
if (process.argv[2]) html = readFileSync(process.argv[2], "utf8");
else {
  const r = await fetch(SITE + "/", { headers: { accept: "text/html" } });
  if (!r.ok) throw new Error(`Couldn't get the live page (${r.status})`);
  html = await r.text();
}

// The page has to know it can be inside the app. Pages built before Dec 10, 2026 don't: the refresh run deploys the new one.
const need = [
  ['name="jp-build"', "the build stamp"],
  ["window.JP_BASE", "the app's server address (JP_BASE)"],
  ["Object.assign({}, f, { url: safeUrl(f.url) })", "full packet links"],
  ["localStorage.setItem('jp_key', k)", "the unlock box for the app"],
  ["blobUrl(SPRITE)", "the company logos (blobUrl)"],
  ["jp_zoom", "the text size control"],
  ['id="econ-wrap"', "the Economy view (Jobs | Economy switch)"],
];
for (const [s, what] of need) if (!html.includes(s)) throw new Error(`The page is missing ${what}. Deploy the new build to the site first (node scripts/build.mjs, then the Netlify deploy), then bundle again.`);
if (html.length < 40000) throw new Error("That page is too small to be the Jobs board (" + html.length + " bytes)");

// What the bundled page needs before anything else runs: where the server is, and that it is inside the app.
// JP_APP_KEY (a GitHub secret, the same key as the install link) makes the app open unlocked on its own, so a TestFlight
// update or a fresh install never lands on "Paste your install link" (Dec 11, 2026). A key pasted on the phone still wins.
const APP_KEY = (process.env.JP_APP_KEY || "").trim();
const seed = APP_KEY ? `try{if(!localStorage.getItem("jp_key"))localStorage.setItem("jp_key",${JSON.stringify(APP_KEY)})}catch(e){}` : "";
if (!APP_KEY) console.warn("No JP_APP_KEY: the app will ask for the install link on first open.");
const shim = `<script>window.JP_BASE=${JSON.stringify(SITE)};window.JP_BUNDLED=true;${seed}</script>`;
const i = html.indexOf("<head>");
if (i < 0) throw new Error("No <head> to put the app setup in");
html = html.slice(0, i + 6) + "\n" + shim + html.slice(i + 6);

// Start clean, but keep the two files Capacitor itself puts there.
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (!["cordova.js", "cordova_plugins.js"].includes(f)) rmSync(`${out}/${f}`, { recursive: true, force: true });

writeFileSync(`${out}/index.html`, html);
cpSync(at("public/icons"), `${out}/icons`, { recursive: true });

const stamp = (html.match(/name="jp-build" content="([0-9a-f]+)"/) || [])[1] || "unknown";
if (!existsSync(`${out}/icons/apple-touch-icon.png`)) throw new Error("The icons didn't land in the app");
console.log(`bundled build ${stamp} into ${out}: ${readdirSync(out).join(", ")}`);
