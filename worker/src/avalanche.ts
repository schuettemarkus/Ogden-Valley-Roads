// Avalanche danger from the National Avalanche Center's public map layer
// (api.avalanche.org, no key). Ratings are each center's own (UAC, Sierra Avalanche Center).
import type { AvalancheZone } from '../../src/lib/shared/types';

export const NAC_MAP_LAYER = 'https://api.avalanche.org/v2/public/products/map-layer';
type Raw = Record<string, any>;

/**
 * Feed times carry no offset but are UTC: on 2026-12-24 the Salt Lake map-layer
 * start_date "2026-12-24T12:56:00" matched the product's published_time
 * "2026-12-24T12:56:00+00:00" (5:56 AM MST). Until then we read them as Mountain
 * time, which showed forecasts as issued 7 hours late.
 */
export function nacTime(s: unknown): number | null {
	if (typeof s !== 'string') return null;
	const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:?\d{2})?/.exec(s);
	if (!m) return null;
	if (m[7]) return Date.parse(s);
	const [y, mo, d, h, mi] = m.slice(1, 6).map(Number);
	return Date.UTC(y, mo - 1, d, h, mi, +(m[6] ?? 0));
}

export function normalizeAvalanche(raw: unknown): AvalancheZone[] {
	const features = (raw as Raw)?.features;
	if (!Array.isArray(features)) throw new Error('avalanche.org: no features');
	return (
		features
			.map((f: Raw) => f.properties ?? {})
			// Utah Avalanche Center and Sierra Avalanche Center (Lake Tahoe).
			.filter((p: Raw) => (p.center_id === 'UAC' || p.center_id === 'SAC') && typeof p.name === 'string')
			.map((p: Raw) => ({
				name: p.name,
				center: String(p.center_id),
				danger: String(p.danger ?? 'no rating'),
				level: typeof p.danger_level === 'number' ? p.danger_level : -1,
				color: typeof p.color === 'string' ? p.color : null,
				travelAdvice: String(p.travel_advice ?? ''),
				validFrom: nacTime(p.start_date),
				validUntil: nacTime(p.end_date),
				link: String(p.link ?? 'https://utahavalanchecenter.org'),
				warning: p.warning?.product ? String(p.warning.product) : null
			}))
	);
}
