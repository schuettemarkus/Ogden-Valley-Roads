// Tahoe lift / run status read from resorts' own sites, against data recorded
// 2026-12-29 ~11 PM PT (lifts closed for the night; runs as each resort left them).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseBoreal, parseVail, vailFeed } from '../worker/src/resort-sites';

const rec = (f: string) => readFileSync(new URL(`./recorded/resort-sites/${f}`, import.meta.url), 'utf8');

describe('Vail terrain feed', () => {
	it('counts lifts and runs exactly as published', () => {
		const h = parseVail('heavenly', rec('heavenly.html'));
		expect(h.lifts).toEqual({ open: 0, total: 27 });
		expect(h.runs).toEqual({ open: 95, total: 113 });
		expect(h.reportedAt).toBe(1798613452010);
		expect(h.via).toBe('skiheavenly.com');
		expect(h.link).toMatch(/^https:\/\/www\.skiheavenly\.com\//);
		expect(parseVail('northstar', rec('northstar.html')).runs).toEqual({ open: 0, total: 105 });
	});

	it('leaves Nordic trails out of the run count', () => {
		expect(parseVail('kirkwood', rec('kirkwood.html')).runs).toEqual({ open: 56, total: 91 });
	});

	it('says lifts are closed rather than calling the resort closed when no lift turns', () => {
		const h = parseVail('heavenly', rec('heavenly.html'));
		expect(h.status).toBe('unknown');
		expect(h.statusText).toBe('Lifts closed right now');
	});

	it('reads open lifts as open (status 1 only, not on-hold or scheduled)', () => {
		const feed = vailFeed(rec('heavenly.html'));
		feed.Lifts = [{ Status: 1 }, { Status: 2 }, { Status: 3 }, { Status: 0 }];
		const html = `<script>FR.TerrainStatusFeed = ${JSON.stringify(feed)};\n</script>`;
		const r = parseVail('heavenly', html);
		expect(r.lifts).toEqual({ open: 1, total: 4 });
		expect(r.status).toBe('open');
	});

	it('fails loudly when the page no longer carries the feed', () => {
		expect(() => parseVail('heavenly', '<html>redesigned</html>')).toThrow(/feed not found/);
	});
});

describe('Boreal API', () => {
	const lifts = JSON.parse(rec('boreal-lifts.json'));
	const trails = JSON.parse(rec('boreal-trails.json'));

	it('counts winter lifts (no tubing carpet) and winter runs', () => {
		const b = parseBoreal('boreal', lifts, trails);
		expect(b.lifts).toEqual({ open: 0, total: 7 });
		expect(b.runs).toEqual({ open: 37, total: 43 });
		expect(b.reportedAt).toBe(1798603455000);
		expect(b.via).toBe('rideboreal.com');
	});

	it('rejects a response that is not a list', () => {
		expect(() => parseBoreal('boreal', { error: 'x' }, trails)).toThrow();
	});
});
