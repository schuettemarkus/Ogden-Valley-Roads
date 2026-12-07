// Fetch every source once, print what the valley filter keeps, and save the
// real responses to test/recorded/ (with capture date) for tests.
//
//   npm run inspect            # reads UDOT_API_KEY from .dev.vars
//
// Uses 9 UDOT calls — stay under 10 per minute (don't run it twice in a row).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CORRIDORS, NWS_POINTS, VALLEY_BBOX } from '../src/lib/corridors';
import { inBBox } from '../src/lib/shared/roadway';
import * as N from '../worker/src/normalize';
import { parseParking } from '../worker/src/parking';
import { UDOT_BASE, USER_AGENT } from '../worker/src/poll';

const key = process.env.UDOT_API_KEY ?? /UDOT_API_KEY=(\S+)/.exec(readFileSync('.dev.vars', 'utf8'))?.[1];
if (!key) throw new Error('UDOT_API_KEY missing (.dev.vars)');

const OUT = 'test/recorded';
mkdirSync(OUT, { recursive: true });
const capturedAt = new Date().toISOString();
const now = Date.now();

async function get(url: string, text = false) {
	const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
	if (!res.ok) throw new Error(`${res.status} ${url.replace(key!, '***')}`);
	return text ? res.text() : res.json();
}

/** Keep records near the valley (plus a margin) so fixtures stay small but real. */
const near = (r: any) => {
	const lat = Number(r.Latitude);
	const lon = Number(r.Longitude);
	const [a, b, c, d] = VALLEY_BBOX;
	return Number.isFinite(lat) && inBBox([lat, lon], [a - 0.15, b - 0.15, c + 0.15, d + 0.15]);
};

function save(name: string, endpoint: string, data: unknown, note?: string) {
	writeFileSync(`${OUT}/${name}.json`, JSON.stringify({ capturedAt, endpoint, note, data }, null, 1));
}

const endpoints: [string, string, ((r: any[]) => any[]) | null][] = [
	['event', 'v2/get/event', null],
	['roadconditions', 'v3/get/roadconditions', null],
	['cameras', 'v2/get/cameras', (r) => r.filter(near)],
	['messagesigns', 'v2/get/messagesigns', (r) => r.filter(near)],
	['mountainpasses', 'v2/get/mountainpasses', null],
	['alerts', 'v2/get/alerts', null],
	['servicevehicles', 'v2/get/servicevehicles', (r) => r.map(({ Name, ...rest }) => rest)],
	['futuredrivingconditions', 'v2/get/futuredrivingconditions', (r) => r.filter(near)],
	['weatherstations', 'v2/get/weatherstations', (r) => r.filter(near)]
];

const raw: Record<string, any[]> = {};
for (const [name, path, trim] of endpoints) {
	const data = (await get(`${UDOT_BASE}${path}?key=${key}&format=json`)) as any[];
	raw[name] = data;
	save(
		name,
		`/api/${path}`,
		trim ? trim(data) : data,
		trim ? 'trimmed to records within 0.15° of the valley box' : undefined
	);
	console.log(`${path.padEnd(32)} ${String(data.length).padStart(5)} records`);
}

const notices = await get(
	'https://ogdenvalley.udot.utah.gov/wp-json/wp/v2/posts?categories=6&per_page=100&_fields=id,date_gmt,modified_gmt,link,title,content'
);
save('ov-notices', 'wp-json/wp/v2/posts?categories=6', notices);
const html = (await get('https://ogdenvalley.udot.utah.gov/road-information/', true)) as string;
writeFileSync(
	`${OUT}/ov-road-information.html`,
	`<!-- captured ${capturedAt} from https://ogdenvalley.udot.utah.gov/road-information/ -->\n` + html
);
const pt = NWS_POINTS[1];
const points: any = await get(`https://api.weather.gov/points/${pt.lat},${pt.lon}`);
const forecast = await get(points.properties.forecast);
save('nws-forecast-huntsville', points.properties.forecast, forecast);
save('nws-points-huntsville', `points/${pt.lat},${pt.lon}`, points);
const alerts = await get('https://api.weather.gov/alerts/active?area=UT');
save('nws-alerts-ut', 'alerts/active?area=UT', alerts);

// ---- Report: coverage per corridor per feed ----
const events = N.normalizeEvents(raw.event, now);
const rc = N.normalizeRoadConditions(raw.roadconditions, now);
const cams = N.normalizeCameras(raw.cameras);
const signs = N.normalizeSigns(raw.messagesigns, now);
const stations = N.normalizeStations(raw.weatherstations, now);
const passes = N.normalizePasses(raw.mountainpasses);
const fdc = N.normalizeDrivingForecasts(raw.futuredrivingconditions, now);
const ns = N.normalizeNotices(notices);
const parking = parseParking(html, now);

console.log('\nCoverage by corridor (records kept after the valley filter):');
console.table(
	CORRIDORS.map((c) => ({
		corridor: c.name,
		roadCond:
			rc
				.filter((r) => r.corridorId === c.id)
				.map((r) => `${r.id} ${r.roadCondition}`)
				.join(', ') || '—',
		events:
			events
				.filter((e) => e.corridorId === c.id)
				.map((e) => e.id)
				.join(', ') || '—',
		cameras: cams.filter((x) => x.corridorId === c.id).length,
		signs: signs.filter((x) => x.corridorId === c.id).length,
		stations: stations.filter((x) => x.corridorId === c.id).length,
		passes: passes.filter((x) => x.corridorId === c.id).length,
		outlook: fdc.filter((x) => x.corridorId === c.id).length,
		notices:
			ns
				.filter((n) => n.corridorIds.includes(c.id))
				.map((n) => `${n.id}:${n.kind}`)
				.join(', ') || '—'
	}))
);
const configured = CORRIDORS.flatMap((c) => c.cameraIds);
const missing = configured.filter((id) => !cams.some((c) => c.id === id));
console.log('Configured cameras missing from API:', missing.length ? missing : 'none');
console.log(
	'Parking parsed:',
	parking.map(
		(p) =>
			`${p.resort} @ ${p.updatedText} (${p.lots.length} lots${p.fillPercent !== null ? `, ${p.fillPercent}%` : ''})`
	)
);
console.log(`\nSaved to ${OUT}/ (captured ${capturedAt})`);
