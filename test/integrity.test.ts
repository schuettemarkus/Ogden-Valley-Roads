import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../src/lib/shared/integrity';
import { recordedSnapshot } from './recorded';

describe('data integrity', () => {
	it('the recorded snapshot passes', () => {
		expect(checkIntegrity(recordedSnapshot())).toEqual([]);
	});
	it('flags OPEN without a positive source', () => {
		const s = recordedSnapshot();
		const nod = s.corridors.find((c) => c.id === 'north-ogden-divide')!;
		nod.status = 'OPEN';
		expect(checkIntegrity(s).map((p) => p.where)).toContain('corridor north-ogden-divide');
	});
	it('flags a status without any source', () => {
		const s = recordedSnapshot();
		s.corridors[0].sources = [];
		expect(checkIntegrity(s).length).toBeGreaterThan(0);
	});
});
