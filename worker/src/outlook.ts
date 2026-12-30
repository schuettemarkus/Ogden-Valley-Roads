// 16-day daily outlook per ski area from Open-Meteo (weather-model blend, free,
// no key; https://open-meteo.com). One request covers every resort. Used for
// days 8–15 only — NWS stays the source for the first 7 days.

import { RESORTS } from '../../src/lib/resorts';
import type { ResortOutlook } from '../../src/lib/shared/types';

export function outlookUrl(): string {
	const u = new URL('https://api.open-meteo.com/v1/forecast');
	u.searchParams.set('latitude', RESORTS.map((r) => r.dest.lat).join(','));
	u.searchParams.set('longitude', RESORTS.map((r) => r.dest.lon).join(','));
	u.searchParams.set('daily', 'snowfall_sum,temperature_2m_max,weather_code');
	u.searchParams.set('forecast_days', '16');
	u.searchParams.set('timezone', 'auto'); // each ski area's own (Utah: Mountain, Tahoe: Pacific)
	u.searchParams.set('temperature_unit', 'fahrenheit');
	u.searchParams.set('precipitation_unit', 'inch');
	return u.toString();
}

type Raw = {
	daily?: {
		time?: string[];
		snowfall_sum?: (number | null)[];
		temperature_2m_max?: (number | null)[];
		weather_code?: (number | null)[];
	};
	daily_units?: { snowfall_sum?: string; temperature_2m_max?: string };
};

export function normalizeOutlook(raw: unknown, now: number): ResortOutlook[] {
	const list = (Array.isArray(raw) ? raw : [raw]) as Raw[];
	if (list.length !== RESORTS.length)
		throw new Error(`Open-Meteo: ${list.length} locations, expected ${RESORTS.length}`);
	return list.map((x, i) => {
		const d = x.daily;
		if (!d?.time || x.daily_units?.snowfall_sum !== 'inch' || x.daily_units?.temperature_2m_max !== '°F')
			throw new Error('Open-Meteo: unexpected payload or units');
		return {
			resort: RESORTS[i].id,
			fetchedAt: now,
			days: d.time.map((date, k) => ({
				date,
				snowIn: typeof d.snowfall_sum?.[k] === 'number' ? Math.round(d.snowfall_sum[k]! * 10) / 10 : null,
				highF: typeof d.temperature_2m_max?.[k] === 'number' ? Math.round(d.temperature_2m_max[k]!) : null,
				code: typeof d.weather_code?.[k] === 'number' ? d.weather_code[k]! : null
			}))
		};
	});
}
