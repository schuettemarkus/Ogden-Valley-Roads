// Who a forecast or alert came from. The NWS covers Utah and Tahoe; BC points carry
// a `provider` (Open-Meteo model forecast, Environment Canada warnings).
import type { NwsPoint } from './shared/types';

type W = NwsPoint | null | undefined;

export const forecastBy = (w: W) => w?.provider?.forecast ?? 'National Weather Service';
export const forecastShort = (w: W) => w?.provider?.forecast ?? 'NWS forecast';
export const alertsBy = (w: W) => w?.provider?.alerts ?? 'National Weather Service';
/** NWS forecasts have an issue time; model forecasts don't, so we show when we fetched them. */
export const forecastTime = (w: W) =>
	w?.provider ? (w.forecast?.fetchedAt ?? null) : (w?.forecast?.updated ?? null);
export const forecastVerb = (w: W) => (w?.provider ? 'updated' : 'issued');
