// "Push queue now": the pieces that don't need the server, so they can be tested alone.
export const queuedRoles = roles => Object.entries(roles)
  .filter(([, r]) => r && r.applyReq === "queued" && r.status !== "Applied")
  .map(([id, r]) => ({ id, applyReqAt: r.applyReqAt || "" }));

// A tap still waiting to be carried back must not undo what the apply run has since written for that same tap.
export function dropSettled(outbox, incoming) {
  for (const r of incoming) {
    const o = outbox[r.id];
    if (!o || !o.patch || o.patch.applyReq !== "queued") continue;
    if (r.data.applyReqAt !== o.patch.applyReqAt || !["working", "needs", "done"].includes(r.data.applyReq)) continue;
    for (const k of ["applyReq", "applyReqAt", "applyReqNote", "updatedAt"]) delete o.patch[k];
    if (!Object.keys(o.patch).length) delete outbox[r.id];
  }
}

// When the queue goes out by itself: the apply run is at :02 of these Pacific hours, and it only sees
// taps carried over by the app refresh 15 minutes before it.
const RUNS = [8, 11, 14, 17, 20, 23];
export function nextSend(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now).map(x => [x.type, Number(x.value)]));
  const h = RUNS.find(h => (h - 1) * 60 + 47 > p.hour * 60 + p.minute) ?? RUNS[0];
  return `${h % 12 || 12}:02${h < 12 ? "am" : "pm"} PT`;
}
