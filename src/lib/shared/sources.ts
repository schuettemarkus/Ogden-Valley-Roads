// How often the poller refreshes each source (minutes), mirroring worker/src/poll.ts.
// The status page and /api/health use it to tell "fresh" from "late".
import type { SourceName } from './types.ts';

export const SOURCE_EVERY_MIN: Record<SourceName, number> = {
	'udot-events': 2,
	'udot-roadconditions': 2,
	'udot-messagesigns': 2,
	'udot-alerts': 2,
	'udot-servicevehicles': 2,
	'udot-weatherstations': 10,
	'udot-mountainpasses': 10,
	'udot-cameras': 30,
	'udot-futuredrivingconditions': 30,
	'ov-notices': 2,
	'ov-parking': 2,
	'nws-forecast': 2,
	'nws-alerts': 2,
	'nws-snowfall': 10,
	'nrcs-snotel': 30,
	'nrcs-season': 360,
	'nac-avalanche': 30,
	'open-meteo': 180,
	'ski-utah': 30,
	'caltrans-cc': 4,
	'caltrans-lcs': 10,
	'caltrans-cctv': 60,
	'resort-sites': 30,
	'drivebc-events': 4,
	'drivebc-webcams': 60,
	avcan: 30,
	'bc-forecast': 30,
	'ec-warnings': 10
};

export type SourceState = 'up' | 'late' | 'down' | 'idle';

/**
 * Up: refreshed within about two intervals (UDOT calls are budgeted per run, so the
 * 2-minute feeds can skip a run). Late: within six. Down: older, or never fetched.
 */
export function sourceState(
	h: { ok: boolean; fetchedAt: number | null } | undefined,
	everyMin: number,
	now: number
): SourceState {
	if (!h) return 'idle';
	if (!h.fetchedAt) return 'down';
	const age = (now - h.fetchedAt) / 60_000;
	if (age <= everyMin * 2 + 4) return 'up';
	if (age <= everyMin * 6 + 10) return 'late';
	return 'down';
}
