// Drive times from our /api/route (Valhalla via our Worker). Only a ~100 m-rounded
// origin is sent; results are memoised per origin + resort.
import type { ApproachTimes, ResortId } from '#lib/shared/routes.ts';
import { roundCoord } from '#lib/resorts.ts';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';
const TRIP_KEY = 'ovroads:trips:v1';
/** Drive times are no-traffic estimates on a static road network, so a day-old answer still holds. */
const ETA_MAX_AGE = 24 * 3600_000;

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

	#loaded = false;
	/** Earlier answers kept on this device, so reopening shows them at once. */
	#restore() {
		if (this.#loaded) return;
		this.#loaded = true;
		try {
			const saved = JSON.parse(localStorage.getItem(TRIP_KEY) ?? '{}') as Trips['byKey'];
			for (const [k, v] of Object.entries(saved))
				if (v.state === 'ok' && v.computedAt && Date.now() - v.computedAt < ETA_MAX_AGE) this.byKey[k] = v;
		} catch {
			/* ignore */
		}
	}
	#persist() {
		try {
			const done = Object.entries($state.snapshot(this.byKey))
				.filter(([, v]) => v.state === 'ok')
				.sort((a, b) => (b[1].computedAt ?? 0) - (a[1].computedAt ?? 0))
				.slice(0, 24);
			localStorage.setItem(TRIP_KEY, JSON.stringify(Object.fromEntries(done)));
		} catch {
			/* ignore */
		}
	}

	/** Start loading if needed. Call from $effect or event handlers, never from $derived. */
	ensure(from: { lat: number; lon: number } | null, to: ResortId) {
		this.#restore();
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
			this.#persist();
		} catch {
			this.byKey[k] = { times: null, fastest: null, computedAt: null, state: 'error' };
		}
	}
}
export const trips = new Trips();

type Eta = { minutes: number; miles: number } | null;
type EtaEntry = {
	resorts: Record<string, Eta> | null;
	state: 'loading' | 'ok' | 'error';
	/** Far resorts still being routed (they arrive a few seconds after the near ones). */
	pending: boolean;
	at: number;
};
const ETA_KEY = 'ovroads:eta:v2';

/**
 * Direct drive times to every resort, per (rounded) origin. Two requests in
 * parallel: `near` (one matrix call, well under a second) and `far` (single
 * routes, a few seconds). Answers are kept on this device so reopening the app
 * shows times at once, and while a new origin loads we keep showing the
 * answer for a spot within 1 km instead of blanking the list.
 */
class Etas {
	byKey = $state<Record<string, EtaEntry>>({});
	#loaded = false;
	#k = (p: { lat: number; lon: number }) => `${roundCoord(p.lat)},${roundCoord(p.lon)}`;

	#restore() {
		if (this.#loaded) return;
		this.#loaded = true;
		try {
			const saved = JSON.parse(localStorage.getItem(ETA_KEY) ?? '{}') as Record<string, EtaEntry>;
			for (const [k, v] of Object.entries(saved))
				if (Date.now() - v.at < ETA_MAX_AGE && v.resorts && !v.pending) this.byKey[k] = v;
		} catch {
			/* ignore */
		}
	}
	#persist() {
		try {
			const done = Object.entries($state.snapshot(this.byKey))
				.filter(([, v]) => v.state === 'ok' && !v.pending)
				.sort((a, b) => b[1].at - a[1].at)
				.slice(0, 8);
			localStorage.setItem(ETA_KEY, JSON.stringify(Object.fromEntries(done)));
		} catch {
			/* ignore */
		}
	}

	get(from: { lat: number; lon: number } | null): EtaEntry | null {
		if (!from) return null;
		const own = this.byKey[this.#k(from)];
		if (own?.resorts) return own;
		// Still loading here: borrow the closest finished answer within ~1 km.
		let best: EtaEntry | null = null;
		let bestD = 0.01;
		for (const [k, v] of Object.entries(this.byKey)) {
			if (!v.resorts) continue;
			const [lat, lon] = k.split(',').map(Number);
			const d = Math.hypot(lat - from.lat, (lon - from.lon) * 0.75);
			if (d < bestD) [best, bestD] = [v, d];
		}
		return best ?? own ?? null;
	}

	ensure(from: { lat: number; lon: number } | null) {
		this.#restore();
		if (!from) return;
		const k = this.#k(from);
		if (this.byKey[k]) return;
		this.byKey[k] = { resorts: null, state: 'loading', pending: true, at: Date.now() };
		const get = (scope: string) =>
			fetch(`${API_BASE}/api/eta?from=${k}&scope=${scope}`).then((r) =>
				r.ok
					? (r.json() as Promise<{ resorts: Record<string, Eta>; pending?: string[] }>)
					: Promise.reject(r.status)
			);
		const merge = (resorts: Record<string, Eta>, pending: boolean) => {
			const out: Record<string, Eta> = { ...this.byKey[k]?.resorts };
			for (const [id, v] of Object.entries(resorts)) if (v || !(id in out)) out[id] = v; // near answers win
			this.byKey[k] = { resorts: out, state: 'ok', pending, at: Date.now() };
		};
		let nearDone = false;
		let farDone = false;
		get('near')
			.then((j) => {
				nearDone = true;
				merge(j.resorts, !farDone && !!j.pending?.length);
			})
			.catch(() => {
				nearDone = true;
				if (farDone && !this.byKey[k]?.resorts)
					this.byKey[k] = { ...this.byKey[k], state: 'error', pending: false };
			})
			.finally(() => this.#persist());
		get('far')
			.then((j) => {
				farDone = true;
				// Far answers fill only the gaps the near call left.
				const prev = this.byKey[k]?.resorts ?? {};
				const out: Record<string, Eta> = { ...j.resorts };
				for (const [id, v] of Object.entries(prev)) if (v) out[id] = v;
				this.byKey[k] = { resorts: out, state: 'ok', pending: !nearDone, at: Date.now() };
			})
			.catch(() => {
				farDone = true;
				const cur = this.byKey[k];
				if (cur?.resorts) this.byKey[k] = { ...cur, pending: false };
				else if (nearDone) this.byKey[k] = { resorts: null, state: 'error', pending: false, at: Date.now() };
			})
			.finally(() => this.#persist());
	}
}
export const etas = new Etas();
