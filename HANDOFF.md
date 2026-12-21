# UT Roads (formerly OV Roads) — handoff (2026-12-07)

Live: https://ovroads.schuette-markus.workers.dev (Cloudflare Worker `ovroads`, free plan; `npm run deploy`).
Spec: `../OV-Roads-Claude-Code-Prompt.md` (contains the UDOT key — keep it out of the repo). Key also in `.dev.vars` and as Worker secret `UDOT_API_KEY`.

## Where things are

- **Worker** (`worker/src`): cron every 2 min → `poll.ts` fetches sources → `normalize.ts` / `parking.ts` / `nws.ts` / `snotel.ts` / `avalanche.ts` → `build.ts` → one KV snapshot. API: `/api/snapshot`, `/api/health`, `/api/route` (per-approach Valhalla times, valley resorts), `/api/eta?scope=near|far` (near: one Valhalla matrix call, <1 s, lists `pending` ids; far: single routes for what the matrix can't reach, origin snapped to a 0.02° grid so viewers share the cache). Both round the origin to ~100 m and cache 6 h. The client fires near + far in parallel and keeps answers plus the last rounded GPS fix in localStorage for a day (`ovroads:eta:v2`, `ovroads:trips:v1`, `ovroads:fix:v1`), so reopening shows times at once.
- **Shared rules** (`src/lib/shared`): `status.ts` (precedence; wet = OPEN; delay quotes), `routes.ts` (resort approaches; UNKNOWN is passable for routing, only CLOSED excludes; label stays "No report"), `integrity.ts`, `freshness.ts`.
- **Config**: `src/lib/corridors.ts` (7 valley roads + 15 roads in other regions / resort access, NWS points, SNOTEL stations), `src/lib/regions.ts` (5 regions: roads, resorts, weather point, UAC zone, SNOTEL, backcountry access, map bounds), `src/lib/resorts.ts` (15 ski areas).
- **Regions**: `src/lib/app/region.svelte.ts` — manual pick, else region of the nearest town in `PLACES` (≤ 60 km), else Ogden Valley content under the "UT Roads" brand. Wordmark becomes OV / SLC / PC / Provo / Logan Roads.
- **SEO / agents**: `scripts/seo.ts` runs after `vite build`: per-page HTML (`build/<path>.html`) with title, description, canonical, Open Graph, JSON-LD and a crawler-only content block (no live statuses), plus `sitemap.xml`, `robots.txt` (all search engines + AI crawlers allowed) and `llms.txt` (API docs). Set `SITE_URL` when the domain changes. Icons: `npm run icons`.
- **App** (`src/routes`): one single-row sticky navbar (h-14) on every page — logo = region switcher (`RegionPicker`: "OV Roads ▾"; menu = follow location, 5 regions, "All regions — UT Roads overview" → `/utah`, and About on phones; h1 on home; in the desktop sidebar on lg), `NavConditions` (new 24 h snow, next-7-day NWS snow, then avalanche level; hidden on `/utah`), `LocationChip` on the right. A quiet "● Last updated 4:51 PM" line (`Freshness compact`) sits at the top of `<main>` (not on /map). Tabs: Resorts `/`, Backcountry, Snowpack, Map, Cameras (+ About in the desktop sidebar foot / phone logo menu). Home `/` = Heading to (`TripPlanner`: header reads "Heading to <name>?" rotating the nearest ski-area names every 2.6 s; rows show resort status + lifts/runs (Ski Utah) then roads, base, NWS 3-day snow (off with reduced motion); starred + everything ≤ 2 h drive shown, the rest behind "N more ski areas over 2 hours away"; drive time = navigate button with a directions-sign icon — Apple Maps on Apple devices, `geo:` on Android, Google Maps web otherwise; expanded = forecast, 15-day snow, parking, cameras, resort link) → Roads → alerts / traction law / notices. `/backcountry` = region avalanche card, access roads, every UAC zone (`MountainSections part="backcountry"`). `SnowReport` table under Heading to (open resorts: base, lifts, runs, 48 h, NWS 3-day ❄, sortable; Not open yet: projected opening). Ski Utah (`worker/src/skiutah.ts`): main report every 30 min, two resort pages per run for lifts/runs (each ≈ every 30 min); recorded fixtures `test/recorded/skiutah-*.html`. `/snowpack` = ski areas only (each one's nearest SNOTEL station, `resortSnow()`), deepest first, region chips (defaults to your region), summary (deepest, median % of NRCS median SWE, avg depth vs same day last year), per-station 24 h / 7 d gain, SWE, last year, % of median bar, typical peak, 10-day depth sparkline (`src/lib/snowpack.ts`). SNOTEL poll now 3 requests: daily with `centralTendencyType=MEDIAN` (median SWE + medianPeak), hourly, and same dates last year (optional). Gestures: pull-to-refresh, left-edge swipe back. Tabs: Mountain, Map, Cameras, About.

## Data sources

UDOT Traffic API (9 endpoints) · UDOT Ogden Valley WP notices + parking page · NWS forecast/alerts/gridpoint snowfall · NRCS SNOTEL (AWDB) · avalanche.org public map layer (UAC ratings) · Open-Meteo (16-day model outlook, every 3 h, one request) · Valhalla on valhalla1.openstreetmap.de (drive times; replaced OSRM, whose times ran 15–25% long) · OSM (Divide road shape).

## Decisions the user made (override the original spec)

- Drive times shown (Valhalla routing; location rounded to ~100 m leaves the device — About page says so). Location refreshes on app focus and every 5 min. Every visit auto-detects GPS and the region from it; a town or region picked by hand lasts for that visit only (sessionStorage) and is the fallback when GPS is unavailable. `/api/route` first routes with no forced roads (the fastest drive from exactly here), matches it to an approach by which VIA points its shape passes within 250 m (`worker/src/shape.ts`; no canyon = `valley`), then times the other approaches; cache key `route3`. The client offers the valley route whenever routing says it's fastest, not only inside the VALLEY_FLOOR box. The Heading to card no longer has a camera image background.
- Brand is "UT Roads" (domain utroads.com later); regions Ogden Valley, Salt Lake, Park City, Provo & Sundance, Logan.
- Starred resorts pin to the top of Heading to; sort toggle Fastest / Most snow (NWS 7-day). Forecast = 7 daily tiles (icon, daytime high, NWS snow) + 15-day snow bars: days 1–7 NWS gridpoint, days 8–15 Open-Meteo model outlook (hatched, labelled low confidence). Inspired by OpenSnow-style 15-day forecasts.
- "No UDOT report" roads are passable for route choice (label unchanged).
- Wet pavement = OPEN, not Caution.
- Seasonal closures (Monte Cristo) excluded from the headline summary.
- Snow shown as positive gains only.

## Open items

- Domain utroads.com not bought yet; when it is: `SITE_URL=https://utroads.com npm run build`, add the custom domain to the Worker, submit the sitemap in Google Search Console and Bing Webmaster Tools.
- Cloudflare→UDOT calls intermittently get 403; mitigated (sequential calls, one retry, rotation). If persistent, poll UDOT from elsewhere (ask first; would need the key in another service).
- The FOSSGIS Valhalla server is a free community service (≤ 1 req/s, fair use) — move to a hosted/own router before heavy public traffic. `scope=far` on a cache miss takes several seconds (sequential single routes, ≤1 req/s); `scope=near` stays under a second.
- North Ogden Divide: no UDOT segment (Weber County road); waiting on a county closure source.
- Corridor detail and Cameras pages still use the older card layout.
- Spec build order: step 7 (push alerts, PWA/offline) and step 8 (Capacitor, store assets, PRIVACY.md) not started. Domains not bought.

## Checks

`npm run check` · `npm test` (70, recorded real data in `test/recorded/`) · `npm run lint` · `OVROADS_URL=https://ovroads.schuette-markus.workers.dev npx playwright test` (28) · `OVROADS_URL=… npm run check:live` (displayed vs raw UDOT).
