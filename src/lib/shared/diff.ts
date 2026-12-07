import type { CorridorStatus, Status } from './types';

export interface StatusChange {
	corridorId: string;
	from: Status;
	to: Status;
	reason: string;
	/** True when a corridor goes from CLOSED/RESTRICTED to anything better. */
	reopened: boolean;
}

const RANK: Record<Status, number> = {
	CLOSED: 0,
	RESTRICTED: 1,
	DELAYS: 2,
	CAUTION: 3,
	OPEN: 4,
	UNKNOWN: -1
};

/**
 * Status changes between two snapshots. Transitions to or from UNKNOWN are
 * not reported: a feed outage must not page anyone, and recovering from one
 * is not news.
 */
export function diffStatuses(prev: CorridorStatus[], next: CorridorStatus[]): StatusChange[] {
	const before = new Map(prev.map((c) => [c.id, c.status]));
	const changes: StatusChange[] = [];
	for (const c of next) {
		const from = before.get(c.id);
		if (from === undefined || from === c.status) continue;
		if (from === 'UNKNOWN' || c.status === 'UNKNOWN') continue;
		changes.push({
			corridorId: c.id,
			from,
			to: c.status,
			reason: c.reason,
			reopened: RANK[from] <= RANK.RESTRICTED && RANK[c.status] > RANK[from]
		});
	}
	return changes;
}
