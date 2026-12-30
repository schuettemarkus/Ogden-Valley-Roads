// Lift and run status read from Tahoe resorts' own websites, where no
// association report exists (Ski California publishes none we can read).
// - Vail resorts (Heavenly, Northstar, Kirkwood): the terrain feed their
//   public lift-status page embeds as `FR.TerrainStatusFeed = {...};`.
// - Boreal: the public JSON API behind rideboreal.com.
// Counts are taken exactly as published; anything we can't read is null.
import type { ResortReport } from '../../src/lib/shared/types';

const vailPage = (host: string) =>
	`https://www.${host}/the-mountain/mountain-conditions/terrain-and-lift-status.aspx`;

export type ResortSite =
	| { kind: 'vail'; url: string; via: string }
	| { kind: 'boreal'; lifts: string; trails: string; url: string; via: string };

/** Our resort id → where its lift / run status is published. */
export const RESORT_SITES: Record<string, ResortSite> = {
	heavenly: { kind: 'vail', url: vailPage('skiheavenly.com'), via: 'skiheavenly.com' },
	northstar: { kind: 'vail', url: vailPage('northstarcalifornia.com'), via: 'northstarcalifornia.com' },
	kirkwood: { kind: 'vail', url: vailPage('kirkwood.com'), via: 'kirkwood.com' },
	boreal: {
		kind: 'boreal',
		lifts: 'https://api.rideboreal.com/api/v1/dor/drupal/lifts',
		trails: 'https://api.rideboreal.com/api/v1/dor/drupal/trails',
		url: 'https://www.rideboreal.com/mountain/conditions',
		via: 'rideboreal.com'
	}
};

/** Areas that aren't lift-served alpine terrain (Nordic centres, summer trails). */
const NOT_ALPINE = /cross.?country|nordic|summer/i;

function report(
	resort: string,
	site: ResortSite,
	lifts: { open: number; total: number },
	runs: { open: number; total: number } | null,
	reportedAt: number | null
): ResortReport {
	const open = lifts.open > 0;
	return {
		resort,
		// The feeds show every lift closed overnight, so "no lifts turning" is
		// not the same as "closed": say what the feed says, nothing more.
		status: open ? 'open' : 'unknown',
		statusText: open ? 'Open' : 'Lifts closed right now',
		opening: null,
		hours: null,
		new24In: null,
		baseIn: null,
		reportedAt,
		lifts,
		runs,
		new48In: null,
		seasonIn: null,
		detailAt: null,
		link: site.url,
		via: site.via
	};
}

interface VailFeed {
	Date?: string;
	GroomingAreas?: { Name?: string; Trails?: { IsOpen?: boolean | null }[] }[];
	Lifts?: { Status?: number }[];
}

/** Pull the embedded terrain feed out of a Vail resort's lift-status page. */
export function vailFeed(html: string): VailFeed {
	const key = 'FR.TerrainStatusFeed = ';
	const i = html.indexOf(key);
	if (i < 0) throw new Error('terrain feed not found on page');
	const start = i + key.length;
	if (html[start] !== '{') throw new Error('terrain feed is not an object');
	// Find the matching close brace (skipping strings), whatever the line endings.
	let depth = 0;
	let inStr = false;
	for (let k = start; k < html.length; k++) {
		const c = html[k];
		if (inStr) {
			if (c === '\\') k++;
			else if (c === '"') inStr = false;
		} else if (c === '"') inStr = true;
		else if (c === '{') depth++;
		else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, k + 1)) as VailFeed;
	}
	throw new Error('terrain feed not terminated');
}

/** Vail lift Status: 0 Closed, 1 Open, 2 On-Hold, 3 Scheduled, 4 Unknown (the page's own legend). */
export function parseVail(resort: string, html: string): ResortReport {
	const site = RESORT_SITES[resort];
	const f = vailFeed(html);
	const lifts = f.Lifts ?? [];
	if (!lifts.length) throw new Error('terrain feed has no lifts');
	const trails = (f.GroomingAreas ?? [])
		.filter((g) => !NOT_ALPINE.test(g.Name ?? ''))
		.flatMap((g) => g.Trails ?? []);
	const ms = /\/Date\((\d+)\)\//.exec(f.Date ?? '');
	return report(
		resort,
		site,
		{ open: lifts.filter((l) => l.Status === 1).length, total: lifts.length },
		trails.length ? { open: trails.filter((t) => t.IsOpen === true).length, total: trails.length } : null,
		ms ? +ms[1] : null
	);
}

interface BorealItem {
	name?: string;
	status?: string;
	season?: string;
	include?: boolean;
	type?: string;
	updated?: number;
}

const winter = (x: BorealItem) => x.season === 'winter' || x.season === 'all';

export function parseBoreal(resort: string, liftsJson: unknown, trailsJson: unknown): ResortReport {
	const site = RESORT_SITES[resort];
	if (!Array.isArray(liftsJson) || !Array.isArray(trailsJson)) throw new Error('unexpected Boreal response');
	// Tubing carpets carry tubers, not skiers and riders.
	const lifts = (liftsJson as BorealItem[]).filter((l) => winter(l) && !/tubing/i.test(l.name ?? ''));
	if (!lifts.length) throw new Error('Boreal lists no winter lifts');
	const runs = (trailsJson as BorealItem[]).filter(
		(t) => winter(t) && t.include !== false && (t.type === 'alpine_trail' || t.type === 'terrain_park_trail')
	);
	const updated = Math.max(0, ...[...lifts, ...runs].map((x) => x.updated ?? 0));
	return report(
		resort,
		site,
		{ open: lifts.filter((l) => l.status === 'open').length, total: lifts.length },
		runs.length ? { open: runs.filter((t) => t.status === 'open').length, total: runs.length } : null,
		updated ? updated * 1000 : null
	);
}
