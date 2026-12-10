// Route geometry helpers (pure): decode Valhalla shapes and tell which
// configured approach a route actually drives.
import { VIA } from '../../src/lib/resorts';

type Pt = { lat: number; lon: number };

/** Valhalla's encoded polyline (precision 6) → points. */
export function decodeShape(str: string): Pt[] {
	const pts: Pt[] = [];
	let i = 0,
		lat = 0,
		lon = 0;
	const next = () => {
		let res = 0,
			shift = 0,
			b: number;
		do {
			b = str.charCodeAt(i++) - 63;
			res |= (b & 0x1f) << shift;
			shift += 5;
		} while (b >= 0x20);
		return res & 1 ? ~(res >> 1) : res >> 1;
	};
	while (i < str.length) {
		lat += next();
		lon += next();
		pts.push({ lat: lat / 1e6, lon: lon / 1e6 });
	}
	return pts;
}

/** Shortest distance in metres from p to the polyline. */
export function metresToLine(p: Pt, line: Pt[]): number {
	const k = Math.cos((p.lat * Math.PI) / 180) * 111_320;
	const xy = (q: Pt) => [(q.lon - p.lon) * k, (q.lat - p.lat) * 110_540];
	let best = Infinity;
	for (let j = 0; j < line.length; j++) {
		const [ax, ay] = xy(line[j]);
		if (j === line.length - 1) {
			best = Math.min(best, Math.hypot(ax, ay));
			break;
		}
		const [bx, by] = xy(line[j + 1]);
		const dx = bx - ax,
			dy = by - ay;
		const len = dx * dx + dy * dy;
		const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
		best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
	}
	return best;
}

/** A route "uses" a via point when it passes within this distance of it. */
const VIA_M = 250;

/**
 * Which configured approach a route actually takes: the one whose via points it
 * all passes (most via points first), or `fallback` (the in-valley route) if none.
 */
export function matchApproach(
	shape: Pt[],
	via: Record<string, (keyof typeof VIA)[]>,
	fallback: string
): string {
	const fits = Object.entries(via)
		.filter(([, v]) => v.length && v.every((k) => metresToLine(VIA[k], shape) <= VIA_M))
		.sort((a, b) => b[1].length - a[1].length);
	return fits[0]?.[0] ?? fallback;
}
