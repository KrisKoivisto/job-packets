// The Economy view inside the Jobs app: a Jobs | Economy switch at the top, and the dashboard behind it.
// The data comes from this server (GET /api/economy, behind the same key), pushed there by the daily "Job economy" run.
(function () {
  var root = document.getElementById("econ"), wrap = document.querySelector(".wrap"), vt = document.getElementById("vt");
  if (!root || !wrap || !vt || !window.Econ) return;
  var econ = window.Econ.mount(root), loaded = false, timer = null, on = false;
  var hidden = [];
  function base() { return window.JP_BASE || ""; }
  function load() {
    fetch(base() + "/api/economy", { headers: { "x-jp-key": window.JP_KEY || "" }, credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) { loaded = true; setCall(d); econ.update(d.snap, d.series, d.history); })
      .catch(function () { if (!loaded) econ.msg('<div class="empty">The economy numbers are not in the app yet. They arrive with the next daily refresh.</div>'); });
    // "Best open roles" must match the board right now: anything marked Applied in the app drops out at once.
    fetch(base() + "/api/data", { headers: { "x-jp-key": window.JP_KEY || "" }, credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) { if (d && d.docs && econ.board) econ.board(d.docs); })
      .catch(function () {});
  }
  // Today's call (ZIG or ZAG) for the Jobs board filter. Cached so the button is there at launch, then refreshed.
  function setCall(d) {
    try {
      var sn = d && d.snap, c = sn && sn.call, ls = sn && sn.lanes && sn.lanes.lanes;
      if (!c || !c.call || !ls || !ls.length) return;
      var cur = window.JP_CALL, nx = { call: c.call, id: ls[0].id, lane: ls[0].name, asof: c.asof || "" };
      if (cur && cur.call === nx.call && cur.id === nx.id) return;
      window.JP_CALL = nx;
      try { localStorage.setItem("jp_call", JSON.stringify(nx)); } catch (e) {}
      window.dispatchEvent(new Event("jp-call"));
    } catch (e) {}
  }
  try { var cc = JSON.parse(localStorage.getItem("jp_call") || "null"); if (cc && cc.id) window.JP_CALL = cc; } catch (e) {}
  function loadCall() {
    fetch(base() + "/api/economy", { headers: { "x-jp-key": window.JP_KEY || "" }, credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(setCall)
      .catch(function () {});
  }
  setTimeout(loadCall, 800);
  function show(next) {
    on = next;
    var kids = Array.prototype.slice.call(wrap.children);
    kids.forEach(function (k) { if (k === vt || k.id === "econ-wrap") return; if (on) { k.setAttribute("data-econ-hid", k.style.display || "-"); k.style.display = "none"; } else if (k.hasAttribute("data-econ-hid")) { var v = k.getAttribute("data-econ-hid"); k.style.display = v === "-" ? "" : v; k.removeAttribute("data-econ-hid"); } });
    document.getElementById("econ-wrap").style.display = on ? "" : "none";
    document.body.classList.toggle("econ-on", on);
    Array.prototype.forEach.call(vt.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String((b.dataset.vt === "econ") === on)); });
    try { localStorage.setItem("jp_view", on ? "econ" : "board"); } catch (e) {}
    clearInterval(timer);
    if (on) { load(); timer = setInterval(load, 600000); window.scrollTo(0, 0); }
  }
  vt.addEventListener("click", function (e) { var b = e.target.closest("button[data-vt]"); if (b) show(b.dataset.vt === "econ"); });
  var start = false;
  try { start = localStorage.getItem("jp_view") === "econ"; } catch (e) {}
  if (location.hash === "#economy") start = true;
  if (start) show(true);
})();
