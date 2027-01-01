// Start the "Apply for me" task from the app instead of waiting for its next run.
// GET  /api/push  -> { ready, queued, lastAt }     app key
// POST /api/push  -> { sent } | { error }          app key
// The task's own trigger token lives in the site's settings (APPLY_FIRE_TOKEN) and never reaches the app.
import { json, authed, withCors, env, readState, writeState } from "../lib/jp.mjs";
import { queuedRoles, nextSend } from "../lib/push.mjs";

export const config = { path: "/api/push" };

const FIRE = "https://api.anthropic.com/v1/claude_code/routines/trig_01Bh26P5tZiWPdEQ3CBtR9A7/fire";
const GAP = 10 * 60 * 1000; // two runs at once could send one application twice

export default withCors(async req => {
  if (!authed(req)) return json({ error: "Not allowed." }, 403);
  try {
    const state = await readState();
    const queued = queuedRoles(state.roles);
    const lastAt = (state.config.push || {}).at || "";
    const token = env("APPLY_FIRE_TOKEN");
    if (req.method === "GET") return json({ ready: !!token, queued: queued.length, lastAt });
    if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
    if (!queued.length) return json({ error: "Nothing is queued." }, 409);
    if (!token) return json({ error: `Got it. ${queued.length > 6 ? "The first 6 send" : "These send"} by themselves at ${nextSend()}.` }, 409);
    if (lastAt && Date.now() - Date.parse(lastAt) < GAP) return json({ error: "Already pushed. Give it 10 minutes." }, 429);
    state.config.push = { at: new Date().toISOString() };
    await writeState(state);
    const r = await fetch(FIRE, {
      method: "POST",
      headers: { authorization: "Bearer " + token, "anthropic-version": "2023-06-01", "anthropic-beta": "experimental-cc-routine-2026-04-01", "content-type": "application/json" },
      body: JSON.stringify({ text: "PUSH_QUEUE\n" + JSON.stringify(queued) }),
    });
    if (!r.ok) {
      const s = await readState(); delete s.config.push; await writeState(s);
      return json({ error: `The push did not start (${r.status}).` }, 502);
    }
    return json({ sent: queued.length });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
});
