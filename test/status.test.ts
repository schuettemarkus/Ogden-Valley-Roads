import { ALL_CORRIDORS as ALL_CORRIDORS_FOR_TEST } from '../src/lib/corridors';
import { describe, expect, it } from 'vitest';
import { CORRIDOR_BY_ID } from '../src/lib/corridors';
import { computeCorridorStatus, summarize, type StatusInputs } from '../src/lib/shared/status';
import type { Notice, RoadCondition, RoadEvent } from '../src/lib/shared/types';
import { CAPTURED_AT, recordedSnapshot } from './recorded';

// Hand-written edge cases (test-only, never bundled).
const NOW = Date.UTC(2026, 11, 7, 19, 0);
const H = 3_600_000;
const seg = (o: Partial<RoadCondition> = {}): RoadCondition => ({
	id: 333,
	name: 'SR-39 Ogden to Jct. SR-167 Trappers Loop',
	corridorId: 'ogden-canyon',
	roadCondition: 'Dry',
	weatherCondition: 'Fair',
	restriction: 'none',
	lastUpdated: NOW - H,
	polylines: [],
	...o
});
const ev = (o: Partial<RoadEvent> = {}): RoadEvent => ({
	id: 1,
	corridorId: 'ogden-canyon',
	roadway: 'SR-39',
	direction: null,
	type: 'roadwork',
	subType: null,
	category: null,
	isFullClosure: false,
	severity: null,
	description: 'Shoulder work.',
	comment: null,
	location: null,
	mpStart: null,
	mpEnd: null,
	reported: NOW - H,
	lastUpdated: NOW - H,
	startDate: NOW - H,
	plannedEndDate: null,
	detourInstructions: null,
	polyline: null,
	detourPolyline: null,
	lat: null,
	lon: null,
	trafficRestrictions: [],
	...o
});
const notice = (o: Partial<Notice> = {}): Notice => ({
	id: 9,
	title: 'Road Closure Alert',
	text: 'Monte Cristo Highway (SR-39) is CLOSED for the winter.',
	link: 'x',
	published: NOW - 40 * 24 * H,
	modified: null,
	corridorIds: ['monte-cristo'],
	kind: 'closure',
	...o
});
const run = (o: Partial<StatusInputs>) =>
	computeCorridorStatus({
		corridor: CORRIDOR_BY_ID['ogden-canyon'],
		now: NOW,
		events: [],
		eventsAvailable: true,
		conditions: [],
		notices: [],
		noticesAvailable: true,
		...o
	});

describe('corridor status precedence', () => {
	it('missing data → UNKNOWN, never OPEN', () => {
		const s = run({});
		expect(s.status).toBe('UNKNOWN');
		expect(s.sources).toEqual([]);
	});
	it('OPEN only with a positive Dry report and a working events feed', () => {
		expect(run({ conditions: [seg()] }).status).toBe('OPEN');
		expect(run({ conditions: [seg()], eventsAvailable: false }).status).toBe('UNKNOWN');
	});
	it('a stale (>24 h) Dry report cannot make it OPEN', () => {
		expect(run({ conditions: [seg({ lastUpdated: NOW - 25 * H })] }).status).toBe('UNKNOWN');
		expect(run({ conditions: [seg({ lastUpdated: null })] }).status).toBe('UNKNOWN');
	});
	it('an "Unknown" / empty condition string is not a report', () => {
		expect(run({ conditions: [seg({ roadCondition: '' })] }).status).toBe('UNKNOWN');
		expect(run({ conditions: [seg({ roadCondition: 'Unknown' })] }).status).toBe('UNKNOWN');
	});
	it('wet pavement is still OPEN (routine), with the wording saying so', () => {
		expect(run({ conditions: [seg({ roadCondition: 'wet' })] })).toMatchObject({
			status: 'OPEN',
			reason: 'Open — wet pavement reported, no restrictions or closures'
		});
	});
	it('adverse road or weather → CAUTION', () => {
		expect(run({ conditions: [seg({ roadCondition: 'icy spots' })] })).toMatchObject({
			status: 'CAUTION',
			reason: 'Icy spots reported'
		});
		expect(run({ conditions: [seg({ weatherCondition: 'Snowing' })] }).status).toBe('CAUTION');
	});
	it('incident or alternating traffic → DELAYS (beats CAUTION)', () => {
		expect(
			run({
				conditions: [seg({ roadCondition: 'wet' })],
				events: [ev({ type: 'accidentsAndIncidents', description: 'Crash.' })]
			}).status
		).toBe('DELAYS');
		expect(
			run({ events: [ev({ description: 'Single lane closure with one-way alternating traffic.' })] }).status
		).toBe('DELAYS');
	});
	it('roadwork without lane impact does not create DELAYS', () => {
		expect(run({ conditions: [seg()], events: [ev()] }).status).toBe('OPEN');
	});
	it('traction law → RESTRICTED (beats DELAYS)', () => {
		const s = run({
			conditions: [seg({ restriction: 'Traction Law in effect' })],
			events: [ev({ type: 'accidentsAndIncidents' })]
		});
		expect(s.status).toBe('RESTRICTED');
		expect(s.reason).toMatch(/Traction Law/);
	});
	it('full closure → CLOSED (beats everything)', () => {
		const s = run({
			conditions: [seg({ restriction: 'Chains required' })],
			events: [
				ev({ isFullClosure: true, description: 'Road closed due to avalanche control. Expect delays.' })
			]
		});
		expect(s).toMatchObject({ status: 'CLOSED', reason: 'Closed: Road closed due to avalanche control.' });
	});
	it('future and expired events are ignored', () => {
		expect(
			run({ conditions: [seg()], events: [ev({ isFullClosure: true, startDate: NOW + H })] }).status
		).toBe('OPEN');
		expect(
			run({ conditions: [seg()], events: [ev({ isFullClosure: true, plannedEndDate: NOW - H })] }).status
		).toBe('OPEN');
	});
	it('seasonal closure notice holds until a reopening notice', () => {
		const mc = CORRIDOR_BY_ID['monte-cristo'];
		const dry = seg({ id: 331, corridorId: 'monte-cristo' });
		expect(run({ corridor: mc, conditions: [dry], notices: [notice()] }).status).toBe('CLOSED');
		const reopen = notice({
			id: 10,
			kind: 'reopening',
			published: NOW - H,
			text: 'Monte Cristo has reopened.'
		});
		expect(run({ corridor: mc, conditions: [dry], notices: [notice(), reopen] }).status).toBe('OPEN');
	});
	it('seasonal corridor without the notice feed is UNKNOWN, not OPEN', () => {
		const mc = CORRIDOR_BY_ID['monte-cristo'];
		expect(run({ corridor: mc, conditions: [seg({ id: 331 })], noticesAvailable: false }).status).toBe(
			'UNKNOWN'
		);
	});
	it('non-seasonal closure notices expire after 12 h', () => {
		const n = notice({ corridorIds: ['ogden-canyon'], text: 'Ogden Canyon is closed due to a crash.' });
		expect(run({ conditions: [seg()], notices: [{ ...n, published: NOW - 2 * H }] }).status).toBe('CLOSED');
		expect(run({ conditions: [seg()], notices: [{ ...n, published: NOW - 13 * H }] }).status).toBe('OPEN');
	});
	it('every non-UNKNOWN status carries a source and timestamp', () => {
		const s = run({ conditions: [seg()] });
		expect(s.sources[0]).toMatchObject({ source: 'udot-roadconditions', id: '333' });
		expect(s.lastUpdated).toBe(NOW - H);
	});
});

describe('recorded 2026-12-07 snapshot', () => {
	it('matches what the live sources reported at capture time', () => {
		const snap = recordedSnapshot();
		// Utah roads only: the Tahoe roads have their own recorded test (Caltrans).
		const utah = new Set(
			ALL_CORRIDORS_FOR_TEST.filter((c) => !c.agency || c.agency === 'udot').map((c) => c.id)
		);
		const by = Object.fromEntries(snap.corridors.filter((c) => utah.has(c.id)).map((c) => [c.id, c.status]));
		expect(by).toEqual({
			// Events / notices from 2026-12-07; road conditions re-recorded 2026-12-24 (each road
			// now reports both directions, e.g. "(NB)" and "(SB)").
			'ogden-canyon': 'DELAYS', // event 39014: one-way alternating traffic
			'trappers-loop': 'OPEN', // Dry both ways
			'weber-canyon': 'OPEN', // Dry; bridge roadwork without lane-closure wording
			snowbasin: 'OPEN', // Dry
			'powder-mountain': 'OPEN', // Dry
			'north-ogden-divide': 'UNKNOWN', // county road: UDOT publishes no condition segment
			'monte-cristo': 'CLOSED', // WordPress notice 12571
			// Statewide resort access roads
			'little-cottonwood': 'CAUTION', // icy spots to White Pine
			'big-cottonwood': 'CAUTION', // patchy snow, Cardiff Fork to Brighton
			parleys: 'DELAYS', // event 37264: Jeremy Ranch bridge work, lane closures
			'sr-224': 'DELAYS', // event 39259: lane closures for transit work
			'i80-kimball': 'OPEN',
			'deer-valley-dr': 'OPEN',
			'us-40-heber': 'OPEN',
			'sr-248': 'OPEN',
			'provo-canyon': 'CAUTION', // dense fog (road dry)
			'sr-92-sundance': 'OPEN',
			'american-fork-canyon': 'OPEN',
			'sardine-canyon': 'OPEN',
			'logan-canyon': 'OPEN',
			'sr-143': 'OPEN',
			'sr-153': 'UNKNOWN' // UDOT no longer publishes a segment for SR-153
		});
		expect(CAPTURED_AT).toBeGreaterThan(0);
	});
});

describe('firstSentence', () => {
	it('does not split on abbreviations', async () => {
		const { firstSentence } = await import('../src/lib/shared/status');
		expect(
			firstSentence(
				'Monte Cristo Highway (SR-39) is CLOSED for the winter as of Monday, Nov. 30 at 11 a.m. The closure extends east.'
			)
		).toBe('Monte Cristo Highway (SR-39) is CLOSED for the winter as of Monday, Nov. 30 at 11 a.m.');
		expect(firstSentence('Crash at Jct. SR-167. Expect delays.')).toBe('Crash at Jct. SR-167.');
	});
});

describe('summarize', () => {
	it('never says "all open" when something is unknown', () => {
		expect(summarize(['OPEN', 'OPEN'])).toBe('All reported roads open');
		expect(summarize(['OPEN', 'UNKNOWN'])).toBe('1 open · 1 no report');
		expect(summarize(['CLOSED', 'CLOSED', 'RESTRICTED', 'OPEN'])).toBe('2 closures · 1 restriction · 1 open');
		expect(summarize(['UNKNOWN'])).toBe('No UDOT reports available');
	});
});

describe('extractDelay', () => {
	it('quotes UDOT wording only', async () => {
		const { extractDelay } = await import('../src/lib/shared/status');
		expect(extractDelay('Flagging operation. Expect delays up to 15 minutes.')).toBe(
			'delays up to 15 minutes'
		);
		expect(extractDelay('Delays of 10-20 min possible')).toBe('Delays of 10-20 min');
		expect(extractDelay('Rolling 20-minute closures for blasting')).toBe('20-minute closures');
		expect(
			extractDelay('Day- and nighttime single lane closure with one-way alternating traffic.')
		).toBeNull();
		expect(extractDelay('Milepost 15 work zone')).toBeNull();
	});
});

describe('road-condition segments', () => {
	it('match by name without the direction, and fail loudly when nothing matches', async () => {
		const { segmentBase, normalizeRoadConditions } = await import('../worker/src/normalize');
		expect(segmentBase('SR-158 (SR-39 Pineview Dam to Powder Mountain) (SB)')).toBe(
			'SR-158 (SR-39 Pineview Dam to Powder Mountain)'
		);
		const renamed = Array.from({ length: 60 }, (_, i) => ({ Id: i, RoadwayName: `Somewhere ${i} (NB)` }));
		expect(() => normalizeRoadConditions(renamed, 0)).toThrow(/renamed/);
	});
});

describe('cameras', () => {
	it('every configured camera key is in the recorded UDOT feed', async () => {
		const { readFileSync } = await import('node:fs');
		const { ALL_CORRIDORS } = await import('../src/lib/corridors');
		const { RESORTS } = await import('../src/lib/resorts');
		const feed = JSON.parse(readFileSync('test/recorded/cameras.json', 'utf8')).data as {
			Source: string;
			SourceId: string;
		}[];
		const have = new Set(feed.map((c) => `${c.Source}:${c.SourceId}`));
		const keys = [
			...ALL_CORRIDORS.flatMap((c) => c.cameraKeys),
			...RESORTS.flatMap((r) => r.cameraKeys)
		].filter((k) => !k.startsWith('CT:') && !k.startsWith('BC:'));
		expect(keys.filter((k) => !have.has(k))).toEqual([]);
	});
	it('fails loudly when a full feed matches none of our cameras (UDOT changed its keys)', async () => {
		const N = await import('../worker/src/normalize');
		const junk = Array.from({ length: 250 }, (_, i) => ({
			Id: i,
			Source: 'XYZ',
			SourceId: String(i),
			Latitude: 40,
			Longitude: -111
		}));
		expect(() => N.normalizeCameras(junk)).toThrow(/no configured camera/);
	});
});
