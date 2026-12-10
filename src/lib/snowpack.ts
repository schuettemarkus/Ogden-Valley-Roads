// Snowpack page helpers: which region and ski areas a SNOTEL station belongs to,
// and statewide comparisons. Pure functions over the snapshot (no invented values).
import { REGIONS } from './regions';
import { UTAH_RESORT_SNOW } from './corridors';
import type { SnowStation } from './shared/types';

export const OTHER_REGION = 'Southern Utah';

export function regionOf(triplet: string): string {
	return REGIONS.find((r) => r.snotel.includes(triplet))?.name ?? OTHER_REGION;
}

/** Ski areas whose nearest SNOTEL station this is. */
export function resortsNear(triplet: string): string[] {
	return UTAH_RESORT_SNOW.filter((x) => x.triplet === triplet).map((x) => x.resort);
}

/** SWE as a percentage of the NRCS median for the date, or null without a median. */
export function pctOfMedian(s: SnowStation): number | null {
	if (s.sweIn == null || !s.sweMedianIn) return null;
	return Math.round((s.sweIn / s.sweMedianIn) * 100);
}

const median = (xs: number[]) => {
	if (!xs.length) return null;
	const v = [...xs].sort((a, b) => a - b);
	const m = Math.floor(v.length / 2);
	return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

export function summary(stations: SnowStation[]) {
	const pcts = stations.map(pctOfMedian).filter((x): x is number => x !== null);
	const ly = stations.filter((s) => s.depthIn !== null && s.lastYear?.depthIn != null);
	const diffs = ly.map((s) => s.depthIn! - s.lastYear!.depthIn!);
	return {
		/** Median across stations of each station's % of its own median. */
		pctMedian: median(pcts) === null ? null : Math.round(median(pcts)!),
		withMedian: pcts.length,
		deeperThanLastYear: diffs.filter((d) => d > 0).length,
		comparedLastYear: diffs.length,
		avgDiffLastYear: diffs.length ? Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length) : null
	};
}

/** "04-07" → "Apr 7" */
export function monthDay(mmdd: string): string {
	const [m, d] = mmdd.split('-').map(Number);
	return new Date(Date.UTC(2001, m - 1, d)).toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC'
	});
}
