// Display units by area: metric (cm, °C, km) in BC, imperial elsewhere. Values are
// stored in inches / °F / miles throughout; only the text changes.
export type Units = 'imperial' | 'metric';

/** 11 → "11″" | "28 cm". Null → "—". */
export const snowText = (inches: number | null | undefined, u: Units): string =>
	inches == null || !Number.isFinite(inches)
		? '—'
		: u === 'metric'
			? `${Math.round(inches * 2.54)} cm`
			: `${Math.round(inches * 10) / 10 >= 10 ? Math.round(inches) : Math.round(inches * 10) / 10}″`;

/** 28 (°F) → "28°" | "−2°". Null → "—". */
export const degText = (f: number | null | undefined, u: Units): string =>
	f == null || !Number.isFinite(f) ? '—' : `${Math.round(u === 'metric' ? ((f - 32) * 5) / 9 : f)}°`;

/** With the scale: "28°F" | "−2°C". */
export const tempText = (f: number | null | undefined, u: Units): string =>
	f == null || !Number.isFinite(f) ? '—' : `${degText(f, u)}${u === 'metric' ? 'C' : 'F'}`;

/** 12.4 (mi) → "12 mi" | "20 km". */
export const distText = (miles: number | null | undefined, u: Units): string =>
	miles == null || !Number.isFinite(miles)
		? '—'
		: u === 'metric'
			? `${Math.round(miles * 1.609)} km`
			: `${Math.round(miles)} mi`;
