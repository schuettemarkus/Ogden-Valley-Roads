// Caltrans (Lake Tahoe) against feeds recorded 2026-12-29 22:17 PT, trimmed to the
// Tahoe area (test/recorded/caltrans/). Statuses below were checked by hand against
// the raw records: e.g. SR-89 Emerald Bay "RC", SR-88 Carson Spur "ROAD CLOSED".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_CORRIDORS } from '../src/lib/corridors';
import { RESORTS } from '../src/lib/resorts';
import { computeCorridorStatus } from '../src/lib/shared/status';
import {
	normalizeCaltransCameras,
	normalizeChainControls,
	normalizeLaneClosures,
	pacificTime
} from '../worker/src/caltrans';

const rec = (f: string) => JSON.parse(readFileSync(`test/recorded/caltrans/${f}`, 'utf8'));
const both = (k: string) => [rec(`${k}StatusD03.json`), rec(`${k}StatusD10.json`)];
const NOW = Date.UTC(2026, 11, 30, 6, 20); // 22:20 PST, Dec 29

describe('Caltrans', () => {
	it('reads California local time, PST and PDT', () => {
		expect(new Date(pacificTime('2026-12-29', '22:17:02')!).toISOString()).toBe('2026-12-30T06:17:02.000Z');
		expect(new Date(pacificTime('2026-07-04', '12:00:00')!).toISOString()).toBe('2026-07-04T19:00:00.000Z');
	});

	it('turns chain controls and closures into the statuses Caltrans reported', () => {
		const { conditions, closures } = normalizeChainControls(both('cc'));
		const lanes = normalizeLaneClosures(both('lcs'), NOW);
		const events = [...closures, ...lanes];
		const tahoe = ALL_CORRIDORS.filter((c) => c.agency === 'caltrans' || c.agency === 'ndot');
		const by = Object.fromEntries(
			tahoe.map((c) => [
				c.id,
				computeCorridorStatus({
					corridor: c,
					now: NOW,
					events: events.filter((e) => e.corridorId === c.id),
					eventsAvailable: c.agency === 'caltrans',
					conditions: conditions.filter((r) => r.corridorId === c.id),
					notices: [],
					noticesAvailable: true
				}).status
			])
		);
		expect(by).toEqual({
			'i80-donner': 'RESTRICTED', // R-2 Baxter … Donner Lake
			'i80-truckee-reno': 'RESTRICTED', // R-2 Truckee, Boca, Floriston
			'sr-89-north': 'RESTRICTED', // R-2 Truckee – Tahoe City
			'sr-267': 'RESTRICTED', // R-2 all five points
			'sr-28-north': 'RESTRICTED', // R-2
			'sr-89-west': 'CLOSED', // Emerald Bay RC
			'us-50-echo': 'RESTRICTED', // R-2 Fred's Place … Meyers
			'sr-89-luther': 'RESTRICTED', // R-2 Luther Pass
			'sr-88-carson': 'CLOSED', // East of Caples Lake – Carson Pass: ROAD CLOSED
			'sr-88-west': 'CLOSED', // Carson Spur: ROAD CLOSED
			'nv-431': 'UNKNOWN', // NDOT: no feed
			'nv-28': 'UNKNOWN',
			'nv-207': 'UNKNOWN',
			'nv-50': 'UNKNOWN'
		});
		// Truck-only codes (MAX, TTA) never reach a road.
		expect(conditions.some((c) => /MAX|TTA/.test(c.roadCondition))).toBe(false);
		// The worst control leads each road's list.
		const donner = conditions.filter((c) => c.corridorId === 'i80-donner');
		expect(donner[0].restriction).toMatch(/^R-2 chains at .+: chains or traction devices required/);
	});

	it('keeps only closures Caltrans marks as in place, on the highway', () => {
		const lanes = normalizeLaneClosures(both('lcs'), NOW);
		// The Donner Summit rest-area closures and Monitor Pass (outside our boxes) are not road closures.
		expect(lanes.filter((e) => e.isFullClosure)).toEqual([]);
	});

	it('finds every configured camera', () => {
		const wanted = new Set(
			[...ALL_CORRIDORS.flatMap((c) => c.cameraKeys), ...RESORTS.flatMap((r) => r.cameraKeys)].filter((k) =>
				k.startsWith('CT:')
			)
		);
		const cams = normalizeCaltransCameras(both('cctv'), wanted);
		expect([...wanted].filter((k) => !cams.some((c) => c.key === k))).toEqual([]);
		expect(cams[0].views[0].url).toMatch(/^https:\/\/cwwp2\.dot\.ca\.gov\/data\/d3\/cctv\/image\//);
	});
});
