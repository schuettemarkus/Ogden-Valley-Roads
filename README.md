# UT Roads

Live road status for Utah's ski canyons and mountain roads, on one glanceable screen. It covers 5 regions (Ogden Valley, Salt Lake, Park City, Provo & Sundance, Logan) and 15 ski areas: canyon roads, traction law, closures, drive times, snowfall forecasts, snowpack and avalanche danger. Web (PWA) now; iOS/Android via Capacitor later.

> UT Roads is an independent app and is not affiliated with or endorsed by the Utah Department of Transportation. Data from UDOT Traffic and the National Weather Service. Always obey posted signs.

**Rule #1:** only real, sourced data. Every status carries its source record and timestamp; missing data is shown as "No UDOT report", never as open. See `src/lib/shared/status.ts` and `src/lib/shared/integrity.ts`.

## Live demo & status

- **Demo:** https://ovroads.schuette-markus.workers.dev (the planned domain is utroads.com, not bought yet)
- **Status (checked 2026-12-21):** ✅ Live. The 2-minute cron is running and `/api/health` reports no stale core sources.

Known issues:
- UDOT's `events` feed (closures and incidents) intermittently returns 403 to Cloudflare. The Worker keeps the last good data and retries; if it becomes persistent, polling UDOT from another host is the fallback.
- CI tests every push but doesn't deploy: the repo secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` and the variable `DEPLOY_ENABLED=true` aren't set. Deploy with `npm run deploy`.
- Drive times use the free FOSSGIS Valhalla server (fair use, ≤1 request/s). Move to a hosted router before heavy traffic.

Data sources: UDOT Traffic API (free key), UDOT Ogden Valley notices and parking page, NWS forecasts/alerts/snowfall, NRCS SNOTEL, avalanche.org (UAC ratings), Open-Meteo, Ski Utah reports, Valhalla on OpenStreetMap.

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    U[UDOT Traffic API<br/>≤9 calls / run]
    W[UDOT Ogden Valley<br/>WordPress notices + parking page]
    N[api.weather.gov]
  end
  subgraph Cloudflare["Cloudflare (free tier)"]
    C[Cron every 2 min] --> P[Worker: fetch → normalize →<br/>valley filter → corridor status]
    P -->|1 write / run| KV[(KV: snapshot:v1)]
    API["/api/snapshot (ETag)<br/>/api/health"] --> KV
    A[Static assets: SvelteKit SPA]
  end
  U & W & N --> P
  Client[Browser / PWA / Capacitor] --> API
  Client --> A
```

- **One Worker** (`worker/src`) runs the cron and serves `/api/*`; the built app is served from the same Worker's static assets (free, unmetered), so there is one deploy and no CORS.
- Clients never call UDOT. They poll `/api/snapshot` every 30 s while visible (ETag → 304 when unchanged).
- Source schedule: events, road conditions, signs, alerts, plows, notices, parking, NWS alerts every run; weather stations and passes every 10 min; cameras, forecast driving conditions and NWS forecasts every 30 min. Failed sources keep their last good data and back off.
- Corridor config (which feed records belong to which road): `src/lib/corridors.ts`.

## Local development

```sh
npm install
cp .dev.vars.example .dev.vars        # put your UDOT key here (gitignored)
npm run build                         # the Worker serves build/
npm run dev:worker                    # Worker on :8787 against the live APIs
npm run poll:local                    # run one cron poll now
npm run dev                           # Vite on :5173, proxies /api → :8787
```

Other scripts: `npm test` (Vitest, recorded real responses in `test/recorded/`), `npm run check`, `npm run inspect` (re-record live responses + coverage report; 9 UDOT calls), `npm run check:live` (compare displayed statuses to raw UDOT records), `npx playwright test` (smoke + screenshots on live data).

The pre-commit hook (`.githooks/pre-commit`, enabled by `npm install`) blocks commits containing the UDOT key or secret files.

## Deploy (needs your Cloudflare account)

```sh
npx wrangler login
npx wrangler kv namespace create SNAPSHOT     # paste the id into wrangler.jsonc
npx wrangler secret put UDOT_API_KEY
npm run deploy
```

CI deploys `main` once repo variable `DEPLOY_ENABLED=true` and secrets `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` are set.

### Domain

When utroads.com is bought: add it to Cloudflare, add it as a custom domain on the Worker, rebuild with `SITE_URL=https://utroads.com npm run build`, deploy, then submit the sitemap to Google Search Console and Bing Webmaster Tools.

## Free-tier budget

| Resource            | Use                                  | Free limit  |
| ------------------- | ------------------------------------ | ----------- |
| KV writes           | 720/day (1 per 2-min run)            | 1,000/day   |
| KV reads            | 1 per API request                    | 100,000/day |
| Worker requests     | `/api/*` only (assets are free)      | 100,000/day |
| Subrequests per run | ≤ 9 UDOT + 2 Ogden Valley + ≤ 13 NWS | 50          |

At 30-s polling, 100k API requests/day ≈ 830 user-hours of the app open per day; past that, move the snapshot to a cached R2 object.
