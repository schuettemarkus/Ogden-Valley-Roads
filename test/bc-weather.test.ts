import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	BC_WX_POINTS,
	ecWarnings,
	latestCitypageFile,
	normalizeBCForecast,
	wmoText
} from '../worker/src/bcweather';

const rec = (f: string) => readFileSync(`test/recorded/bc-weather/${f}`, 'utf8');
// Recorded 2026-12-30 ~07:43 UTC = 00:43 local (BC is on UTC−7 year-round from 2026).
const NOW = Date.parse('2026-12-30T07:45:00Z');

describe('BC point forecasts (Open-Meteo)', () => {
	const out = normalizeBCForecast(JSON.parse(rec('open-meteo.json')), NOW);

	it('covers every North Shore ski area', () => {
		expect(Object.keys(out).sort()).toEqual(BC_WX_POINTS.map((p) => p.key).sort());
	});

	it('builds NWS-style day/night periods in local time, starting with the one in progress', () => {
		const p = out.cypress.forecast!.periods;
		expect(p.length).toBeGreaterThanOrEqual(12);
		expect(p[0]).toMatchObject({
			name: 'Overnight',
			isDaytime: false,
			startTime: '2026-12-30T00:00:00-07:00'
		});
		expect(p[1]).toMatchObject({ name: 'Today', isDaytime: true, startTime: '2026-12-30T06:00:00-07:00' });
		expect(p[2].name).toBe('Tonight');
		expect(p[3].name).toBe('Thursday');
		// Alternates day / night, temperatures in °F (stored units), wind in km/h text.
		for (let i = 1; i < p.length; i++) expect(p[i].isDaytime).toBe(!p[i - 1].isDaytime);
		expect(p.every((x) => x.temperatureUnit === 'F' && typeof x.temperature === 'number')).toBe(true);
		expect(p[0].windSpeed).toMatch(/km\/h|Light wind/);
		expect(p[0].shortForecast).toMatch(/snow/i);
	});

	it('sums the 7-day model snowfall from today', () => {
		const s = out.seymour.snow7d!;
		expect(s.days).toHaveLength(7);
		expect(s.days[0].date).toBe('2026-12-30');
		expect(s.inches).toBeCloseTo(
			s.days.reduce((a, d) => a + d.inches, 0),
			1
		);
		expect(s.updated).toBeNull(); // a model run has no "issued" time
	});

	it('rejects a payload in the wrong units', () => {
		const raw = JSON.parse(rec('open-meteo.json'));
		raw[0].hourly_units.temperature_2m = '°C';
		expect(() => normalizeBCForecast(raw, NOW)).toThrow(/units/);
	});

	it('words weather codes so the icons pick them up', () => {
		expect(wmoText(0, true)).toBe('Sunny');
		expect(wmoText(0, false)).toBe('Clear');
		expect(wmoText(73, true)).toBe('Snow');
		expect(wmoText(81, true)).toBe('Rain showers');
	});
});

describe('Environment Canada warnings (city page)', () => {
	it('finds the newest West Vancouver file in an hour listing', () => {
		expect(latestCitypageFile(rec('listing.html'))).toBe(
			'20261230T071541.681Z_MSC_CitypageWeather_s0000865_en.xml'
		);
		expect(latestCitypageFile('<html></html>')).toBeNull();
	});

	it('reads the active warnings for the North Shore region', () => {
		const { region, alerts } = ecWarnings(rec('west-vancouver.xml'));
		expect(region).toMatch(/North Shore/);
		expect(alerts).toHaveLength(1);
		expect(alerts[0]).toMatchObject({
			event: 'Coastal flooding warning',
			severity: 'Moderate',
			onset: '2026-12-29T21:15:55Z',
			ends: '2026-12-30T13:15:55Z'
		});
		expect(alerts[0].description).toMatch(/weather\.gc\.ca/);
	});

	it('returns no alerts when the warnings block is empty, and rejects other files', () => {
		const xml = rec('west-vancouver.xml').replace(/<warnings[\s\S]*?<\/warnings>/, '<warnings/>');
		expect(ecWarnings(xml).alerts).toEqual([]);
		expect(() => ecWarnings('<html>nope</html>')).toThrow();
	});
});
