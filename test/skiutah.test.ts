import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseSkiUtahDetail, parseSkiUtahMain } from '../worker/src/skiutah';

const html = (f: string) => readFileSync(new URL(`./recorded/${f}`, import.meta.url), 'utf8');

describe('Ski Utah snow report', () => {
	it('reads status, hours, 24 h and base for every tracked resort', () => {
		const r = parseSkiUtahMain(html('skiutah-main.html'));
		expect(r.length).toBe(15);
		const alta = r.find((x) => x.resort === 'alta')!;
		expect(alta).toMatchObject({ status: 'open', hours: '9:15 AM - 4:30 PM', new24In: 0, baseIn: 48 });
		expect(alta.reportedAt).toBe(Date.parse('2026-12-10T19:00:00Z'));
		const beaver = r.find((x) => x.resort === 'beaver-mountain')!;
		expect(beaver).toMatchObject({ status: 'opening', opening: 'Dec 15', baseIn: null });
		expect(r.find((x) => x.resort === 'nordic-valley')).toMatchObject({
			status: 'opening',
			opening: 'Dec 18'
		});
		expect(r.find((x) => x.resort === 'eagle-point')!.status).toBe('closed');
		// Woodward's "Jib Park + Tubing Open" is still open.
		expect(r.find((x) => x.resort === 'woodward')!.status).toBe('open');
	});
	it('reads lifts, runs, 48 h and season snowfall from a resort page', () => {
		expect(parseSkiUtahDetail(html('skiutah-alta.html'))).toEqual({
			lifts: { open: 5, total: 5 },
			runs: { open: 110, total: 118 },
			new48In: 0,
			seasonIn: 104
		});
	});
	it('refuses pages that changed shape', () => {
		expect(() => parseSkiUtahMain('<html></html>')).toThrow();
	});
});

describe('impossible fractions', () => {
	it('keeps the open count and drops a total below it (Ski Utah published "10/8")', () => {
		const html = `snowreport <div data-progress-clock='{ "toPct": "False", "value": "10/8" }' aria-label="amount of lift open"></div>`;
		expect(parseSkiUtahDetail(html).lifts).toEqual({ open: 10, total: null });
	});
});
