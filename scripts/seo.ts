// Post-build: give crawlers, link previews and AI agents real HTML for every
// page of the single-page app, plus sitemap.xml, robots.txt and llms.txt.
//
//   SITE_URL=https://utroads.com tsx scripts/seo.ts   (runs after `vite build`)
//
// Pages carry static facts only (road names, extents, regions, sources) —
// never a road status, which is live and would go stale in a cached page.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';
import { ALL_CORRIDORS, CORRIDOR_BY_ID } from '../src/lib/corridors';
import { REGIONS } from '../src/lib/regions';
import { RESORTS } from '../src/lib/resorts';

const SITE = (process.env.SITE_URL ?? 'https://ovroads.schuette-markus.workers.dev').replace(/\/$/, '');
const OUT = 'build';
const shell = readFileSync(`${OUT}/index.html`, 'utf8');
if (!shell.includes('<!--seo:head-->') || !shell.includes('<!--seo:body-->'))
	throw new Error('seo markers missing from build/index.html');

const esc = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NAME = 'Snowfield';
const TAGLINE = 'Live Utah canyon & ski-area road status';
const DESC =
	"Live status of Utah's canyon and ski-area roads — closures, traction law, delays and road conditions from UDOT Traffic — with snow, avalanche danger, forecasts and drive times for Ogden Valley, Salt Lake, Park City, Provo & Sundance and Logan. Independent app.";

interface Page {
	path: string;
	title: string;
	description: string;
	body: string;
	jsonld: object[];
}

const regionList = REGIONS.map(
	(r) =>
		`<section><h2>${esc(r.name)} (${esc(r.short)} Roads)</h2><ul>${r.corridorIds
			.map((id) => CORRIDOR_BY_ID[id])
			.map(
				(c) => `<li><a href="/corridor/${c.id}">${esc(c.name)}</a> — ${esc(c.route)}, ${esc(c.extent)}</li>`
			)
			.join('')}</ul><p>Ski areas: ${r.resortIds
			.map((id) => RESORTS.find((x) => x.id === id)?.name)
			.filter(Boolean)
			.join(', ')}.</p></section>`
).join('');

const SOURCES = `<h2>Data sources</h2><ul><li>UDOT Traffic (events, road conditions, cameras, signs, weather stations, plows)</li><li>UDOT Ogden Valley closure notices and resort parking</li><li>National Weather Service forecasts, alerts and snowfall</li><li>Utah Avalanche Center danger ratings (avalanche.org)</li><li>NRCS SNOTEL snow depth and overnight readings</li><li>Ski Utah snow report (resort status, lifts, runs, base)</li><li>Open-Meteo 15-day model outlook (days 8–15, low confidence)</li></ul><p>Not affiliated with or endorsed by UDOT. Always obey posted signs. Machine-readable live data: <a href="/api/snapshot">/api/snapshot</a> (JSON), described in <a href="/llms.txt">/llms.txt</a>.</p>`;

const org = {
	'@context': 'https://schema.org',
	'@type': 'WebApplication',
	name: NAME,
	url: `${SITE}/`,
	description: DESC,
	applicationCategory: 'TravelApplication',
	operatingSystem: 'Any (web browser)',
	isAccessibleForFree: true,
	offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
	image: `${SITE}/og.png`,
	areaServed: {
		'@type': 'State',
		name: 'Utah',
		address: { '@type': 'PostalAddress', addressRegion: 'UT', addressCountry: 'US' }
	}
};
const site = {
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	name: NAME,
	url: `${SITE}/`,
	description: DESC
};
// Plain questions people (and AI assistants) ask, answered with what the app does.
const FAQ: [string, string][] = [
	[
		'Is Little Cottonwood Canyon open right now?',
		`${NAME} shows the live UDOT status of Little Cottonwood Canyon (SR-210) — closures, traction law, delays and road conditions — refreshed every 2 minutes, at ${SITE}/corridor/little-cottonwood.`
	],
	[
		'How long is the drive to Snowbird, Alta, Snowbasin or Park City?',
		`${NAME} ranks every Utah ski area by drive time from your location and opens directions in your maps app.`
	],
	[
		"What's the avalanche danger in the Wasatch today?",
		`The Backcountry page shows today's Utah Avalanche Center danger rating for every Utah zone, plus overnight snow, mountain weather and first light. Always read the full UAC forecast.`
	],
	[
		'Which Utah ski resort is getting the most snow?',
		`${NAME} sorts ski areas by National Weather Service forecast snow and alerts you when a big storm (12 inches or more) is coming to your region.`
	],
	[
		'Is Snowfield free? Is there an app?',
		`Yes, it's free with no account. It works like an app when added to your home screen; iPhone and Android apps are coming.`
	],
	[
		'Is Snowfield affiliated with UDOT?',
		'No. It is an independent app that shows public UDOT, NWS, Utah Avalanche Center, NRCS and Ski Utah data. Always obey posted signs.'
	]
];
const faq = {
	'@context': 'https://schema.org',
	'@type': 'FAQPage',
	mainEntity: FAQ.map(([q, a]) => ({
		'@type': 'Question',
		name: q,
		acceptedAnswer: { '@type': 'Answer', text: a }
	}))
};
const faqHtml = `<h2>Questions</h2><dl>${FAQ.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>`;

const crumbs = (items: [string, string][]) => ({
	'@context': 'https://schema.org',
	'@type': 'BreadcrumbList',
	itemListElement: items.map(([name, path], i) => ({
		'@type': 'ListItem',
		position: i + 1,
		name,
		item: `${SITE}${path}`
	}))
});

const pages: Page[] = [
	{
		path: '/',
		title: `${NAME} — live Utah canyon & ski-area road status, snow and avalanche danger`,
		description: DESC,
		body: `<h1>${NAME} — ${TAGLINE}</h1><p>${esc(DESC)}</p><h2>What's inside</h2><ul><li><a href="/resorts">Resorts</a>: every Utah ski area by drive time, lifts and runs, forecast snow and the road to get there.</li><li><a href="/backcountry">Backcountry</a>: the morning report — avalanche danger, overnight snow, mountain weather, first light.</li><li><a href="/roads">Roads</a>: a live map of closures, chain laws, delays and road conditions.</li><li><a href="/cameras">Cameras</a>: UDOT traffic cameras on every canyon road.</li><li>Alerts for road closures and big storms (12″+).</li></ul>${regionList}${faqHtml}${SOURCES}`,
		jsonld: [site, org, faq]
	},
	{
		path: '/resorts',
		title: `Utah ski resorts — drive times, lifts, snow & road status — ${NAME}`,
		description:
			'Every Utah ski area ranked by drive time from you: resort status, lifts and runs open, base and new snow (Ski Utah), NWS snow forecast and live UDOT status of the road there — Snowbird, Alta, Brighton, Solitude, Park City, Deer Valley, Snowbasin, Powder Mountain and more.',
		body: `<h1>Utah ski resorts by drive time</h1><p>Drive time from your location, resort-reported lifts, runs and snow, the 7-day forecast and the canyon road status for every Utah ski area.</p><ul>${RESORTS.map((r) => `<li>${esc(r.name)}</li>`).join('')}</ul>${regionList}${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Resorts', '/resorts']
			])
		]
	},
	{
		path: '/backcountry',
		title: `Utah backcountry morning report — avalanche danger, overnight snow — ${NAME}`,
		description:
			"A morning report for Utah backcountry travel: today's Utah Avalanche Center danger rating and travel advice, overnight snow and temperatures from NRCS SNOTEL stations, the NWS mountain forecast, first light and sunset, and UDOT status for the trailhead roads.",
		body: `<h1>Utah backcountry morning report</h1><p>Avalanche danger for every Utah Avalanche Center zone, the night\'s snow and temperatures, today\'s mountain weather, daylight and the roads to the trailheads.</p>${regionList}${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Backcountry', '/backcountry']
			])
		]
	},
	{
		path: '/roads',
		title: `Utah canyon road map — ${NAME}`,
		description:
			'Live map of Utah canyon and ski-area roads: UDOT closures and events, road-condition colors, traffic cameras, snow plows, message signs and weather stations.',
		body: `<h1>Map of Utah canyon roads</h1><p>Live UDOT closures, road conditions, cameras and snow plows on a map.</p>${regionList}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Roads', '/roads']
			])
		]
	},
	{
		path: '/cameras',
		title: `Utah canyon road cameras — ${NAME}`,
		description:
			'UDOT traffic cameras for Ogden Canyon, Trappers Loop, Little & Big Cottonwood, Parleys, Park City, Provo Canyon, Sardine and Logan Canyon — refreshed every minute.',
		body: `<h1>Utah canyon road cameras</h1><p>UDOT traffic cameras on every covered road, refreshed every 60 seconds.</p>${regionList}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Cameras', '/cameras']
			])
		]
	},
	{
		path: '/about',
		title: `About ${NAME} — sources, privacy and how statuses work`,
		description:
			'How Snowfield decides a road status, where the data comes from (UDOT, NWS, Utah Avalanche Center, NRCS SNOTEL) and how your location is handled.',
		body: `<h1>About ${NAME}</h1><p>${esc(DESC)}</p><p>A road shows Open only with a fresh positive UDOT road-condition report and no closure, restriction or delay; with no report the app says "No UDOT report" and never assumes open.</p>${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['About', '/about']
			])
		]
	},
	{
		path: '/privacy',
		title: `Privacy — ${NAME}`,
		description:
			'What Snowfield collects (very little), why, and how to delete it. No accounts, ads, cookies or third-party trackers.',
		body: `<h1>Privacy</h1><p>No accounts, no ads, no cookies, no third-party trackers. Cookie-less daily page counts are published on /analytics. Location is rounded to about 100 m and used only for drive times.</p>`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Privacy', '/privacy']
			])
		]
	},
	{
		path: '/terms',
		title: `Terms of use — ${NAME}`,
		description:
			'Snowfield is an independent, informational app. Always obey posted signs and read the full avalanche forecast.',
		body: `<h1>Terms of use</h1><p>Information for planning only. Not affiliated with UDOT. Always obey posted signs.</p>`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Terms', '/terms']
			])
		]
	},
	{
		path: '/analytics',
		title: `Analytics — ${NAME}`,
		description:
			'Snowfield public analytics: daily visitors, page views, app waitlist sign-ups and notification subscribers, counted without cookies.',
		body: `<h1>Analytics</h1><p>Open, cookie-less numbers for Snowfield: visitors, page views, waitlist sign-ups and notification subscribers. JSON at /api/stats.</p>`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Analytics', '/analytics']
			])
		]
	},
	{
		path: '/status',
		title: `Status — ${NAME}`,
		description:
			'Live status of Snowfield: API endpoints, the 2-minute data poller and every data source (UDOT, NWS, NRCS SNOTEL, Utah Avalanche Center, Ski Utah) with 30-day uptime.',
		body: `<h1>Status</h1><p>Live status of every Snowfield endpoint and data source, with 30-day uptime. JSON at /api/health and /api/uptime.</p>`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Status', '/status']
			])
		]
	},
	...ALL_CORRIDORS.map((c): Page => {
		const region = REGIONS.find((r) => r.corridorIds.includes(c.id));
		const where = region ? `${region.name}, Utah` : 'Utah';
		return {
			path: `/corridor/${c.id}`,
			title: `${c.name} (${c.route}) road status & cameras — ${NAME}`,
			description: `Is ${c.name} open? Live status of ${c.name} (${c.route}, ${c.extent}, ${where}) from UDOT Traffic: closures, traction law and chain restrictions, delays, road conditions, weather and cameras.`,
			body: `<h1>${esc(c.name)} — ${esc(c.route)}</h1><p>${esc(c.extent)} · ${esc(where)}.</p><p>Live closures, traction-law restrictions, delays, road conditions, weather stations and traffic cameras for ${esc(c.name)}, from UDOT Traffic. Open this page in a browser for the current status.</p>${
				region
					? `<p>Other ${esc(region.name)} roads: ${region.corridorIds
							.filter((id) => id !== c.id)
							.map((id) => `<a href="/corridor/${id}">${esc(CORRIDOR_BY_ID[id].name)}</a>`)
							.join(', ')}.</p>`
					: ''
			}${SOURCES}`,
			jsonld: [
				crumbs([
					[NAME, '/'],
					[c.name, `/corridor/${c.id}`]
				])
			]
		};
	})
];

function render(p: Page): string {
	const url = `${SITE}${p.path === '/' ? '/' : p.path}`;
	const head = [
		`<title>${esc(p.title)}</title>`,
		`<meta name="description" content="${esc(p.description)}" />`,
		`<link rel="canonical" href="${url}" />`,
		`<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`,
		`<meta property="og:type" content="website" />`,
		`<meta property="og:site_name" content="${NAME}" />`,
		`<meta property="og:title" content="${esc(p.title)}" />`,
		`<meta property="og:description" content="${esc(p.description)}" />`,
		`<meta property="og:url" content="${url}" />`,
		`<meta property="og:image" content="${SITE}/og.png" />`,
		`<meta property="og:image:width" content="1200" />`,
		`<meta property="og:image:height" content="630" />`,
		`<meta property="og:image:alt" content="Snowfield logo: a white mountain on a blue tile" />`,
		`<meta property="og:locale" content="en_US" />`,
		`<meta name="twitter:card" content="summary_large_image" />`,
		`<meta name="twitter:title" content="${esc(p.title)}" />`,
		`<meta name="twitter:description" content="${esc(p.description)}" />`,
		`<meta name="twitter:image" content="${SITE}/og.png" />`,
		`<meta name="application-name" content="${NAME}" />`,
		`<meta name="keywords" content="Utah road conditions, canyon road status, Little Cottonwood Canyon, Big Cottonwood Canyon, Parleys, Ogden Canyon, traction law, chain law, Utah ski resorts, drive times, avalanche forecast, Utah Avalanche Center, snow forecast, UDOT cameras" />`,
		`<meta name="geo.region" content="US-UT" />`,
		...p.jsonld.map(
			(j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`
		)
	].join('\n\t\t');
	// Crawler/no-JS content; hidden as soon as JS runs (see app.html), removed when the app mounts.
	const body = `<div id="seo"><nav><a href="/">${NAME}</a> · <a href="/resorts">Resorts</a> · <a href="/backcountry">Backcountry</a> · <a href="/roads">Roads</a> · <a href="/cameras">Cameras</a> · <a href="/about">About</a></nav><main>${p.body}</main><footer><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></footer></div>`;
	return shell.replace('<!--seo:head-->', head).replace('<!--seo:body-->', body);
}

// Pages at /x are served from build/x.html (Workers assets: auto-trailing-slash → no redirect).
for (const p of pages) {
	const file = p.path === '/' ? `${OUT}/index.html` : `${OUT}${p.path}.html`;
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, render(p));
}

const today = new Date().toISOString().slice(0, 10);
writeFileSync(
	`${OUT}/sitemap.xml`,
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
		.map(
			(p) =>
				`  <url><loc>${SITE}${p.path}</loc><lastmod>${today}</lastmod><changefreq>${p.path.startsWith('/corridor') || p.path === '/' ? 'hourly' : 'weekly'}</changefreq><priority>${p.path === '/' ? '1.0' : p.path.startsWith('/corridor') ? '0.8' : '0.5'}</priority></url>`
		)
		.join('\n')}\n</urlset>\n`
);

// Search engines and AI crawlers are all welcome; the JSON API is fine to read too.
const AI_BOTS = [
	'GPTBot',
	'OAI-SearchBot',
	'ChatGPT-User',
	'ClaudeBot',
	'Claude-User',
	'Claude-SearchBot',
	'anthropic-ai',
	'PerplexityBot',
	'Perplexity-User',
	'Google-Extended',
	'Applebot',
	'Applebot-Extended',
	'Bingbot',
	'Googlebot',
	'DuckDuckBot',
	'YandexBot',
	'Amazonbot',
	'meta-externalagent',
	'CCBot',
	'cohere-ai',
	'MistralAI-User',
	'YouBot'
];
writeFileSync(
	`${OUT}/robots.txt`,
	`# Snowfield welcomes search engines and AI agents.\nUser-agent: *\nAllow: /\n\n${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n')}\n\nSitemap: ${SITE}/sitemap.xml\n`
);

writeFileSync(
	`${OUT}/llms.txt`,
	`# ${NAME}

> ${DESC}

${NAME} is an independent web app (not affiliated with UDOT). The server checks its sources every 2 minutes. Statuses follow strict rules: a road is Open only with a fresh positive UDOT Dry/Wet road-condition report and no closure, restriction or delay; with no report it is "UNKNOWN" (shown as "No UDOT report") and must never be described as open.

## Live data for agents

- [Snapshot JSON](${SITE}/api/snapshot): everything the app shows, in one document. Key fields:
  - \`generatedAt\` (ms epoch) and \`sources\` (per-source fetch health).
  - \`corridors[]\`: \`id\`, \`name\`, \`status\` (CLOSED | RESTRICTED | DELAYS | CAUTION | OPEN | UNKNOWN), \`reason\`, \`sources\` (each with source, id and timestamp), \`lastUpdated\`, \`delayNote\`.
  - \`events\`, \`roadConditions\`, \`cameras\`, \`signs\`, \`stations\` (UDOT); \`weather\` (NWS forecast, alerts, 7-day snowfall by point); \`snow\` (NRCS SNOTEL); \`avalanche\` (Utah Avalanche Center danger by zone); \`parking\`, \`notices\` (UDOT Ogden Valley); \`resortReports\` (Ski Utah: open status, hours, lifts, runs, base, 24/48 h snow per resort); \`outlook\` (Open-Meteo 16-day model snowfall and highs per ski area — low confidence beyond day 7).
- [Health JSON](${SITE}/api/health): source freshness and data-integrity checks.
- [Uptime JSON](${SITE}/api/uptime): per-hour fetch success for every source, last 30 days. Human view: ${SITE}/status
- [Stats JSON](${SITE}/api/stats): public, cookie-less daily visitors, page views, sign-ups. Human view: ${SITE}/analytics
- Please cite the original sources (UDOT Traffic, NWS, Utah Avalanche Center, NRCS) and the snapshot time; tell users to check udottraffic.utah.gov and obey posted signs.

## Regions and roads

${REGIONS.map(
	(r) =>
		`### ${r.name} (${r.short} Roads)\n${r.corridorIds
			.map((id) => CORRIDOR_BY_ID[id])
			.map(
				(c) => `- [${c.name}](${SITE}/corridor/${c.id}): ${c.route}, ${c.extent} (corridor id \`${c.id}\`)`
			)
			.join('\n')}`
).join('\n\n')}

### Other ski-area access roads
${ALL_CORRIDORS.filter((c) => !REGIONS.some((r) => r.corridorIds.includes(c.id)))
	.map((c) => `- [${c.name}](${SITE}/corridor/${c.id}): ${c.route}, ${c.extent} (corridor id \`${c.id}\`)`)
	.join('\n')}

## Pages

- [Welcome](${SITE}/): every region at a glance, statewide road updates, most snow coming, the app waitlist
- [Resorts](${SITE}/resorts): your region — ski areas by drive time or snow, resort status, roads
- [Backcountry](${SITE}/backcountry): morning report — avalanche danger, overnight snow, weather, daylight
- [Roads map](${SITE}/roads) · [Cameras](${SITE}/cameras) · [About & sources](${SITE}/about) · [Privacy](${SITE}/privacy) · [Terms](${SITE}/terms)

## Common questions

${FAQ.map(([q, a]) => `- **${q}** ${a}`).join('\n')}
`
);
// Security headers for every static response (Workers static assets read build/_headers).
// The CSP allows only the two inline scripts SvelteKit writes, by hash — every page shares them.
const inline = [
	...shell.matchAll(/<script(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g)
].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
const CSP = [
	"default-src 'self'",
	`script-src 'self' ${inline.join(' ')}`,
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob: https://www.udottraffic.utah.gov https://udottraffic.utah.gov https://tiles.openfreemap.org https://cwwp2.dot.ca.gov https://www.drivebc.ca",
	"connect-src 'self' https://tiles.openfreemap.org",
	"font-src 'self'",
	"worker-src 'self' blob:",
	"manifest-src 'self'",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
	'upgrade-insecure-requests'
].join('; ');
writeFileSync(
	`${OUT}/_headers`,
	`/*
  Content-Security-Policy: ${CSP}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin

/_app/immutable/*
  Cache-Control: public, max-age=31536000, immutable

/service-worker.js
  Cache-Control: no-cache
`
);
console.log(
	`seo: ${pages.length} pages, sitemap, robots.txt, llms.txt, _headers (${inline.length} script hashes) → ${SITE}`
);
