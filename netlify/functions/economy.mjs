// The Economy view's data (the "Job economy" dashboard inside the Jobs app).
// GET  /api/economy  -> { updated, snap: {...}, series: {...}, history: [...] }   app key
// POST /api/economy  { snap, series, history }  replaces it                         refresh key (the daily "Job economy" run)
import { json, authed, syncAuthed, withCors, readEconomy, writeEconomy } from "../lib/jp.mjs";
import { unwrap, unwrapAll } from "../lib/unwrap.mjs";

export const config = { path: "/api/economy" };

const isObj = v => v && typeof v === "object" && !Array.isArray(v);

export default withCors(async req => {
  try {
    if (req.method === "GET") {
      if (!authed(req)) return json({ error: "Not allowed." }, 403);
      return json(await readEconomy());
    }
    if (req.method === "POST") {
      if (!syncAuthed(req)) return json({ error: "Not allowed." }, 403);
      const raw = await req.text();
      if (raw.length > 2_000_000) return json({ error: "Too big." }, 413);
      const body = JSON.parse(raw);
      if (!isObj(body.snap) || !isObj(body.series) || !Array.isArray(body.history)) return json({ error: "Send snap, series and history." }, 400);
      // A half-sent push must never wipe what is there.
      const now = await readEconomy();
      if (Object.keys(now.snap).length > 5 && Object.keys(body.snap).length < Object.keys(now.snap).length / 2) return json({ error: "Refused: far fewer snap docs than the app has." }, 409);
      const out = await writeEconomy({ snap: unwrapAll(body.snap), series: unwrapAll(body.series), history: body.history.slice(0, 60).map(unwrap) });
      return json({ ok: true, updated: out.updated, snap: Object.keys(out.snap).length, series: Object.keys(out.series).length, history: out.history.length });
    }
    return json({ error: "Method not allowed." }, 405);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
});
