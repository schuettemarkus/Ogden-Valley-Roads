import { describe, expect, it } from 'vitest';
import { SOURCE_EVERY_MIN, sourceState } from '../src/lib/shared/sources';
import { SOURCE_LABELS } from '../src/lib/shared/types';

const MIN = 60_000;
const now = Date.UTC(2026, 11, 24, 18);

describe('source status', () => {
	it('has an interval for every source', () => {
		expect(Object.keys(SOURCE_EVERY_MIN).sort()).toEqual(Object.keys(SOURCE_LABELS).sort());
	});
	it('grades freshness against the source interval', () => {
		const at = (m: number) => ({ ok: true, fetchedAt: now - m * MIN });
		expect(sourceState(undefined, 2, now)).toBe('idle');
		expect(sourceState({ ok: false, fetchedAt: null }, 2, now)).toBe('down');
		expect(sourceState(at(7), 2, now)).toBe('up'); // skipped a run or two under the UDOT budget
		expect(sourceState(at(15), 2, now)).toBe('late');
		expect(sourceState(at(30), 2, now)).toBe('down');
		expect(sourceState(at(300), 360, now)).toBe('up'); // season data: every 6 h
	});
});
