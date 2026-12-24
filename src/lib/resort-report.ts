// Resort-reported conditions (Ski Utah) plus the NWS 3-day snow forecast, for
// the Resorts page. Display helpers only; values come straight from the snapshot.
import { RESORT_BY_ID } from './resorts';
import type { ResortReport, Snapshot } from './shared/types';

export function reportFor(snap: Snapshot, id: string): ResortReport | null {
	return snap.resortReports?.find((r) => r.resort === id) ?? null;
}

/** NWS forecast snow for today + the next 2 days at the resort's point, in inches. */
export function snow3d(snap: Snapshot, id: string): number | null {
	const days = snap.weather[RESORT_BY_ID[id]?.nws]?.snow7d?.days;
	if (!days?.length) return null;
	return Math.round(days.slice(0, 3).reduce((a, d) => a + d.inches, 0));
}

/** Short status for a list row: "Open", "Opens Dec 18", "Closed for the season". */
export function statusWord(r: ResortReport | null): string {
	if (!r) return 'No resort report';
	if (r.status === 'open') return 'Open';
	if (r.status === 'opening') return r.opening ? `Opens ${r.opening}` : 'Opening soon';
	if (r.status === 'closed') return /season/i.test(r.statusText ?? '') ? 'Closed for the season' : 'Closed';
	return r.statusText ?? 'No resort report';
}

export const statusColor = (r: ResortReport | null) =>
	r?.status === 'open' ? '#3ddc84' : r?.status === 'opening' ? '#ffc94a' : 'rgb(255 255 255 / 0.4)';

export const frac = (f: { open: number; total: number | null } | null) =>
	f ? (f.total === null ? `${f.open}` : `${f.open}/${f.total}`) : null;
