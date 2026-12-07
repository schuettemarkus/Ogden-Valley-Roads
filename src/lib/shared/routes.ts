// "Best route to the resort", derived only from corridor statuses.
// No drive times: UDOT publishes none for these roads.

import type { CorridorStatus, Status } from './types';

export interface Approach {
	id: string;
	name: string;
	/** Corridors driven, in order. Every leg must be reported for the route to count. */
	legs: string[];
}

export type ResortId = 'snowbasin' | 'powder-mountain' | 'nordic-valley';

export const RESORT_APPROACHES: Record<ResortId, { name: string; approaches: Approach[]; note?: string }> = {
	snowbasin: {
		name: 'Snowbasin',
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
		approaches: [
			{ id: 'divide', name: 'North Ogden Divide', legs: ['north-ogden-divide'] },
			{ id: 'ogden-canyon', name: 'Ogden Canyon', legs: ['ogden-canyon'] },
			{ id: 'trappers', name: 'Weber Canyon + Trappers Loop', legs: ['weber-canyon', 'trappers-loop'] }
		],
		note: 'The last miles through Eden and Liberty (SR-162 / Nordic Valley Road) have no UDOT report.'
	}
};

const SCORE: Record<Exclude<Status, 'UNKNOWN' | 'CLOSED'>, number> = {
	OPEN: 4,
	CAUTION: 3,
	DELAYS: 2,
	RESTRICTED: 1
};

export interface ApproachResult {
	approach: Approach;
	/** Worst leg status; UNKNOWN if any leg is unreported, CLOSED if any leg is closed. */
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
	if (statuses.includes('CLOSED')) return 'CLOSED';
	if (statuses.includes('UNKNOWN')) return 'UNKNOWN';
	return statuses.reduce<Status>(
		(w, s) => (SCORE[s as keyof typeof SCORE] < SCORE[w as keyof typeof SCORE] ? s : w),
		'OPEN'
	);
}

const WORD: Record<Status, string> = {
	OPEN: 'open',
	CAUTION: 'caution',
	DELAYS: 'delays',
	RESTRICTED: 'restricted',
	CLOSED: 'closed',
	UNKNOWN: 'no report'
};

export function routeHint(resort: ResortId, corridors: CorridorStatus[]): RouteHint {
	const cfg = RESORT_APPROACHES[resort];
	const by = new Map(corridors.map((c) => [c.id, c.status]));
	const results = cfg.approaches.map((a) => {
		const legs = a.legs.map((id) => ({ id, status: by.get(id) ?? ('UNKNOWN' as Status) }));
		return { approach: a, legs, worst: worstOf(legs.map((l) => l.status)) };
	});
	const usable = results.filter((r) => r.worst !== 'CLOSED' && r.worst !== 'UNKNOWN');
	if (usable.length === 0) {
		return {
			resort: cfg.name,
			best: [],
			results,
			text: `No approach to ${cfg.name} is fully reported open by UDOT right now.`
		};
	}
	const top = Math.max(...usable.map((r) => SCORE[r.worst as keyof typeof SCORE]));
	const best = usable.filter((r) => SCORE[r.worst as keyof typeof SCORE] === top);
	const names = best.map((b) => b.approach.name);
	const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
	const text =
		best[0].worst === 'OPEN'
			? `${list}: every road on the way is reported open.`
			: `${list}: worst reported condition on the way is ${WORD[best[0].worst]}.`;
	return { resort: cfg.name, best, results, text };
}

/** "New snow accumulation of 1 to 3 inches possible." — quoted verbatim from NWS text, if present. */
export function snowSentence(detailed: string): string | null {
	const m = /[^.]*\bsnow accumulation[^.]*\./i.exec(detailed);
	return m ? m[0].trim() : null;
}
