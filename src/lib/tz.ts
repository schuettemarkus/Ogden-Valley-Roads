// The timezone everything is shown in: the area of the region you're looking at
// (Utah → Mountain, Lake Tahoe and BC → Pacific). Plain module state, set by the
// layout before the page renders; the page re-mounts when the area changes.

let zone = 'America/Denver';

export const tz = () => zone;
export function setZone(z: string) {
	zone = z;
}

/** YYYY-MM-DD for `t` in the current (or given) timezone. */
export const localDate = (t: number, z = zone) => new Date(t).toLocaleDateString('en-CA', { timeZone: z });

/** Weekday etc. for a calendar date ("2026-12-31"), independent of any timezone. */
export const formatIsoDate = (iso: string, opts: Intl.DateTimeFormatOptions) =>
	new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
