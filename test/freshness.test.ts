import { describe, expect, it } from 'vitest';
import { freshness } from '../src/lib/shared/freshness';
import { CAPTURED_AT, recordedSnapshot } from './recorded';

const M = 60_000;
describe('freshness', () => {
	const s = recordedSnapshot();
	it('fresh → delayed → failing → unavailable', () => {
		expect(freshness(s, CAPTURED_AT + 1 * M)).toBe('fresh');
		expect(freshness(s, CAPTURED_AT + 6 * M)).toBe('delayed');
		expect(freshness(s, CAPTURED_AT + 16 * M)).toBe('failing');
		expect(freshness(s, CAPTURED_AT + 31 * M)).toBe('unavailable');
	});
	it('failing when UDOT is down even if snapshots keep coming', () => {
		const t = CAPTURED_AT + 20 * M;
		expect(freshness({ ...s, generatedAt: t - M }, t)).toBe('failing');
	});
	it('no snapshot or never-fetched core feeds → unavailable', () => {
		expect(freshness(null, CAPTURED_AT)).toBe('unavailable');
		expect(freshness({ ...s, sources: {} }, CAPTURED_AT)).toBe('unavailable');
	});
});
