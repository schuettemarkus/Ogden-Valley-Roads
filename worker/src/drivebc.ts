// DriveBC (BC Ministry of Transportation) for the North Shore: Open511 events and
// webcams, both open public APIs. Events are tied to a corridor by its box and by
// road name (North Shore roads off the highways carry no route number).
import { ALL_CORRIDORS, type CorridorConfig } from '../../src/lib/corridors';
import type { Camera, RoadEvent } from '../../src/lib/shared/types';

export const BC_CORRIDORS = ALL_CORRIDORS.filter((c) => c.agency === 'drivebc');
export const isDriveBC = (corridorId: string) => BC_CORRIDORS.some((c) => c.id === corridorId);

/** One request for the whole North Shore box (lon,lat order, as Open511 wants). */
export const DRIVEBC_EVENTS =
	'https://api.open511.gov.bc.ca/events?format=json&status=ACTIVE&bbox=-123.32,49.26,-122.88,49.44&limit=500';
export const DRIVEBC_WEBCAMS = 'https://www.drivebc.ca/api/webcams/';
const camImage = (id: string | number) => `https://www.drivebc.ca/images/${id}.jpg`;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

const inBox = (c: CorridorConfig, lat: number, lon: number) =>
	lat >= c.bbox[0] && lat <= c.bbox[2] && lon >= c.bbox[1] && lon <= c.bbox[3];

const numId = (s: string) => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return 6e9 + (h >>> 0);
};
const ms = (s: unknown) => {
	const t = typeof s === 'string' ? Date.parse(s) : NaN;
	return Number.isFinite(t) ? t : null;
};

/** First point of an Open511 geography (Point or LineString), as [lat, lon]. */
function firstPoint(g: Raw): [number, number] | null {
	const c = g?.type === 'Point' ? g.coordinates : Array.isArray(g?.coordinates) ? g.coordinates[0] : null;
	return Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? [c[1], c[0]] : null;
}

const TYPE: Record<string, string> = {
	INCIDENT: 'accidentsAndIncidents',
	CONSTRUCTION: 'roadwork',
	SPECIAL_EVENT: 'specialEvents',
	WEATHER_CONDITION: 'weather',
	ROAD_CONDITION: 'weather'
};

export function normalizeDriveBCEvents(raw: unknown): RoadEvent[] {
	const events = (raw as Raw)?.events;
	if (!Array.isArray(events)) throw new Error('DriveBC Open511: no events list');
	const out: RoadEvent[] = [];
	for (const e of events as Raw[]) {
		if (e.status !== 'ACTIVE') continue;
		const pt = firstPoint(e.geography);
		if (!pt) continue;
		const roads: Raw[] = Array.isArray(e.roads) ? e.roads : [];
		const names = roads.map((r) => [r.name, r.from, r.to].filter(Boolean).join(' ')).join(' ');
		const c = BC_CORRIDORS.find(
			(c) => inBox(c, pt[0], pt[1]) && (c.roadwayPatterns ?? []).some((p) => new RegExp(p, 'i').test(names))
		);
		if (!c) continue;
		const desc = String(e.description ?? '').trim();
		const closed = roads.some((r) => r.state === 'CLOSED');
		const [start, end] = String(e.schedule?.intervals?.[0] ?? '').split('/');
		out.push({
			id: numId(String(e.id)),
			corridorId: c.id,
			roadway: c.route,
			direction: roads[0]?.direction ?? null,
			type: TYPE[e.event_type] ?? 'roadwork',
			subType: Array.isArray(e.event_subtypes) ? (e.event_subtypes[0] ?? null) : null,
			category: e.event_type ?? null,
			isFullClosure: closed,
			severity: e.severity ?? null,
			description: desc,
			comment: null,
			location: roads[0]?.from ?? null,
			mpStart: null,
			mpEnd: null,
			reported: ms(e.created),
			lastUpdated: ms(e.updated),
			startDate: start ? ms(start.length === 16 ? `${start}Z` : start) : null,
			plannedEndDate: end ? ms(end.length === 16 ? `${end}Z` : end) : null,
			detourInstructions: null,
			polyline: null,
			detourPolyline: null,
			lat: pt[0],
			lon: pt[1],
			trafficRestrictions: []
		});
	}
	return out;
}

/** Webcams our BC corridors and resorts list, keyed "BC:<id>". */
export function normalizeDriveBCCameras(raw: unknown, wanted: Set<string>): Camera[] {
	const list = Array.isArray(raw) ? raw : (raw as Raw)?.webcams;
	if (!Array.isArray(list)) throw new Error('DriveBC webcams: unexpected response');
	const byKey = new Map(BC_CORRIDORS.flatMap((c) => c.cameraKeys.map((k) => [k, c.id] as const)));
	const out: Camera[] = [];
	for (const w of list as Raw[]) {
		const key = `BC:${w.id}`;
		if (!wanted.has(key)) continue;
		const [lon, lat] = w.location?.coordinates ?? [];
		if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
		out.push({
			id: numId(key),
			key,
			corridorId: byKey.get(key) ?? '',
			name: String(w.caption || w.name || key).trim(),
			roadway: w.highway ? `Hwy ${w.highway}` : null,
			direction: w.orientation ?? null,
			lat,
			lon,
			views: [
				{
					id: numId(key),
					url: camImage(w.id),
					status: w.marked_stale || w.is_on === false ? 'Disabled' : 'Enabled',
					description: null
				}
			]
		});
	}
	if (out.length === 0) throw new Error('DriveBC webcams: none of our cameras found');
	const order = new Map(BC_CORRIDORS.flatMap((c) => c.cameraKeys.map((k, i) => [k, i] as const)));
	return out.sort((a, b) => (order.get(a.key) ?? 99) - (order.get(b.key) ?? 99));
}
