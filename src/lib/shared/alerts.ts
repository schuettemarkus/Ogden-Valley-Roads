// What's worth telling someone about in a region, shared by the in-app banners
// and the push notifier (worker). Pure functions over a snapshot.
import { CORRIDOR_BY_ID } from '../corridors';
import type { Region } from '../regions';
import type { CorridorStatus, Snapshot, Status } from './types';

/** A "big storm" is this much NWS forecast snow (7 days) at one of the region's ski areas. */
export const STORM_INCHES = 12;

const RANK: Partial<Record<Status, number>> = { CLOSED: 0, RESTRICTED: 1, DELAYS: 2 };

export interface RoadAlert extends CorridorStatus {
	/** Same road + status + reason = same alert. */
	key: string;
	name: string;
	route: string;
}

/** Closures, chain / traction restrictions and delays on the region's roads, worst first. Seasonal closures excluded. */
export function roadAlerts(snap: Snapshot, region: Region): RoadAlert[] {
	return snap.corridors
		.filter((c) => region.corridorIds.includes(c.id) && c.status in RANK)
		.filter((c) => !(c.status === 'CLOSED' && CORRIDOR_BY_ID[c.id]?.seasonal))
		.filter((c) => CORRIDOR_BY_ID[c.id])
		.map((c) => ({
			...c,
			key: `${c.id}|${c.status}|${c.reason}`,
			name: CORRIDOR_BY_ID[c.id].name,
			route: CORRIDOR_BY_ID[c.id].route
		}))
		.sort((a, b) => RANK[a.status]! - RANK[b.status]!);
}

export interface Storm {
	/** Most NWS forecast snow over 7 days among the region's ski-area points. */
	inches: number;
	/** Where (NWS point name, e.g. "Alta"). */
	name: string;
	/** Per-day forecast at that point. */
	days: { date: string; inches: number }[];
	/** The snowiest day. */
	peak: { date: string; inches: number } | null;
	updated: number | null;
	/** Stable id for dismissal / de-duplication: region + snowiest day. */
	key: string;
}

export function stormFor(snap: Snapshot, region: Region, threshold = STORM_INCHES): Storm | null {
	const pts = region.storm.map((k) => snap.weather[k]).filter((w) => w?.snow7d);
	if (!pts.length) return null;
	const top = [...pts].sort((a, b) => b!.snow7d!.inches - a!.snow7d!.inches)[0]!;
	const inches = Math.round(top.snow7d!.inches);
	if (inches < threshold) return null;
	const days = top.snow7d!.days ?? [];
	const peak = days.length ? days.reduce((a, b) => (b.inches > a.inches ? b : a)) : null;
	return {
		inches,
		name: top.name,
		days,
		peak,
		updated: top.snow7d!.updated,
		key: `${region.id}|${peak?.date ?? 'storm'}`
	};
}

/** Status words for notification titles (the app's STATUS_META lives client-side). */
export const STATUS_META_WORDS: Record<Status, string> = {
	CLOSED: 'Closed',
	RESTRICTED: 'Chains / traction law',
	DELAYS: 'Delays',
	CAUTION: 'Caution',
	OPEN: 'Open',
	UNKNOWN: 'No UDOT report'
};
