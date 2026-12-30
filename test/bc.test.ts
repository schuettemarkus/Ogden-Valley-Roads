// BC North Shore against data recorded 2026-12-29 ~11 PM PT: DriveBC Open511 events
// and webcams, Avalanche Canada, Cypress's report JSON and Mt Seymour's page.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_CORRIDORS } from '../src/lib/corridors';
import { RESORTS } from '../src/lib/resorts';
import { computeCorridorStatus } from '../src/lib/shared/status';
import { normalizeAvcan } from '../worker/src/avalanche';
import { normalizeDriveBCCameras, normalizeDriveBCEvents } from '../worker/src/drivebc';
import { parseCypress, parseSeymour } from '../worker/src/resort-sites';

const rec = (f: string) => readFileSync(new URL(`./recorded/${f}`, import.meta.url), 'utf8');
const json = (f: string) => JSON.parse(rec(f));
const NOW = Date.parse('2026-12-30T07:00:00Z');
const BC = ALL_CORRIDORS.filter((c) => c.agency === 'drivebc');

describe('DriveBC events', () => {
	const events = normalizeDriveBCEvents(json('drivebc/events.json'));

	it('keeps only North Shore events, matched by box and road name', () => {
		// The Cypress Bowl Road utility work; the Coquitlam, Gibsons and 7B events fall outside.
		expect(events.map((e) => e.corridorId)).toEqual(['bc-cypress-bowl-rd']);
		expect(events[0].description).toMatch(/^Utility work at Cypress Bowl Road/);
		expect(events[0].isFullClosure).toBe(false);
	});

	it('says no incidents were reported rather than calling a road open', () => {
		const c = BC.find((x) => x.id === 'bc-capilano-rd')!;
		const s = computeCorridorStatus({
			corridor: c,
			events: [],
			conditions: [],
			notices: [],
			now: NOW,
			eventsAvailable: true,
			noticesAvailable: true
		} as never);
		expect(s.status).toBe('UNKNOWN');
		expect(s.reason).toBe('No DriveBC incidents or closures reported');
	});
});

describe('DriveBC webcams', () => {
	it('finds every camera our BC roads and resorts list', () => {
		const wanted = new Set([
			...BC.flatMap((c) => c.cameraKeys),
			...RESORTS.flatMap((r) => r.cameraKeys).filter((k) => k.startsWith('BC:'))
		]);
		const cams = normalizeDriveBCCameras(json('drivebc/webcams.json'), wanted);
		expect(new Set(cams.map((c) => c.key))).toEqual(wanted);
		expect(cams[0].views[0].url).toMatch(/^https:\/\/www\.drivebc\.ca\/images\/\d+\.jpg$/);
	});
});

describe('Avalanche Canada', () => {
	it('takes the highest of alpine / treeline / below-treeline for today', () => {
		const z = normalizeAvcan(json('bc-resorts/avcan.json'));
		expect(z).toMatchObject({ name: 'North Shore', center: 'AVCAN', danger: 'considerable', level: 3 });
		expect(z.validUntil).toBe(Date.parse('2026-12-30T23:00:00Z'));
		expect(z.travelAdvice).toMatch(/^Plan for a mix of conditions/);
	});
});

describe('BC resort reports', () => {
	it('Cypress: resort-wide counts and the mid-mountain snow report', () => {
		const r = parseCypress('cypress', json('bc-resorts/cypress.json'));
		expect(r.lifts).toEqual({ open: 0, total: 6 });
		expect(r.runs).toEqual({ open: 25, total: 61 });
		expect({ base: r.baseIn, d24: r.new24In, d48: r.new48In, season: r.seasonIn }).toEqual({
			base: 76,
			d24: 5,
			d48: 9,
			season: 110
		});
		expect(r.reportedAt).toBe(Date.parse('2026-12-30T05:04:07Z'));
	});

	it('Mt Seymour: runs by day status; no lift status published', () => {
		const r = parseSeymour('seymour', rec('bc-resorts/seymour.html'));
		expect(r.runs).toEqual({ open: 32, total: 42 });
		expect(r.lifts).toBeNull();
		expect(r.status).toBe('open');
	});
});
