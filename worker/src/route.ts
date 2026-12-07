// GET /api/route?from=lat,lon&to=<resortId>
// Typical no-traffic drive time per approach, from OSRM (OpenStreetMap data).
// The origin arrives pre-rounded (~1 km); we re-round, never log it, and cache
// results for 6 h so the public OSRM server sees little traffic.

import { RESORTS, RESORT_BY_ID, VIA, roundCoord } from '../../src/lib/resorts';
import type { ResortId } from '../../src/lib/shared/routes';
import { USER_AGENT } from './poll';

export interface RouteResult {
	resort: ResortId;
	from: { lat: number; lon: number };
	approaches: Record<string, { minutes: number; miles: number } | null>;
	source: 'OSRM (OpenStreetMap)';
	computedAt: number;
}

const OSRM = 'https://router.project-osrm.org/route/v1/driving/';
const TTL = 6 * 3600;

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

	const cacheKey = new Request(`https://cache.ovroads/route/${to}/${from.lat},${from.lon}`);
	const cache = caches.default;
	const hit = await cache.match(cacheKey);
	if (hit) return hit;

	const resort = RESORT_BY_ID[to];
	const approaches: RouteResult['approaches'] = {};
	let first = true;
	for (const [id, vias] of Object.entries(resort.via)) {
		if (!first) await new Promise((r) => setTimeout(r, 1100)); // OSRM demo policy: ≤ 1 req/s
		first = false;
		const pts = [from, ...vias.map((v) => VIA[v]), resort.dest].map((p) => `${p.lon},${p.lat}`).join(';');
		try {
			const res = await fetch(`${OSRM}${pts}?overview=false&alternatives=false&steps=false`, {
				headers: { 'User-Agent': USER_AGENT },
				signal: AbortSignal.timeout(8000)
			});
			const j = (await res.json()) as { code?: string; routes?: { duration: number; distance: number }[] };
			const r = j.code === 'Ok' ? j.routes?.[0] : undefined;
			approaches[id] = r
				? { minutes: Math.round(r.duration / 60), miles: Math.round(r.distance / 1609.34) }
				: null;
		} catch {
			approaches[id] = null;
		}
	}
	const body: RouteResult = {
		resort: to,
		from,
		approaches,
		source: 'OSRM (OpenStreetMap)',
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
	source: 'OSRM (OpenStreetMap)';
	computedAt: number;
}

/** GET /api/eta?from=lat,lon — one OSRM table call to every resort, cached 6 h. */
export async function handleEta(req: Request, ctx: ExecutionContext): Promise<Response> {
	const url = new URL(req.url);
	const m = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(url.searchParams.get('from') ?? '');
	if (!m) return bad('from=lat,lon required');
	const from = { lat: roundCoord(+m[1]), lon: roundCoord(+m[2]) };
	if (from.lat < 36.9 || from.lat > 42.1 || from.lon < -114.1 || from.lon > -109.0)
		return bad('origin outside Utah');

	const cacheKey = new Request(`https://cache.ovroads/eta/${from.lat},${from.lon}`);
	const hit = await caches.default.match(cacheKey);
	if (hit) return hit;

	const pts = [from, ...RESORTS.map((r) => r.dest)].map((p) => `${p.lon},${p.lat}`).join(';');
	const resorts: EtaResult['resorts'] = {};
	try {
		const res = await fetch(
			`https://router.project-osrm.org/table/v1/driving/${pts}?sources=0&annotations=duration,distance`,
			{ headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(8000) }
		);
		const j = (await res.json()) as {
			code?: string;
			durations?: (number | null)[][];
			distances?: (number | null)[][];
		};
		if (j.code !== 'Ok' || !j.durations) throw new Error('osrm');
		RESORTS.forEach((r, i) => {
			const d = j.durations![0][i + 1];
			const dist = j.distances?.[0]?.[i + 1];
			resorts[r.id] =
				typeof d === 'number' && typeof dist === 'number'
					? { minutes: Math.round(d / 60), miles: Math.round(dist / 1609.34) }
					: null;
		});
	} catch {
		return new Response(JSON.stringify({ error: 'routing unavailable' }), {
			status: 502,
			headers: { 'Content-Type': 'application/json' }
		});
	}
	const resp = new Response(
		JSON.stringify({
			from,
			resorts,
			source: 'OSRM (OpenStreetMap)',
			computedAt: Date.now()
		} satisfies EtaResult),
		{
			headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}` }
		}
	);
	ctx.waitUntil(caches.default.put(cacheKey, resp.clone()));
	return resp;
}
