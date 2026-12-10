// Post-build: give crawlers, link previews and AI agents real HTML for every
// page of the single-page app, plus sitemap.xml, robots.txt and llms.txt.
//
//   SITE_URL=https://utroads.com tsx scripts/seo.ts   (runs after `vite build`)
//
// Pages carry static facts only (road names, extents, regions, sources) —
// never a road status, which is live and would go stale in a cached page.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
const NAME = 'UT Roads';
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

const SOURCES = `<h2>Data sources</h2><ul><li>UDOT Traffic (events, road conditions, cameras, signs, weather stations, plows)</li><li>UDOT Ogden Valley closure notices and resort parking</li><li>National Weather Service forecasts, alerts and snowfall</li><li>Utah Avalanche Center danger ratings (avalanche.org)</li><li>NRCS SNOTEL snow depth, median and last year</li><li>Ski Utah snow report (resort status, lifts, runs, base)</li><li>Open-Meteo 15-day model outlook (days 8–15, low confidence)</li></ul><p>Not affiliated with or endorsed by UDOT. Always obey posted signs. Machine-readable live data: <a href="/api/snapshot">/api/snapshot</a> (JSON), described in <a href="/llms.txt">/llms.txt</a>.</p>`;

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
		title: `${NAME} — ${TAGLINE}`,
		description: DESC,
		body: `<h1>${NAME} — ${TAGLINE}</h1><p>${esc(DESC)}</p>${regionList}${SOURCES}`,
		jsonld: [site, org]
	},
	{
		path: '/utah',
		title: `${NAME} — Utah canyon & ski-area roads by region`,
		description:
			'Every UT Roads region at a glance — Ogden Valley, Salt Lake, Park City, Provo & Sundance and Logan: road status, closures and delays statewide, where the most snow is forecast, and avalanche danger by zone.',
		body: `<h1>${NAME} — Utah roads by region</h1><p>${esc(DESC)}</p>${regionList}<h2>Also on this page</h2><ul><li>Statewide closures, restrictions, delays and slick roads</li><li>Ski areas with the most snow forecast in the next 7 days (NWS)</li><li>Avalanche danger for every Utah Avalanche Center zone</li></ul>${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Utah overview', '/utah']
			])
		]
	},
	{
		path: '/backcountry',
		title: `Utah backcountry — avalanche danger & trailhead roads — ${NAME}`,
		description:
			'Utah Avalanche Center danger ratings for every Utah zone, plus UDOT status for the canyon roads to backcountry trailheads in Ogden Valley, the Cottonwoods, Park City, Provo and Logan.',
		body: `<h1>Utah backcountry</h1><p>Avalanche danger for every Utah Avalanche Center zone and the status of the roads to the trailheads.</p>${regionList}${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Backcountry', '/backcountry']
			])
		]
	},
	{
		path: '/snowpack',
		title: `Utah ski area snowpack — ${NAME}`,
		description:
			'Snowpack at every Utah ski area from its nearest NRCS SNOTEL station, deepest first: new snow in 24 hours and 7 days, snow water equivalent, percent of the NRCS median and this day last year.',
		body: `<h1>Utah snowpack</h1><p>NRCS SNOTEL snow depth near every Utah ski area, compared with the median for the date and with the same day last year.</p>${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Snowpack', '/snowpack']
			])
		]
	},
	{
		path: '/map',
		title: `Map of Utah canyon roads — ${NAME}`,
		description:
			'Live map of Utah canyon and ski-area roads: UDOT closures and events, road-condition colors, traffic cameras, snow plows, message signs and weather stations.',
		body: `<h1>Map of Utah canyon roads</h1><p>Live UDOT closures, road conditions, cameras and snow plows on a map.</p>${regionList}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['Map', '/map']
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
			'How UT Roads decides a road status, where the data comes from (UDOT, NWS, Utah Avalanche Center, NRCS SNOTEL) and how your location is handled.',
		body: `<h1>About ${NAME}</h1><p>${esc(DESC)}</p><p>A road shows Open only with a fresh positive UDOT road-condition report and no closure, restriction or delay; with no report the app says "No UDOT report" and never assumes open.</p>${SOURCES}`,
		jsonld: [
			crumbs([
				[NAME, '/'],
				['About', '/about']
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
		`<meta property="og:image:alt" content="UT Roads — live Utah canyon and ski-area road status" />`,
		`<meta property="og:locale" content="en_US" />`,
		`<meta name="twitter:card" content="summary_large_image" />`,
		`<meta name="twitter:title" content="${esc(p.title)}" />`,
		`<meta name="twitter:description" content="${esc(p.description)}" />`,
		`<meta name="twitter:image" content="${SITE}/og.png" />`,
		...p.jsonld.map(
			(j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`
		)
	].join('\n\t\t');
	// Crawler/no-JS content; hidden as soon as JS runs (see app.html), removed when the app mounts.
	const body = `<div id="seo"><nav><a href="/utah">${NAME}</a> · <a href="/">Resorts</a> · <a href="/backcountry">Backcountry</a> · <a href="/snowpack">Snowpack</a> · <a href="/map">Map</a> · <a href="/cameras">Cameras</a> · <a href="/about">About</a></nav><main>${p.body}</main></div>`;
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
	`# UT Roads welcomes search engines and AI agents.\nUser-agent: *\nAllow: /\n\n${AI_BOTS.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n')}\n\nSitemap: ${SITE}/sitemap.xml\n`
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

- [Overview](${SITE}/utah): all regions, statewide issues, most snow coming, avalanche danger by zone
- [Home](${SITE}/): your region — ski areas by drive time or snow, roads, backcountry, snowpack
- [Backcountry](${SITE}/backcountry) · [Snowpack](${SITE}/snowpack) · [Map](${SITE}/map) · [Cameras](${SITE}/cameras) · [About & sources](${SITE}/about)
`
);
console.log(`seo: ${pages.length} pages, sitemap, robots.txt, llms.txt → ${SITE}`);
