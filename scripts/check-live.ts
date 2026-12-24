// Verify what the app displays against the raw sources, right now.
//
//   npm run check:live                 # against http://127.0.0.1:8787
//   OVROADS_URL=https://ovroads.com npm run check:live
//
// Fetches our /api/snapshot, then the raw UDOT road conditions + events (2
// UDOT calls) and the Ogden Valley notice feed, and prints a table comparing
// each corridor's displayed status with the raw records it came from.
// Exits non-zero on any integrity problem or mismatch.

import { readFileSync } from 'node:fs';
import { CORRIDORS } from '../src/lib/corridors';
import { segmentBase } from '../worker/src/normalize';
import { checkIntegrity } from '../src/lib/shared/integrity';
import type { Snapshot } from '../src/lib/shared/types';

const base = process.env.OVROADS_URL ?? 'http://127.0.0.1:8787';
const key = process.env.UDOT_API_KEY ?? /UDOT_API_KEY=(\S+)/.exec(readFileSync('.dev.vars', 'utf8'))?.[1];
if (!key) throw new Error('UDOT_API_KEY missing');
const UA = { 'User-Agent': 'OVRoads/1.0 (+https://github.com/schuettemarkus/Ogden-Valley-Roads)' };

const snap = (await (await fetch(`${base}/api/snapshot`)).json()) as Snapshot;
const [rc, ev, wp] = await Promise.all([
	fetch(`https://www.udottraffic.utah.gov/api/v3/get/roadconditions?key=${key}&format=json`, {
		headers: UA
	}).then((r) => r.json()),
	fetch(`https://www.udottraffic.utah.gov/api/v2/get/event?key=${key}&format=json`, { headers: UA }).then(
		(r) => r.json()
	),
	fetch(
		'https://ogdenvalley.udot.utah.gov/wp-json/wp/v2/posts?categories=6&per_page=100&_fields=id,title,modified_gmt',
		{ headers: UA }
	).then((r) => r.json())
]);

let failures = 0;
const rows = CORRIDORS.map((cfg) => {
	const c = snap.corridors.find((x) => x.id === cfg.id)!;
	const raw = cfg.roadConditionSegments
		.flatMap((s) => (rc as any[]).filter((r) => segmentBase(String(r.RoadwayName ?? '')) === s))
		.map((r: any) => `#${r.Id} ${r.RoadCondition}/${r.WeatherCondition}/restr=${r.Restriction}`);
	const evRaw = c.sources
		.filter((s) => s.source === 'udot-events')
		.map((s) => {
			const e = (ev as any[]).find((x) => String(x.ID) === s.id);
			return e
				? `#${e.ID} ${e.EventType} full=${e.IsFullClosure}: ${String(e.Description).slice(0, 50)}`
				: `#${s.id} GONE from live feed`;
		});
	const ntRaw = c.sources
		.filter((s) => s.source === 'ov-notices')
		.map((s) => {
			const p = (wp as any[]).find((x) => String(x.id) === s.id);
			return p ? `WP#${p.id} modified ${p.modified_gmt}Z` : `WP#${s.id} GONE`;
		});
	// Consistency rules the table must satisfy.
	const problems: string[] = [];
	if (c.status === 'OPEN' && !raw.some((r) => /^#\d+ (dry|wet)\//i.test(r)))
		problems.push('OPEN without raw Dry/Wet');
	if (c.status === 'CAUTION' && !raw.some((r) => !/^#\d+ (dry|wet)\//i.test(r) || !/\/fair\//i.test(r)))
		problems.push('CAUTION but raw is Dry or Wet / Fair');
	if (raw.length === 0 && ['OPEN', 'CAUTION'].includes(c.status))
		problems.push('condition status without segment');
	if ([...evRaw, ...ntRaw].some((x) => x.includes('GONE')))
		problems.push('source item no longer live (next poll will update)');
	if (problems.length) failures++;
	return {
		corridor: cfg.name,
		shown: c.status,
		reason: c.reason.slice(0, 60),
		'raw road condition': raw.join('; ') || '— (none published)',
		'raw event / notice': [...evRaw, ...ntRaw].join('; ') || '—',
		check: problems.length ? `✗ ${problems.join(', ')}` : '✓'
	};
});

console.log(
	`Snapshot ${new Date(snap.generatedAt).toISOString()} from ${base}; raw fetched ${new Date().toISOString()}`
);
console.table(rows);
const integrity = checkIntegrity(snap);
console.log('Integrity:', integrity.length ? integrity : 'ok');
if (integrity.length || failures) process.exit(1);
