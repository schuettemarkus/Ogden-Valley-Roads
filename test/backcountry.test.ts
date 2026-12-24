import { describe, expect, it } from 'vitest';
import { densityWord, issueOf, overnight, windSentence } from '../src/lib/backcountry';
import type { AvalancheZone, SnowStation } from '../src/lib/shared/types';

const zone = (validFrom: number | null, level = 2): AvalancheZone => ({
	name: 'Salt Lake',
	danger: 'moderate',
	level,
	color: '#FFF200',
	travelAdvice: '',
	validFrom,
	validUntil: validFrom && validFrom + 86_400_000,
	link: '',
	warning: null
});
const st = (over: Partial<SnowStation>): SnowStation => ({
	triplet: 'x',
	name: 'X',
	elevationFt: 8000,
	lat: 0,
	lon: 0,
	depthIn: 40,
	tempF: 20,
	readingAt: 1,
	depthChange24h: 0,
	depthChange7d: 0,
	sweIn: 10,
	...over
});

describe('morning report', () => {
	const issued = Date.UTC(2026, 11, 24, 12, 56); // 5:56 AM MST Dec 24
	it("knows whether the rating is today's", () => {
		expect(issueOf(zone(issued), Date.UTC(2026, 11, 24, 16)).state).toBe('today');
		// 5 AM MST on Dec 25, before UAC posts: still Dec 24's rating.
		expect(issueOf(zone(issued), Date.UTC(2026, 11, 25, 12)).state).toBe('earlier');
		expect(issueOf(zone(null), issued).state).toBe('none');
		expect(issueOf(zone(issued, -1), issued).state).toBe('none');
	});
	it('summarises the night from station readings only', () => {
		const a = st({
			triplet: 'a',
			name: 'Low',
			elevationFt: 7000,
			tempF: 25,
			overnight: { depthChange24hIn: 6, lowF: 12, lowAt: 5, temp24hAgoF: 30, sweChange24hIn: 0.6 }
		});
		const b = st({
			triplet: 'b',
			name: 'High',
			elevationFt: 9500,
			tempF: 18,
			overnight: { depthChange24hIn: 2, lowF: 9, lowAt: 6, temp24hAgoF: 12, sweChange24hIn: 0.1 }
		});
		const o = overnight([a, b, st({ triplet: 'c' })], ['a', 'b']);
		expect(o.newSnow).toMatchObject({ inches: 6, station: { name: 'Low' } });
		expect(o.low).toMatchObject({ f: 9, station: { name: 'High' } });
		expect(o.upper).toMatchObject({ f: 18, change: 6, station: { name: 'High' } });
		expect(o.water).toEqual({ inches: 0.6, densityPct: 10 });
		expect(o.stations).toHaveLength(2);
		// Settling isn't new snow.
		const settled = st({
			triplet: 'a',
			overnight: { depthChange24hIn: -2, lowF: 1, lowAt: 1, temp24hAgoF: null, sweChange24hIn: 0 }
		});
		expect(overnight([settled], ['a']).newSnow).toBeNull();
		expect(overnight([settled], ['a']).water).toBeNull();
	});
	it('words density and quotes only the wind', () => {
		expect(densityWord(5)).toMatch(/blower/);
		expect(densityWord(10)).toBe('light');
		expect(densityWord(25)).toMatch(/heavy/);
		expect(
			windSentence('Mostly sunny. High near 21. Wind chill values as low as -4. West wind 8 to 12 mph.')
		).toBe('West wind 8 to 12 mph.');
		expect(windSentence('Sunny. High near 30.')).toBeNull();
	});
});
