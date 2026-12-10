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

export interface RouteResult {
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

export interface EtaResult {
	from: { lat: number; lon: number };
	/** Typical no-traffic minutes / miles to each resort (direct route), null if unroutable. */
	resorts: Record<string, { minutes: number; miles: number } | null>;
	source: typeof SOURCE;
	computedAt: number;
}

/**
 * GET /api/eta?from=lat,lon — drive time to every resort, cached 6 h.
 * One Valhalla matrix call for resorts within ~100 km (the public server caps
 * matrix paths at 150 km), then single routes for the far ones.
 */
export async function handleEta(req: Request, ctx: ExecutionContext): Promise<Response> {
	const url = new URL(req.url);
	const m = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(url.searchParams.get('from') ?? '');
	if (!m) return bad('from=lat,lon required');
	const from = { lat: roundCoord(+m[1]), lon: roundCoord(+m[2]) };
	if (from.lat < 36.9 || from.lat > 42.1 || from.lon < -114.1 || from.lon > -109.0)
		return bad('origin outside Utah');

	const cacheKey = new Request(`https://cache.ovroads/eta3/${from.lat},${from.lon}`);
	const hit = await caches.default.match(cacheKey);
	if (hit) return hit;

	const near = RESORTS.filter((r) => kmBetween(from, r.dest) <= 100);
	const far = RESORTS.filter((r) => kmBetween(from, r.dest) > 100);
	const resorts: EtaResult['resorts'] = {};
	let ok = 0;
	if (near.length) {
		try {
			const j = await valhalla<{
				sources_to_targets?: { time: number | null; distance: number | null }[][];
			}>('/sources_to_targets', { sources: [from], targets: near.map((r) => r.dest) });
			near.forEach((r, i) => {
				const c = j.sources_to_targets?.[0]?.[i];
				resorts[r.id] =
					c && typeof c.time === 'number' && typeof c.distance === 'number'
						? { minutes: Math.round(c.time / 60), miles: Math.round(c.distance) }
						: null;
				if (resorts[r.id]) ok++;
			});
		} catch {
			near.forEach((r) => (resorts[r.id] = null));
		}
	}
	// The matrix can't reach some resort lots behind destination-only roads; route those singly.
	const retry = [...near.filter((r) => !resorts[r.id]), ...far];
	for (const r of retry) {
		await sleep(GAP_MS);
		const t = await routeTime(from, [], r.dest);
		resorts[r.id] = t && { minutes: t.minutes, miles: t.miles };
		if (resorts[r.id]) ok++;
	}
	if (ok === 0) {
		return new Response(JSON.stringify({ error: 'routing unavailable' }), {
			status: 502,
			headers: { 'Content-Type': 'application/json' }
		});
	}
	const resp = new Response(
		JSON.stringify({ from, resorts, source: SOURCE, computedAt: Date.now() } satisfies EtaResult),
		{
			headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}` }
		}
	);
	ctx.waitUntil(caches.default.put(cacheKey, resp.clone()));
	return resp;
}
