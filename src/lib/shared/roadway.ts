import { ALL_CORRIDORS, VALLEY_BBOX, type BBox, type CorridorConfig } from '../corridors';
import { decodePolyline, type LatLon } from './polyline';

/**
 * Normalize UDOT roadway strings to one form: "SR 39", "SR-39", "SR39",
 * "sr-39 Ogden to ..." → "SR-39"; "I 84" → "I-84"; "US 89" → "US-89".
 * Returns null when no route number is present ("Unknown", county roads).
 */
export function normalizeRoadway(raw: string | null | undefined): string | null {
	if (!raw) return null;
	const m = /^\s*(SR|US|I)\s*-?\s*(\d+)\b/i.exec(raw);
	if (!m) return null;
	return `${m[1].toUpperCase()}-${Number(m[2])}`;
}

export function inBBox([lat, lon]: LatLon, [minLat, minLon, maxLat, maxLon]: BBox): boolean {
	return lat >= minLat && lat <= maxLat && lon >= minLon && lon <= maxLon;
}

function validPoint(lat: unknown, lon: unknown): LatLon | null {
	if (typeof lat !== 'number' || typeof lon !== 'number') return null;
	if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return null;
	return [lat, lon];
}

/** All coordinates we know for an item: its point(s) plus decoded polylines. */
export function itemPoints(
	coords: [unknown, unknown][],
	polylines: (string | null | undefined)[] = []
): LatLon[] {
	const pts: LatLon[] = [];
	for (const [a, b] of coords) {
		const p = validPoint(a, b);
		if (p) pts.push(p);
	}
	for (const pl of polylines) {
		if (pl) pts.push(...decodePolyline(pl));
	}
	return pts;
}

function roadwayMatches(c: CorridorConfig, texts: (string | null | undefined)[]): boolean {
	for (const t of texts) {
		const n = normalizeRoadway(t);
		if (n && c.routes.includes(n)) return true;
		if (t && c.roadwayPatterns?.some((p) => t.toLowerCase().includes(p))) return true;
	}
	return false;
}

/**
 * The Ogden Valley filter: an item belongs to a corridor only if its roadway
 * matches the corridor AND at least one of its points lies in the corridor
 * box (and therefore the valley box). Returns the first matching corridor.
 */
export function matchCorridor(
	roadwayTexts: (string | null | undefined)[],
	points: LatLon[],
	opts: { useSignBbox?: boolean } = {}
): CorridorConfig | null {
	for (const c of ALL_CORRIDORS) {
		if (!roadwayMatches(c, roadwayTexts)) continue;
		// Valley roads must also fall inside the valley box; statewide access roads use their own box.
		const pts = c.region === 'statewide' ? points : points.filter((p) => inBBox(p, VALLEY_BBOX));
		const box = opts.useSignBbox && c.signBbox ? c.signBbox : c.bbox;
		if (pts.some((p) => inBBox(p, box))) return c;
	}
	return null;
}
