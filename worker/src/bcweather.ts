// BC weather. The NWS doesn't cover Canada, so the North Shore ski areas get:
//  - a point forecast from Open-Meteo (model blend that leans on Environment
//    Canada's GEM model here; free, no key; https://open-meteo.com), at each ski
//    area's elevation rather than the sea-level city, shaped like an NWS forecast
//    (day / night periods) so every weather view works unchanged;
//  - official warnings from Environment Canada's city-page file for West
//    Vancouver (MSC Datamart, https://dd.weather.gc.ca, open data, no robots
//    restrictions). The "North Shore" forecast region covers all three hills.
// Stored units stay °F and inches like everywhere else; display converts.

import type { NwsAlert, NwsPeriod, NwsPoint } from '../../src/lib/shared/types';

/** Ski-area weather points (lat/lon at the ski area, elevation in m for downscaling). */
export const BC_WX_POINTS: { key: string; name: string; lat: number; lon: number; elevationM: number }[] = [
	// Cypress: Eagle Express base area (resort lodge, ~920 m).
	{ key: 'cypress', name: 'Cypress Mountain', lat: 49.3964, lon: -123.2045, elevationM: 950 },
	// Grouse: the ski area at the Peak Chalet (~1,130 m), not the gondola base at sea level.
	{ key: 'grouse', name: 'Grouse Mountain', lat: 49.38, lon: -123.0815, elevationM: 1130 },
	// Mt Seymour: main lodge (~1,020 m).
	{ key: 'seymour', name: 'Mt Seymour', lat: 49.3667, lon: -122.9483, elevationM: 1020 }
];

export const BC_TZ = 'America/Vancouver';

export function bcForecastUrl(): string {
	const u = new URL('https://api.open-meteo.com/v1/forecast');
	u.searchParams.set('latitude', BC_WX_POINTS.map((p) => p.lat).join(','));
	u.searchParams.set('longitude', BC_WX_POINTS.map((p) => p.lon).join(','));
	u.searchParams.set('elevation', BC_WX_POINTS.map((p) => p.elevationM).join(','));
	u.searchParams.set('hourly', 'temperature_2m,weather_code,precipitation_probability,wind_speed_10m');
	u.searchParams.set('daily', 'snowfall_sum');
	u.searchParams.set('timezone', BC_TZ);
	u.searchParams.set('forecast_days', '8');
	u.searchParams.set('temperature_unit', 'fahrenheit');
	u.searchParams.set('wind_speed_unit', 'kmh');
	u.searchParams.set('precipitation_unit', 'inch');
	return u.toString();
}

/** WMO weather code → short text worded so the app's icons pick it up. */
export function wmoText(code: number, day: boolean): string {
	if (code === 0) return day ? 'Sunny' : 'Clear';
	if (code === 1) return day ? 'Mostly sunny' : 'Mostly clear';
	if (code === 2) return 'Partly cloudy';
	if (code === 3) return 'Cloudy';
	if (code === 45 || code === 48) return 'Fog';
	if (code >= 51 && code <= 55) return 'Drizzle';
	if (code === 56 || code === 57) return 'Freezing drizzle';
	if (code === 61) return 'Light rain';
	if (code === 63) return 'Rain';
	if (code === 65) return 'Heavy rain';
	if (code === 66 || code === 67) return 'Freezing rain';
	if (code === 71) return 'Light snow';
	if (code === 73) return 'Snow';
	if (code === 75) return 'Heavy snow';
	if (code === 77) return 'Snow grains';
	if (code >= 80 && code <= 82) return 'Rain showers';
	if (code === 85 || code === 86) return 'Snow showers';
	if (code >= 95) return 'Thunderstorms';
	return 'Cloudy';
}

// How much a code says about the period: thunder > snow > freezing > rain > drizzle > fog > cloud.
function weight(c: number): number {
	if (c >= 95) return 90;
	if (c === 75 || c === 86) return 85;
	if (c === 73 || c === 85) return 80;
	if (c === 71 || c === 77) return 75;
	if (c === 66 || c === 67 || c === 56 || c === 57) return 70;
	if (c === 65 || c === 82) return 65;
	if (c === 63 || c === 81) return 60;
	if (c === 61 || c === 80) return 55;
	if (c >= 51 && c <= 55) return 50;
	if (c === 45 || c === 48) return 40;
	return c; // 0–3: more cloud = more weight
}

type RawPoint = {
	hourly?: {
		time?: string[];
		temperature_2m?: (number | null)[];
		weather_code?: (number | null)[];
		precipitation_probability?: (number | null)[];
		wind_speed_10m?: (number | null)[];
	};
	hourly_units?: { temperature_2m?: string; wind_speed_10m?: string };
	daily?: { time?: string[]; snowfall_sum?: (number | null)[] };
	daily_units?: { snowfall_sum?: string };
};

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dow = (date: string) => WEEKDAY[new Date(`${date}T12:00:00Z`).getUTCDay()];
const offsetIso = (local: string, offsetSec: number) => {
	const sign = offsetSec < 0 ? '-' : '+';
	const a = Math.abs(offsetSec);
	return `${local}:00${sign}${String(Math.floor(a / 3600)).padStart(2, '0')}:${String((a % 3600) / 60).padStart(2, '0')}`;
};

/**
 * Hourly model data → NWS-style 12 h periods (day 06–18, night 18–06 local), starting
 * with the one in progress. `nowLocal` is the current local time "YYYY-MM-DDTHH:MM".
 */
export function periodsFrom(raw: RawPoint & { utc_offset_seconds?: number }, nowLocal: string): NwsPeriod[] {
	const h = raw.hourly;
	if (
		!h?.time?.length ||
		raw.hourly_units?.temperature_2m !== '°F' ||
		raw.hourly_units?.wind_speed_10m !== 'km/h'
	)
		throw new Error('Open-Meteo BC: unexpected payload or units');
	const off = raw.utc_offset_seconds ?? -8 * 3600;
	const today = nowLocal.slice(0, 10);
	// Group hours into blocks keyed by the block's start.
	const blocks = new Map<string, number[]>();
	h.time.forEach((t, i) => {
		const hr = Number(t.slice(11, 13));
		const date = t.slice(0, 10);
		let key: string;
		if (hr >= 6 && hr < 18) key = `${date}T06`;
		else if (hr >= 18) key = `${date}T18`;
		else {
			const prev = new Date(`${date}T12:00:00Z`);
			prev.setUTCDate(prev.getUTCDate() - 1);
			key = `${prev.toISOString().slice(0, 10)}T18`;
		}
		(blocks.get(key) ?? blocks.set(key, []).get(key)!).push(i);
	});
	const periods: NwsPeriod[] = [];
	for (const [key, idx] of [...blocks.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
		const isDay = key.endsWith('T06');
		const end = (() => {
			const d = new Date(`${key.slice(0, 10)}T12:00:00Z`);
			if (!isDay) d.setUTCDate(d.getUTCDate() + 1);
			return `${d.toISOString().slice(0, 10)}T${isDay ? '18' : '06'}`;
		})();
		if (end <= nowLocal.slice(0, 13)) continue;
		if (idx.length < 6) continue; // partial block at the end of the forecast
		const nums = (a: (number | null)[] | undefined) =>
			idx.map((i) => a?.[i]).filter((v): v is number => typeof v === 'number');
		const temps = nums(h.temperature_2m);
		const codes = nums(h.weather_code);
		const pops = nums(h.precipitation_probability);
		const winds = nums(h.wind_speed_10m);
		if (!temps.length || !codes.length) continue;
		// Wet codes need at least two hours to name the period; otherwise the commonest sky.
		const count = new Map<number, number>();
		for (const c of codes) count.set(c, (count.get(c) ?? 0) + 1);
		const wet = [...count].filter(([c, n]) => c >= 45 && n >= 2).sort((a, b) => weight(b[0]) - weight(a[0]));
		const code = wet.length
			? wet[0][0]
			: [...count].sort((a, b) => b[1] - a[1] || weight(b[0]) - weight(a[0]))[0][0];
		const date = key.slice(0, 10);
		// After midnight the night in progress is "Overnight" (as the NWS words it), then Today, Tonight.
		const name = isDay
			? date === today
				? 'Today'
				: dow(date)
			: date === today
				? 'Tonight'
				: date < today
					? 'Overnight'
					: `${dow(date)} Night`;
		const short = wmoText(code, isDay);
		const pop = pops.length ? Math.max(...pops) : null;
		const wind = winds.length ? Math.round(Math.max(...winds) / 5) * 5 : null;
		const windSpeed = wind === null ? null : wind < 10 ? 'Light wind' : `Wind up to ${wind} km/h`;
		const start = key < nowLocal.slice(0, 13) ? nowLocal.slice(0, 13) : key;
		periods.push({
			name,
			startTime: offsetIso(`${start.slice(0, 10)}T${start.slice(11, 13)}:00`, off),
			isDaytime: isDay,
			temperature: Math.round(isDay ? Math.max(...temps) : Math.min(...temps)),
			temperatureUnit: 'F',
			windSpeed,
			shortForecast: short,
			detailedForecast: [
				short + '.',
				pop !== null ? `Chance of precipitation ${pop}%.` : '',
				windSpeed ? `${windSpeed}.` : ''
			]
				.filter(Boolean)
				.join(' '),
			precipChance: pop
		});
		if (periods.length === 14) break;
	}
	if (!periods.length) throw new Error('Open-Meteo BC: no forecast periods');
	return periods;
}

/** Daily model snowfall from today for 7 days. */
export function snow7From(
	raw: RawPoint,
	today: string
): { inches: number; days: { date: string; inches: number }[] } {
	const d = raw.daily;
	if (!d?.time || raw.daily_units?.snowfall_sum !== 'inch')
		throw new Error('Open-Meteo BC: unexpected daily units');
	const days = d.time
		.map((date, i) => ({ date, v: d.snowfall_sum?.[i] }))
		.filter((x) => x.date >= today)
		.slice(0, 7);
	if (days.length < 7 || days.some((x) => typeof x.v !== 'number'))
		throw new Error('Open-Meteo BC: snowfall incomplete');
	const out = days.map((x) => ({ date: x.date, inches: Math.round((x.v as number) * 10) / 10 }));
	return { inches: Math.round(out.reduce((s, x) => s + x.inches, 0) * 10) / 10, days: out };
}

export function localNow(now: number, tz = BC_TZ): string {
	const p = Object.fromEntries(
		new Intl.DateTimeFormat('en-CA', {
			timeZone: tz,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23'
		})
			.formatToParts(now)
			.map((x) => [x.type, x.value])
	);
	return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** The whole Open-Meteo response (one entry per BC_WX_POINTS) → forecast + snow per point key. */
export function normalizeBCForecast(
	raw: unknown,
	now: number
): Record<string, Pick<NwsPoint, 'forecast' | 'snow7d'>> {
	const list = (Array.isArray(raw) ? raw : [raw]) as (RawPoint & { utc_offset_seconds?: number })[];
	if (list.length !== BC_WX_POINTS.length)
		throw new Error(`Open-Meteo BC: ${list.length} locations, expected ${BC_WX_POINTS.length}`);
	const out: Record<string, Pick<NwsPoint, 'forecast' | 'snow7d'>> = {};
	list.forEach((x, i) => {
		// Local time from the offset the data itself reports: BC moved to permanent
		// UTC−7 in 2026 and older time-zone databases (incl. some runtimes) still say −8.
		const nowLocal =
			typeof x.utc_offset_seconds === 'number'
				? new Date(now + x.utc_offset_seconds * 1000).toISOString().slice(0, 16)
				: localNow(now);
		out[BC_WX_POINTS[i].key] = {
			forecast: { updated: null, fetchedAt: now, periods: periodsFrom(x, nowLocal) },
			snow7d: { ...snow7From(x, nowLocal.slice(0, 10)), updated: null, fetchedAt: now }
		};
	});
	return out;
}

// ---- Environment Canada warnings (city page XML, MSC Datamart) ----

/** West Vancouver city page: forecast region "Metro Vancouver - North Shore". */
export const EC_SITE = 's0000865';
export const EC_DIR = 'https://dd.weather.gc.ca/today/citypage_weather/BC/';

/** Newest English file for the site in an hour-directory listing, or null. */
export function latestCitypageFile(listing: string, site = EC_SITE): string | null {
	const re = new RegExp(`href="([0-9T.Z]+_MSC_CitypageWeather_${site}_en\\.xml)"`, 'g');
	const files = [...listing.matchAll(re)].map((m) => m[1]).sort();
	return files.at(-1) ?? null;
}

const decode = (s: string) =>
	s
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'");

const tsToIso = (ts: string) =>
	/^\d{14}$/.test(ts)
		? `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}T${ts.slice(8, 10)}:${ts.slice(10, 12)}:${ts.slice(12, 14)}Z`
		: null;

/** Active warnings, watches, advisories and statements from a city-page XML file. */
export function ecWarnings(xml: string): { region: string; alerts: NwsAlert[] } {
	if (!/<siteData[\s>]/.test(xml)) throw new Error('Environment Canada: not a city page file');
	const region = decode(xml.match(/<region>([^<]*)<\/region>/)?.[1] ?? '');
	const block = xml.match(/<warnings[^>]*>([\s\S]*?)<\/warnings>/)?.[1] ?? '';
	const alerts: NwsAlert[] = [];
	for (const m of block.matchAll(/<event\b([^>]*)>([\s\S]*?)<\/event>/g)) {
		const attr = (n: string) => decode(m[1].match(new RegExp(`\\b${n}="([^"]*)"`))?.[1] ?? '');
		const type = attr('type').toLowerCase();
		if (!type || type === 'ended') continue;
		const desc = attr('description'); // "YELLOW WARNING - COASTAL FLOODING"
		const hazard = (desc.split(' - ').slice(1).join(' - ') || desc).trim().toLowerCase();
		const event = `${hazard.charAt(0).toUpperCase()}${hazard.slice(1)} ${type}`.replace(/\s+/g, ' ');
		const colour = attr('alertColourLevel').toLowerCase();
		const issued = tsToIso(
			m[2].match(/<dateTime name="eventIssue" zone="UTC"[\s\S]*?<timeStamp>(\d{14})<\/timeStamp>/)?.[1] ?? ''
		);
		const url = attr('url');
		alerts.push({
			id: `ec:${url.split('#')[1] ?? desc}:${hazard}`,
			event,
			headline: `${event} — Environment Canada`,
			severity:
				colour === 'red'
					? 'Extreme'
					: colour === 'orange'
						? 'Severe'
						: colour === 'yellow'
							? 'Moderate'
							: null,
			onset: issued,
			ends: tsToIso(attr('expiryTime')),
			sent: issued,
			description: `Environment Canada ${type} for ${region || 'the North Shore'}. Full details: ${url || 'weather.gc.ca'}`,
			instruction: null
		});
	}
	return { region, alerts };
}
