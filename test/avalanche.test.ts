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
		expect(ogden.validUntil).toBe(Date.UTC(2026, 11, 8, 21, 18)); // 2:18 PM MST
	});
	it('handles MDT and missing times', () => {
		expect(nacTime('2026-07-04T12:00:00')).toBe(Date.UTC(2026, 6, 4, 18, 0));
		expect(nacTime(null)).toBeNull();
	});
});
