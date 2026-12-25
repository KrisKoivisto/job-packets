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
