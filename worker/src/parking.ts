// Resort parking from https://ogdenvalley.udot.utah.gov/road-information/.
// The page is hand-built markup that can change at any time, so this parser is
// strict: if anything is off it returns null for that resort and the app hides
// the card rather than show a guess.

import type { ResortParking } from '../../src/lib/shared/types';
import { htmlToText } from './normalize';

/** "12/07/26 6:59 AM MST" → epoch ms. Requires an explicit MST/MDT zone. */
export function parseMountainTime(text: string): number | null {
	const m = /(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)\s*(MST|MDT)\b/i.exec(text);
	if (!m) return null;
	const [, mo, d, y, h, mi, ap, tz] = m;
	const year = y.length === 2 ? 2000 + Number(y) : Number(y);
	let hour = Number(h) % 12;
	if (ap.toUpperCase() === 'PM') hour += 12;
	const offset = tz.toUpperCase() === 'MDT' ? 6 : 7;
	const t = Date.UTC(year, Number(mo) - 1, Number(d), hour + offset, Number(mi));
	if (Number(mo) < 1 || Number(mo) > 12 || Number(d) < 1 || Number(d) > 31) return null;
	return Number.isFinite(t) ? t : null;
}

function block(html: string, className: string): string | null {
	// Slice from the container's class to the next resort heading or a generous limit.
	const i = html.indexOf(className);
	if (i < 0) return null;
	return html.slice(i, i + 8000);
}

function parsePowderMountain(html: string, now: number): ResortParking | null {
	const b = block(html, 'class="udot-pl__updated"');
	if (!b) return null;
	const end = b.indexOf('</ul>');
	if (end < 0) return null;
	const section = b.slice(0, end);
	const updatedRaw = /udot-pl__updated[^>]*>([\s\S]*?)<\/div>/.exec(section)?.[1];
	if (!updatedRaw) return null;
	const updatedText = htmlToText(updatedRaw).replace(/^updated:\s*/i, '');
	const updatedAt = parseMountainTime(updatedText);
	if (updatedAt === null || updatedAt > now + 10 * 60 * 1000) return null;
	const lots: { name: string; status: string }[] = [];
	const rowRe = /<li class="udot-pl__row">([\s\S]*?)<\/li>/g;
	for (const row of section.matchAll(rowRe)) {
		const name = /udot-pl__name">([\s\S]*?)<\/div>/.exec(row[1])?.[1];
		const status = /udot-pl__status[^"]*">([\s\S]*?)<\/div>/.exec(row[1])?.[1];
		if (!name || !status) return null; // a row we can't read → don't trust the block
		lots.push({ name: htmlToText(name), status: htmlToText(status) });
	}
	if (lots.length === 0 || lots.some((l) => !l.name || !l.status)) return null;
	return { resort: 'powder-mountain', updatedText, updatedAt, lots, fillPercent: null, fillLabel: null };
}

function parseSnowbasin(html: string, now: number): ResortParking | null {
	const b = block(html, 'udot-sb-parking"');
	if (!b) return null;
	const end = b.indexOf('</ul>');
	if (end < 0) return null;
	const section = b.slice(0, end);
	const updatedRaw = /udot-sb__updated[^>]*>([\s\S]*?)<\/div>/.exec(section)?.[1];
	if (!updatedRaw) return null;
	const updatedText = htmlToText(updatedRaw).replace(/^updated:\s*/i, '');
	const updatedAt = parseMountainTime(updatedText);
	if (updatedAt === null || updatedAt > now + 10 * 60 * 1000) return null;
	const bars = [...section.matchAll(/role="progressbar"[^>]*aria-valuenow="(\d{1,3})"/g)];
	if (bars.length !== 1) return null;
	const pct = Number(bars[0][1]);
	if (!(pct >= 0 && pct <= 100)) return null;
	// The page labels the gauge Empty / Filling Up / Full at 0 / 50 / 100.
	const label = pct === 0 ? 'Empty' : pct === 50 ? 'Filling Up' : pct === 100 ? 'Full' : null;
	return { resort: 'snowbasin', updatedText, updatedAt, lots: [], fillPercent: pct, fillLabel: label };
}

export function parseParking(html: string, now: number): ResortParking[] {
	const out: ResortParking[] = [];
	for (const parse of [parsePowderMountain, parseSnowbasin]) {
		try {
			const r = parse(html, now);
			if (r) out.push(r);
		} catch {
			// hide that resort
		}
	}
	return out;
}
