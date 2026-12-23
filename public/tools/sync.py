#!/usr/bin/env python3
"""Jobs app sync helper. Holds no secrets: keys come from the environment (JP_KEY or JP_SYNC_KEY), or are looked up at JP_SYNC_KEY_URL.

  sync.py push <dir of role .json files> [config.json]   send the roles to the app; prints what to carry back
  sync.py ack <role id> [<role id> ...]                   those changes were carried back
  sync.py file <32-hex id> <path>                         upload one packet file under the id the roles point at
  sync.py src <dir>                                       write the app's own code into <dir>, to rebuild it from
"""
import base64, json, mimetypes, os, sys, urllib.request, urllib.error

SITE = os.environ.get("JP_SITE", "").rstrip("/")
KEY = os.environ.get("JP_KEY", "")            # the app key, if you have it
SYNC = os.environ.get("JP_SYNC_KEY", "")      # the weaker refresh key
KEY_URL = os.environ.get("JP_SYNC_KEY_URL", "")  # where to look the refresh key up (the host's API; your login must already work there)

def sync_key():
    global SYNC
    if not SYNC and not KEY and KEY_URL:
        with urllib.request.urlopen(urllib.request.Request(KEY_URL, headers={"user-agent": "jp-sync/1"}), timeout=60) as r:
            vals = json.load(r).get("values", [])
        SYNC = next((v.get("value", "") for v in vals if v.get("context") in ("production", "all")), "")
    return SYNC

def call(path, body, ctype="application/json"):
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    req = urllib.request.Request(SITE + path, data=data, method="POST", headers={"content-type": ctype, "user-agent": "jp-sync/1", **({"x-jp-key": KEY} if KEY else {"x-jp-sync": sync_key()})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit("sync failed: HTTP %s %s" % (e.code, e.read().decode("utf-8", "replace")[:300]))

def main(a):
    if not SITE or not (KEY or sync_key()):
        sys.exit("Set JP_SITE and one of JP_KEY, JP_SYNC_KEY or JP_SYNC_KEY_URL.")
    if len(a) >= 2 and a[0] == "push":
        roles = []
        for name in sorted(os.listdir(a[1])):
            if name.endswith(".json"):
                with open(os.path.join(a[1], name), encoding="utf-8") as f:
                    d = json.load(f)
                    if isinstance(d, dict) and isinstance(d.get("data"), dict) and "version" in d and "id" in d:
                        d = d["data"]  # the newer database export wraps the fields
                    roles.append({"id": name[:-5], "data": d})
        body = {"roles": roles}
        if len(a) >= 3:
            with open(a[2], encoding="utf-8") as f:
                body["config"] = json.load(f)
        print(json.dumps(call("/api/sync", body), indent=1))
    elif len(a) >= 2 and a[0] == "ack":
        print(json.dumps(call("/api/sync/ack", {"ids": a[1:]})))
    elif len(a) == 3 and a[0] == "file":
        ctype = mimetypes.guess_type(a[2])[0] or "application/octet-stream"
        if a[2].endswith(".md"):
            ctype = "text/markdown"
        with open(a[2], "rb") as f:
            print(json.dumps(call("/api/asset?id=" + a[1], f.read(), ctype)))
    elif len(a) == 2 and a[0] == "src":
        got = call("/api/sync/src", {}).get("files", {})
        root = os.path.realpath(a[1])
        for rel, b64 in got.items():
            dest = os.path.realpath(os.path.join(root, rel))
            if not dest.startswith(root + os.sep):  # a path that climbs out of <dir> is never written
                sys.exit("sync failed: bad path in the code bundle")
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(dest, "wb") as f:
                f.write(base64.b64decode(b64))
        if "scripts/build.mjs" not in got:
            sys.exit("sync failed: the app sent no code")
        print(json.dumps({"files": len(got)}))
    else:
        sys.exit(__doc__)

if __name__ == "__main__":
    main(sys.argv[1:])
