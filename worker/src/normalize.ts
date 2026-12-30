// Raw UDOT / Ogden Valley / NWS payloads → typed, valley-filtered records.
// Pure functions: tested against recorded real responses in test/recorded/.

import { ALL_CORRIDORS, CORRIDORS, VALLEY_BBOX, type BBox } from '../../src/lib/corridors';
import { RESORTS } from '../../src/lib/resorts';
import { inBBox, itemPoints, matchCorridor, normalizeRoadway } from '../../src/lib/shared/roadway';
import type {
	Camera,
	DrivingForecast,
	MessageSign,
	MountainPass,
	Notice,
	Plow,
	RoadCondition,
	RoadEvent,
	WeatherStation
} from '../../src/lib/shared/types';

/** Cameras a resort lists, kept even when they sit off our corridors. */
const RESORT_CAMERA_KEYS = new Set(RESORTS.flatMap((r) => r.cameraKeys));

type Raw = Record<string, any>;

/** UDOT timestamps are epoch seconds. Reject missing, zero and far-future values. */
function udotTime(v: unknown, now: number): number | null {
	if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return null;
	const ms = v * 1000;
	if (ms > now + 5 * 60 * 1000) return null; // implausible: in the future
	return ms;
}

/** Same, but future dates are legitimate (planned end dates). */
function udotDate(v: unknown): number | null {
	if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return null;
	return v * 1000;
}

const num = (v: unknown): number | null => {
	if (v === null || v === undefined || v === '') return null;
	const n = typeof v === 'number' ? v : Number(v);
	return Number.isFinite(n) ? n : null;
};
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function asArray(raw: unknown): Raw[] {
	if (!Array.isArray(raw)) throw new Error('expected a JSON array');
	return raw as Raw[];
}

export function normalizeEvents(raw: unknown, now: number): RoadEvent[] {
	const out: RoadEvent[] = [];
	for (const e of asArray(raw)) {
		const pts = itemPoints(
			[
				[e.Latitude, e.Longitude],
				[e.LatitudeSecondary, e.LongitudeSecondary]
			],
			[e.EncodedPolyline]
		);
		const c = matchCorridor([e.RoadwayName, e.Name, e.Location], pts);
		if (!c) continue;
		out.push({
			id: Number(e.ID),
			corridorId: c.id,
			roadway: normalizeRoadway(e.RoadwayName) ?? str(e.RoadwayName) ?? c.route,
			direction: str(e.DirectionOfTravel),
			type: String(e.EventType ?? ''),
			subType: str(e.EventSubType),
			category: str(e.EventCategory),
			isFullClosure: e.IsFullClosure === true,
			severity: str(e.Severity),
			description: String(e.Description ?? '').trim(),
			comment: str(e.Comment),
			location: str(e.Location),
			mpStart: num(e.MPStart),
			mpEnd: num(e.MPEnd),
			reported: udotTime(e.Reported, now),
			lastUpdated: udotTime(e.LastUpdated, now),
			startDate: udotDate(e.StartDate),
			plannedEndDate: udotDate(e.PlannedEndDate),
			detourInstructions: str(e.DetourInstructions),
			polyline: str(e.EncodedPolyline),
			detourPolyline: str(e.DetourPolyline),
			lat: num(e.Latitude),
			lon: num(e.Longitude),
			trafficRestrictions: Array.isArray(e.TrafficRestrictions)
				? ([
						...new Set(e.TrafficRestrictions.map((t: Raw) => String(t.ProjectId ?? '')).filter(Boolean))
					] as string[])
				: []
		});
	}
	return out;
}

/** "SR-158 (SR-39 Pineview Dam to Powder Mountain) (SB)" → without the direction. */
export const segmentBase = (name: string) =>
	name
		.replace(/\s*\((?:NB|SB|EB|WB)\)\s*$/i, '')
		.replace(/\s+/g, ' ')
		.trim();

export function normalizeRoadConditions(raw: unknown, now: number): RoadCondition[] {
	const out: RoadCondition[] = [];
	for (const r of asArray(raw)) {
		const id = Number(r.Id);
		const name = String(r.RoadwayName ?? '').trim();
		const base = segmentBase(name);
		const c = ALL_CORRIDORS.find((c) => c.roadConditionSegments.includes(base));
		if (!c) continue;
		out.push({
			id,
			name,
			corridorId: c.id,
			roadCondition: String(r.RoadCondition ?? '').trim(),
			weatherCondition: String(r.WeatherCondition ?? '').trim(),
			restriction: String(r.Restriction ?? '').trim(),
			lastUpdated: udotTime(r.LastUpdated, now),
			polylines: Array.isArray(r.EncodedPolyline)
				? r.EncodedPolyline.filter((p: unknown) => typeof p === 'string')
				: typeof r.EncodedPolyline === 'string'
					? [r.EncodedPolyline]
					: []
		});
	}
	// A full statewide feed that matches none of our segments means UDOT renamed them
	// (it happened ~2026-12-20). Fail loudly so source health shows it, instead of
	// every road quietly going to UNKNOWN.
	if (out.length === 0 && asArray(raw).length >= 50)
		throw new Error('UDOT road conditions: no covered segment matched (segments renamed?)');
	return out;
}

export function normalizeCameras(raw: unknown): Camera[] {
	const out: Camera[] = [];
	const all = asArray(raw);
	for (const cam of all) {
		const id = Number(cam.Id);
		const key = `${String(cam.Source ?? '')}:${String(cam.SourceId ?? '')}`;
		const c = ALL_CORRIDORS.find((c) => c.cameraKeys.includes(key));
		// Resort cameras off our corridors (e.g. US-91 for Cherry Peak) are kept with no corridor.
		if (!c && !RESORT_CAMERA_KEYS.has(key)) continue;
		const lat = num(cam.Latitude);
		const lon = num(cam.Longitude);
		if (lat === null || lon === null) continue;
		out.push({
			id,
			key,
			corridorId: c?.id ?? '',
			name: String(cam.Location ?? '').trim(),
			roadway: normalizeRoadway(cam.Roadway) ?? normalizeRoadway(cam.Location),
			direction: str(cam.Direction),
			lat,
			lon,
			views: (Array.isArray(cam.Views) ? cam.Views : [])
				.filter((v: Raw) => typeof v.Url === 'string')
				.map((v: Raw) => ({
					id: Number(v.Id),
					url: String(v.Url).replace(/^http:/, 'https:'),
					status: String(v.Status ?? 'Unknown'),
					description: str(v.Description)
				}))
		});
	}
	// Keep the configured order within each corridor.
	// A full statewide feed that matches none of ours means UDOT changed its keys:
	// fail loudly (source health, /status) instead of quietly showing no cameras.
	if (all.length >= 200 && out.length === 0) throw new Error(`no configured camera in ${all.length} UDOT cameras`);
	const order = new Map(ALL_CORRIDORS.flatMap((c) => c.cameraKeys.map((k, i) => [k, i] as const)));
	return out.sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0));
}

export function normalizeSigns(raw: unknown, now: number): MessageSign[] {
	const out: MessageSign[] = [];
	for (const s of asArray(raw)) {
		const lat = num(s.Latitude);
		const lon = num(s.Longitude);
		if (lat === null || lon === null) continue;
		const c = matchCorridor([s.Roadway, s.Name], [[lat, lon]], { useSignBbox: true });
		if (!c) continue;
		const messages = (Array.isArray(s.Messages) ? s.Messages : [])
			.map((m: unknown) => String(m).trim())
			.filter((m: string) => m && m !== 'NO_MESSAGE');
		out.push({
			id: String(s.Id),
			corridorId: c.id,
			name: String(s.Name ?? '').trim(),
			roadway: normalizeRoadway(s.Roadway),
			direction: str(s.DirectionOfTravel),
			lat,
			lon,
			messages,
			lastUpdated: udotTime(s.LastUpdated, now)
		});
	}
	return out;
}

const STATION_MAX_AGE_MS = 6 * 3_600_000;

export function normalizeStations(raw: unknown, now: number): WeatherStation[] {
	const out: WeatherStation[] = [];
	for (const s of asArray(raw)) {
		const id = Number(s.Id);
		const c = ALL_CORRIDORS.find((c) => c.stationIds.includes(id));
		if (!c) continue;
		// A station that stopped reporting keeps serving its last values (North Ogden
		// Divide's sat at Dec 13 for 11 days); readings over 6 h old aren't conditions.
		const at = udotTime(s.LastUpdated, now);
		if (at !== null && now - at > STATION_MAX_AGE_MS) continue;
		out.push({
			id,
			corridorId: c.id,
			name: String(s.StationName ?? '').trim(),
			lat: Number(s.Latitude),
			lon: Number(s.Longitude),
			airTemp: num(s.AirTemperature),
			surfaceTemp: num(s.SurfaceTemp),
			surfaceStatus: str(s.SurfaceStatus) === 'None' ? null : str(s.SurfaceStatus),
			windSpeed: num(s.WindSpeedAvg),
			windGust: num(s.WindSpeedGust),
			windDirection: str(s.WindDirection),
			lastUpdated: at
		});
	}
	return out;
}

export function normalizePasses(raw: unknown): MountainPass[] {
	const out: MountainPass[] = [];
	for (const p of asArray(raw)) {
		const id = Number(p.Id);
		const c = ALL_CORRIDORS.find((c) => c.passIds.includes(id));
		if (!c) continue;
		out.push({
			id,
			corridorId: c.id,
			name: String(p.Name ?? '').trim(),
			roadway: String(p.Roadway ?? '').trim(),
			elevationFt: num(p.MaxElevation),
			stationName: str(p.StationName),
			airTemp: num(p.AirTemperature),
			surfaceTemp: num(p.SurfaceTemp),
			surfaceStatus: str(p.SurfaceStatus),
			windSpeed: num(p.WindSpeed),
			windGust: num(p.WindGust),
			windDirection: str(p.WindDirection),
			visibilityMi: num(p.Visibility)
		});
	}
	return out;
}

export function normalizeDrivingForecasts(raw: unknown, now: number): DrivingForecast[] {
	const out: DrivingForecast[] = [];
	for (const f of asArray(raw)) {
		const roadway = String(f.Roadway ?? '').trim();
		const c = ALL_CORRIDORS.find((c) => c.forecastSegments.includes(roadway));
		if (!c) continue;
		out.push({
			id: Number(f.Id),
			corridorId: c.id,
			roadway,
			lastUpdated: udotTime(f.LastUpdated, now),
			periods: (Array.isArray(f.ForecastInfo) ? f.ForecastInfo : []).map((p: Raw) => ({
				timeframe: String(p.Timeframe ?? ''),
				condition: String(p.Condition ?? ''),
				reason: String(p.ConditionReason ?? '')
			}))
		});
	}
	return out;
}

/** Plows are kept near any covered road: the valley box plus each road's box, padded ~5 km. */
const PLOW_BOXES: BBox[] = [
	VALLEY_BBOX,
	...ALL_CORRIDORS.map(({ bbox: [a, b, c, d] }): BBox => [a - 0.05, b - 0.05, c + 0.05, d + 0.05])
];

/** Snow plows (fields confirmed 2026-12-07: Id, Name, Owner, Bearing, Latitude, Longitude, LastUpdated, EncodedPolyline). */
export function normalizePlows(raw: unknown, now: number): Plow[] {
	const out: Plow[] = [];
	for (const p of asArray(raw)) {
		const lat = num(p.Latitude);
		const lon = num(p.Longitude);
		if (lat === null || lon === null || !PLOW_BOXES.some((b) => inBBox([lat, lon], b))) continue;
		out.push({
			// Name is a vehicle VIN — not needed, not shipped.
			id: String(p.Id ?? p.ID ?? `${lat},${lon}`),
			lat,
			lon,
			heading: num(p.Heading ?? p.Bearing),
			lastUpdated: udotTime(p.LastUpdated ?? p.LastUpdate, now),
			polyline: str(p.EncodedPolyline)
		});
	}
	return out;
}

/** UDOT statewide alerts that mention a covered corridor. The feed was empty on 2026-12-07. */
export function normalizeUdotAlerts(raw: unknown, now: number) {
	const words = ALL_CORRIDORS.flatMap((c) => [c.name.toLowerCase(), ...c.noticePatterns]);
	return asArray(raw)
		.map((a) => ({
			id: String(a.Id ?? a.ID ?? ''),
			message: String(a.Message ?? a.Notes ?? a.Description ?? '').trim(),
			lastUpdated: udotTime(a.LastUpdated ?? a.StartTime, now)
		}))
		.filter((a) => a.message && words.some((w) => a.message.toLowerCase().includes(w)));
}

const ENTITIES: Record<string, string> = {
	amp: '&',
	nbsp: ' ',
	quot: '"',
	apos: "'",
	lt: '<',
	gt: '>',
	'#8217': '’',
	'#8211': '–',
	'#8212': '—',
	'#038': '&'
};
export function htmlToText(html: string): string {
	return html
		.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<br\s*\/?>|<\/p>|<\/li>|<\/h\d>/gi, '\n')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) => {
			if (ENTITIES[e]) return ENTITIES[e];
			if (e[0] === '#') {
				const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
				return Number.isFinite(code) ? String.fromCodePoint(code) : m;
			}
			return m;
		})
		.replace(/[ \t ]+/g, ' ')
		.replace(/\s*\n\s*/g, '\n')
		.trim();
}

/** WordPress dates have no zone; `date_gmt` does (UTC). */
function wpTime(gmt: unknown): number | null {
	if (typeof gmt !== 'string' || !gmt) return null;
	const t = Date.parse(gmt.endsWith('Z') ? gmt : gmt + 'Z');
	return Number.isFinite(t) ? t : null;
}

/**
 * Classify a notice from its own wording. The headline fact is in the first
 * sentence, so that decides; later sentences ("...was closed last week")
 * must not flip it.
 */
function classifyNotice(text: string): Notice['kind'] {
	const first = (/^[\s\S]+?[.!?](\s|$)/.exec(text.trim())?.[0] ?? text).toLowerCase();
	if (/\bre-?open(?:s|ed|ing)?\b/.test(first)) return 'reopening';
	if (/\bclos(?:ed|ure|ing)\b/.test(first)) return 'closure';
	return 'info';
}

export function normalizeNotices(raw: unknown): Notice[] {
	return asArray(raw).map((p) => {
		const title = htmlToText(String(p.title?.rendered ?? ''))
			.replace(/[🚧⚠️❗]/gu, '')
			.trim();
		const text = htmlToText(String(p.content?.rendered ?? ''));
		const hay = `${title}\n${text}`.toLowerCase();
		return {
			id: Number(p.id),
			title: title || 'Road closure alert',
			text,
			link: String(p.link ?? ''),
			published: wpTime(p.date_gmt),
			modified: wpTime(p.modified_gmt),
			corridorIds: CORRIDORS.filter((c) => c.noticePatterns.some((k) => hay.includes(k))).map((c) => c.id),
			kind: classifyNotice(text || title)
		};
	});
}
