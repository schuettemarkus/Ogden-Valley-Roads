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
	it('picks the approaches whose worst leg is best (unreported counts as passable)', () => {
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
		expect(h.best.map((b) => b.approach.id)).toEqual(['trappers', 'divide']);
		expect(h.text).toBe('Weber Canyon + Trappers Loop: worst reported condition on the way is caution.');
	});
	it('never recommends a closed route', () => {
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
		expect(h.best.map((b) => b.approach.id).sort()).toEqual(['divide', 'trappers']);
		expect(h.results.find((r) => r.approach.id === 'ogden-canyon')?.worst).toBe('CLOSED');
	});
	it('says so when every approach is closed', () => {
		const h = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'CLOSED',
				'north-ogden-divide': 'CLOSED',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'CLOSED'
			})
		);
		expect(h.best).toEqual([]);
		expect(h.text).toMatch(/reported closed/);
	});
	it('prefers fully reported routes on a tie, and never labels unreported roads open', () => {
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
		expect(h.best.map((b) => b.approach.id)).toEqual(['ogden-canyon', 'trappers', 'divide']);
		expect(h.results.find((r) => r.approach.id === 'divide')?.worst).toBe('UNKNOWN');
		expect(h.text).toBe('Ogden Canyon: every road on the way is reported open.');
	});
	it('recorded 2026-12-07 data', () => {
		const s = recordedSnapshot();
		expect(routeHint('snowbasin', s.corridors).best.map((b) => b.approach.id)).toEqual([
			'trappers',
			'divide'
		]);
		expect(routeHint('powder-mountain', s.corridors).best.map((b) => b.approach.id)).toEqual([
			'trappers',
			'divide'
		]);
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
	it('treats the unreported Divide as passable', () => {
		const s = recordedSnapshot();
		const h = routeHint('nordic-valley', s.corridors);
		expect(h.best.map((b) => b.approach.id)).toEqual(['trappers', 'divide']);
		expect(h.results.find((r) => r.approach.id === 'divide')?.worst).toBe('UNKNOWN');
	});
});

describe('pickTrip', () => {
	it('status tier first, then the fastest time; closed routes never', async () => {
		const { pickTrip } = await import('../src/lib/shared/routes');
		const times = {
			'ogden-canyon': { minutes: 30, miles: 20 },
			trappers: { minutes: 50, miles: 40 },
			divide: { minutes: 25, miles: 18 }
		};
		const open = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'OPEN',
				'north-ogden-divide': 'UNKNOWN',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		expect(pickTrip(open, times)?.approach.id).toBe('divide'); // unreported but fastest
		const delays = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'DELAYS',
				'north-ogden-divide': 'OPEN',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		expect(pickTrip(delays, { ...times, divide: { minutes: 60, miles: 30 } })?.approach.id).toBe('trappers'); // open beats a faster road with delays
		const closed = routeHint(
			'powder-mountain',
			cs({
				'ogden-canyon': 'OPEN',
				'north-ogden-divide': 'CLOSED',
				'weber-canyon': 'OPEN',
				'trappers-loop': 'OPEN',
				'powder-mountain': 'OPEN'
			})
		);
		expect(pickTrip(closed, times)?.approach.id).toBe('ogden-canyon'); // divide is fastest but closed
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

describe('fastest route from exactly here', () => {
	it('offers the in-valley route when routing says the fastest drive skips every canyon', async () => {
		const { pickTrip } = await import('../src/lib/shared/routes');
		const s = recordedSnapshot();
		// Just outside the valley-floor box, 5 min from Nordic Valley: no canyon needed.
		const h = routeHint('nordic-valley', s.corridors, { inValley: false, fastest: 'valley' });
		const times = {
			valley: { minutes: 5, miles: 3 },
			divide: { minutes: 17, miles: 11 },
			'ogden-canyon': { minutes: 22, miles: 15 },
			trappers: null
		};
		expect(pickTrip(h, times)?.approach.id).toBe('valley');
	});
	it('keeps canyon approaches when the fastest route uses one', () => {
		const s = recordedSnapshot();
		const h = routeHint('nordic-valley', s.corridors, { fastest: 'divide' });
		expect(h.results.map((r) => r.approach.id)).not.toContain('valley');
	});
});

describe('route geometry', () => {
	it('decodes Valhalla polylines and matches the approach actually driven', async () => {
		const { decodeShape, matchApproach, metresToLine } = await import('../worker/src/shape');
		const { VIA } = await import('../src/lib/resorts');
		// "_p~iF~ps|U_ulLnnqC_mqNvxq`@" is the polyline5 doc example; at precision 6 it's 10x smaller.
		const pts = decodeShape('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
		expect(pts[0].lat).toBeCloseTo(3.85, 2);
		expect(pts[0].lon).toBeCloseTo(-12.02, 2);
		const line = [
			{ lat: 41.3, lon: -111.95 },
			{ lat: VIA.divide.lat, lon: VIA.divide.lon - 0.0005 },
			{ lat: 41.3108, lon: -111.8595 }
		];
		expect(metresToLine(VIA.divide, line)).toBeLessThan(100);
		const via = { valley: [], divide: ['divide'], 'ogden-canyon': ['ogdenCanyon'] } as const;
		expect(matchApproach(line, via as never, 'valley')).toBe('divide');
		expect(
			matchApproach(
				[
					{ lat: 41.3, lon: -111.83 },
					{ lat: 41.3108, lon: -111.8595 }
				],
				via as never,
				'valley'
			)
		).toBe('valley');
	});
});
