// Drive times from our /api/route (OSRM via our Worker). Only a ~1 km-rounded
// origin is sent; results are memoised per origin + resort.
import type { ApproachTimes, ResortId } from '#lib/shared/routes.ts';
import { roundCoord } from '#lib/resorts.ts';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

class Trips {
	byKey = $state<
		Record<
			string,
			{ times: ApproachTimes | null; computedAt: number | null; state: 'loading' | 'ok' | 'error' }
		>
	>({});

	key(from: { lat: number; lon: number }, to: ResortId) {
		return `${to}@${roundCoord(from.lat)},${roundCoord(from.lon)}`;
	}

	/** Pure read — safe inside $derived / templates. */
	get(from: { lat: number; lon: number } | null, to: ResortId) {
		if (!from) return null;
		return this.byKey[this.key(from, to)] ?? null;
	}

	/** Start loading if needed. Call from $effect or event handlers, never from $derived. */
	ensure(from: { lat: number; lon: number } | null, to: ResortId) {
		if (!from) return;
		const k = this.key(from, to);
		if (!this.byKey[k]) this.#load(k, from, to);
	}

	async #load(k: string, from: { lat: number; lon: number }, to: ResortId) {
		this.byKey[k] = { times: null, computedAt: null, state: 'loading' };
		try {
			const res = await fetch(
				`${API_BASE}/api/route?from=${roundCoord(from.lat)},${roundCoord(from.lon)}&to=${to}`
			);
			if (!res.ok) throw new Error(String(res.status));
			const j = await res.json();
			this.byKey[k] = { times: j.approaches, computedAt: j.computedAt, state: 'ok' };
		} catch {
			this.byKey[k] = { times: null, computedAt: null, state: 'error' };
		}
	}
}
export const trips = new Trips();
