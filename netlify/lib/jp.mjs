// Shared bits for the Jobs backend.
import { getStore } from "@netlify/blobs";

export const env = k => (process.env[k] || "").trim();
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// The iPhone app opens its screens from its own address (capacitor://localhost) and talks to this server from there,
// so the board's data and the packet files have to say that's allowed. The key still guards every answer.
export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "x-jp-key, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-max-age": "86400",
};
export const withCors = handler => async (req, context) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const res = await handler(req, context);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
};

// One key opens the app. It rides in the install link (?k=), then in a header, or in the jp_k cookie the app sets.
export function authed(req) {
  const cookie = (req.headers.get("cookie") || "").split(/;\s*/).find(c => c.startsWith("jp_k=")) || "";
  let fromCookie = ""; try { fromCookie = decodeURIComponent(cookie.slice(5)); } catch { /* bad cookie */ }
  const key = req.headers.get("x-jp-key") || new URL(req.url).searchParams.get("k") || fromCookie;
  // JP_KEY is the first key; JP_KEY2 is a second one that can be read back from Netlify, so a link can be handed out again.
  return !!key && (key === env("JP_KEY") || (!!env("JP_KEY2") && key === env("JP_KEY2")));
}

// The refresh run gets a second, weaker key. It can send roles and files in and fetch the app's own code
// (to rebuild it), and nothing else: it can't read the board or open a packet.
export function syncAuthed(req) {
  const key = req.headers.get("x-jp-sync") || "";
  return authed(req) || (!!env("JP_SYNC_KEY") && key === env("JP_SYNC_KEY"));
}

// The whole board is small (a few hundred KB), so it lives in one blob. A second tiny blob holds the
// revision number, so the app's "anything new?" check never loads the board.
const store = () => getStore({ name: "jp-db", consistency: "strong" });
export async function readRev() { return ((await store().get("rev", { type: "json" })) || { rev: 0 }).rev || 0; }
export async function readState() {
  const s = (await store().get("state", { type: "json" })) || {};
  return { roles: s.roles || {}, config: s.config || {}, outbox: s.outbox || {} };
}
export async function writeState(state) {
  const s = store();
  const rev = (await readRev()) + 1;
  await s.setJSON("state", state);
  await s.setJSON("rev", { rev, at: new Date().toISOString() });
  return rev;
}
export const files = () => getStore({ name: "jp-files", consistency: "strong" });
export const OK_ID = /^[0-9a-f]{32}$/;

// The Economy view's numbers: one more small blob, so the board's own state is never touched.
export async function readEconomy() {
  const e = (await store().get("economy", { type: "json" })) || {};
  return { updated: e.updated || null, snap: e.snap || {}, series: e.series || {}, history: e.history || [] };
}
export async function writeEconomy(e) {
  const next = { updated: new Date().toISOString(), snap: e.snap, series: e.series, history: e.history };
  await store().setJSON("economy", next);
  return next;
}
