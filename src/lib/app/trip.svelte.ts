// Drive times from our /api/route (Valhalla via our Worker). Only a ~100 m-rounded
// origin is sent; results are memoised per origin + resort.
import type { ApproachTimes, ResortId } from '#lib/shared/routes.ts';
import { roundCoord } from '#lib/resorts.ts';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

class Trips {
	byKey = $state<
		Record<
			string,
			{
				times: ApproachTimes | null;
				/** Approach the fastest drive from here actually takes. */
				fastest: string | null;
				computedAt: number | null;
				state: 'loading' | 'ok' | 'error';
			}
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
		this.byKey[k] = { times: null, fastest: null, computedAt: null, state: 'loading' };
		try {
			const res = await fetch(
				`${API_BASE}/api/route?from=${roundCoord(from.lat)},${roundCoord(from.lon)}&to=${to}`
			);
			if (!res.ok) throw new Error(String(res.status));
			const j = await res.json();
			this.byKey[k] = {
				times: j.approaches,
				fastest: j.fastest ?? null,
				computedAt: j.computedAt,
				state: 'ok'
			};
		} catch {
			this.byKey[k] = { times: null, fastest: null, computedAt: null, state: 'error' };
		}
	}
}
export const trips = new Trips();

/** Direct drive times to every resort, one request per (rounded) origin. */
class Etas {
	byKey = $state<
		Record<
			string,
			{
				resorts: Record<string, { minutes: number; miles: number } | null> | null;
				state: 'loading' | 'ok' | 'error';
			}
		>
	>({});
	#k = (p: { lat: number; lon: number }) => `${roundCoord(p.lat)},${roundCoord(p.lon)}`;
	get(from: { lat: number; lon: number } | null) {
		return from ? (this.byKey[this.#k(from)] ?? null) : null;
	}
	ensure(from: { lat: number; lon: number } | null) {
		if (!from) return;
		const k = this.#k(from);
		if (this.byKey[k]) return;
		this.byKey[k] = { resorts: null, state: 'loading' };
		fetch(`${API_BASE}/api/eta?from=${k}`)
			.then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
			.then((j) => (this.byKey[k] = { resorts: j.resorts, state: 'ok' }))
			.catch(() => (this.byKey[k] = { resorts: null, state: 'error' }));
	}
}
export const etas = new Etas();
