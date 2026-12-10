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
	it('adds the NRCS median, median peak, last year and daily depth', () => {
		const d = rec('snotel-daily');
		const now = Date.parse(d.capturedAt);
		const out = normalizeSnotel(d.data, rec('snotel-hourly').data, now, rec('snotel-lastyear').data);
		const bl = out.find((s) => s.triplet === '332:UT:SNTL')!;
		expect(typeof bl.sweMedianIn).toBe('number');
		expect(bl.medianPeak?.date).toMatch(/^\d{2}-\d{2}$/);
		expect(bl.lastYear?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(+bl.lastYear!.date.slice(0, 4)).toBe(+bl.depthDaily!.at(-1)!.date.slice(0, 4) - 1);
		expect(bl.depthDaily!.length).toBeGreaterThan(5);
		// Last year's request failing must not break the rest.
		expect(normalizeSnotel(d.data, rec('snotel-hourly').data, now, null)[0].lastYear).toBeNull();
	});
	it('rejects malformed payloads', () => {
		expect(() => normalizeSnotel({}, [], 0)).toThrow();
	});
});

describe('snowpack helpers', () => {
	it('computes % of median and the statewide summary from real fields only', async () => {
		const { pctOfMedian, summary, regionOf, resortsNear, monthDay } = await import('../src/lib/snowpack');
		const base = {
			triplet: '766:UT:SNTL',
			name: 'Snowbird',
			elevationFt: 9170,
			lat: 0,
			lon: 0,
			tempF: null,
			readingAt: null,
			depthChange24h: null,
			depthChange7d: null
		};
		const a = {
			...base,
			depthIn: 30,
			sweIn: 8,
			sweMedianIn: 4,
			lastYear: { date: '2025-12-09', depthIn: 20, sweIn: 4 }
		};
		const b = {
			...base,
			triplet: '1154:UT:SNTL',
			depthIn: 10,
			sweIn: 2,
			sweMedianIn: null,
			lastYear: { date: '2025-12-09', depthIn: 14, sweIn: 3 }
		};
		expect(pctOfMedian(a)).toBe(200);
		expect(pctOfMedian(b)).toBeNull();
		const s = summary([a, b]);
		expect(s).toMatchObject({
			pctMedian: 200,
			withMedian: 1,
			deeperThanLastYear: 1,
			comparedLastYear: 2,
			avgDiffLastYear: 3
		});
		expect(regionOf('766:UT:SNTL')).toBe('Salt Lake');
		expect(regionOf('1154:UT:SNTL')).toBe('Southern Utah');
		expect(resortsNear('366:UT:SNTL')).toEqual(['Brighton', 'Solitude']);
		expect(monthDay('04-07')).toBe('Apr 7');
	});
});

describe('resort snowpack rows', () => {
	it('gives one row per ski area with a station, in our regions', async () => {
		const { resortSnow } = await import('../src/lib/snowpack');
		const st = (triplet: string) => ({
			triplet,
			name: 'x',
			elevationFt: 1,
			lat: 0,
			lon: 0,
			depthIn: 10,
			tempF: null,
			readingAt: null,
			depthChange24h: null,
			depthChange7d: null,
			sweIn: null
		});
		const rows = resortSnow([st('366:UT:SNTL'), st('1154:UT:SNTL')]);
		expect(rows.map((r) => [r.resortId, r.region])).toEqual([
			['brighton', 'Salt Lake'],
			['solitude', 'Salt Lake'],
			['brian-head', 'Southern Utah']
		]);
	});
});
