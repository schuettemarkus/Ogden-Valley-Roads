// NRCS SNOTEL (AWDB REST API, no key): snow depth, SWE and air temperature.
import { SNOTEL_STATIONS } from '../../src/lib/corridors';
import type { SnowStation } from '../../src/lib/shared/types';

export const AWDB = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data';
type Raw = Record<string, any>;

/** AWDB reports station-local standard time ("2026-12-07 10:00"); Utah stations use MST (UTC−7). */
export function awdbTime(s: unknown): number | null {
	if (typeof s !== 'string') return null;
	const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?$/.exec(s.trim());
	if (!m) return null;
	return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0) + 7, +(m[5] ?? 0));
}

const ymd = (ms: number) => new Date(ms - 7 * 3_600_000).toISOString().slice(0, 10);

export function snotelUrls(now: number) {
	const ids = SNOTEL_STATIONS.map((s) => s.triplet).join(',');
	return {
		// centralTendencyType=MEDIAN adds NRCS's median SWE per date and the median peak.
		daily: `${AWDB}?stationTriplets=${ids}&elements=SNWD,WTEQ&duration=DAILY&beginDate=${ymd(now - 9 * 86_400_000)}&endDate=${ymd(now)}&periodRef=END&centralTendencyType=MEDIAN`,
		// The same dates one year earlier, for "this day last year".
		lastYear: `${AWDB}?stationTriplets=${ids}&elements=SNWD,WTEQ&duration=DAILY&beginDate=${ymd(now - 367 * 86_400_000)}&endDate=${ymd(now - 364 * 86_400_000)}&periodRef=END`,
		hourly: `${AWDB}?stationTriplets=${ids}&elements=SNWD,TOBS&duration=HOURLY&beginDate=${ymd(now - 86_400_000)}&endDate=${ymd(now)}%2023:59`
	};
}

function series(raw: Raw[], triplet: string, code: string): { t: number; v: number }[] {
	const st = raw.find((s) => s.stationTriplet === triplet);
	const el = st?.data?.find((d: Raw) => d.stationElement?.elementCode === code);
	return (el?.values ?? [])
		.map((x: Raw) => ({ t: awdbTime(x.date), v: typeof x.value === 'number' ? x.value : null }))
		.filter((x: { t: number | null; v: number | null }) => x.t !== null && x.v !== null) as {
		t: number;
		v: number;
	}[];
}

function element(raw: Raw[], triplet: string, code: string): Raw | undefined {
	return raw
		.find((s) => s.stationTriplet === triplet)
		?.data?.find((d: Raw) => d.stationElement?.elementCode === code);
}
const dateOf = (ms: number) => new Date(ms - 7 * 3_600_000).toISOString().slice(0, 10);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function normalizeSnotel(
	daily: unknown,
	hourly: unknown,
	now: number,
	lastYear: unknown = null
): SnowStation[] {
	if (!Array.isArray(daily) || !Array.isArray(hourly)) throw new Error('SNOTEL: expected arrays');
	return SNOTEL_STATIONS.map((st) => {
		const hDepth = series(hourly, st.triplet, 'SNWD').filter((x) => x.t <= now + 5 * 60_000);
		const hTemp = series(hourly, st.triplet, 'TOBS').filter((x) => x.t <= now + 5 * 60_000);
		const dDepth = series(daily, st.triplet, 'SNWD');
		const swe = series(daily, st.triplet, 'WTEQ').at(-1)?.v ?? null;
		const latest = hDepth.at(-1) ?? null;
		const depth = latest?.v ?? dDepth.at(-1)?.v ?? null;
		// Compare against the daily value 1 and 7 days before the latest daily value.
		const lastDaily = dDepth.at(-1);
		const back = (days: number) =>
			lastDaily
				? dDepth.find((x) => Math.abs(x.t - (lastDaily.t - days * 86_400_000)) < 3_600_000)
				: undefined;
		const d1 = back(1);
		const d7 = back(7);
		// Median SWE for the latest daily date, and the median seasonal peak (NRCS).
		const wteq = element(daily as Raw[], st.triplet, 'WTEQ');
		const lastSweRow = (wteq?.values ?? []).filter((x: Raw) => num(x.value) !== null).at(-1);
		const peak = wteq?.timingCentralTendencies?.medianPeak;
		const lastDate = lastDaily ? dateOf(lastDaily.t) : null;
		// Same calendar date a year earlier.
		const lyDate = lastDate ? `${+lastDate.slice(0, 4) - 1}${lastDate.slice(4)}` : null;
		const lyVal = (code: string) =>
			Array.isArray(lastYear) && lyDate
				? num(
						(element(lastYear as Raw[], st.triplet, code)?.values ?? []).find((x: Raw) => x.date === lyDate)
							?.value
					)
				: null;
		const ly = lyDate ? { date: lyDate, depthIn: lyVal('SNWD'), sweIn: lyVal('WTEQ') } : null;
		return {
			...st,
			depthIn: depth,
			tempF: hTemp.at(-1)?.v ?? null,
			readingAt: latest?.t ?? lastDaily?.t ?? null,
			depthChange24h: lastDaily && d1 ? lastDaily.v - d1.v : null,
			depthChange7d: lastDaily && d7 ? lastDaily.v - d7.v : null,
			sweIn: swe,
			sweMedianIn: num(lastSweRow?.median),
			medianPeak:
				peak && num(peak.value) !== null && peak.month && peak.day
					? {
							sweIn: Math.round(peak.value * 10) / 10,
							date: `${String(peak.month).padStart(2, '0')}-${String(peak.day).padStart(2, '0')}`
						}
					: null,
			lastYear: ly && (ly.depthIn !== null || ly.sweIn !== null) ? ly : null,
			depthDaily: dDepth.map((x) => ({ date: dateOf(x.t), in: x.v }))
		};
	});
}
