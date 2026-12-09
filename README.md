# Jobs (the app)

Kris's job-hunt board as a real app: its own icon, opens full screen, no Claude bar. Same board as the
[Jobs page in Claude](https://claude.ai/artifact/NjoEEKX8JRkEkUy27fJioG), running on its own server.

## Names

One name everywhere: **Jobs** (Kris, Dec 7, 2026; it was Job Packets). Bundle id `com.kriskoivisto.jobs`, app shell `jobs-ios/`.

Still on an old name, on purpose, each with its fix:

| Old name | Why | Fix |
|---|---|---|
| App Store Connect name `Jobs: Hunt Board` | Store names are one per app across the whole App Store, and plain Jobs is taken | None possible. The home screen still says Jobs |
| Repo `job-packets` | Renaming it changes the clone address the docs and runs use | Rename to `jobs`, then update the docs and the refresh run |
| Address `job-packets-kk.netlify.app` | Netlify names are first come, first served | `jobs.kriskoivisto.com` once its DNS record is in |
| `jp` names: `JP_KEY`, `JP_SYNC_KEY`, stores `jp-db` and `jp-files`, saved `jp_key`, `netlify/lib/jp.mjs` | Short for the app; nobody sees them. `JP_KEY` and `JP_SYNC_KEY` are Netlify secrets, which can't be read back to copy to a new name | None needed |
| Saved filters `jobpackets.filters.v5` (in the Claude page) | Renaming it resets Kris's filters | Change it with the next filters change (v6) |

## What's where

| Path | What it is |
|---|---|
| `public/index.html` | The app. Not committed: `scripts/build.mjs` makes it from the Jobs page on every refresh, and the refresh deploys it. Don't edit by hand. |
| `public/app.webmanifest`, `public/icons/`, `public/sw.js` | What makes it a Home Screen app: name, icon, full screen, opens offline. |
| `src/runtime.js` | Lets the page talk to this server instead of Claude. |
| `netlify/functions/data.mjs` | The roles. `GET/POST /api/data` |
| `netlify/functions/asset.mjs` | Packet files and the logo sheet. `GET /_blob/:id`, `POST /api/asset` |
| `netlify/functions/sync.mjs` | Brings in new roles from the Claude page and hands back anything marked in the app. `POST /api/sync` |
| `public/tools/sync.py` | Small helper the sync run uses. Holds no secrets. |
| `seed/` | Not committed. Company lists the build lifts out of the page so they stay out of the repo. |
| `.bundle/` | Not committed. The code, packed by the build, so each deploy carries its own. The refresh run can't open this private repo; it asks the app for it (`POST /api/sync/src`, refresh key). |

## How it's locked

One key, set on the server as `JP_KEY`. The install link carries it (`/?k=...`). Every data and file request
needs it, packet PDFs included. No key, no roles.

## Build

```
node scripts/build.mjs <saved copy of the Claude page's index.html>
```

The Claude page marks its private data (company lists, logo ids, contacts, note drafts, closed postings) with
`/*@private*/ ... /*@/private*/`. The build lifts every marked block into `seed/config.json` (not committed) and
leaves empty stand-ins in `public/index.html`, which is served without the key. The app loads the real values from
its own database (`config/app`, behind the key). The build refuses to finish if any private text would reach the
public file. It stamps the page with `<meta name="jp-build">`, a hash of the page and this folder.

## Keeping it fresh (the 3-hour refresh)

The job runs still write to the Claude page. Every 3 hours the refresh task:

1. Exports the page's `roles` to a folder of JSON files.
2. Gets the app's code from the app (`sync.py src <dir>`), reads the page itself and runs the build.
3. `sync.py push <folder> seed/config.json`: roles and private config into the app.
4. Carries each `writeback` (taps made in the app) back to the page, then `sync.py ack <id>`.
5. Copies each `missingFiles` id (packet PDFs, logos) from the page with `sync.py file <id> <path>`.
6. Deploys when the built `jp-build` differs from the live app's.

Logos and packet files are `/_blob/` links. The app sets a `jp_k` cookie so they load with the key.

## Hosting

Netlify. Publish folder `public`, functions in `netlify/functions`, data in Netlify Blobs
(`jp-db`, `jp-files`). One environment variable: `JP_KEY`. Live at job-packets-kk.netlify.app.

Run the build first (it also packs `.bundle/`, which the sync function needs). Deploy from the repo root: `netlify deploy --prod --no-build --site job-packets-kk --dir public --functions netlify/functions`

## iPhone + iPad app

`jobs-ios/` is a small app shell (Capacitor) that opens job-packets-kk.netlify.app full screen, so site updates show up in the app on their own. Same shell and same two buttons as My Garage and What to Watch. The app starts with empty storage: paste your install link once on the Unlock screen.

- **iPhone + iPad check** (`.github/workflows/ipad-check.yml`): a rented Mac builds it, opens it on an iPhone and an iPad simulator and saves screenshots. Runs by itself when a `claude/` branch changes the shell.
- **Jobs iPhone + iPad app to TestFlight** (`.github/workflows/jobs-ios.yml`): Run workflow, and the rented Mac builds and uploads it. Needs the App Store Connect app record for `com.kriskoivisto.jobs` and the `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY` secrets. The same build installs on Apple silicon Macs through TestFlight.

Only run TestFlight for a new icon, name or permission. Everything else ships through Netlify.
