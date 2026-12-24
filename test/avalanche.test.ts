import { describe, expect, it } from 'vitest';
import { nacTime, normalizeAvalanche } from '../worker/src/avalanche';
import { rec } from './recorded';

describe('avalanche', () => {
	it('reads the recorded UAC zones', () => {
		const z = normalizeAvalanche(rec('nac-map-layer').data);
		const ogden = z.find((x) => x.name === 'Ogden')!;
		expect(ogden).toMatchObject({
			danger: 'moderate',
			level: 2,
			link: 'https://utahavalanchecenter.org/forecast/ogden'
		});
		expect(ogden.validUntil).toBe(Date.UTC(2026, 11, 8, 14, 18)); // 7:18 AM MST (feed times are UTC)
	});
	it('reads offset-less feed times as UTC, honours explicit offsets, rejects junk', () => {
		expect(nacTime('2026-12-24T12:56:00')).toBe(Date.UTC(2026, 11, 24, 12, 56));
		expect(nacTime('2026-12-24T12:56:00+00:00')).toBe(Date.UTC(2026, 11, 24, 12, 56));
		expect(nacTime('2026-12-24T05:56:00-07:00')).toBe(Date.UTC(2026, 11, 24, 12, 56));
		expect(nacTime(null)).toBeNull();
	});
});
