import { describe, expect, it } from 'vitest';
import { awdbTime, normalizeSnotel } from '../worker/src/snotel';
import { rec } from './recorded';

describe('SNOTEL', () => {
	it('parses AWDB local standard time', () => {
		expect(awdbTime('2026-12-07 10:00')).toBe(Date.UTC(2026, 11, 7, 17, 0));
		expect(awdbTime('2026-12-06')).toBe(Date.UTC(2026, 11, 6, 7, 0));
		expect(awdbTime('nope')).toBeNull();
	});
	it('normalizes the recorded responses', () => {
		const d = rec('snotel-daily');
		const now = Date.parse(d.capturedAt);
		const out = normalizeSnotel(d.data, rec('snotel-hourly').data, now);
		expect(out.map((s) => s.name)).toEqual([
			'Powder Mountain',
			'Ben Lomond Peak',
			'Little Bear',
			'Monte Cristo',
			'Horse Ridge'
		]);
		const pm = out[0];
		expect(pm.depthIn).toBeGreaterThan(0);
		expect(pm.readingAt).not.toBeNull();
		expect(pm.readingAt!).toBeLessThanOrEqual(now + 5 * 60_000);
		expect(typeof pm.depthChange24h).toBe('number');
	});
	it('rejects malformed payloads', () => {
		expect(() => normalizeSnotel({}, [], 0)).toThrow();
	});
});
