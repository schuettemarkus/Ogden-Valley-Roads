// "Best route to the resort", derived only from corridor statuses.
// No drive times: UDOT publishes none for these roads.

import type { CorridorStatus, Status } from './types';

interface Approach {
	id: string;
	name: string;
	/** Corridors driven, in order. Every leg must be reported for the route to count. */
	legs: string[];
}

export type ResortId = string;

/**
 * Inside the valley (Huntsville / Eden / Liberty / Pineview) none of the canyon
 * approaches apply: you drive straight there. [minLat, minLon, maxLat, maxLon]
 */
const VALLEY_FLOOR: [number, number, number, number] = [41.22, -111.875, 41.42, -111.7];
export const inValley = (p: { lat: number; lon: number } | null) =>
	!!p &&
	p.lat >= VALLEY_FLOOR[0] &&
	p.lat <= VALLEY_FLOOR[2] &&
	p.lon >= VALLEY_FLOOR[1] &&
	p.lon <= VALLEY_FLOOR[3];

type ResortRoutes = { name: string; approaches: Approach[]; valley: Approach; note?: string };

const VALLEY_RESORTS: Record<ResortId, ResortRoutes> = {
	snowbasin: {
		name: 'Snowbasin',
		valley: { id: 'valley', name: 'Trappers Loop from the valley', legs: ['trappers-loop', 'snowbasin'] },
		approaches: [
			{
				id: 'trappers',
				name: 'Weber Canyon + Trappers Loop',
				legs: ['weber-canyon', 'trappers-loop', 'snowbasin']
			},
			{
				id: 'ogden-canyon',
				name: 'Ogden Canyon + Trappers Loop',
				legs: ['ogden-canyon', 'trappers-loop', 'snowbasin']
			},
			{
				id: 'divide',
				name: 'North Ogden Divide + Trappers Loop',
				legs: ['north-ogden-divide', 'trappers-loop', 'snowbasin']
			}
		]
	},
	'powder-mountain': {
		name: 'Powder Mountain',
		valley: { id: 'valley', name: 'Powder Mountain Road from the valley', legs: ['powder-mountain'] },
		approaches: [
			{ id: 'ogden-canyon', name: 'Ogden Canyon', legs: ['ogden-canyon', 'powder-mountain'] },
			{ id: 'divide', name: 'North Ogden Divide', legs: ['north-ogden-divide', 'powder-mountain'] },
			{
				id: 'trappers',
				name: 'Weber Canyon + Trappers Loop',
				legs: ['weber-canyon', 'trappers-loop', 'powder-mountain']
			}
		]
	},
	'nordic-valley': {
		name: 'Nordic Valley',
		valley: { id: 'valley', name: 'Eden / Liberty county roads', legs: [] },
		approaches: [
			{ id: 'divide', name: 'North Ogden Divide', legs: ['north-ogden-divide'] },
			{ id: 'ogden-canyon', name: 'Ogden Canyon', legs: ['ogden-canyon'] },
			{ id: 'trappers', name: 'Weber Canyon + Trappers Loop', legs: ['weber-canyon', 'trappers-loop'] }
		],
		note: 'The last miles through Eden and Liberty (SR-162 / Nordic Valley Road) have no UDOT report.'
	}
};

const direct = (name: string, road: string, legs: string[], note?: string): ResortRoutes => ({
	name,
	approaches: [{ id: 'direct', name: road, legs }],
	valley: { id: 'direct', name: road, legs },
	note
});

/** Ski areas outside the valley: one approach, judged on their access roads (UDOT, Caltrans, NDOT). */
const STATEWIDE_RESORTS: Record<ResortId, ResortRoutes> = {
	alta: direct('Alta', 'Little Cottonwood Canyon', ['little-cottonwood']),
	snowbird: direct('Snowbird', 'Little Cottonwood Canyon', ['little-cottonwood']),
	brighton: direct('Brighton', 'Big Cottonwood Canyon', ['big-cottonwood']),
	solitude: direct('Solitude', 'Big Cottonwood Canyon', ['big-cottonwood']),
	'park-city': direct('Park City', 'Parleys + SR-224', ['parleys', 'i80-kimball', 'sr-224']),
	'deer-valley': direct('Deer Valley', 'Parleys + SR-224 + Deer Valley Dr', [
		'parleys',
		'i80-kimball',
		'sr-224',
		'deer-valley-dr'
	]),
	woodward: direct('Woodward Park City', 'Parleys Canyon', ['parleys']),
	sundance: direct('Sundance', 'Provo Canyon + SR-92', ['provo-canyon', 'sr-92-sundance']),
	'beaver-mountain': direct('Beaver Mountain', 'Logan Canyon', ['logan-canyon']),
	'cherry-peak': direct(
		'Cherry Peak',
		'Local roads',
		[],
		'Cherry Peak is reached on local roads UDOT does not report on.'
	),
	'brian-head': direct('Brian Head', 'SR-143 from Parowan', ['sr-143']),
	'eagle-point': direct('Eagle Point', 'SR-153 from Beaver', ['sr-153']),
	// Lake Tahoe: the last state highway into each resort.
	palisades: direct('Palisades Tahoe', 'SR-89 from Truckee or Tahoe City', ['sr-89-north']),
	northstar: direct('Northstar', 'SR-267 Brockway Summit', ['sr-267']),
	'sugar-bowl': direct('Sugar Bowl', 'I-80 Donner Summit', ['i80-donner']),
	boreal: direct('Boreal', 'I-80 Donner Summit', ['i80-donner']),
	'donner-ski-ranch': direct('Donner Ski Ranch', 'I-80 Donner Summit', ['i80-donner']),
	'tahoe-donner': direct(
		'Tahoe Donner',
		'Local roads in Truckee',
		[],
		'Tahoe Donner is reached on Truckee town roads Caltrans does not report on.'
	),
	homewood: direct('Homewood', 'SR-89 West Shore', ['sr-89-west']),
	'mt-rose': direct('Mt Rose', 'Mt Rose Highway (SR-431)', ['nv-431']),
	'diamond-peak': direct('Diamond Peak', 'SR-28 to Incline Village', ['sr-28-north', 'nv-28']),
	heavenly: direct('Heavenly', 'Kingsbury Grade or US-50 in town', ['nv-207']),
	kirkwood: direct('Kirkwood', 'Luther Pass + Carson Pass', ['sr-89-luther', 'sr-88-carson']),
	'sierra-at-tahoe': direct('Sierra-at-Tahoe', 'US-50 Echo Summit', ['us-50-echo']),
	cypress: direct('Cypress Mountain', 'Hwy 1 to Cypress Bowl Road', [
		'bc-hwy1-north-shore',
		'bc-cypress-bowl-rd'
	]),
	grouse: direct('Grouse Mountain', 'Capilano Road & Nancy Greene Way', ['bc-capilano-rd']),
	seymour: direct('Mt Seymour', 'Hwy 1 to Mt Seymour Parkway & Road', [
		'bc-hwy1-north-shore',
		'bc-mt-seymour-rd'
	])
};

const RESORT_APPROACHES: Record<ResortId, ResortRoutes> = { ...VALLEY_RESORTS, ...STATEWIDE_RESORTS };

/**
 * Route ranking. Unreported roads are treated as passable (they rank with OPEN)
 * so a missing report never forces a long detour; only CLOSED rules a route out.
 * The label still says "No report" — we never claim an unreported road is open.
 */
const SCORE: Record<Exclude<Status, 'CLOSED'>, number> = {
	OPEN: 4,
	UNKNOWN: 4,
	CAUTION: 3,
	DELAYS: 2,
	RESTRICTED: 1
};

export interface ApproachResult {
	approach: Approach;
	/** CLOSED if any leg is closed; else the worst reported issue; else UNKNOWN if any leg is unreported; else OPEN. */
	worst: Status;
	legs: { id: string; status: Status }[];
}

export interface RouteHint {
	resort: string;
	best: ApproachResult[];
	results: ApproachResult[];
	text: string;
}

function worstOf(statuses: Status[]): Status {
	// A route over roads with no UDOT coverage at all is unreported, never open.
	if (statuses.length === 0) return 'UNKNOWN';
	if (statuses.includes('CLOSED')) return 'CLOSED';
	const issues = statuses.filter((s) => s !== 'OPEN' && s !== 'UNKNOWN');
	if (issues.length)
		return issues.reduce((w, s) => (SCORE[s as keyof typeof SCORE] < SCORE[w as keyof typeof SCORE] ? s : w));
	return statuses.includes('UNKNOWN') ? 'UNKNOWN' : 'OPEN';
}

const WORD: Record<Status, string> = {
	OPEN: 'open',
	CAUTION: 'caution',
	DELAYS: 'delays',
	RESTRICTED: 'restricted',
	CLOSED: 'closed',
	UNKNOWN: 'no report'
};

export function routeHint(
	resort: ResortId,
	corridors: CorridorStatus[],
	opts: { inValley?: boolean; fastest?: string | null } = {}
): RouteHint {
	const cfg = RESORT_APPROACHES[resort];
	const by = new Map(corridors.map((c) => [c.id, c.status]));
	// Once routing has said which approach the fastest drive from here takes, that
	// one is always a candidate (the in-valley route included) and times decide.
	const valleyIsFastest = opts.fastest === cfg.valley.id && !cfg.approaches.includes(cfg.valley);
	const candidates = opts.fastest
		? valleyIsFastest
			? [cfg.valley, ...cfg.approaches]
			: cfg.approaches
		: opts.inValley
			? [cfg.valley]
			: cfg.approaches;
	const results = candidates.map((a) => {
		const legs = a.legs.map((id) => ({ id, status: by.get(id) ?? ('UNKNOWN' as Status) }));
		return { approach: a, legs, worst: worstOf(legs.map((l) => l.status)) };
	});
	const usable = results.filter((r) => r.worst !== 'CLOSED');
	if (usable.length === 0) {
		return {
			resort: cfg.name,
			best: [],
			results,
			text: `Every approach to ${cfg.name} is reported closed by UDOT right now.`
		};
	}
	const top = Math.max(...usable.map((r) => SCORE[r.worst as keyof typeof SCORE]));
	// Ties: fully reported routes before ones that include unreported roads.
	const best = usable
		.filter((r) => SCORE[r.worst as keyof typeof SCORE] === top)
		.sort((a, b) => Number(a.worst === 'UNKNOWN') - Number(b.worst === 'UNKNOWN'));
	const list = best[0].approach.name;
	const w = best[0].worst;
	const text =
		w === 'OPEN'
			? `${list}: every road on the way is reported open.`
			: w === 'UNKNOWN'
				? `${list}: no closures or issues reported (some roads have no UDOT report).`
				: `${list}: worst reported condition on the way is ${WORD[w]}.`;
	return { resort: cfg.name, best, results, text };
}

/** "New snow accumulation of 1 to 3 inches possible." — quoted verbatim from NWS text, if present. */
export function snowSentence(detailed: string): string | null {
	const m = /[^.]*\bsnow accumulation[^.]*\./i.exec(detailed);
	return m ? m[0].trim() : null;
}

export type ApproachTimes = Record<string, { minutes: number; miles: number } | null>;

/**
 * The route to suggest: the best-status approaches first (status decides),
 * then the fastest typical time among those. Never a closed or unreported one.
 */
export function pickTrip(h: RouteHint, times: ApproachTimes | null): ApproachResult | null {
	if (h.best.length === 0) return null;
	if (!times) return h.best[0];
	return [...h.best].sort(
		(a, b) => (times[a.approach.id]?.minutes ?? Infinity) - (times[b.approach.id]?.minutes ?? Infinity)
	)[0];
}
