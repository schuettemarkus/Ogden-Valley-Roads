// The current region's units, for templates: snow(11) → "11″" or "28 cm".
import { AREAS } from '#lib/regions.ts';
import { degText, distText, snowText, tempText, type Units } from '#lib/units.ts';
import { region } from './region.svelte.ts';

export const units = (): Units => AREAS[region.current.area].units;
export const snow = (inches: number | null | undefined) => snowText(inches, units());
export const deg = (f: number | null | undefined) => degText(f, units());
export const temp = (f: number | null | undefined) => tempText(f, units());
export const dist = (miles: number | null | undefined) => distText(miles, units());
