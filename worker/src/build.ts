// Assemble a snapshot from normalized parts. Pure (no I/O) so CI can build a
// snapshot from recorded responses and run the integrity check on it.

import { ALL_CORRIDORS } from '../../src/lib/corridors';
import { computeCorridorStatus } from '../../src/lib/shared/status';
import {
	SNAPSHOT_VERSION,
	type Snapshot,
	type SourceHealth,
	type SourceName
} from '../../src/lib/shared/types';

export type Parts = Omit<Snapshot, 'version' | 'generatedAt' | 'corridors' | 'sources'>;

export function emptyParts(): Parts {
	return {
		events: [],
		roadConditions: [],
		cameras: [],
		signs: [],
		plows: [],
		stations: [],
		passes: [],
		drivingForecasts: [],
		udotAlerts: [],
		weather: {},
		parking: [],
		notices: [],
		snow: [],
		avalanche: []
	};
}

export function buildSnapshot(
	parts: Parts,
	sources: Partial<Record<SourceName, SourceHealth>>,
	now: number
): Snapshot {
	const udotEvents = !!sources['udot-events']?.fetchedAt;
	// Caltrans roads: closures come from both chain controls (RC) and lane closures.
	const caltransEvents = !!sources['caltrans-cc']?.fetchedAt && !!sources['caltrans-lcs']?.fetchedAt;
	const noticesAvailable = !!sources['ov-notices']?.fetchedAt;
	const corridors = ALL_CORRIDORS.map((c) =>
		computeCorridorStatus({
			corridor: c,
			now,
			events: parts.events.filter((e) => e.corridorId === c.id),
			eventsAvailable:
				c.agency === 'caltrans'
					? caltransEvents
					: c.agency === 'drivebc'
						? !!sources['drivebc-events']?.fetchedAt
						: udotEvents,
			conditions: parts.roadConditions.filter((r) => r.corridorId === c.id),
			notices: parts.notices.filter((n) => n.corridorIds.includes(c.id)),
			noticesAvailable
		})
	);
	return { version: SNAPSHOT_VERSION, generatedAt: now, sources, corridors, ...parts };
}
