// Ski Utah snow report (skiutah.com, the resorts' trade association). Resort-
// reported numbers: open / opening status, hours, 24 h snow and base from the
// main report; lifts, runs, 48 h and season snowfall from each resort's page.
// Parsed from public HTML; anything we can't read is null, never guessed.
import type { ResortReport } from '../../src/lib/shared/types';

export const SKI_UTAH_MAIN = 'https://www.skiutah.com/snowreport';
export const skiUtahDetailUrl = (slug: string) => `https://www.skiutah.com/members/${slug}/snowreport`;

/** Our resort id → Ski Utah member slug and the name on its report card. */
export const SKI_UTAH: Record<string, { slug: string; card: string }> = {
	alta: { slug: 'alta', card: 'Alta Ski Area' },
	snowbird: { slug: 'snowbird', card: 'Snowbird' },
	brighton: { slug: 'brighton', card: 'Brighton' },
	solitude: { slug: 'solitude', card: 'Solitude Mountain Resort' },
	'park-city': { slug: 'park-city-mountain', card: 'Park City Mountain' },
	'deer-valley': { slug: 'deer-valley', card: 'Deer Valley Resort' },
	woodward: { slug: 'woodward-park-city', card: 'Woodward Park City' },
	sundance: { slug: 'sundance', card: 'Sundance Mountain Resort' },
	snowbasin: { slug: 'snowbasin', card: 'Snowbasin Resort' },
	'powder-mountain': { slug: 'powder-mountain', card: 'Powder Mountain' },
	'nordic-valley': { slug: 'nordic-valley', card: 'Nordic Valley' },
	'beaver-mountain': { slug: 'beaver-mountain', card: 'Beaver Mountain' },
	'cherry-peak': { slug: 'cherry', card: 'Cherry Peak' },
	'brian-head': { slug: 'brian-head', card: 'Brian Head Ski Resort' },
	'eagle-point': { slug: 'eagle-point', card: 'Eagle Point' }
};

const decode = (s: string) =>
	s
		.replace(/&rdquo;|&quot;|″|"/g, '"')
		.replace(/&rsquo;/g, "'")
		.replace(/&deg;/g, '°')
		.replace(/&amp;/g, '&')
		.replace(/&nbsp;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
/** `48"` → 48; anything else → null. */
const inches = (s: string | undefined) => {
	const m = s ? /^(\d+(?:\.\d+)?)\s*"$/.exec(decode(s)) : null;
	return m ? +m[1] : null;
};
const dl = (html: string) =>
	[
		...html.matchAll(
			/<dt class="snowreport-forecast-title">([^<]+)<\/dt>\s*<dd class="snowreport-forecast-value">([^<]+)<\/dd>/g
		)
	].map((m) => [decode(m[1]).toLowerCase(), m[2]] as const);

function statusOf(text: string): { status: ResortReport['status']; opening: string | null } {
	const t = text.toLowerCase();
	const date = /opening\s+([a-z]{3,9}\.?\s+\d{1,2})/i.exec(text)?.[1] ?? null;
	if (/closed for/.test(t)) return { status: 'closed', opening: null };
	if (/^open\b/.test(t) || /\bopen$/.test(t)) return { status: 'open', opening: null };
	if (date || /until open|opening day|tba/.test(t)) return { status: 'opening', opening: date };
	if (/closed/.test(t)) return { status: 'closed', opening: null };
	return { status: 'unknown', opening: null };
}

/** The main report: one entry per resort we track. Throws if the page shape changed. */
export function parseSkiUtahMain(html: string): ResortReport[] {
	if (typeof html !== 'string' || !html.includes('snowreport-item'))
		throw new Error('Ski Utah: report not found');
	// "24-hour Snow and Base Totals" list: "Opening Dec 15" / "Closed For 2026-27 Season".
	const listStart = html.indexOf('24-hour Snow and Base Totals');
	const list = listStart >= 0 ? html.slice(listStart, listStart + 20_000) : '';
	const listNote = (slug: string) => {
		const i = list.indexOf(`members/${slug}/snowreport`);
		if (i < 0) return null;
		const li = list.slice(i, list.indexOf('</li>', i));
		const m = /override">([^<]+)</.exec(li);
		return m ? decode(m[1]) : null;
	};
	const cards = html.split('class="snowreport-item').slice(1);
	const out: ResortReport[] = [];
	for (const [resort, { slug, card }] of Object.entries(SKI_UTAH)) {
		const c = cards.find((x) => {
			const n = /snowreport-title">\s*<a[^>]*>\s*<span>([^<]+)/.exec(x)?.[1];
			return n && decode(n) === card;
		});
		if (!c) continue;
		const statusText = decode(/resort-status">\s*<div class="title">([^<]+)/.exec(c)?.[1] ?? '');
		const note = listNote(slug);
		// The list's "Closed For …" / "Opening Dec 15" is more specific than "TBA" / "N days until open".
		const s = note && /closed for|opening/i.test(note) ? statusOf(note) : statusOf(statusText);
		const vals = dl(c);
		const updated = /x-text="data">([^<]+)<\/span>/.exec(c)?.[1];
		const updatedAt = updated ? Date.parse(updated.trim().replace(' ', 'T')) : NaN;
		out.push({
			resort,
			status: s.status,
			statusText: note && /closed for|opening/i.test(note) ? note : statusText || null,
			opening: s.opening,
			hours:
				s.status === 'open'
					? (/(\d{1,2}:\d{2}\s*[AP]M\s*-\s*\d{1,2}:\d{2}\s*[AP]M)/i.exec(statusText)?.[1] ?? null)
					: null,
			new24In: inches(vals.find(([k]) => k === '24 hours')?.[1]),
			baseIn: inches(vals.find(([k]) => k === 'base total')?.[1]),
			reportedAt: Number.isFinite(updatedAt) ? updatedAt : null,
			lifts: null,
			runs: null,
			new48In: null,
			seasonIn: null,
			detailAt: null,
			link: skiUtahDetailUrl(slug)
		});
	}
	if (out.length < 5) throw new Error(`Ski Utah: only ${out.length} resorts parsed`);
	return out;
}

const frac = (v: string | undefined) => {
	const m = v ? /^(\d+)\s*\/\s*(\d+)$/.exec(v.trim()) : null;
	if (!m || +m[2] <= 0) return null;
	// Ski Utah sometimes publishes an open count above the total (Powder Mountain "10/8");
	// keep the open count and drop the total rather than show an impossible fraction.
	return { open: +m[1], total: +m[1] <= +m[2] ? +m[2] : null };
};

/** A resort's own report page: lifts, runs, 48 h and season-to-date snowfall. */
export function parseSkiUtahDetail(html: string) {
	if (typeof html !== 'string' || !html.includes('snowreport')) throw new Error('Ski Utah: detail not found');
	const clock = (label: string) =>
		frac(
			new RegExp(
				`data-progress-clock='[^']*"value":\\s*"([^"]+)"[^']*'\\s*aria-label="amount of ${label} open"`
			).exec(html)?.[1]
		);
	const vals = dl(html);
	return {
		lifts: clock('lift'),
		runs: clock('terrain'),
		new48In: inches(vals.find(([k]) => k === 'past 48 hr')?.[1]),
		seasonIn: inches(vals.find(([k]) => k === 'year to date')?.[1])
	};
}
