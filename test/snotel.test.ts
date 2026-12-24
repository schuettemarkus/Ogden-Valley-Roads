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
		const pm = out.find((s) => s.triplet === '1300:UT:SNTL')!;
		expect(pm.name).toBe('Powder Mountain');
		expect(pm.depthIn).toBeGreaterThan(0);
		expect(pm.readingAt).not.toBeNull();
		expect(pm.readingAt!).toBeLessThanOrEqual(now + 5 * 60_000);
		expect(typeof pm.depthChange24h).toBe('number');
	});
	it('rejects malformed payloads', () => {
		expect(() => normalizeSnotel({}, [], 0)).toThrow();
	});
});

describe('SNOTEL overnight', () => {
	it('derives 24 h hourly depth change, 12 h low and SWE change from real readings', () => {
		const d = rec('snotel-daily');
		const now = Date.parse(d.capturedAt);
		const pm = normalizeSnotel(d.data, rec('snotel-hourly').data, now).find(
			(s) => s.triplet === '1300:UT:SNTL'
		)!;
		const o = pm.overnight!;
		expect(o).toBeDefined();
		expect(o.lowF === null || typeof o.lowF === 'number').toBe(true);
		if (o.lowF !== null && pm.tempF !== null) expect(o.lowF).toBeLessThanOrEqual(pm.tempF);
		expect(o.depthChange24hIn === null || Math.abs(o.depthChange24hIn) < 60).toBe(true);
	});
});
