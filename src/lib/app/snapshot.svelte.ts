// Client data layer. Reads only our cached snapshot (never UDOT directly).
// Polls every 30 s while visible, relying on the ETag so unchanged snapshots
// cost a 304. The last real snapshot is kept on-device for offline use.

import type { Snapshot } from '#lib/shared/types.ts';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';
const CACHE_KEY = 'ovroads:snapshot:v1';
const POLL_MS = 30_000;

function readCache(): Snapshot | null {
	try {
		const raw = localStorage.getItem(CACHE_KEY);
		const s = raw ? (JSON.parse(raw) as Snapshot) : null;
		return s?.version === 1 ? s : null;
	} catch {
		return null;
	}
}
function writeCache(s: Snapshot) {
	try {
		localStorage.setItem(CACHE_KEY, JSON.stringify(s));
	} catch {
		// storage full or blocked: the app still works online
	}
}

class SnapshotStore {
	data = $state<Snapshot | null>(null);
	loading = $state(true);
	refreshing = $state(false);
	/** True when the shown snapshot came from the device cache, not the network. */
	offline = $state(false);
	error = $state<string | null>(null);
	#timer: ReturnType<typeof setInterval> | null = null;
	#started = false;

	async refresh() {
		if (this.refreshing) return;
		this.refreshing = true;
		try {
			const res = await fetch(`${API_BASE}/api/snapshot`, { cache: 'no-cache' });
			if (!res.ok)
				throw new Error(res.status === 503 ? 'The data service has no snapshot yet.' : `HTTP ${res.status}`);
			const s = (await res.json()) as Snapshot;
			if (s.version !== 1) throw new Error('Unsupported data version — please update the app.');
			if (!this.data || s.generatedAt !== this.data.generatedAt) {
				this.data = s;
				writeCache(s);
			}
			this.offline = false;
			this.error = null;
		} catch (e) {
			this.error = e instanceof Error ? e.message : 'Network error';
			if (!this.data) this.data = readCache();
			this.offline = true;
		} finally {
			this.refreshing = false;
			this.loading = false;
		}
	}

	start() {
		if (this.#started) return;
		this.#started = true;
		const cached = readCache();
		if (cached) {
			this.data = cached;
			this.offline = true; // until the network confirms
		}
		const tick = () => {
			if (document.visibilityState === 'visible') this.refresh();
		};
		tick();
		this.#timer = setInterval(tick, POLL_MS);
		document.addEventListener('visibilitychange', tick);
		addEventListener('online', tick);
	}
}

export const snapshot = new SnapshotStore();
