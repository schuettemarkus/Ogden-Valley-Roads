// Sunrise, sunset and civil first light from the NOAA solar position equations
// (the "sunrise equation" with refraction, accurate to about a minute at Utah latitudes).
// Pure arithmetic on the date and coordinates — no data source involved.
import { localDate } from './tz.ts';

const RAD = Math.PI / 180;

/** UTC ms when the sun's centre is `altitude` degrees above the horizon, morning or evening. */
function sunTime(
	dayUtc: number,
	lat: number,
	lon: number,
	altitude: number,
	morning: boolean
): number | null {
	// Julian day number at local noon, from https://en.wikipedia.org/wiki/Sunrise_equation
	const jd = dayUtc / 86_400_000 + 2440587.5;
	const n = Math.round(jd - 2451545.0 + 0.0008);
	const jStar = n - lon / 360;
	const M = (357.5291 + 0.98560028 * jStar) % 360;
	const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
	const L = (M + C + 180 + 102.9372) % 360;
	const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * L * RAD);
	const decl = Math.asin(Math.sin(L * RAD) * Math.sin(23.4397 * RAD));
	const cosH =
		(Math.sin(altitude * RAD) - Math.sin(lat * RAD) * Math.sin(decl)) /
		(Math.cos(lat * RAD) * Math.cos(decl));
	if (cosH < -1 || cosH > 1) return null;
	const H = Math.acos(cosH) / RAD;
	const j = jTransit + (morning ? -H : H) / 360;
	return Math.round((j - 2440587.5) * 86_400_000);
}

export interface Daylight {
	firstLight: number | null;
	sunrise: number | null;
	sunset: number | null;
	lastLight: number | null;
	/** Minutes between sunrise and sunset. */
	minutes: number | null;
}

/** Daylight for the Mountain-time calendar day containing `now`. */
export function daylight(now: number, lat: number, lon: number): Daylight {
	// ~Noon in the mountain west of today's local date, so the calculation lands on the right day.
	const [y, m, d] = localDate(now).split('-').map(Number);
	const noon = Date.UTC(y, m - 1, d, 19);
	const sunrise = sunTime(noon, lat, lon, -0.833, true);
	const sunset = sunTime(noon, lat, lon, -0.833, false);
	return {
		firstLight: sunTime(noon, lat, lon, -6, true),
		sunrise,
		sunset,
		lastLight: sunTime(noon, lat, lon, -6, false),
		minutes: sunrise && sunset ? Math.round((sunset - sunrise) / 60_000) : null
	};
}
