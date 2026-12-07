import type { Snapshot } from './types';

export type Freshness = 'fresh' | 'delayed' | 'failing' | 'unavailable';

export const FRESH_MS = 5 * 60_000;
export const FAILING_MS = 15 * 60_000;
export const UNAVAILABLE_MS = 30 * 60_000;

/** When the core UDOT feeds (events + road conditions) were last fetched OK. */
export function coreFetchedAt(s: Snapshot): number | null {
	const a = s.sources['udot-events']?.fetchedAt ?? null;
	const b = s.sources['udot-roadconditions']?.fetchedAt ?? null;
	if (a === null || b === null) return null;
	return Math.min(a, b);
}

/**
 * fresh: snapshot < 5 min old · delayed: older · failing: UDOT failing 15+ min ·
 * unavailable: core data > 30 min old (statuses are greyed out).
 */
export function freshness(s: Snapshot | null, now: number): Freshness {
	if (!s) return 'unavailable';
	const core = coreFetchedAt(s);
	if (core === null) return 'unavailable';
	const coreAge = now - core;
	const snapAge = now - s.generatedAt;
	if (coreAge > UNAVAILABLE_MS || snapAge > UNAVAILABLE_MS) return 'unavailable';
	if (coreAge >= FAILING_MS) return 'failing';
	if (snapAge >= FRESH_MS) return 'delayed';
	return 'fresh';
}
