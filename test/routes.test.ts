import { describe, expect, it } from 'vitest';
import { routeHint, snowSentence } from '../src/lib/shared/routes';
import type { CorridorStatus, Status } from '../src/lib/shared/types';
import { recordedSnapshot, rec } from './recorded';

const cs = (m: Record<string, Status>): CorridorStatus[] =>
	Object.entries(m).map(([id, status]) => ({
		id,
		status,
		reason: '',
		condition: null,
		eventIds: [],
		noticeIds: [],
		delayNote: null,
		sources: [],
		lastUpdated: 1
	}));

describe('routeHint', () => {
	it('picks the approach whose worst leg is best', () => {
		const h = routeHint(
			'snowbasin',
			cs({
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				snowbasin: 'CAUTION',
				'ogden-canyon': 'DELAYS',
				'north-ogden-divide': 'UNKNOWN'
			})
		);
		expect(h.best.map((b) => b.approach.id)).toEqual(['trappers']);
		expect(h.text).toBe('Weber Canyon + Trappers Loop: worst reported condition on the way is caution.');
	});
	it('never recommends a route with an unreported or closed leg', () => {
		const h = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'CLOSED',
				'north-ogden-divide': 'UNKNOWN',
				'weber-canyon': 'UNKNOWN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		expect(h.best).toEqual([]);
		expect(h.text).toMatch(/No approach/);
	});
	it('lists ties', () => {
		const h = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'OPEN',
				'north-ogden-divide': 'UNKNOWN',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		expect(h.text).toBe(
			'Ogden Canyon or Weber Canyon + Trappers Loop: every road on the way is reported open.'
		);
	});
	it('recorded 2026-12-07 data', () => {
		const s = recordedSnapshot();
		expect(routeHint('snowbasin', s.corridors).best.map((b) => b.approach.id)).toEqual(['trappers']);
		expect(routeHint('powder-mountain', s.corridors).best.map((b) => b.approach.id)).toEqual(['trappers']);
	});
});

describe('snowSentence', () => {
	it('quotes NWS wording verbatim or returns null', () => {
		expect(
			snowSentence('Snow likely. Low around 20. New snow accumulation of 1 to 3 inches possible. Breezy.')
		).toBe('New snow accumulation of 1 to 3 inches possible.');
		const p = rec('nws-forecast-huntsville').data.properties.periods[0];
		expect(snowSentence(p.detailedForecast)).toBe(null); // sunny on capture day
	});
});

describe('nordic valley', () => {
	it('never recommends the Divide while it has no UDOT report', () => {
		const s = recordedSnapshot();
		const h = routeHint('nordic-valley', s.corridors);
		expect(h.best.map((b) => b.approach.id)).toEqual(['trappers']);
		expect(h.results.find((r) => r.approach.id === 'divide')?.worst).toBe('UNKNOWN');
	});
});

describe('pickTrip', () => {
	it('status decides; time only breaks ties', async () => {
		const { pickTrip } = await import('../src/lib/shared/routes');
		const h = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'OPEN',
				'north-ogden-divide': 'UNKNOWN',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		const times = {
			'ogden-canyon': { minutes: 30, miles: 20 },
			trappers: { minutes: 50, miles: 40 },
			divide: { minutes: 10, miles: 8 }
		};
		expect(pickTrip(h, times)?.approach.id).toBe('ogden-canyon'); // divide is faster but unreported
		const slow = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'DELAYS',
				'north-ogden-divide': 'UNKNOWN',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		expect(pickTrip(slow, times)?.approach.id).toBe('trappers'); // slower, but open beats delays
	});
});

describe('in-valley origins', () => {
	it('uses only the roads actually driven, and unreported roads stay unreported', async () => {
		const { inValley } = await import('../src/lib/shared/routes');
		const s = recordedSnapshot();
		expect(inValley({ lat: 41.3016, lon: -111.8233 })).toBe(true); // Eden
		expect(inValley({ lat: 41.223, lon: -111.9738 })).toBe(false); // Ogden
		const sb = routeHint('snowbasin', s.corridors, { inValley: true });
		expect(sb.results.map((r) => r.approach.legs)).toEqual([['trappers-loop', 'snowbasin']]);
		expect(routeHint('nordic-valley', s.corridors, { inValley: true }).results[0].worst).toBe('UNKNOWN');
	});
});
