import { describe, expect, it } from 'vitest';
import { matchCorridor, normalizeRoadway } from '../src/lib/shared/roadway';
import { normalizeEvents, normalizeSigns } from '../worker/src/normalize';
import { CAPTURED_AT, rec } from './recorded';

describe('normalizeRoadway', () => {
	it.each([
		['SR 39', 'SR-39'],
		['SR-39', 'SR-39'],
		['SR39', 'SR-39'],
		['sr-39 Ogden to Jct. SR-167 Trappers Loop', 'SR-39'],
		['I 84', 'I-84'],
		['I-84', 'I-84'],
		['US 89', 'US-89'],
		['SR-039', 'SR-39']
	])('%s → %s', (raw, want) => expect(normalizeRoadway(raw)).toBe(want));
	it.each(['Unknown', '', null, undefined, 'North Ogden Canyon Rd', 'Trappers Loop'])('%s → null', (raw) =>
		expect(normalizeRoadway(raw as any)).toBeNull()
	);
});

describe('valley filter', () => {
	it('keeps only valley corridor events from the recorded statewide feed', () => {
		const ev = normalizeEvents(rec('event').data, CAPTURED_AT);
		const byId = Object.fromEntries(ev.map((e) => [e.id, e.corridorId]));
		expect(byId[39014]).toBe('ogden-canyon'); // SR 39 Upper Ogden Canyon pipeline work
		expect(byId[39113]).toBe('weber-canyon');
		expect(byId[39247]).toBe('weber-canyon');
		expect(byId[40056]).toBeUndefined(); // SR 203 crash in South Ogden — not a corridor
		expect(ev.every((e) => e.corridorId)).toBe(true);
	});
	it('separates SR-39 in Ogden city (12th Street) from Ogden Canyon by geometry', () => {
		// Hand-written edge case: SR 39 at 12th St & Washington Blvd, Ogden.
		expect(matchCorridor(['SR 39'], [[41.2378, -111.9705]])).toBeNull();
		expect(matchCorridor(['SR 39'], [[41.2544, -111.8599]])?.id).toBe('ogden-canyon');
		expect(matchCorridor(['SR 39'], [[41.41, -111.58]])?.id).toBe('monte-cristo');
	});
	it('requires the roadway to match, not just the location', () => {
		expect(matchCorridor(['SR 203'], [[41.2544, -111.8599]])).toBeNull();
	});
	it('matches the county-road North Ogden Divide by name + box', () => {
		expect(matchCorridor(['North Ogden Canyon Rd'], [[41.3207, -111.8993]])?.id).toBe('north-ogden-divide');
	});
	it('keeps the canyon-mouth approach sign for Ogden Canyon', () => {
		const signs = normalizeSigns(rec('messagesigns').data, CAPTURED_AT);
		const mouth = signs.find((s) => s.id === 'ADX--71668');
		expect(mouth?.corridorId).toBe('ogden-canyon');
		// US-89 signs in Ogden belong to no road we cover; Cache Valley ones belong to Sardine / Logan Canyon.
		const us89 = signs.filter((s) => s.name.startsWith('US-89'));
		expect(us89.every((s) => ['sardine-canyon', 'logan-canyon'].includes(s.corridorId))).toBe(true);
	});
});
