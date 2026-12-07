# OV Roads — handoff (2026-12-07)

Live: https://ovroads.schuette-markus.workers.dev (Cloudflare Worker `ovroads`, free plan; `npm run deploy`).
Spec: `../OV-Roads-Claude-Code-Prompt.md` (contains the UDOT key — keep it out of the repo). Key also in `.dev.vars` and as Worker secret `UDOT_API_KEY`.

## Where things are

- **Worker** (`worker/src`): cron every 2 min → `poll.ts` fetches sources → `normalize.ts` / `parking.ts` / `nws.ts` / `snotel.ts` / `avalanche.ts` → `build.ts` → one KV snapshot. API: `/api/snapshot`, `/api/health`, `/api/route` (per-approach OSRM times, valley resorts), `/api/eta` (OSRM table to all resorts). Both route endpoints round origin to ~1 km and cache 6 h.
- **Shared rules** (`src/lib/shared`): `status.ts` (precedence; wet = OPEN; delay quotes), `routes.ts` (resort approaches; UNKNOWN is passable for routing, only CLOSED excludes; label stays "No report"), `integrity.ts`, `freshness.ts`.
- **Config**: `src/lib/corridors.ts` (7 valley roads + 8 statewide access roads, NWS points, SNOTEL stations, resort→SNOTEL map), `src/lib/resorts.ts` (15 ski areas).
- **App** (`src/routes`): single home page = top-bar overview → Today tiles (avalanche, new snow, weather, storm watch) → Heading to (`TripPlanner` + `ResortDetail`) → Roads → Backcountry/snowpack (`MountainSections part="rest"`). `/mountain` redirects to `/#resorts`. Tabs: Mountain, Map, Cameras, About.

## Data sources

UDOT Traffic API (9 endpoints) · UDOT Ogden Valley WP notices + parking page · NWS forecast/alerts/gridpoint snowfall · NRCS SNOTEL (AWDB) · avalanche.org public map layer (UAC ratings) · OSRM demo server (drive times) · OSM (Divide road shape).

## Decisions the user made (override the original spec)

- Drive times shown (live OSRM routing; rounded location leaves the device — About page says so).
- "No UDOT report" roads are passable for route choice (label unchanged).
- Wet pavement = OPEN, not Caution.
- Seasonal closures (Monte Cristo) excluded from the headline summary.
- Snow shown as positive gains only.

## Open items

- **Rename to "UT Roads" with regions** (Ogden Valley / SLC / Park City, auto-detected) — waiting on the user's answers: name + domain, and which regions first.
- Cloudflare→UDOT calls intermittently get 403; mitigated (sequential calls, one retry, rotation). If persistent, poll UDOT from elsewhere (ask first; would need the key in another service).
- OSRM demo server isn't for production traffic — move to a dedicated router before public launch.
- North Ogden Divide: no UDOT segment (Weber County road); waiting on a county closure source.
- Corridor detail and Cameras pages still use the older card layout.
- Spec build order: step 7 (push alerts, PWA/offline) and step 8 (Capacitor, store assets, PRIVACY.md) not started. Domains not bought.

## Checks

`npm run check` · `npm test` (70, recorded real data in `test/recorded/`) · `npm run lint` · `OVROADS_URL=https://ovroads.schuette-markus.workers.dev npx playwright test` (20) · `OVROADS_URL=… npm run check:live` (displayed vs raw UDOT).
