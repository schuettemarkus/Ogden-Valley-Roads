import { describe, expect, it } from 'vitest';
import { snowfall7d } from '../worker/src/nws';
import { rec } from './recorded';

describe('NWS 7-day snowfall', () => {
	it('sums the recorded gridpoint forecast in inches', () => {
		const r = rec('nws-grid-powder-mountain');
		const out = snowfall7d(r.data, Date.parse(r.capturedAt));
		expect(out.inches).toBeCloseTo(2.9, 1); // 73.66 mm forecast through Dec 14
		expect(out.updated).toBe(Date.parse('2026-12-07T19:51:27+00:00'));
	});
	it('rejects payloads without snowfall', () => {
		expect(() => snowfall7d({ properties: {} }, 0)).toThrow();
	});
});
