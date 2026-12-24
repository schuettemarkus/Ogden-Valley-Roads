// Season snow depth at each ski area's nearest NRCS SNOTEL station: daily values
// since Oct 1, and all of last season for comparison. Two AWDB requests every 6 h,
// kept in its own KV key (GET /api/season) so the 2-minute snapshot stays small.
import { RESORTS } from '../../src/lib/resorts';
import { SNOTEL_STATIONS } from '../../src/lib/corridors';

const AWDB = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data';
const DAY = 86_400_000;
export const SEASON_KEY = 'season:v1';

export interface SeasonData {
	/** "2026-10-01": day 0 of this season's series. */
	seasonStart: string;
	lastSeasonStart: string;
	updatedAt: number;
	stations: Record<
		string,
		{
			name: string;
			elevationFt: number;
			/** [day since Oct 1, snow depth in inches] — this season, then last season. */
			now: [number, number][];
			last: [number, number][];
		}
	>;
}

const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Oct 1 that starts the season containing `now`, in Mountain time. The season and its
 * "last season" comparison roll over on Oct 1 — not on New Year — so Jan–Sep still
 * belong to the season that began the previous October.
 */
export function seasonStart(now: number): number {
	const d = new Date(now - 7 * 3_600_000);
	const y = d.getUTCMonth() >= 9 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
	return Date.UTC(y, 9, 1);
}

export function seasonUrls(now: number) {
	const ids = [...new Set(RESORTS.map((r) => r.snotel).filter(Boolean))].join(',');
	const start = seasonStart(now);
	const lastStart = Date.UTC(new Date(start).getUTCFullYear() - 1, 9, 1);
	const q = (b: number, e: number) =>
		`${AWDB}?stationTriplets=${ids}&elements=SNWD&duration=DAILY&beginDate=${ymd(b)}&endDate=${ymd(e)}&periodRef=END`;
	return {
		start,
		lastStart,
		now: q(start, now),
		// Through June 30, so the chart can show how last season went on from here.
		last: q(lastStart, Date.UTC(new Date(lastStart).getUTCFullYear() + 1, 5, 30))
	};
}

function series(raw: unknown, triplet: string, start: number): [number, number][] {
	if (!Array.isArray(raw)) return [];
	const st = raw.find((s: { stationTriplet?: string }) => s.stationTriplet === triplet);
	const el = st?.data?.find((d: { stationElement?: { elementCode?: string } }) => d.stationElement?.elementCode === 'SNWD');
	return ((el?.values ?? []) as { date?: string; value?: unknown }[])
		.filter((v) => typeof v.date === 'string' && typeof v.value === 'number' && v.value >= 0 && v.value < 400)
		.map((v): [number, number] => [Math.round((Date.parse(`${v.date!.slice(0, 10)}T00:00:00Z`) - start) / DAY), v.value as number])
		.filter(([d]) => d >= 0 && d < 300);
}

export function normalizeSeason(rawNow: unknown, rawLast: unknown, now: number): SeasonData {
	if (!Array.isArray(rawNow)) throw new Error('AWDB season: expected an array');
	const { start, lastStart } = seasonUrls(now);
	const stations: SeasonData['stations'] = {};
	for (const triplet of new Set(RESORTS.map((r) => r.snotel).filter((t): t is string => !!t))) {
		const meta = SNOTEL_STATIONS.find((s) => s.triplet === triplet);
		if (!meta) continue;
		stations[triplet] = {
			name: meta.name,
			elevationFt: meta.elevationFt,
			now: series(rawNow, triplet, start),
			last: series(rawLast, triplet, lastStart)
		};
	}
	if (!Object.values(stations).some((s) => s.now.length)) throw new Error('AWDB season: no station data');
	return { seasonStart: ymd(start), lastSeasonStart: ymd(lastStart), updatedAt: now, stations };
}
