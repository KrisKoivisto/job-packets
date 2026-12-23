// The Claude database tools changed their export on Dec 23, 2026: a saved document can arrive as
// { id, data, version, updatedAt, notice... } instead of just its fields. Take the fields out.
export const unwrap = v => (v && typeof v === "object" && v.data && typeof v.data === "object" && !Array.isArray(v.data) && "id" in v && "version" in v) ? unwrap(v.data) : v;
export const unwrapAll = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, unwrap(v)]));
