#!/usr/bin/env python3
"""Job Economy daily refresh (mechanical half). Stdlib only.
usage: python3 -I refresh.py OUT_DIR [live|ROLES_DIR]
The funnel reads the live Jobs board (the app's own data) by default. A ROLES_DIR export is only a fallback.
Writes JSON docs into OUT_DIR: snap_pulse, snap_mix, snap_funnel, series_<id>, history_<date>, status.
Never invents: a source that fails is written as stale with its last good value left to the db."""
import csv, io, json, os, sys, glob, datetime as dt, urllib.request, statistics as st, collections

if len(sys.argv) > 2 and sys.argv[1] == "--push":
    # python3 -I refresh.py --push DB_DIR : send the dashboard's data to the Jobs app (Economy view).
    # DB_DIR holds snap/*.json, series/*.json, history/*.json exported from the page's database (ArtifactData out_dir).
    import subprocess, tempfile
    SITE = "https://job-packets-kk.netlify.app"
    KEY_URL = "https://api.netlify.com/api/v1/accounts/6ac5ad0b5410d906a8b7b517/env/JP_SYNC_KEY?site_id=ab3bab47-b682-49c6-b098-59775e1c5188"
    def docs(sub):
        d = os.path.join(sys.argv[2], sub); out = {}
        if os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                if f.endswith(".json"): out[f[:-5]] = json.load(open(os.path.join(d, f)))
        return out
    snap, series, hist = docs("snap"), docs("series"), docs("history")
    history = sorted(hist.values(), key=lambda h: h.get("date", ""), reverse=True)[:60]
    r = subprocess.run(["curl", "-sS", "-m", "60", "--fail", KEY_URL], capture_output=True)
    vals = json.loads(r.stdout or b"{}").get("values", []) if r.returncode == 0 else []
    key = next((v.get("value", "") for v in vals if v.get("context") in ("production", "all")), "")
    if not key: sys.exit("push failed: could not look up the refresh key")
    tmp = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False); json.dump(dict(snap=snap, series=series, history=history), tmp); tmp.close()
    r = subprocess.run(["curl", "-sS", "-m", "90", "-X", "POST", "-H", "content-type: application/json", "-H", "x-jp-sync: " + key, "--data-binary", "@" + tmp.name, SITE + "/api/economy"], capture_output=True)
    os.unlink(tmp.name)
    print(r.stdout.decode("utf-8", "replace")[:300] or r.stderr.decode("utf-8", "replace")[:300])
    sys.exit(0)

OUT = sys.argv[1]; ROLES = sys.argv[2] if len(sys.argv) > 2 else "live"
def netlify_env(name):
    import subprocess
    u = "https://api.netlify.com/api/v1/accounts/6ac5ad0b5410d906a8b7b517/env/" + name + "?site_id=ab3bab47-b682-49c6-b098-59775e1c5188"
    r = subprocess.run(["curl", "-sS", "-m", "60", "--fail", u], capture_output=True)
    vals = json.loads(r.stdout or b"{}").get("values", []) if r.returncode == 0 else []
    return next((v.get("value", "") for v in vals if v.get("context") in ("production", "all")), "")
def live_roles():
    """The Jobs board as the app sees it right now. Statuses Kris sets in the app land here first."""
    import subprocess
    key = netlify_env("JP_SYNC_KEY")
    if not key: return None
    r = subprocess.run(["curl", "-sS", "-m", "90", "--fail", "-H", "x-jp-sync: " + key, "https://job-packets-kk.netlify.app/api/data"], capture_output=True)
    if r.returncode != 0: return None
    docs = json.loads(r.stdout or b"{}").get("docs", [])
    out = []
    for d in docs:
        if str(d.get("path", "")).startswith("roles/") and isinstance(d.get("data"), dict):
            x = dict(d["data"]); x["_id"] = d["path"][6:]; out.append(x)
    return out or None
os.makedirs(OUT, exist_ok=True)
TODAY = dt.date.today().isoformat()
UA = {"User-Agent": "Mozilla/5.0"}

def get(url, tries=3, tmo=90):
    import subprocess
    import time
    for i in range(tries):
        try:
            # FRED sometimes answers this container with 403 or a broken HTTP/2 stream (Dec 19-21): use HTTP/1.1 and wait between tries.
            r = subprocess.run(["curl", "-sL", "--http1.1", "-m", str(tmo), "--fail", url], capture_output=True, timeout=tmo + 10)
            if r.returncode == 0 and r.stdout: return r.stdout.decode("utf-8", "replace")
        except Exception:
            pass
        if i < tries - 1: time.sleep(5 * (i + 1))
    return None

series_out_raw = {}
def fred(sid):
    t = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}")
    if not t: return None
    pts = []
    for r in list(csv.reader(io.StringIO(t)))[1:]:
        try: pts.append((r[0], float(r[1])))
        except Exception: pass
    series_out_raw[sid] = pts
    return pts or None

_indeed = {}
def indeed(kind):
    if kind in _indeed: return _indeed[kind]
    base = "https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US/"
    f = "aggregate_job_postings_US.csv" if kind == "agg" else "job_postings_by_sector_US.csv"
    t = get(base + f); _indeed[kind] = t; return t

_parsed = {}
def indeed_series(kind, name):
    t = indeed(kind)
    if not t: return None
    if kind not in _parsed:
        d = collections.defaultdict(list)
        for r in csv.DictReader(io.StringIO(t)):
            if r["variable"] != "total postings": continue
            v = r.get("indeed_job_postings_index_SA") or r.get("indeed_job_postings_index")
            try: d[r.get("display_name") or ""].append((r["date"], float(v)))
            except Exception: pass
        _parsed[kind] = d
    return (_parsed[kind].get("" if kind == "agg" else name)) or None

def at(pts, days_back):
    """value on/before (latest date - days_back)"""
    d1 = dt.date.fromisoformat(pts[-1][0]); tgt = (d1 - dt.timedelta(days=days_back)).isoformat()
    best = None
    for d, v in pts:
        if d <= tgt: best = (d, v)
    return best

def sample(pts, weekly):
    """trim for sparkline storage"""
    if weekly:  # one point per 14 days over ~14 months, always keep last
        d1 = dt.date.fromisoformat(pts[-1][0]); out = []
        for k in range(30, -1, -1):
            p = at(pts, k * 14)
            if p and (not out or out[-1][0] != p[0]): out.append(p)
        return out
    return pts[-25:]

def ret(d):  # drop None
    return {k: v for k, v in d.items() if v is not None}

# id, label, unit, kind, source ref, good direction, tolerance for 90d light, link, why
FRED = [
 ("jolts_open", "Job openings", "K", "JTSJOL", "up", 3, "https://fred.stlouisfed.org/series/JTSJOL", "BLS JOLTS, all US openings, monthly"),
 ("unemployed", "Unemployed people", "K", "UNEMPLOY", "down", 3, "https://fred.stlouisfed.org/series/UNEMPLOY", "BLS CPS"),
 ("unrate", "Unemployment rate", "%", "UNRATE", "down", 1.5, "https://fred.stlouisfed.org/series/UNRATE", "BLS CPS"),
 ("u6", "U-6 (unemployed + underemployed)", "%", "U6RATE", "down", 1.5, "https://fred.stlouisfed.org/series/U6RATE", "BLS CPS"),
 ("hires", "Hires", "K", "JTSHIL", "up", 3, "https://fred.stlouisfed.org/series/JTSHIL", "BLS JOLTS, monthly"),
 ("quits", "Quits", "K", "JTSQUL", "up", 4, "https://fred.stlouisfed.org/series/JTSQUL", "BLS JOLTS. Quits rise when people feel safe to leave"),
 ("layoffs", "Layoffs and discharges", "K", "JTSLDL", "down", 4, "https://fred.stlouisfed.org/series/JTSLDL", "BLS JOLTS, monthly"),
 ("payrolls", "Payroll jobs", "K", "PAYEMS", "up", 0.15, "https://fred.stlouisfed.org/series/PAYEMS", "BLS CES, nonfarm"),
 ("selfemp", "Self-employed, unincorporated", "K", "LNS12027714", "none", 3, "https://fred.stlouisfed.org/series/LNS12027714", "BLS CPS (household survey). The freelancer proxy"),
 ("multijob", "Multiple jobholders", "%", "LNS12026620", "none", 3, "https://fred.stlouisfed.org/series/LNS12026620", "BLS CPS. Side-gig proxy"),
 ("temp", "Temp help jobs", "K", "TEMPHELPS", "none", 1.5, "https://fred.stlouisfed.org/series/TEMPHELPS", "BLS CES. Contract staffing proxy"),
 ("ptecon", "Part-time for economic reasons", "K", "LNS12032194", "down", 4, "https://fred.stlouisfed.org/series/LNS12032194", "BLS CPS"),
 ("fulltime", "Full-time employed", "K", "LNS12500000", "up", 0.5, "https://fred.stlouisfed.org/series/LNS12500000", "BLS CPS"),
 ("parttime", "Part-time employed", "K", "LNS12600000", "none", 1, "https://fred.stlouisfed.org/series/LNS12600000", "BLS CPS"),
 ("employed", "Employed, household survey", "K", "CE16OV", "up", 0.5, "https://fred.stlouisfed.org/series/CE16OV", "BLS CPS"),
 ("ahe", "Avg hourly earnings, private payrolls", "$", "CES0500000003", "up", 0.5, "https://fred.stlouisfed.org/series/CES0500000003", "BLS CES. Dollars an hour, all private employees"),
 ("hire_rate", "Hires rate", "%", "JTSHIR", "up", 3, "https://fred.stlouisfed.org/series/JTSHIR", "BLS JOLTS"),
 ("quit_rate", "Quits rate", "%", "JTSQUR", "up", 3, "https://fred.stlouisfed.org/series/JTSQUR", "BLS JOLTS"),
 ("layoff_rate", "Layoffs rate", "%", "JTSLDR", "down", 5, "https://fred.stlouisfed.org/series/JTSLDR", "BLS JOLTS"),
 ("initial_claims", "Initial jobless claims", "", "ICSA", "down", 5, "https://fred.stlouisfed.org/series/ICSA", "DOL weekly"),
]
INDEED = [
 ("indeed_all", "All US postings (Indeed)", "agg", None, "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100, seasonally adjusted"),
 ("indeed_comms", "Media & comms postings (Indeed)", "sector", "Media & Communications", "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100"),
 ("indeed_mkt", "Marketing postings (Indeed)", "sector", "Marketing", "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100"),
 ("indeed_mgmt", "Management postings (Indeed)", "sector", "Management", "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100"),
 ("indeed_sw", "Software dev postings (Indeed)", "sector", "Software Development", "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100"),
 ("indeed_data", "Data & analytics postings (Indeed)", "sector", "Data & Analytics", "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100"),
 ("indeed_arts", "Arts & entertainment postings (Indeed)", "sector", "Arts & Entertainment", "up", 2, "https://www.hiringlab.org/data/", "Indeed Hiring Lab, Feb 2020 = 100"),
]

# fetch everything in parallel first
from concurrent.futures import ThreadPoolExecutor
_cache = {}
_urls = ["https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCSL"]
_urls += [f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={x[3]}" for x in FRED]
_urls += ["https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US/aggregate_job_postings_US.csv",
          "https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US/job_postings_by_sector_US.csv"]
_orig_get = get
def get(url, tries=3, tmo=90):
    return _cache[url] if url in _cache else _orig_get(url, tries, tmo)
GEO = [("sea", "Seattle area", "Seattle-Tacoma-Bellevue, WA", "SEAT653URN", "SEAT653NA"), ("wa", "Washington", "wa", "WAURN", "WANA"),
       ("pdx", "Portland area", "Portland-Vancouver-Hillsboro, OR-WA", "PORT941URN", "PORT941NA"), ("or", "Oregon", "or", "ORURN", "ORNA"),
       ("id", "Idaho", "id", "IDURN", "IDNA"), ("us", "United States", "US", "UNRATENSA", "PAYNSA")]
_gurls = [f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={x[i]}" for x in GEO for i in (3, 4)]
_gurls.append("https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US/state_job_postings_us.csv")
_gurls += [f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={x}" for x in ("SEAT653UR", "SEAT653INFON", "SEAT653PBSVN", "WAICLAIMS")]
_gurls += ["https://raw.githubusercontent.com/hiring-lab/remote-tracker/main/" + f for f in ("remote_postings.csv", "remote_searches.csv", "remote_postings_sector.csv")]
METRO_URL = "https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US/metro_job_postings_us.csv"
with ThreadPoolExecutor(8) as ex:
    for u, t in zip(_urls + _gurls, ex.map(_orig_get, _urls + _gurls)): _cache[u] = t
    _cache[METRO_URL] = _orig_get(METRO_URL, 2, 170)

metrics, status, series_out = {}, {}, {}
def add(mid, label, unit, pts, good, tol, link, note, weekly):
    if not pts:
        status[mid] = "FAILED to fetch " + TODAY; return
    latest = pts[-1]
    a30, a90, a365 = at(pts, 30), at(pts, 90), at(pts, 365)
    def delta(p):
        if not p: return None
        return round(latest[1] - p[1], 3), (round((latest[1] / p[1] - 1) * 100, 1) if p[1] else None)
    d90 = delta(a90); move = d90[1] if d90 else None
    if unit == "%" or unit == "": pass
    # light: 90-day move in the good direction beyond tolerance (percent change; rates use points)
    light = "gray" if good == "none" else "yellow"
    if d90 and good != "none":
        mv = d90[1] if unit != "%" else d90[0]
        if mv is not None:
            fav = mv if good == "up" else -mv
            light = "green" if fav > tol else ("red" if fav < -tol else "yellow")
    metrics[mid] = ret(dict(id=mid, label=label, unit=unit, value=latest[1], asof=latest[0], d30=delta(a30), d90=d90, dy=delta(a365),
        good=good, light=light, link=link, note=note, tag="MEASURED", checked=TODAY, scope="National", rel=(4 if unit == "idx" else 5), relWhy=("Indeed counts its own live postings. Strong tracker, but it covers Indeed only and shows postings, not hires." if unit == "idx" else "Official US government statistic, read straight from the source series.")))
    series_out[mid] = dict(id=mid, label=label, unit=unit, points=[[d, round(v, 3)] for d, v in sample(pts, weekly)], updated=TODAY)
    status[mid] = "ok " + latest[0]

for mid, label, unit, sid, good, tol, link, note in FRED:
    add(mid, label, unit, fred(sid), good, tol, link, note, False)
for mid, label, kind, name, good, tol, link, note in INDEED:
    add(mid, label, "idx", indeed_series(kind, name), good, tol, link, note, True)

# derived: openings per unemployed (same month where possible)
jo = dict(series_out_raw.get("JTSJOL") or []); un = dict(series_out_raw.get("UNEMPLOY") or [])
ratio = [(d, round(jo[d] / un[d], 3)) for d in sorted(jo) if d in un]
if ratio:
    add("openings_per_unemployed", "Openings per unemployed person", "ratio", ratio, "up", 3,
        "https://fred.stlouisfed.org/series/JTSJOL", "JOLTS openings divided by CPS unemployed, same month. 1.0 = one opening each. Peak 2022 about 2.0", False)

# wage growth, year over year, and real (after CPI)
def yoy(pts): return [(pts[i][0], round((pts[i][1] / pts[i - 12][1] - 1) * 100, 2)) for i in range(12, len(pts))]
_cpi = fred("CPIAUCSL")
_ahe = series_out_raw.get("CES0500000003")
if _cpi and _ahe and len(_ahe) > 13 and len(_cpi) > 13:
    wy, cy = yoy(_ahe), yoy(_cpi); cm = dict(cy)
    add("wage_yoy", "Wage growth, year over year", "%", wy, "up", 0.3, "https://fred.stlouisfed.org/series/CES0500000003", "Average hourly earnings, private payrolls, vs 12 months earlier", False)
    add("cpi_yoy", "Consumer prices, year over year", "%", cy, "down", 0.3, "https://fred.stlouisfed.org/series/CPIAUCSL", "CPI all items vs 12 months earlier", False)
    add("real_wage_yoy", "Real wage growth (wages minus prices)", "%", [(d, round(v - cm[d], 2)) for d, v in wy if d in cm], "up", 0.3, "https://fred.stlouisfed.org/series/CES0500000003", "Wage growth minus CPI growth. Above zero means pay is outrunning prices", False)

for _m in metrics.values(): _m["tier"] = "national"

# ---- Seattle first (Kris, Dec 11: Seattle-based stats first, fully remote second, national last)
def tag(mid, tier, scope, rel_, why):
    if mid in metrics: metrics[mid].update(tier=tier, scope=scope, rel=rel_, relWhy=why)
def yoy_pts(pts, lag=12): return [(pts[i][0], round((pts[i][1] / pts[i - lag][1] - 1) * 100, 2)) for i in range(lag, len(pts)) if pts[i - lag][1]]
LOCAL = [
 ("sea_unrate", "Seattle-area unemployment", "%", "SEAT653UR", "down", 1.5, "BLS, Seattle-Tacoma-Bellevue metro, seasonally adjusted, a month behind", False),
 ("sea_jobs", "Seattle-area jobs vs a year ago", "%", "SEAT653NA", "up", 0.3, "BLS payroll jobs in the metro vs the same month a year ago", True),
 ("sea_info", "Seattle tech and media jobs vs a year ago", "%", "SEAT653INFON", "up", 0.5, "BLS Information sector in the metro (software publishers, media, telecom), vs the same month a year ago. The closest local count to your lane", True),
 ("sea_pbs", "Seattle agency and consulting jobs vs a year ago", "%", "SEAT653PBSVN", "up", 0.5, "BLS Professional and business services in the metro (agencies, consulting, PR firms), vs a year ago", True),
]
for mid, label, unit, sid, good, tol, note, as_yoy in LOCAL:
    pts = fred(sid)
    add(mid, label, unit, yoy_pts(pts) if (pts and as_yoy) else pts, good, tol, "https://fred.stlouisfed.org/series/" + sid, note, False)
    tag(mid, "local", "Local (WA)", 4, "BLS metro estimate read at the source. Smaller sample than the national number and revised later.")
_cl = fred("WAICLAIMS")
if _cl and len(_cl) > 60:
    avg4 = [(_cl[i][0], sum(v for _, v in _cl[i - 3:i + 1]) / 4) for i in range(3, len(_cl))]
    cly = [(avg4[i][0], round((avg4[i][1] / avg4[i - 52][1] - 1) * 100, 1)) for i in range(52, len(avg4)) if avg4[i - 52][1]]
    add("wa_claims", "Washington jobless claims vs a year ago", "%", cly, "down", 5, "https://fred.stlouisfed.org/series/WAICLAIMS", "New unemployment claims in Washington, 4-week average vs the same weeks a year ago. Weekly, the freshest local number", False)
    metrics.get("wa_claims", {})["value_raw"] = round(avg4[-1][1])
    tag("wa_claims", "local", "Local (WA)", 5, "State claims counted by the Labor Department, weekly. Official count.")
try:
    _mt = _cache.get(METRO_URL); _sp = []
    for r in csv.DictReader(io.StringIO(_mt or "")):
        if r["metro"] == "Seattle-Tacoma-Bellevue, WA":
            try: _sp.append((r["date"], float(r["indeed_job_postings_index"])))
            except Exception: pass
    add("sea_postings", "Seattle-area job postings (Indeed)", "idx", sorted(_sp), "up", 2, "https://www.hiringlab.org/data/", "Indeed postings in the Seattle metro, all job types, Feb 2020 = 100. Indeed does not split media and comms by metro", True)
    tag("sea_postings", "local", "Local (WA)", 4, "Indeed counts its own live postings in the metro. All job types, not comms.")
except Exception as _e: status["sea_postings"] = "FAILED " + str(_e)[:60]

for mid, tol in (("sea_jobs", 0.3), ("sea_info", 0.5), ("sea_pbs", 0.5), ("wa_claims", 3)):
    m = metrics.get(mid)
    if m:  # a vs-a-year-ago number: the light reads the number itself, not its 90-day move
        fav = m["value"] if m["good"] == "up" else -m["value"]
        m["light"] = "green" if fav > tol else ("red" if fav < -tol else "yellow"); m["lightBy"] = "level"; m["signed"] = True

# ---- fully remote (Indeed Remote Tracker: share of US postings and searches that say remote or hybrid)
RT = "https://raw.githubusercontent.com/hiring-lab/remote-tracker/main/"
def rt(f, col, sector=None):
    t = get(RT + f)
    if not t: return None
    out = []
    for r in csv.DictReader(io.StringIO(t)):
        if r["jobcountry"] != "US" or (sector and r.get("normtitlecategory_consistent") != sector): continue
        try: out.append((r["date"], float(r[col])))
        except Exception: pass
    return sorted(out) or None
_rp = rt("remote_postings.csv", "remote_share_postings")
_rs = rt("remote_searches.csv", "remote_share_searches")
REM = [("remote_share", "Remote or hybrid share of US postings", _rp, "up", "All US postings on Indeed that offer remote or hybrid work"),
       ("remote_media", "Media and comms postings that are remote or hybrid", rt("remote_postings_sector.csv", "remote_share_postings", "media"), "up", "Share of US media and communications postings on Indeed that offer remote or hybrid"),
       ("remote_mkt", "Marketing postings that are remote or hybrid", rt("remote_postings_sector.csv", "remote_share_postings", "marketing"), "up", "Share of US marketing postings on Indeed that offer remote or hybrid"),
       ("remote_search", "Job searches asking for remote or hybrid", _rs, "down", "Share of US Indeed searches that ask for remote or hybrid. More searchers than postings means more competition per remote job")]
for mid, label, pts, good, note in REM:
    add(mid, label, "%", pts, good, 0.3, "https://github.com/hiring-lab/remote-tracker", note + ". 7-day average, refreshed monthly", True)
    tag(mid, "remote", "National, remote", 4, "Indeed keyword count of its own postings or searches. Strong tracker, Indeed only, counts remote and hybrid together.")
if _rp and _rs:
    sm = dict(_rs); rr = [(d, round(sm[d] / v, 2)) for d, v in _rp if d in sm and v]
    add("remote_crowd", "Remote searches per remote posting", "ratio", rr, "down", 3, "https://github.com/hiring-lab/remote-tracker", "Share of searches asking for remote divided by share of postings offering it. Above 1 means remote jobs draw more than their share of searchers", True)
    tag("remote_crowd", "remote", "National, remote", 3, "My ratio of two Indeed shares. Directional, not a headcount.")


# ---- geo: Seattle area vs region vs US
def fred_pts(sid):
    t = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}")
    if not t: return None
    out = []
    for r in list(csv.reader(io.StringIO(t)))[1:]:
        try: out.append((r[0], float(r[1])))
        except Exception: pass
    return out or None
def pct_chg(pts, days_back):
    p = at(pts, days_back); return round((pts[-1][1] / p[1] - 1) * 100, 1) if p and p[1] else None
def geo_build():
    state_t = get("https://raw.githubusercontent.com/hiring-lab/job_postings_tracker/master/US/state_job_postings_us.csv")
    metro_t = _cache.get(METRO_URL)
    us_t = indeed("agg")
    post = {g[0]: [] for g in GEO}
    if state_t:
        want = {g[2]: g[0] for g in GEO if len(g[2]) == 2}
        for r in csv.DictReader(io.StringIO(state_t)):
            k = want.get(r["state"])
            if k:
                try: post[k].append((r["date"], float(r["indeed_job_postings_index"])))
                except Exception: pass
    if metro_t:
        want = {g[2]: g[0] for g in GEO if len(g[2]) > 2}
        for r in csv.DictReader(io.StringIO(metro_t)):
            k = want.get(r["metro"])
            if k:
                try: post[k].append((r["date"], float(r["indeed_job_postings_index"])))
                except Exception: pass
    if us_t:
        for r in csv.DictReader(io.StringIO(us_t)):
            if r["variable"] == "total postings":
                try: post["us"].append((r["date"], float(r["indeed_job_postings_index_NSA"])))
                except Exception: pass
    rows, lines, bad = [], {}, []
    for gid, name, _, ur, em in GEO:
        row = dict(id=gid, name=name)
        u = fred_pts(ur)
        if u:
            a3, a12 = at(u, 92), at(u, 365)
            row["unrate"] = ret(dict(v=u[-1][1], asof=u[-1][0], d3=round(u[-1][1] - a3[1], 2) if a3 else None, dy=round(u[-1][1] - a12[1], 2) if a12 else None))
        else: bad.append(ur)
        e = fred_pts(em)
        if e and len(e) > 13:
            row["emp"] = dict(yoy=round((e[-1][1] / e[-13][1] - 1) * 100, 2), asof=e[-1][0], level=e[-1][1])
        else: bad.append(em)
        p = sorted(post[gid])
        if len(p) > 100:
            row["post"] = ret(dict(v=p[-1][1], asof=p[-1][0], d30=pct_chg(p, 30), d90=pct_chg(p, 90), dy=pct_chg(p, 365)))
            lines[gid] = [[d, round(v, 2)] for d, v in sample(p, True)]
        else: bad.append("postings " + gid)
        rows.append(row)
        if gid == "us": us_u, us_e = dict(u or []), {e[i][0]: round((e[i][1] / e[i - 12][1] - 1) * 100, 2) for i in range(12, len(e))} if e else {}
    us_p = dict(post["us"])
    for row in rows:
        if "unrate" in row: row["unrate"]["us"] = us_u.get(row["unrate"]["asof"])
        if "emp" in row: row["emp"]["us"] = us_e.get(row["emp"]["asof"])
        if "post" in row: row["post"]["us"] = us_p.get(row["post"]["asof"])
    SC = {"sea": "Local", "wa": "Regional", "pdx": "Regional", "or": "Regional", "id": "Regional", "us": "National"}
    for row in rows: row["scope"] = SC.get(row["id"], "Regional")
    w("snap_geo", dict(asof=TODAY, rows=rows, lines=lines, failed=bad, tag="MEASURED", scope="Local and regional vs national",
       rel=dict(unrate=(4, "BLS metro and state rates are modeled estimates, not a headcount, and run a month behind."), post=(4, "Indeed counts live postings in each place. Indeed only, all job types."), emp=(4, "BLS payroll estimates by place, not seasonally adjusted, run a month behind.")),
       note="Seattle area = the Seattle-Tacoma-Bellevue metro (King, Pierce, Snohomish). Unemployment and jobs growth are BLS, not seasonally adjusted, so metros, states and the US compare like for like. Postings are Indeed, Feb 1 2020 = 100, all job types (Indeed does not split media and comms by metro).",
       link="https://fred.stlouisfed.org/series/SEAT653URN", link2="https://www.hiringlab.org/data/"))
    status["geo"] = "ok" if not bad else "partial: " + ", ".join(bad)

# Kris's own funnel
funnel = None
rs = live_roles() if ROLES else None
roles_src = "live board" if rs else None
if not rs and ROLES and os.path.isdir(ROLES):
    rs = []
    for f in glob.glob(os.path.join(ROLES, "**", "*.json"), recursive=True):
        try:
            j = json.load(open(f)); x = j.get("data", j) if isinstance(j, dict) else None
            if x is not None: x = dict(x); x.setdefault("_id", os.path.basename(f)[:-5])
            rs.append(x)
        except Exception: pass
    roles_src = "export (live board unreachable)"
if rs:
    rs = [r for r in rs if r and r.get("company")]
    status["roles"] = "ok " + str(roles_src)
    C = collections.Counter
    sc = [r["score"] for r in rs if isinstance(r.get("score"), (int, float))]
    def pk(r): return any((p.get("url") or "").startswith("/_blob/") for p in (r.get("packet") or []))
    def grp(key, minn=3):
        d = collections.defaultdict(list)
        for r in rs:
            if isinstance(r.get("score"), (int, float)): d[key(r)].append(r["score"])
        return [dict(k=k, n=len(v), avg=round(st.mean(v), 1)) for k, v in sorted(d.items(), key=lambda x: -st.mean(x[1])) if len(v) >= minn]
    sal = [(r["payMin"], r["payMax"]) for r in rs if r.get("payMin") and not r.get("hourly")]
    hr = [dict(co=r["company"], role=r["role"], pay=r.get("pay"), status=r["status"], posted=r.get("posted")) for r in rs if r.get("hourly") and r.get("payMin")]
    ap = C((r.get("appliedDate") or "")[:7] for r in rs if r.get("appliedDate"))
    d7 = (dt.date.today() - dt.timedelta(days=7)).isoformat()
    funnel = dict(
        found=len(rs), status=dict(C(r["status"] for r in rs)), packaged=sum(1 for r in rs if pk(r)), built=sum(1 for r in rs if r.get("built")),
        applied=sum(1 for r in rs if r["status"] == "Applied"), applied7=sum(1 for r in rs if (r.get("appliedDate") or "") >= d7),
        applied_by_month=sorted(ap.items()), open_roles=sum(1 for r in rs if r["status"] == "Not applied"),
        contract_roles=sum(1 for r in rs if r.get("hourly")), contract_open=sum(1 for r in rs if r.get("hourly") and r["status"] == "Not applied"),
        contract_list=hr, scored=len(sc), score_mean=round(st.mean(sc), 1) if sc else None, golden=sum(1 for s in sc if s >= 72),
        sal_n=len(sal), sal_med_min=st.median([a for a, b in sal]) if sal else None, sal_med_max=st.median([b for a, b in sal if b]) if sal else None,
        by_size=grp(lambda r: r["size"]), by_industry=grp(lambda r: r["industry"]), by_mode=dict(C(r["workMode"][0] if r.get("workMode") else "Not stated" for r in rs)),
        top_companies=C(r["company"] for r in rs).most_common(6), dead=sum(1 for r in rs if r["status"] == "Dead"),
        sources=dict(C((r.get("source") or "unknown") for r in rs)) if any(r.get("source") for r in rs) else None,
        asof=TODAY, tag="MEASURED", scope="Personal", rel=5, relWhy="Counted from your own Jobs board. Replies are missing because they land in an inbox this page cannot read.")
    import re as _re
    today = dt.date.today()
    def clean(t): return _re.sub(r"\s*\((?:Built In|GH|LI|Lever|MS|REQ|Rippling|Pinpoint)[^)]*\)", "", t or "").strip()
    def d_ago(r): 
        try: return (today - dt.date.fromisoformat(r["appliedDate"][:10])).days
        except Exception: return None
    live = [r for r in rs if r["status"] != "Dead"]
    pursued = [r for r in live if pk(r) or r["status"] == "Applied"]
    reply_status = C(r["status"] for r in rs if r["status"] in ("Interviewing", "Offer", "Rejected", "Passed"))
    bins = []
    for lo in range(40, 90, 5):
        b = dict(lo=lo, applied=0, open=0, other=0)
        for r in rs:
            v = r.get("score")
            if isinstance(v, (int, float)) and lo <= v < lo + 5:
                b["applied" if r["status"] == "Applied" else "open" if r["status"] == "Not applied" else "other"] += 1
        bins.append(b)
    weekly = []
    for k in range(5, -1, -1):
        a, b_ = k * 7 + 6, k * 7
        n_ = sum(1 for r in rs if d_ago(r) is not None and b_ <= d_ago(r) <= a)
        s0, s1 = today - dt.timedelta(days=a), today - dt.timedelta(days=b_)
        weekly.append(dict(label=f"{s0.strftime('%b')} {s0.day}", n=n_))
    named = lambda r: bool(((r.get("contact") or {}).get("name") or "").strip())
    app_r = [r for r in rs if r["status"] == "Applied"]
    opens = sorted([r for r in rs if r["status"] == "Not applied" and isinstance(r.get("score"), (int, float))], key=lambda r: -r["score"])[:8]
    top_open = [dict(id=r.get("_id"), co=r["company"], role=clean(r["role"]), score=r["score"], pay=r.get("pay") or "", size=r.get("size"), mode=(r.get("workMode") or ["Not stated"])[0], url=r.get("applyUrl") or "", posted=r.get("posted"), contract=bool(r.get("hourly")), packet=pk(r)) for r in opens]
    capc = C(r["company"] for r in app_r if d_ago(r) is not None and d_ago(r) <= 30)
    dead_b = C()
    for r in rs:
        if r["status"] != "Dead": continue
        t = (r.get("deadReason") or "").lower()
        dead_b["Page gone (404 or removed)" if ("404" in t or "removed" in t or "gone" in t) else "Closed to applications" if ("closed" in t or "no longer" in t) else "Off the employer board" if ("off " in t or "not on" in t) else "Other or not noted"] += 1
    def hourly(p):
        m = _re.search(r"\$(\d+(?:\.\d+)?)\s*-\s*\$?(\d+(?:\.\d+)?)\s*/\s*hr", p or "")
        return (float(m.group(1)), float(m.group(2))) if m else None
    rates = []
    for r in rs:
        h = hourly(r.get("pay"))
        if h and r["status"] != "Dead": rates.append(dict(co=r["company"].replace(" (Meta)", "").replace("Linda Werner & Assoc.", "Linda Werner").replace("Meta via Linda Werner & Assoc.", "Meta (Linda Werner)"), lo=h[0], hi=h[1], status=r["status"]))
    funnel.update(
        stages=dict(found=len(rs), live=len(live), pursued=len(pursued), applied=len(app_r), replies=sum(reply_status.values()), reply_status=dict(reply_status)),
        score_bins=bins, weekly=weekly, named_applied=sum(1 for r in app_r if named(r)), named_open=sum(1 for r in rs if r["status"] == "Not applied" and named(r)),
        kit=sum(1 for r in rs if r.get("resumeKit")), top_open=top_open, caps=[dict(co=k, n=v) for k, v in capc.most_common(6) if v >= 2],
        dead_reasons=[dict(k=k, n=v) for k, v in dead_b.most_common()], contract_rates=rates, industry_map=grp(lambda r: r["industry"], 2),
        size_mix=dict(C(r["size"] for r in rs)), roles_source=roles_src, roles_asof=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"))
    funnel = ret(funnel)


def w(name, obj):
    json.dump(obj, open(os.path.join(OUT, name + ".json"), "w"), separators=(",", ":"))

# ---- sweet spot lanes: ratings 1 (low) to 3 (high). Weights are mine and shown on the page. ----
def cl(x, a, b): return max(a, min(b, x))
def rate_dem(mid, up=3.0, down=-5.0):
    m = metrics.get(mid)
    if not m or not m.get("d90"): return None
    p = m["d90"][1]
    return 3 if p >= up else (1 if p <= down else 2)
W = dict(fit=0.25, demand=0.25, open=0.20, speed=0.30)
comms90 = metrics.get("indeed_comms", {}).get("d90"); sw90 = metrics.get("indeed_sw", {}).get("d90")
LANES = [
 dict(id="L1", name="Full-time senior comms and content leader", sub="Head of / Director / Sr Manager at a company", fit=(3, "JUDGMENT", "Matches his record: two CEOs, ~20 C-suite leaders at T-Mobile, NBA front office, exec comms."),
   demand=(rate_dem("indeed_comms") or 2, "MEASURED", f"Indeed media and comms postings {metrics.get('indeed_comms',{}).get('value')} (Feb 2020 = 100), {comms90[1] if comms90 else '?'}% over 90 days."),
   open=(1, "ESTIMATE", "Crowded. 97% of applications never reach a conversation (Greenhouse, in BRAIN_JOBS). Layoff announcements are the highest for a November since 2022 (Challenger)."),
   speed=(1, "ESTIMATE", "About 19 days from apply to first interview on average (Resume Genius via BRAIN_JOBS). No interview, rejection or offer is logged in his Tracker yet.")),
 dict(id="L2", name="Contract and fractional comms and content", sub="Hourly or retainer, remote, a few clients", fit=(3, "JUDGMENT", "Director-level fractional comms and content is where Go Fractional expects growth in 2027. He is a player-coach who still shoots, writes and edits."),
   demand=(3, "ESTIMATE", "Fractional roles going live rose 75% Jan to Oct 2026, 207 to 362 a month (Go Fractional, one vendor)."),
   open=(2, "ESTIMATE", "Marketing demand to talent moved from 1.8 to 1.0, so balanced, not short. 82% of fractional leaders find clients through their network."),
   speed=(2, "ESTIMATE", "Contracts can start in weeks. 4 contract roles are open in his Jobs board right now. No placement logged yet.")),
 dict(id="L3", name="Apps as income", sub="Indie apps built with AI", fit=(2, "JUDGMENT", "Six real apps on TestFlight, built with Claude. No app revenue is logged."),
   demand=(1, "MEASURED", "New App Store apps about doubled in H1 2026 (Sensor Tower, 560K) while downloads grew 2%."),
   open=(1, "MEASURED", "Supply doubled, demand flat. Two first-time builders in the NYT made $500 and $3,000 per app."),
   speed=(1, "ESTIMATE", "Weeks to build, then review, then a slow ramp. Not a bridge to rent money.")),
 dict(id="L4", name="AI-fluent comms leader who ships", sub="Comms, storytelling or product comms at AI and developer-tool companies, with apps as proof", fit=(3, "JUDGMENT", "Rare mix on paper: exec comms plus a shipped app portfolio built with Claude. No census says how rare."),
   demand=(min(rate_dem("indeed_sw") or 2, 2), "PROXY", f"Nearest measurable proxy, capped at 2 because it counts engineers, not comms roles. Indeed software dev postings {metrics.get('indeed_sw',{}).get('value')} (Feb 2020 = 100), {sw90[1] if sw90 else '?'}% over 90 days. Agents start 40%+ of GitHub pull requests (Octoverse)."),
   open=(2, "JUDGMENT", "Few comms leaders can show shipped products. Unmeasured, so hedged. His own AI-company roles score 67.3 on average (6 roles) against 65.3 overall."),
   speed=(1, "ESTIMATE", "Full-time hiring at these companies runs on the same slow funnel as L1. Works faster as a contract or fractional pitch.")),
]
for L in LANES:
    L["score"] = round(sum(W[k] * L[k][0] for k in W) / 3 * 100)
    for k in W: L[k] = dict(r=L[k][0], tag=L[k][1], why=L[k][2])
LANES.sort(key=lambda x: -x["score"])
w("snap_lanes", dict(asof=TODAY, weights=W, lanes=LANES, how="Each factor is rated 1 (low) to 3 (high). Score = weighted average as a percent of the max. Weights are my choice: speed to money counts most because he said he needs money soon."))

w("snap_pulse", dict(asof=TODAY, metrics=metrics))
try: geo_build()
except Exception as _e: status["geo"] = "FAILED " + str(_e)[:80]
if funnel: w("snap_funnel", funnel)
for k, v in series_out.items(): w("series_" + k, v)
hist = {k: m["value"] for k, m in metrics.items() if k in ("jolts_open", "unrate", "openings_per_unemployed", "indeed_all", "indeed_comms", "indeed_mkt", "indeed_sw", "selfemp", "hires", "quits", "layoffs")}
w("history_" + TODAY, dict(date=TODAY, numbers=hist, lights={k: m["light"] for k, m in metrics.items()}))
w("status", dict(date=TODAY, fetch=status))
# A set() replaces a whole doc, so a half-loaded pulse would erase good numbers. Any source missing: keep yesterday's.
_bad = [k for k, v in status.items() if v.startswith("FAILED")]
if _bad:
    for _f in ("snap_pulse", "snap_lanes", "snap_geo", "history_" + TODAY):
        try: os.remove(os.path.join(OUT, _f + ".json"))
        except OSError: pass
print(json.dumps(dict(ok=len(metrics), failed=[k for k, v in status.items() if v.startswith("FAILED")], funnel=bool(funnel))))
