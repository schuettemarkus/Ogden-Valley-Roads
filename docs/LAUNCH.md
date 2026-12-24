# UT Roads — launch checklist & audit (2026-12-24)

## What I need from you

| # | What | Why | Cost |
|---|------|-----|------|
| 1 | **A domain** (e.g. utroads.com), bought on Cloudflare Registrar or moved to Cloudflare DNS | Real URL, email sending, app-store listings, SEO | ~$10–12/yr |
| 2 | **Email forwarding of waitlist sign-ups**: a free [Resend](https://resend.com) account → API key. I set `RESEND_API_KEY` and `NOTIFY_EMAIL` as Worker secrets. (With a domain, Cloudflare Email Routing works too.) | Sign-ups are stored now but not yet emailed to you | Free tier (3,000/mo) |
| 3 | **Utah Avalanche Center API token** (utahavalanchecenter.org/api-access — log in to a UAC account first; if still denied, ask UAC through their contact page) | Danger rose by aspect, bottom line, avalanche problems. UAC's website blocks automated requests; avalanche.org has no per-aspect data for UAC | Free |
| 4 | **Traffic-aware drive times** — pick one: Apple MapKit Server API (matches Apple Maps exactly; needs Apple Developer), Google Routes API, Mapbox, or TomTom | Current times are no-traffic (OpenStreetMap / Valhalla) | Apple: in the $99/yr membership; others have free tiers |
| 5 | **Apple Developer Program** membership | iOS App Store | $99/yr |
| 6 | **Google Play Console** account | Android Play Store | $25 once |
| 7 | An `ADMIN_TOKEN` you choose (or let me generate one) | Download the waitlist as CSV: `GET /api/admin/signups` | Free |
| 8 | Legal review of /privacy and /terms (written in plain words from what the code does; not legal advice) | Before app-store submission | — |
| 9 | A support contact (email on your domain) for the store listings and the privacy page | Both stores require one | — |

## Audit report

**Security**
- Secrets: UDOT key, VAPID private key, (future) Resend/UAC/admin tokens live only as Worker secrets and in gitignored `.dev.vars`; the pre-commit hook blocks the UDOT key; no secret in client code (checked the build).
- Headers on every page: Content-Security-Policy (scripts only from the site plus the two SvelteKit inline scripts, by SHA-256), HSTS, `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, Permissions-Policy (location for this site only; camera/mic/payment off), COOP. API responses carry nosniff / referrer / CORP.
- Write endpoints (`/api/signup`, `/api/push/*`): same-origin JSON only, 4 KB body cap, input validation, per-IP rate limits keyed by a one-way hash (no IPs stored).
- Push: only sends to Google/Apple/Mozilla/Microsoft push hosts, so the Worker can't be used to POST to arbitrary URLs; payload-less (message text never passes through the push service).
- Admin export: 404 unless `ADMIN_TOKEN` is set; constant-time token compare.
- `npm audit`: 0 vulnerabilities.
- Open items: `/api/route` and `/api/eta` are public and call the free FOSSGIS Valhalla server on cache misses — add per-IP limits or a hosted router before heavy traffic. `style-src` still allows inline styles (Svelte style attributes); low risk.

**Performance**
- Pages ~0.3 s to first byte from Cloudflare's edge; HTML 3–4 KB gzipped.
- App JavaScript ≈ 110 KB gzipped; the map library (≈ 300 KB) loads only on the Roads tab.
- Service worker caches the hashed build files: repeat visits open instantly and the app opens offline (live data needs a connection).
- Live snapshot ≈ 62 KB gzipped, cached 30 s at the edge with ETags. Drive times cached on the device for a day; nearby times answer in ~0.5 s.

**Data integrity**
- UDOT renamed every road-condition segment on ~2026-12-20; matching is now by name without direction and a full feed matching nothing raises an error in /api/health instead of silently showing UNKNOWN.
- Stale UDOT weather-station readings (> 6 h) are dropped. Impossible Ski Utah fractions (open > total) keep only the open count.

**Code**
- Removed: Snowpack page and helpers, Snow report table, old `/mountain` and `/utah` pages, unused font package, 24 unused exports. 95 unit tests; type check clean.

**Free-plan limits to watch**
- KV writes: ~724/day of 1,000 (snapshot every 2 min + season data every 6 h).
- Push: 40 notifications per 2-minute poll per batch (the rest go on the next poll) — fine for thousands of subscribers; move sending to a Queue past that.
- Worker subrequests: ~50 per run on the free plan; the poll budgets its UDOT calls.
- Durable Object (free): 100k requests and 100k rows written per day. Each page view ≈ 1 request + 3 rows; each poll ≈ 2 requests + ~6 rows (≈ 4,300 rows/day). Comfortable to ~25k page views a day; past that, sample page counts or move them to Workers Analytics Engine.

## Go live on a domain

1. Buy the domain on Cloudflare Registrar (or point its nameservers to Cloudflare).
2. Workers & Pages → `ovroads` → Settings → Domains & Routes → **Add custom domain** (`utroads.com` and `www.utroads.com`). Cloudflare issues the certificate.
3. Rebuild with the domain: `SITE_URL=https://utroads.com npm run deploy` (canonical URLs, sitemap, Open Graph, llms.txt). Update the VAPID `subject` in `worker/src/index.ts` to the new site.
4. Redirect the workers.dev URL to the domain (or leave it; canonical tags point to the domain).
5. Email: Cloudflare Email Routing for `hello@utroads.com` → your Gmail; optionally switch sign-up forwarding to Cloudflare's `send_email` binding.
6. Search: add the domain to Google Search Console and Bing Webmaster Tools, submit `/sitemap.xml`. Bing feeds ChatGPT search and Copilot; Google feeds Gemini / AI Overviews. `robots.txt` already welcomes AI crawlers and `/llms.txt` describes the app and API.

## Android (Google Play)

UT Roads is already an installable PWA, so Android ships as a **Trusted Web Activity** — the same site in a full-screen Chrome shell, updated by every deploy.

1. Create the Play Console account ($25).
2. Generate the app with [PWABuilder](https://www.pwabuilder.com) (enter the domain → Android → package `com.utroads.app`) or `npx @bubblewrap/cli init --manifest https://utroads.com/manifest.webmanifest`.
3. Put the generated `assetlinks.json` at `static/.well-known/assetlinks.json` and redeploy (this removes the browser bar).
4. Store listing: name, short + full description, 512 px icon (`static/icons/icon-512.png`), feature graphic 1024×500, at least 2 phone screenshots, privacy policy URL (`/privacy`), content rating questionnaire, data-safety form (location: approximate, not stored; email: optional, app announcements).
5. Upload the signed `.aab` to internal testing → closed testing (Google requires 12 testers for 14 days on new personal accounts) → production.
6. Push notifications keep working (web push in the TWA).

## iOS (App Store)

Apple rejects apps that are "just a website" (guideline 4.2), so the iOS app should be a thin native wrapper with native value:

1. Join the Apple Developer Program ($99/yr).
2. Wrap the site with **Capacitor** (`npm i @capacitor/core @capacitor/ios`, `npx cap add ios`), loading the live site or the built bundle.
3. Add native features that justify the app: native push (APNs via Capacitor Push Notifications), a Home Screen widget with your region's road status and avalanche level, CarPlay-friendly road alerts later, and Apple Maps hand-off (already there).
4. In Xcode: bundle id `com.utroads.app`, icons (from `icon-512.png`), launch screen, location usage string ("Your location is rounded to about 100 m and used only for drive times").
5. App Store Connect: listing, screenshots (6.7″ and 5.5″ iPhone, iPad if supported), privacy "nutrition label" (location — not linked to you; email — optional), privacy policy URL, support URL.
6. TestFlight beta → submit for review.
7. Until then, iPhone users can add the web app to the Home Screen — web push works there on iOS 16.4+.

## Before launch (also tracked here)

- Pick the final name (see the naming notes in the session brief) before buying the domain and creating store listings — the package id `com.utroads.app` and VAPID subject follow it.
- Status page: consider an external uptime monitor (e.g. a free UptimeRobot check on `/api/health`) so you're alerted when the Worker itself is down — the status page can't report its own outage.

When the apps are live, email the waitlist (CSV from `/api/admin/signups`).
