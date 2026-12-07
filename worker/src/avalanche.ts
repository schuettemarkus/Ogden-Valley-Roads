// Avalanche danger from the National Avalanche Center's public map layer
// (api.avalanche.org, no key). Ratings are the Utah Avalanche Center's own.
import type { AvalancheZone } from '../../src/lib/shared/types';

export const NAC_MAP_LAYER = 'https://api.avalanche.org/v2/public/products/map-layer';
type Raw = Record<string, any>;

/** Feed times are local to the zone ("2026-12-07T14:18:00", America/Denver). */
export function nacTime(s: unknown): number | null {
	if (typeof s !== 'string') return null;
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s);
	if (!m) return null;
	const [y, mo, d, h, mi] = m.slice(1).map(Number);
	// Mountain Time: MDT (UTC−6) from the 2nd Sunday of March to the 1st Sunday of November, else MST (UTC−7).
	const nthSunday = (month: number, n: number) => {
		const first = new Date(Date.UTC(y, month, 1)).getUTCDay();
		return 1 + ((7 - first) % 7) + 7 * (n - 1);
	};
	const dstStart = Date.UTC(y, 2, nthSunday(2, 2), 2);
	const dstEnd = Date.UTC(y, 10, nthSunday(10, 1), 2);
	const naive = Date.UTC(y, mo - 1, d, h, mi);
	const offset = naive >= dstStart && naive < dstEnd ? 6 : 7;
	return naive + offset * 3_600_000;
}

export function normalizeAvalanche(raw: unknown): AvalancheZone[] {
	const features = (raw as Raw)?.features;
	if (!Array.isArray(features)) throw new Error('avalanche.org: no features');
	return features
		.map((f: Raw) => f.properties ?? {})
		.filter((p: Raw) => p.center_id === 'UAC' && typeof p.name === 'string')
		.map((p: Raw) => ({
			name: p.name,
			danger: String(p.danger ?? 'no rating'),
			level: typeof p.danger_level === 'number' ? p.danger_level : -1,
			color: typeof p.color === 'string' ? p.color : null,
			travelAdvice: String(p.travel_advice ?? ''),
			validFrom: nacTime(p.start_date),
			validUntil: nacTime(p.end_date),
			link: String(p.link ?? 'https://utahavalanchecenter.org'),
			warning: p.warning?.product ? String(p.warning.product) : null
		}));
}
