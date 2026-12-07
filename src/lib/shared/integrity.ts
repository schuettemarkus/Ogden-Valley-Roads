// Data-integrity check run in CI (on recorded data) and in /api/health (live).
// Every displayed item must carry a source and timestamp; no corridor may be
// OPEN without a positive road-condition report.

import type { Snapshot } from './types';

export interface IntegrityProblem {
	where: string;
	problem: string;
}

export function checkIntegrity(s: Snapshot): IntegrityProblem[] {
	const out: IntegrityProblem[] = [];
	const add = (where: string, problem: string) => out.push({ where, problem });

	if (!Number.isFinite(s.generatedAt)) add('snapshot', 'missing generatedAt');

	for (const c of s.corridors) {
		const where = `corridor ${c.id}`;
		if (c.status !== 'UNKNOWN' && c.sources.length === 0) add(where, `${c.status} without any source`);
		for (const ref of c.sources) {
			if (!ref.source || !ref.id) add(where, 'source reference missing name or id');
		}
		if (c.status === 'OPEN') {
			const positive = c.sources.filter(
				(r) =>
					r.source === 'udot-roadconditions' &&
					r.timestamp !== null &&
					s.roadConditions.some((rc) => String(rc.id) === r.id && /^\s*(dry|wet)\s*$/i.test(rc.roadCondition))
			);
			if (positive.length === 0) add(where, 'OPEN without a positive Dry/Wet road-condition report');
			if (!s.sources['udot-events']?.fetchedAt)
				add(where, 'OPEN while the events feed has never been fetched');
		}
		if (c.status !== 'UNKNOWN' && c.lastUpdated === null)
			add(where, `${c.status} without a source timestamp`);
	}
	for (const e of s.events) {
		if (e.lastUpdated === null && e.reported === null) add(`event ${e.id}`, 'no source timestamp');
	}
	for (const rc of s.roadConditions) {
		if (rc.lastUpdated === null) add(`road condition ${rc.id}`, 'no source timestamp');
	}
	for (const sg of s.signs) {
		if (sg.lastUpdated === null) add(`sign ${sg.id}`, 'no source timestamp');
	}
	for (const [name, h] of Object.entries(s.sources)) {
		if (h && h.ok && !h.fetchedAt) add(`source ${name}`, 'ok without fetchedAt');
	}
	for (const p of s.parking) {
		if (!Number.isFinite(p.updatedAt)) add(`parking ${p.resort}`, 'no published timestamp');
	}
	return out;
}
