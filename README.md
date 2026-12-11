# Jobs (the app)

Kris's job-hunt board as a real app: its own icon, opens full screen, no Claude bar. Same board as the
[Jobs page in Claude](https://claude.ai/artifact/NjoEEKX8JRkEkUy27fJioG), running on its own server.

## Names

One name everywhere: **Jobs** (Kris, Dec 7, 2026; it was Job Packets). Bundle id `com.kriskoivisto.jobs`, app shell `jobs-ios/`.

Still on an old name, on purpose, each with its fix:

| Old name | Why | Fix |
|---|---|---|
| App Store Connect name `Happy Jobs` | Store names are one per app across the whole App Store, and plain Jobs is taken | None possible. The home screen still says Jobs (Kris said yay Dec 10, Leftovers #70) |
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
| `economy/` | The Economy view (see below). |
| `netlify/functions/data.mjs` | The roles. `GET/POST /api/data` |
| `netlify/functions/asset.mjs` | Packet files and the logo sheet. `GET /_blob/:id`, `POST /api/asset` |
| `netlify/functions/sync.mjs` | Brings in new roles from the Claude page and hands back anything marked in the app. `POST /api/sync` |
| `public/tools/sync.py` | Small helper the sync run uses. Holds no secrets. |
| `seed/` | Not committed. Company lists the build lifts out of the page so they stay out of the repo. |
| `.bundle/` | Not committed. The code, packed by the build, so each deploy carries its own. The refresh run can't open this private repo; it asks the app for it (`POST /api/sync/src`, refresh key). |

## How it's locked

One key, set on the server as `JP_KEY` (Netlify hides it, nobody can read it back). A second key, `JP_KEY2`, works the same way and is stored readable: to hand Kris his install link, read `JP_KEY2` from the Netlify env API (`GET /api/v1/accounts/6ac5ad0b5410d906a8b7b517/env/JP_KEY2?site_id=ab3bab47-b682-49c6-b098-59775e1c5188`, production value) and give him `https://job-packets-kk.netlify.app/?k=<value>`. Put it in the same message as the step, every time. The install link carries it (`/?k=...`). Every data and file request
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

## Economy view (the Jobs | Economy switch)

A switch at the top of the app flips between the board and the Job Economy Check dashboard (charts for the job market, Seattle vs the region vs the US,
fractional rates, who is making money, layoffs AI or not, the app-dev wave, Kris's funnel and sweet spot). Every number says whether it is local or national
and carries a 1 to 5 reliability score with the reason.

| Path | What it is |
|---|---|
| `economy/economy.js`, `economy.css`, `markup.html` | The dashboard. One source for both homes. All ids are `e-...` and all CSS sits under `#econ`, so it can't touch the board. |
| `economy/app.js`, `economy/app.css` | The switch and the fetch of `/api/economy`. Injected by `scripts/build.mjs`. |
| `netlify/functions/economy.mjs` | `GET /api/economy` (app key) and `POST /api/economy` (refresh key). Data sits in the `economy` blob. |
| `scripts/economy-artifact.mjs` | Makes the [Job Economy Check page in Claude](https://claude.ai/artifact/NeK1Y4eXxG1J9XnhWtRPnP) from the same files. |

The numbers come from the daily "Job economy" task, which refreshes the page's database and then runs `refresh.py --push` (stored in that database as
`config/refresh_script`) to send a copy to `/api/economy`. The iPhone app gets the switch on its next TestFlight build (`bundle-ios.mjs` checks for it);
the Home Screen web app gets it as soon as the site deploys. The Economy files ship in `.bundle`, so the 3-hour refresh keeps them.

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

`jobs-ios/` is a real app (Capacitor, Dec 10, 2026): the screens ship inside it and only the roles and packet files come from the server. Not a website in a shell. Same pattern as My Garage and What to Watch.

- `scripts/bundle-ios.mjs` copies the built page (the live site's `index.html`, which holds no private data) into `jobs-ios/ios/App/App/public`. It sets `window.JP_BASE` to the server, so `src/runtime.js` and the page send `/api/data` and `/_blob/` calls there. On the web `JP_BASE` is empty and nothing changes. It refuses a page built before the app support existed ("deploy the new build first").
- The server answers the app's cross-origin calls (`withCors` in `netlify/lib/jp.mjs`, on `data.mjs` and `asset.mjs`). The key still guards every answer.
- The key lives on the phone (`localStorage jp_key`). First launch shows the Unlock box: paste the install link once. Roles are cached on the phone, so the app opens with the last board when there is no signal.
- Screens change only with a new build. After a board-code change: run the refresh (it deploys the site), then press the TestFlight button.
- **iPhone + iPad check** (`.github/workflows/ipad-check.yml`): a rented Mac bundles and builds it, opens it on an iPhone and an iPad simulator and saves screenshots. Runs by itself when a `claude/` branch changes the shell.
- **Jobs iPhone + iPad app to TestFlight** (`.github/workflows/jobs-ios.yml`): Run workflow, and the rented Mac bundles, builds and uploads it. Needs the App Store Connect app record for `com.kriskoivisto.jobs` and the `ASC_KEY_ID` and `ASC_KEY` secrets (the Issuer ID is written into the workflow). If Apple refuses the key, `tools/asc.py` names which of the three looks wrong in the log and the step summary. The same build installs on Apple silicon Macs through TestFlight.
