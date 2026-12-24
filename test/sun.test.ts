import { describe, expect, it } from 'vitest';
import { daylight } from '../src/lib/sun';

const mst = (t: number | null) =>
	t === null ? null : new Date(t - 7 * 3_600_000).toISOString().slice(0, 16);

describe('daylight', () => {
	// Reference: NOAA solar calculator, Salt Lake City, 2026-12-21 — sunrise 7:48, sunset 17:03 MST.
	it('matches NOAA for Salt Lake City at the winter solstice', () => {
		const d = daylight(Date.UTC(2026, 11, 21, 18), 40.7608, -111.891);
		expect(mst(d.sunrise)).toBe('2026-12-21T07:48');
		expect(mst(d.sunset)).toBe('2026-12-21T17:03');
		expect(mst(d.firstLight)! < mst(d.sunrise)!).toBe(true);
		expect(d.minutes).toBeGreaterThan(550);
		expect(d.minutes).toBeLessThan(560);
	});
	it('stays on the local calendar day late in the evening', () => {
		// 11 PM MST on Dec 21 is already Dec 22 in UTC.
		const d = daylight(Date.UTC(2026, 11, 22, 6), 40.7608, -111.891);
		expect(mst(d.sunrise)!.slice(0, 10)).toBe('2026-12-21');
	});
});
