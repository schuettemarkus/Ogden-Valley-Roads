import { describe, expect, it } from 'vitest';
import { diffStatuses } from '../src/lib/shared/diff';
import type { CorridorStatus, Status } from '../src/lib/shared/types';

const c = (id: string, status: Status): CorridorStatus => ({
	id,
	status,
	reason: status,
	condition: null,
	eventIds: [],
	noticeIds: [],
	delayNote: null,
	sources: [],
	lastUpdated: 1
});

describe('diffStatuses', () => {
	it('reports changes and flags reopenings', () => {
		const d = diffStatuses(
			[c('a', 'OPEN'), c('b', 'CLOSED'), c('x', 'OPEN')],
			[c('a', 'CLOSED'), c('b', 'OPEN'), c('x', 'OPEN')]
		);
		expect(d).toEqual([
			{ corridorId: 'a', from: 'OPEN', to: 'CLOSED', reason: 'CLOSED', reopened: false },
			{ corridorId: 'b', from: 'CLOSED', to: 'OPEN', reason: 'OPEN', reopened: true }
		]);
	});
	it('ignores transitions to/from UNKNOWN and new corridors', () => {
		expect(
			diffStatuses([c('a', 'OPEN'), c('b', 'UNKNOWN')], [c('a', 'UNKNOWN'), c('b', 'CLOSED'), c('n', 'OPEN')])
		).toEqual([]);
	});
	it('RESTRICTED → CAUTION counts as reopening', () => {
		expect(diffStatuses([c('a', 'RESTRICTED')], [c('a', 'CAUTION')])[0].reopened).toBe(true);
	});
});
