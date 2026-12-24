// After each poll: what changed that's worth a push? New closures / restrictions /
// delays on a region's roads, and a big storm (≥ 12″ in the 7-day NWS forecast)
// showing up for a region. Pure — the Store does the sending.
import { REGIONS } from '../../src/lib/regions';
import { STATUS_META_WORDS, roadAlerts, stormFor } from '../../src/lib/shared/alerts';
import type { Snapshot } from '../../src/lib/shared/types';
import type { Message } from './store';

type Out = Omit<Message, 'id'> & { dedupe: string; dedupeMs: number };
const H = 3_600_000;

export function changes(prev: Snapshot | null, next: Snapshot, now: number): Out[] {
	if (!prev) return []; // first run after a deploy: nothing to compare against
	const out: Out[] = [];
	for (const r of REGIONS) {
		const before = new Set(roadAlerts(prev, r).map((a) => a.key));
		const fresh = roadAlerts(next, r).filter((a) => !before.has(a.key));
		if (fresh.length === 1) {
			const a = fresh[0];
			out.push({
				region: r.id,
				topic: 'roads',
				title: `${a.name}: ${STATUS_META_WORDS[a.status]}`,
				body: a.reason,
				url: `/corridor/${a.id}`,
				at: now,
				// A road that flickers (feed hiccup) shouldn't re-alert.
				dedupe: `road:${r.id}:${a.key}`,
				dedupeMs: 12 * H
			});
		} else if (fresh.length > 1) {
			out.push({
				region: r.id,
				topic: 'roads',
				title: `${fresh.length} road updates near ${r.name}`,
				body: fresh.map((a) => `${a.name}: ${STATUS_META_WORDS[a.status]}`).join(' · '),
				url: '/resorts',
				at: now,
				dedupe: `roads:${r.id}:${fresh
					.map((a) => a.key)
					.sort()
					.join(';')}`,
				dedupeMs: 12 * H
			});
		}
		const s = stormFor(next, r);
		if (s && !stormFor(prev, r)) {
			out.push({
				region: r.id,
				topic: 'storm',
				title: `❄ Big storm coming: ${s.inches}″ at ${s.name}`,
				body: `The National Weather Service is calling for ${s.inches}″ over the next 7 days${
					s.peak ? `, most of it ${dayName(s.peak.date)}` : ''
				}. Time to plan a powder day.`,
				url: '/resorts',
				at: now,
				// Forecasts wobble around 12″: one storm push per region every 2 days.
				dedupe: `storm:${r.id}`,
				dedupeMs: 48 * H
			});
		}
	}
	return out;
}

const dayName = (iso: string) =>
	new Date(`${iso}T12:00:00-07:00`).toLocaleDateString('en-US', {
		weekday: 'long',
		timeZone: 'America/Denver'
	});
