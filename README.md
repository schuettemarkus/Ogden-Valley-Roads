# OV Roads

Real-time status of the roads into Utah's Ogden Valley — Ogden Canyon, Trappers Loop, Weber Canyon, Snowbasin Road, Powder Mountain Road, the North Ogden Divide and Monte Cristo — on one glanceable screen. Web (PWA) now; iOS/Android via Capacitor later.

> OV Roads is an independent app and is not affiliated with or endorsed by the Utah Department of Transportation. Data from UDOT Traffic and the National Weather Service. Always obey posted signs.

**Rule #1:** only real, sourced data. Every status carries its source record and timestamp; missing data is shown as "No UDOT report", never as open. See `src/lib/shared/status.ts` and `src/lib/shared/integrity.ts`.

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

### DNS

1. Add `ovroads.com` and `ogdenvalleyroads.com` to Cloudflare (nameservers at the registrar).
2. Worker → Settings → Domains & Routes → add custom domain `ovroads.com` (and `www.ovroads.com`).
3. On `ogdenvalleyroads.com`: Rules → Redirect Rules → all requests → `https://ovroads.com${path}` with status **301** (needs a proxied placeholder DNS record, e.g. `A @ 192.0.2.1`, proxied).

## Free-tier budget

| Resource            | Use                                  | Free limit  |
| ------------------- | ------------------------------------ | ----------- |
| KV writes           | 720/day (1 per 2-min run)            | 1,000/day   |
| KV reads            | 1 per API request                    | 100,000/day |
| Worker requests     | `/api/*` only (assets are free)      | 100,000/day |
| Subrequests per run | ≤ 9 UDOT + 2 Ogden Valley + ≤ 13 NWS | 50          |

At 30-s polling, 100k API requests/day ≈ 830 user-hours of the app open per day; past that, move the snapshot to a cached R2 object.
