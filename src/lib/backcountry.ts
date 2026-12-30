// Backcountry morning report: pure helpers over snapshot data. Nothing here
// invents a value — every figure comes from a named source, or is null.
import { localDate } from './tz.ts';
import { REGIONS, type Region } from '#lib/regions.ts';
import type { AvalancheZone, NwsPeriod, SnowStation } from '#lib/shared/types.ts';

/** Mountain-time calendar date (YYYY-MM-DD). Utah ski season is all MST (UTC−7). */
/** Calendar day in the region's timezone (name kept from the Utah-only days). */
export const mtDate = (t: number) => localDate(t);

/** The region whose data (stations, weather, roads) backs a UAC zone, preferring yours. */
export function regionForZone(zone: string, mine: Region): Region | null {
	if (mine.avalanche === zone) return mine;
	return REGIONS.find((r) => r.avalanche === zone) ?? null;
}

export type Issue =
	| { state: 'today'; issuedAt: number; until: number | null }
	| { state: 'earlier'; issuedAt: number; until: number | null }
	| { state: 'none' };

/**
 * Is the zone's rating today's forecast? UAC posts each morning (usually 6–7:30 AM);
 * before that, the feed still carries yesterday's.
 */
export function issueOf(z: AvalancheZone | null, now: number): Issue {
	if (!z || z.level < 0 || !z.validFrom) return { state: 'none' };
	return {
		state: mtDate(z.validFrom) === mtDate(now) ? 'today' : 'earlier',
		issuedAt: z.validFrom,
		until: z.validUntil
	};
}

export interface Overnight {
	/** Largest 24 h depth gain among the stations (≥ 1″ counts as new snow). */
	newSnow: { inches: number; station: SnowStation } | null;
	/** Coldest 12 h low among the stations. */
	low: { f: number; at: number | null; station: SnowStation } | null;
	/** Highest station's current temperature and its change over 24 h. */
	upper: { f: number; change: number | null; station: SnowStation } | null;
	/** New snow water at the station with the new snow, and the implied density. */
	water: { inches: number; densityPct: number | null } | null;
	/** Latest reading time across the stations. */
	readAt: number | null;
	stations: SnowStation[];
}

export function overnight(all: SnowStation[], triplets: string[]): Overnight {
	const st = all.filter((s) => triplets.includes(s.triplet));
	const gains = st
		.map((s) => ({ s, d: s.overnight?.depthChange24hIn ?? s.depthChange24h }))
		.filter((x): x is { s: SnowStation; d: number } => x.d !== null && x.d !== undefined)
		.sort((a, b) => b.d - a.d);
	const top = gains[0] && gains[0].d >= 1 ? gains[0] : null;
	const lows = st
		.filter((s) => s.overnight?.lowF != null)
		.sort((a, b) => a.overnight!.lowF! - b.overnight!.lowF!);
	const high = st.filter((s) => s.tempF !== null).sort((a, b) => b.elevationFt - a.elevationFt)[0];
	const swe = top?.s.overnight?.sweChange24hIn ?? null;
	const water =
		top && swe !== null && swe > 0
			? {
					inches: swe,
					// Density only when there's enough new snow to make the ratio meaningful.
					densityPct: top.d >= 2 ? Math.round((swe / top.d) * 100) : null
				}
			: null;
	return {
		newSnow: top ? { inches: top.d, station: top.s } : null,
		low: lows[0]
			? { f: Math.round(lows[0].overnight!.lowF!), at: lows[0].overnight!.lowAt, station: lows[0] }
			: null,
		upper: high
			? {
					f: Math.round(high.tempF!),
					change:
						high.overnight?.temp24hAgoF != null ? Math.round(high.tempF! - high.overnight.temp24hAgoF) : null,
					station: high
				}
			: null,
		water,
		readAt: st.reduce<number | null>(
			(m, s) => (s.readingAt && (!m || s.readingAt > m) ? s.readingAt : m),
			null
		),
		stations: st
	};
}

/** Plain words for a new-snow density (water ÷ depth). */
export function densityWord(pct: number): string {
	if (pct < 7) return 'very light, blower';
	if (pct < 11) return 'light';
	if (pct < 15) return 'medium';
	if (pct < 20) return 'dense';
	return 'heavy, wet';
}

/** Today's daytime period and the night after it, from an NWS text forecast. */
export function todayPeriods(periods: NwsPeriod[], now: number) {
	const today = mtDate(now);
	const day = periods.find((p) => p.isDaytime && p.startTime.slice(0, 10) === today) ?? null;
	const night = periods.find((p) => !p.isDaytime && p.startTime.slice(0, 10) >= today) ?? null;
	return { day, night };
}

/** "West wind 8 to 12 mph, gusts to 25" → just the wind sentences, verbatim. */
export function windSentence(detailed: string): string | null {
	const s = detailed
		.split(/(?<=\.)\s+/)
		.filter((x) => /\bwinds?\b/i.test(x) && !/chill/i.test(x))
		.join(' ')
		.trim();
	return s || null;
}
