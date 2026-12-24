import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeSeason, seasonStart } from '../worker/src/season';

const rec = JSON.parse(readFileSync('test/recorded/season.json', 'utf8'));
const now = Date.parse(rec.capturedAt);

describe('season snow depth', () => {
	it('starts the season on Oct 1', () => {
		expect(new Date(seasonStart(Date.UTC(2026, 11, 24))).toISOString().slice(0, 10)).toBe('2026-10-01');
		expect(new Date(seasonStart(Date.UTC(2027, 2, 1))).toISOString().slice(0, 10)).toBe('2026-10-01');
		// New Year doesn't start a new season: Jan 1 still compares 2026–27 with 2025–26.
		expect(new Date(seasonStart(Date.UTC(2027, 0, 1, 12))).toISOString().slice(0, 10)).toBe('2026-10-01');
		// The season rolls over on Oct 1 (Mountain time), so day 0 always has data.
		expect(new Date(seasonStart(Date.UTC(2027, 8, 30, 12))).toISOString().slice(0, 10)).toBe('2026-10-01');
		expect(new Date(seasonStart(Date.UTC(2027, 9, 1, 12))).toISOString().slice(0, 10)).toBe('2027-10-01');
		// 11 PM Sep 30 in Utah is already Oct 1 in UTC — still last season.
		expect(new Date(seasonStart(Date.UTC(2027, 9, 1, 5))).toISOString().slice(0, 10)).toBe('2026-10-01');
	});
	it('normalizes the recorded AWDB responses: this season and all of last season', () => {
		const d = normalizeSeason(rec.now, rec.last, now);
		expect(d.seasonStart).toBe('2026-10-01');
		expect(d.lastSeasonStart).toBe('2025-10-01');
		const snowbird = d.stations['766:UT:SNTL'];
		expect(snowbird.name).toBe('Snowbird');
		expect(snowbird.now.length).toBeGreaterThan(60);
		expect(snowbird.last.length).toBeGreaterThan(200);
		for (const [day, v] of [...snowbird.now, ...snowbird.last]) {
			expect(day).toBeGreaterThanOrEqual(0);
			expect(day).toBeLessThan(300);
			expect(v).toBeGreaterThanOrEqual(0);
		}
	});
	it('refuses an empty answer', () => {
		expect(() => normalizeSeason([], [], now)).toThrow();
	});
});
