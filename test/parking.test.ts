import { describe, expect, it } from 'vitest';
import { parseMountainTime, parseParking } from '../worker/src/parking';
import { CAPTURED_AT, recordedHtml } from './recorded';

describe('parking parser', () => {
	it('parses the recorded page exactly as published', () => {
		const p = parseParking(recordedHtml(), CAPTURED_AT);
		expect(p.find((r) => r.resort === 'powder-mountain')).toMatchObject({
			updatedText: '12/07/26 6:59 AM MST',
			updatedAt: Date.UTC(2026, 11, 7, 13, 59),
			lots: [
				{ name: 'Hidden Lake', status: 'Open' },
				{ name: 'Sundown Upper', status: 'Open' },
				{ name: 'Timberline', status: 'Open' }
			]
		});
		expect(p.find((r) => r.resort === 'snowbasin')).toMatchObject({
			updatedText: '12/05/26 9:29 AM MST',
			fillPercent: 50,
			fillLabel: 'Filling Up'
		});
	});
	it('handles MST/MDT and rejects times without a zone', () => {
		expect(parseMountainTime('12/07/26 6:59 PM MST')).toBe(Date.UTC(2026, 11, 8, 1, 59));
		expect(parseMountainTime('07/04/26 12:05 AM MDT')).toBe(Date.UTC(2026, 6, 4, 6, 5));
		expect(parseMountainTime('12/07/26 6:59 AM')).toBeNull();
	});
	// Hand-written markup-change cases: hide rather than guess.
	it('hides a resort when markup changes', () => {
		const html = recordedHtml();
		expect(
			parseParking(html.replace(/udot-pl__name/g, 'lot-name'), CAPTURED_AT).map((p) => p.resort)
		).toEqual(['snowbasin']);
		expect(
			parseParking(html.replace('UPDATED: 12/07/26 6:59 AM MST', 'UPDATED: this morning'), CAPTURED_AT).map(
				(p) => p.resort
			)
		).toEqual(['snowbasin']);
		expect(parseParking('<html></html>', CAPTURED_AT)).toEqual([]);
	});
	it('rejects a published time in the future', () => {
		expect(parseParking(recordedHtml(), Date.UTC(2026, 11, 1)).length).toBe(0);
	});
});
