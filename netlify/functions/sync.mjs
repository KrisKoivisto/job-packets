// Keeps the app in step with the place the job runs write (the Jobs page inside Claude).
// POST /api/sync      { roles: [{ id, data }], config? }  -> { rev, roles, added, removed, writeback: [{ id, patch }], missingFiles: [id] }
//   The roles sent replace the board. A change made in the app that hasn't been carried back yet stays on top.
// POST /api/sync/ack  { ids: [...] }                       -> { rev }   those changes have been carried back
// POST /api/sync/src  {}                                   -> { files: { "<path>": "<base64>" } }   this deploy's own code
//   The refresh run rebuilds the app from it. It can't open the repo, so the app carries its code (scripts/build.mjs packs it).
import { json, syncAuthed, readState, writeState, files, OK_ID } from "../lib/jp.mjs";
import { unwrap } from "../lib/unwrap.mjs";
import { dropSettled } from "../lib/push.mjs";
import pack from "../../.bundle/src.mjs";

export const config = { path: ["/api/sync", "/api/sync/ack", "/api/sync/src"] };

const blobIds = v => [...JSON.stringify(v || "").matchAll(/\/_blob\/([0-9a-f]{32})/g)].map(m => m[1]);

export default async req => {
  if (!syncAuthed(req)) return json({ error: "Not allowed." }, 403);
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (new URL(req.url).pathname.endsWith("/src")) return json({ files: pack });
  const body = await req.json().catch(() => ({}));
  const state = await readState();

  if (new URL(req.url).pathname.endsWith("/ack")) {
    for (const id of Array.isArray(body.ids) ? body.ids : []) delete state.outbox[String(id)];
    return json({ rev: await writeState(state) });
  }

  const incoming = (Array.isArray(body.roles) ? body.roles : []).filter(r => r && typeof r.id === "string" && r.data && typeof r.data === "object").map(r => ({ id: r.id, data: unwrap(r.data) }));
  const before = Object.keys(state.roles).length;
  // A half-read export must never wipe the board.
  if (before > 20 && incoming.length < before / 2) return json({ error: `Refused: ${incoming.length} roles sent, the board has ${before}.` }, 409);

  // Cards with no company are blank cards (Dec 23: the whole board showed empty). Refuse rather than show that.
  const named = incoming.filter(r => r.data.company).length;
  if (incoming.length > 20 && named < incoming.length * 0.9) return json({ error: `Refused: only ${named} of ${incoming.length} roles have a company.` }, 409);

  dropSettled(state.outbox, incoming);
  const next = {};
  for (const r of incoming) next[r.id] = state.outbox[r.id] ? { ...r.data, ...state.outbox[r.id].patch } : r.data;
  const added = incoming.filter(r => !state.roles[r.id]).length;
  const removed = Object.keys(state.roles).filter(id => !next[id]).length;
  for (const id of Object.keys(state.outbox)) if (!next[id]) delete state.outbox[id];
  state.roles = next;
  if (body.config && typeof body.config === "object") state.config.app = body.config;
  const rev = await writeState(state);

  const have = new Set((await files().list()).blobs.map(b => b.key));
  const want = new Set([...blobIds(state.roles), ...blobIds(state.config)].filter(id => OK_ID.test(id)));
  return json({
    rev, roles: incoming.length, added, removed,
    writeback: Object.entries(state.outbox).map(([id, o]) => ({ id, patch: o.patch })),
    missingFiles: [...want].filter(id => !have.has(id)),
  });
};
