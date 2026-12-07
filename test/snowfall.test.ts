import { describe, expect, it } from 'vitest';
import { snowfall7d } from '../worker/src/nws';
import { normalizeOutlook } from '../worker/src/outlook';
import { RESORTS } from '../src/lib/resorts';
import { rec } from './recorded';

describe('NWS 7-day snowfall', () => {
	it('sums the recorded gridpoint forecast in inches', () => {
		const r = rec('nws-grid-powder-mountain');
		const out = snowfall7d(r.data, Date.parse(r.capturedAt));
		expect(out.inches).toBeCloseTo(2.9, 1); // 73.66 mm forecast through Dec 14
		expect(out.updated).toBe(Date.parse('2026-12-07T19:51:27+00:00'));
	});
	it('splits the same total into local days', () => {
		const r = rec('nws-grid-powder-mountain');
		const out = snowfall7d(r.data, Date.parse(r.capturedAt));
		const sum = out.days.reduce((a, d) => a + d.inches, 0);
		expect(Math.abs(sum - out.inches)).toBeLessThan(0.3); // per-day rounding only
		expect(out.days.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date))).toBe(true);
	});
	it('rejects payloads without snowfall', () => {
		expect(() => snowfall7d({ properties: {} }, 0)).toThrow();
	});
});

describe('Open-Meteo outlook', () => {
	it('maps the recorded 16-day response to every ski area', () => {
		const r = rec('open-meteo');
		const out = normalizeOutlook(r.data, 0);
		expect(out.map((o) => o.resort)).toEqual(RESORTS.map((x) => x.id));
		for (const o of out) {
			expect(o.days).toHaveLength(16);
			expect(o.days.every((d) => d.snowIn === null || d.snowIn >= 0)).toBe(true);
		}
	});
	it('rejects a response with the wrong units', () => {
		const r = rec('open-meteo');
		const bad = structuredClone(r.data);
		bad[0].daily_units.snowfall_sum = 'cm';
		expect(() => normalizeOutlook(bad, 0)).toThrow();
	});
});
