// GET /api/route?from=lat,lon&to=<resortId>
// Typical no-traffic drive time per approach, from Valhalla (OpenStreetMap data,
// FOSSGIS public server). The origin arrives rounded to ~100 m; we re-round,
// never log it, and cache results for 6 h so the public server sees little traffic.
// Valhalla replaced OSRM on 2026-12-07: OSRM's car profile runs ~15–25% slower
// than posted speeds, so its times read long next to Apple / Google Maps.

import { RESORTS, RESORT_BY_ID, VIA, roundCoord } from '../../src/lib/resorts';
import type { ResortId } from '../../src/lib/shared/routes';
import { USER_AGENT } from './poll';
import { decodeShape, matchApproach } from './shape';

interface RouteResult {
	resort: ResortId;
	from: { lat: number; lon: number };
	approaches: Record<string, { minutes: number; miles: number } | null>;
	/** Approach the unconstrained fastest route actually takes (its time is that route's time). */
	fastest: string | null;
	source: typeof SOURCE;
	computedAt: number;
}

const VALHALLA = 'https://valhalla1.openstreetmap.de';
const SOURCE = 'Valhalla (OpenStreetMap)';
const TTL = 6 * 3600;
/** The public server rejects matrix paths over 150 km (straight line). */
const MATRIX_KM = 145;
/** FOSSGIS usage policy: at most 1 request per second. */
const GAP_MS = 1100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Pt = { lat: number; lon: number };

async function valhalla<T>(path: string, body: unknown): Promise<T> {
	const res = await fetch(`${VALHALLA}${path}`, {
		method: 'POST',
		headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/json' },
		body: JSON.stringify({ ...(body as object), costing: 'auto', units: 'miles' }),
		signal: AbortSignal.timeout(10_000)
	});
	if (!res.ok) throw new Error(`valhalla ${res.status}`);
	return (await res.json()) as T;
}

/** One route through optional via points → minutes / miles (+ geometry), or null. */
async function routeTime(from: Pt, vias: Pt[], to: Pt) {
	try {
		const j = await valhalla<{
			trip?: { summary?: { time: number; length: number }; legs?: { shape: string }[] };
		}>('/route', {
			locations: [from, ...vias.map((v) => ({ ...v, type: 'through' })), to]
		});
		const s = j.trip?.summary;
		if (!s) return null;
		return {
			minutes: Math.round(s.time / 60),
			miles: Math.round(s.length),
			shape: (j.trip?.legs ?? []).flatMap((l) => decodeShape(l.shape))
		};
	} catch {
		return null;
	}
}

const kmBetween = (a: Pt, b: Pt) =>
	Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) * 111;

function bad(msg: string) {
	return new Response(JSON.stringify({ error: msg }), {
		status: 400,
		headers: { 'Content-Type': 'application/json' }
	});
}

export async function handleRoute(req: Request, ctx: ExecutionContext): Promise<Response> {
	const url = new URL(req.url);
	const m = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(url.searchParams.get('from') ?? '');
	const to = url.searchParams.get('to') as ResortId | null;
	if (!m || !to || !RESORT_BY_ID[to]) return bad('from=lat,lon and to=<resort> required');
	const from = { lat: roundCoord(+m[1]), lon: roundCoord(+m[2]) };
	// Northern Utah only — this is not a general routing proxy.
	if (from.lat < 40.0 || from.lat > 42.1 || from.lon < -113.0 || from.lon > -110.5)
		return bad('origin outside service area');

	const cacheKey = new Request(`https://cache.ovroads/route3/${to}/${from.lat},${from.lon}`);
	const cache = caches.default;
	const hit = await cache.match(cacheKey);
	if (hit) return hit;

	const resort = RESORT_BY_ID[to];
	const approaches: RouteResult['approaches'] = {};
	// The fastest route from exactly here, with no forced roads: this is the time
	// to show. We then work out which approach it is, so its roads get labelled.
	const free = await routeTime(from, [], resort.dest);
	const fallback = 'valley' in resort.via ? 'valley' : 'direct';
	const fastest = free ? matchApproach(free.shape, resort.via, fallback) : null;
	for (const [id, vias] of Object.entries(resort.via)) {
		if (id === fastest && free) {
			approaches[id] = { minutes: free.minutes, miles: free.miles };
			continue;
		}
		// The no-canyon valley route only exists when the fastest route is it.
		if (!vias.length) {
			approaches[id] = null;
			continue;
		}
		await sleep(GAP_MS);
		const t = await routeTime(
			from,
			vias.map((v) => VIA[v]),
			resort.dest
		);
		approaches[id] = t && { minutes: t.minutes, miles: t.miles };
	}
	const body: RouteResult = {
		resort: to,
		from,
		approaches,
		fastest,
		source: SOURCE,
		computedAt: Date.now()
	};
	const resp = new Response(JSON.stringify(body), {
		headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}` }
	});
	if (Object.values(approaches).some((v) => v)) ctx.waitUntil(cache.put(cacheKey, resp.clone()));
	return resp;
}

interface EtaResult {
	from: { lat: number; lon: number };
	/** Typical no-traffic minutes / miles to each resort (direct route), null if unroutable. */
	resorts: Record<string, { minutes: number; miles: number } | null>;
	/** scope=near: resorts still to come from scope=far. */
	pending?: string[];
	source: typeof SOURCE;
	computedAt: number;
}

/**
 * GET /api/eta?from=lat,lon[&scope=near|far] — drive time to every resort, cached 6 h.
 *
 * `near` answers in well under a second: one Valhalla matrix call for the resorts
 * within 145 km (the public server caps matrix paths at 150 km). The matrix also
 * gives up on some longer drives; those come back null and are listed in `pending`.
 * `far` fills those in with single routes (≤1 req/s, so several seconds). Far
 * drives are long, so they're routed from the origin snapped to a ~2 km grid,
 * which lets nearby viewers share one cached answer. No scope = both, merged.
 */
export async function handleEta(req: Request, ctx: ExecutionContext): Promise<Response> {
	const url = new URL(req.url);
	const m = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(url.searchParams.get('from') ?? '');
	if (!m) return bad('from=lat,lon required');
	const from = { lat: roundCoord(+m[1]), lon: roundCoord(+m[2]) };
	if (!SERVED.some(([s, w, n, e]) => from.lat >= s && from.lat <= n && from.lon >= w && from.lon <= e))
		return bad('origin outside the areas we cover');
	const scope = url.searchParams.get('scope');
	if (scope && scope !== 'near' && scope !== 'far') return bad('scope=near|far');

	const near = () => cached(`near/${from.lat},${from.lon}`, ctx, () => matrixEta(from));
	const grid = {
		lat: +(Math.round(from.lat * 50) / 50).toFixed(2),
		lon: +(Math.round(from.lon * 50) / 50).toFixed(2)
	};
	const far = () => cached(`far/${grid.lat},${grid.lon}`, ctx, () => farEta(grid));

	let resorts: EtaResult['resorts'];
	if (scope === 'near') resorts = await near();
	else if (scope === 'far') resorts = await far();
	else {
		const n = await near();
		const f = Object.values(n).some((v) => v === null) ? await far() : {};
		resorts = Object.fromEntries(RESORTS.map((r) => [r.id, n[r.id] ?? f[r.id] ?? null]));
	}
	if (!Object.values(resorts).some(Boolean)) {
		return new Response(JSON.stringify({ error: 'routing unavailable' }), {
			status: 502,
			headers: { 'Content-Type': 'application/json' }
		});
	}
	const pending =
		scope === 'near'
			? RESORTS.filter((r) => !resorts[r.id] && kmBetween(from, r.dest) <= FAR_KM).map((r) => r.id)
			: [];
	return new Response(
		JSON.stringify({
			from,
			resorts,
			...(scope === 'near' ? { pending } : {}),
			source: SOURCE,
			computedAt: Date.now()
		} satisfies EtaResult),
		{ headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}` } }
	);
}

/** Edge-cache a resorts map for 6 h; empty (all-null) answers aren't kept. */
async function cached(
	key: string,
	ctx: ExecutionContext,
	fn: () => Promise<EtaResult['resorts']>
): Promise<EtaResult['resorts']> {
	const req = new Request(`https://cache.ovroads/eta4/${key}`);
	const hit = await caches.default.match(req);
	if (hit) return (await hit.json()) as EtaResult['resorts'];
	const v = await fn();
	if (Object.values(v).some(Boolean))
		ctx.waitUntil(
			caches.default.put(
				req,
				new Response(JSON.stringify(v), { headers: { 'Cache-Control': `public, max-age=${TTL}` } })
			)
		);
	return v;
}

/**
 * Where drive times are offered from: [south, west, north, east]. Utah, and northern
 * California / western Nevada for Lake Tahoe (Bay Area, Sacramento, Reno, Carson City).
 */
const SERVED: [number, number, number, number][] = [
	[36.9, -114.1, 42.1, -109.0],
	[36.5, -123.6, 40.6, -118.5],
	[49.0, -123.6, 49.6, -122.4]
];

/** Single routes reach this far (all of Utah from anywhere in it; Tahoe from Reno or Sacramento). */
const FAR_KM = 550;

/** One matrix call; resorts out of matrix range or unreached are null. */
async function matrixEta(from: Pt): Promise<EtaResult['resorts']> {
	const resorts: EtaResult['resorts'] = Object.fromEntries(RESORTS.map((r) => [r.id, null]));
	const inRange = RESORTS.filter((r) => kmBetween(from, r.dest) <= MATRIX_KM);
	if (!inRange.length) return resorts;
	try {
		const j = await valhalla<{
			sources_to_targets?: { time: number | null; distance: number | null }[][];
		}>('/sources_to_targets', { sources: [from], targets: inRange.map((r) => r.dest) });
		inRange.forEach((r, i) => {
			const c = j.sources_to_targets?.[0]?.[i];
			if (c && typeof c.time === 'number' && typeof c.distance === 'number')
				resorts[r.id] = { minutes: Math.round(c.time / 60), miles: Math.round(c.distance) };
		});
	} catch {
		/* all null */
	}
	return resorts;
}

/** Everything the matrix can't answer, routed one at a time. */
async function farEta(from: Pt): Promise<EtaResult['resorts']> {
	const resorts = await matrixEta(from);
	for (const r of RESORTS) {
		// Other areas (Tahoe from Utah, ~830 km) aren't routed: no one is driving there today.
		if (resorts[r.id] || kmBetween(from, r.dest) > FAR_KM) continue;
		await sleep(GAP_MS);
		const t = await routeTime(from, [], r.dest);
		resorts[r.id] = t && { minutes: t.minutes, miles: t.miles };
	}
	return resorts;
}
