// Caltrans CWWP2 open data (no key): chain controls, lane closures and cameras for
// the Lake Tahoe roads. Districts 3 (Tahoe, I-80, US-50) and 10 (SR-88 Kirkwood).
// Field meanings confirmed against the live feeds on 2026-12-29 (see docs/REGIONS.md).

import { ALL_CORRIDORS, type CorridorConfig } from '../../src/lib/corridors';
import { inBBox, normalizeRoadway } from '../../src/lib/shared/roadway';
import type { Camera, RoadCondition, RoadEvent } from '../../src/lib/shared/types';

const BASE = 'https://cwwp2.dot.ca.gov/data';
const DISTRICTS = ['d3', 'd10'] as const;
export const caltransUrls = (kind: 'cc' | 'lcs' | 'cctv') =>
	DISTRICTS.map((d) => `${BASE}/${d}/${kind}/${kind}StatusD${d.slice(1).padStart(2, '0')}.json`);

type Raw = Record<string, any>;
const CT_CORRIDORS = ALL_CORRIDORS.filter((c) => c.agency === 'caltrans');
export const isCaltrans = (corridorId: string) => CT_CORRIDORS.some((c) => c.id === corridorId);

/** Records from one or more district files. */
function records(raws: unknown[], key: 'cc' | 'lcs' | 'cctv'): Raw[] {
	const out: Raw[] = [];
	for (const r of raws) {
		const data = (r as Raw)?.data;
		if (!Array.isArray(data)) throw new Error(`Caltrans ${key}: no data array`);
		for (const x of data) if (x?.[key]) out.push(x[key]);
	}
	return out;
}

/** Stable numeric id for a Caltrans string id (our ids are numbers; offset clear of UDOT's). */
function numId(s: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
	return 5_000_000_000 + h;
}

/** "2026-12-29" + "22:17:02" in California time → epoch ms. */
export function pacificTime(date: unknown, time: unknown): number | null {
	if (typeof date !== 'string' || typeof time !== 'string') return null;
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
	const t = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(time);
	if (!m || !t) return null;
	const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2], +(t[3] ?? 0));
	// Offset of Los Angeles at that instant (PST −8 / PDT −7), from Intl.
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: 'America/Los_Angeles',
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric'
	}).formatToParts(asUtc);
	const g = (k: string) => Number(parts.find((p) => p.type === k)?.value);
	const local = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'));
	const offset = local - Math.floor(asUtc / 60_000) * 60_000;
	return asUtc - offset;
}

const epoch = (v: unknown): number | null => {
	const n = Number(v);
	return Number.isFinite(n) && n > 0 ? n * 1000 : null;
};

/** The Caltrans corridor (route + box) a point belongs to, if any. */
function corridorAt(route: unknown, lat: number, lon: number): CorridorConfig | null {
	const r = normalizeRoadway(String(route ?? ''));
	if (!r || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
	return CT_CORRIDORS.find((c) => c.routes.includes(r) && inBBox([lat, lon], c.bbox)) ?? null;
}

/** "EAST OF CAPLES LAKE" → "East Of Caples Lake" (District 10 writes names in capitals). */
const titleIfShouting = (t: string) =>
	/[a-z]/.test(t) ? t : t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

const DIR: Record<string, string> = { N: 'northbound', S: 'southbound', E: 'eastbound', W: 'westbound' };
const dirWord = (d: unknown) =>
	DIR[
		String(d ?? '')
			.trim()[0]
			?.toUpperCase() ?? ''
	] ?? null;

/** What each code means for drivers, shortened from Caltrans's own definitions. */
const CODE_MEANS: Record<string, string> = {
	'R-1': 'chains required, except cars and light trucks with snow tires',
	'R-2': 'chains or traction devices required, except 4WD/AWD with snow tires',
	'R-3': 'chains required on all vehicles'
};

/** Passenger-car chain-control codes, worst first. MAX / TTA apply to trucks only and are skipped. */
const CODE_RANK: Record<string, number> = { CLOSED: 4, 'R-3': 3, 'R-2': 2, 'R-1': 1, 'R-0': 0 };
function code(status: unknown): string | null {
	const s = String(status ?? '')
		.trim()
		.toUpperCase();
	if (s === 'RC' || s === 'ROAD CLOSED') return 'CLOSED';
	return s in CODE_RANK ? s : null;
}

/**
 * Chain controls → one road condition per control point (the worst passenger code
 * there), plus a full-closure event where Caltrans reports the road closed.
 * "No chain controls" is a positive report: with no closures it can make a road OPEN.
 */
export function normalizeChainControls(raws: unknown[]): {
	conditions: RoadCondition[];
	closures: RoadEvent[];
} {
	const best = new Map<string, { c: CorridorConfig; rec: Raw; code: string }>();
	for (const cc of records(raws, 'cc')) {
		if (cc.inService !== 'true') continue;
		const l = cc.location ?? {};
		const lat = Number(l.latitude);
		const lon = Number(l.longitude);
		const corridor = corridorAt(l.route, lat, lon);
		const k = code(cc.statusData?.status);
		if (!corridor || !k) continue;
		const key = `${corridor.id}|${l.locationName}|${l.direction}`;
		const prev = best.get(key);
		if (!prev || CODE_RANK[k] > CODE_RANK[prev.code]) best.set(key, { c: corridor, rec: cc, code: k });
	}
	const conditions: RoadCondition[] = [];
	const closures: RoadEvent[] = [];
	for (const { c, rec, code: k } of best.values()) {
		const l = rec.location;
		const ts = rec.recordTimestamp ?? {};
		const updated = pacificTime(ts.recordDate, ts.recordTime);
		const since = pacificTime(
			rec.statusData?.statusTimestamp?.statusDate,
			rec.statusData?.statusTimestamp?.statusTime
		);
		const where = `${titleIfShouting(String(l.locationName).trim())}${dirWord(l.direction) ? ` (${dirWord(l.direction)})` : ''}`;
		const id = numId(`cc:${rec.index}`);
		if (k === 'CLOSED') {
			closures.push({
				id,
				corridorId: c.id,
				roadway: c.route,
				direction: dirWord(l.direction),
				type: 'closures',
				subType: 'chain control',
				category: null,
				isFullClosure: true,
				severity: null,
				description: `Caltrans reports ${c.route} closed to traffic at ${where}.`,
				comment: null,
				location: where,
				mpStart: null,
				mpEnd: null,
				reported: since,
				lastUpdated: updated,
				startDate: null,
				plannedEndDate: null,
				detourInstructions: null,
				polyline: null,
				detourPolyline: null,
				lat: Number(l.latitude),
				lon: Number(l.longitude),
				trafficRestrictions: []
			});
			continue;
		}
		conditions.push({
			id,
			name: `${c.route} at ${where}`,
			corridorId: c.id,
			roadCondition: k === 'R-0' ? 'No chain controls' : `Chain control ${k}`,
			weatherCondition: '',
			restriction: k === 'R-0' ? '' : `${k} chains at ${where}: ${CODE_MEANS[k]}`,
			lastUpdated: updated,
			polylines: []
		});
	}
	// Worst restriction first, so a road's headline names its strictest control.
	const rank = (r: RoadCondition) => CODE_RANK[/R-\d/.exec(r.roadCondition)?.[0] ?? 'R-0'] ?? 0;
	conditions.sort((a, b) => rank(b) - rank(a));
	return { conditions, closures };
}

const WORK_FACILITIES = new Set(['Mainline', 'Conventional Hwy']);

/**
 * Lane closures Caltrans marks as in place (code 1097, not lifted 1098 or cancelled
 * 1022), on the highway itself (not ramps or rest areas). Shoulder-only work is skipped.
 */
export function normalizeLaneClosures(raws: unknown[], now: number): RoadEvent[] {
	const out: RoadEvent[] = [];
	for (const x of records(raws, 'lcs')) {
		const cl = x.closure ?? {};
		const b = x.location?.begin ?? {};
		const e = x.location?.end ?? {};
		if (cl.code1097?.isCode1097 !== 'true') continue;
		if (cl.code1098?.isCode1098 === 'true' || cl.code1022?.isCode1022 === 'true') continue;
		if (!WORK_FACILITIES.has(String(cl.facility))) continue;
		if (/^\s*(r|l)?shoulder\s*$/i.test(String(cl.lanesClosed ?? ''))) continue;
		const t = cl.closureTimestamp ?? {};
		const start = epoch(t.closureStartEpoch);
		const end = t.isClosureEndIndefinite === 'true' ? null : epoch(t.closureEndEpoch);
		if (end !== null && end < now) continue;
		const lat = Number(b.beginLatitude);
		const lon = Number(b.beginLongitude);
		const c =
			corridorAt(b.beginRoute, lat, lon) ??
			corridorAt(e.endRoute, Number(e.endLatitude), Number(e.endLongitude));
		if (!c) continue;
		const from = String(b.beginLocationName ?? '').trim();
		const to = String(e.endLocationName ?? '').trim();
		const span = to && to !== from ? `from ${from} to ${to}` : `at ${from}`;
		const work = String(cl.typeOfWork ?? 'work').toLowerCase();
		const kind = String(cl.typeOfClosure ?? '');
		// A "full closure" that starts and ends at the same point closes no stretch of road
		// (seen 2026-12-29: SR-88 at Dew Drop, while Caltrans's chain control there read R-2).
		const sameSpot = b.beginLatitude === e.endLatitude && b.beginLongitude === e.endLongitude;
		if (kind === 'Full' && sameSpot) continue;
		const full = kind === 'Full';
		const what = full
			? 'Full closure'
			: kind === 'One-Way Traffic'
				? 'One-way traffic'
				: kind === 'Alternating Lanes'
					? 'Alternating lanes'
					: 'Lane closure';
		const delay =
			/^\d+$/.test(String(cl.estimatedDelay ?? '')) && Number(cl.estimatedDelay) > 0
				? ` Expect delays up to ${Number(cl.estimatedDelay)} minutes.`
				: '';
		out.push({
			id: numId(`lcs:${x.index}`),
			corridorId: c.id,
			roadway: c.route,
			direction: dirWord(x.location?.travelFlowDirection),
			type: full ? 'closures' : 'roadwork',
			subType: kind || null,
			category: null,
			isFullClosure: full,
			severity: null,
			description: `${what} for ${work} ${span}.${delay}`,
			comment: null,
			location: from || null,
			mpStart: null,
			mpEnd: null,
			reported: epoch(cl.code1097?.code1097Timestamp?.code1097Epoch),
			lastUpdated: epoch(x.recordTimestamp?.recordEpoch),
			startDate: start,
			plannedEndDate: end,
			detourInstructions: null,
			polyline: null,
			detourPolyline: null,
			lat: Number.isFinite(lat) ? lat : null,
			lon: Number.isFinite(lon) ? lon : null,
			trafficRestrictions: []
		});
	}
	return out;
}

/** Cameras our Tahoe corridors and resorts list, keyed "CT:<image name>". */
export function normalizeCaltransCameras(raws: unknown[], wanted: Set<string>): Camera[] {
	const byKey = new Map(CT_CORRIDORS.flatMap((c) => c.cameraKeys.map((k) => [k, c.id] as const)));
	const out: Camera[] = [];
	for (const c of records(raws, 'cctv')) {
		const url = String(c.imageData?.static?.currentImageURL ?? '');
		const name = /\/image\/([^/]+)\//.exec(url)?.[1];
		if (!name) continue;
		const key = `CT:${name}`;
		if (!wanted.has(key)) continue;
		const l = c.location ?? {};
		const lat = Number(l.latitude);
		const lon = Number(l.longitude);
		if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
		out.push({
			id: numId(key),
			key,
			corridorId: byKey.get(key) ?? '',
			name: String(l.locationName ?? name).trim(),
			roadway: normalizeRoadway(String(l.route ?? '')),
			direction: null,
			lat,
			lon,
			views: [
				{
					id: numId(key),
					url: url.replace(/^http:/, 'https:'),
					status: c.inService === 'true' ? 'Enabled' : 'Disabled',
					description: null
				}
			]
		});
	}
	if (out.length === 0) throw new Error('Caltrans cctv: none of our cameras found');
	const order = new Map(CT_CORRIDORS.flatMap((c) => c.cameraKeys.map((k, i) => [k, i] as const)));
	return out.sort((a, b) => (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99));
}
