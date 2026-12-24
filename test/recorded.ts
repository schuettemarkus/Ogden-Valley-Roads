// Loads real responses recorded by scripts/inspect-udot.ts. Test-only.
import { readFileSync } from 'node:fs';
import { buildSnapshot, emptyParts } from '../worker/src/build';
import * as N from '../worker/src/normalize';
import { parseParking } from '../worker/src/parking';
import type { SourceHealth, SourceName } from '../src/lib/shared/types';

const dir = new URL('./recorded/', import.meta.url);
export function rec(name: string): { capturedAt: string; data: any } {
	return JSON.parse(readFileSync(new URL(`${name}.json`, dir), 'utf8'));
}
export const recordedHtml = () => readFileSync(new URL('ov-road-information.html', dir), 'utf8');
export const CAPTURED_AT = Date.parse(rec('event').capturedAt);

export function recordedSnapshot(now = CAPTURED_AT) {
	const parts = emptyParts();
	parts.events = N.normalizeEvents(rec('event').data, now);
	// Road conditions were re-recorded on 2026-12-24 (UDOT renamed every segment); normalize
	// them against their own capture time so their timestamps aren't read as from the future.
	parts.roadConditions = N.normalizeRoadConditions(
		rec('roadconditions').data,
		Math.max(now, Date.parse(rec('roadconditions').capturedAt))
	);
	parts.cameras = N.normalizeCameras(rec('cameras').data);
	parts.signs = N.normalizeSigns(rec('messagesigns').data, now);
	parts.stations = N.normalizeStations(rec('weatherstations').data, now);
	parts.passes = N.normalizePasses(rec('mountainpasses').data);
	parts.drivingForecasts = N.normalizeDrivingForecasts(rec('futuredrivingconditions').data, now);
	parts.plows = N.normalizePlows(rec('servicevehicles').data, now);
	parts.notices = N.normalizeNotices(rec('ov-notices').data);
	parts.parking = parseParking(recordedHtml(), now);
	const ok: SourceHealth = { ok: true, fetchedAt: now, attemptedAt: now };
	const sources: Partial<Record<SourceName, SourceHealth>> = {
		'udot-events': ok,
		'udot-roadconditions': ok,
		'udot-cameras': ok,
		'udot-messagesigns': ok,
		'udot-weatherstations': ok,
		'udot-mountainpasses': ok,
		'udot-futuredrivingconditions': ok,
		'udot-servicevehicles': ok,
		'ov-notices': ok,
		'ov-parking': ok
	};
	return buildSnapshot(parts, sources, now);
}
