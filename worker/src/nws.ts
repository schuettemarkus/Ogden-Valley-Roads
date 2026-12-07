// National Weather Service: forecasts per point (every 30 min) and active
// alerts (one statewide call per run, matched to each point's zones).

import { NWS_POINTS } from '../../src/lib/corridors';
import type { NwsAlert, NwsPeriod, NwsPoint } from '../../src/lib/shared/types';

type Raw = Record<string, any>;
export type Fetch = (url: string) => Promise<unknown>;

export async function resolvePoint(
	get: Fetch,
	p: (typeof NWS_POINTS)[number]
): Promise<Pick<NwsPoint, 'forecastUrl' | 'zones'>> {
	const r = (await get(`https://api.weather.gov/points/${p.lat},${p.lon}`)) as Raw;
	const props = r?.properties ?? {};
	if (typeof props.forecast !== 'string') throw new Error('NWS points: no forecast URL');
	return {
		forecastUrl: props.forecast,
		zones: [props.forecastZone, props.county].filter((z): z is string => typeof z === 'string')
	};
}

export function normalizeForecast(raw: unknown, fetchedAt: number): NonNullable<NwsPoint['forecast']> {
	const props = (raw as Raw)?.properties;
	if (!props || !Array.isArray(props.periods)) throw new Error('NWS forecast: no periods');
	const updated = Date.parse(props.updateTime ?? props.generatedAt ?? '');
	const periods: NwsPeriod[] = props.periods.slice(0, 8).map((p: Raw) => ({
		name: String(p.name ?? ''),
		startTime: String(p.startTime ?? ''),
		isDaytime: !!p.isDaytime,
		temperature: typeof p.temperature === 'number' ? p.temperature : null,
		temperatureUnit: String(p.temperatureUnit ?? 'F'),
		windSpeed: typeof p.windSpeed === 'string' ? p.windSpeed : null,
		shortForecast: String(p.shortForecast ?? ''),
		detailedForecast: String(p.detailedForecast ?? ''),
		precipChance:
			typeof p.probabilityOfPrecipitation?.value === 'number' ? p.probabilityOfPrecipitation.value : null
	}));
	return { updated: Number.isFinite(updated) ? updated : null, fetchedAt, periods };
}

export function alertsForZones(raw: unknown, zones: string[]): NwsAlert[] {
	const features = (raw as Raw)?.features;
	if (!Array.isArray(features)) throw new Error('NWS alerts: no features');
	return features
		.filter(
			(f: Raw) =>
				Array.isArray(f.properties?.affectedZones) &&
				f.properties.affectedZones.some((z: string) => zones.includes(z))
		)
		.map((f: Raw) => {
			const p = f.properties;
			return {
				id: String(p.id ?? f.id),
				event: String(p.event ?? ''),
				headline: p.headline ?? null,
				severity: p.severity ?? null,
				onset: p.onset ?? p.effective ?? null,
				ends: p.ends ?? p.expires ?? null,
				sent: p.sent ?? null,
				description: String(p.description ?? ''),
				instruction: p.instruction ?? null
			};
		});
}
