// Push notifications for road updates and storm watch. Works in desktop browsers
// and in the app saved to a phone's home screen (iOS only allows web push there).
import { region } from './region.svelte.ts';

export type Topic = 'roads' | 'storm';
const KEY = 'ovroads:push:v1';
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

const b64ToBytes = (s: string) => {
	const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
	return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

class Push {
	/** 'unsupported' covers iOS Safari outside the home-screen app. */
	state = $state<'unsupported' | 'off' | 'on' | 'denied' | 'working'>('off');
	topics = $state<Topic[]>(['roads', 'storm']);
	error = $state<string | null>(null);
	#syncedRegion: string | null = null;

	get supported() {
		return (
			typeof window !== 'undefined' &&
			'serviceWorker' in navigator &&
			'PushManager' in window &&
			'Notification' in window
		);
	}

	async init() {
		if (!this.supported) return void (this.state = 'unsupported');
		if (Notification.permission === 'denied') return void (this.state = 'denied');
		try {
			const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
			if (saved?.topics) this.topics = saved.topics;
		} catch {
			/* ignore */
		}
		const reg = await navigator.serviceWorker.getRegistration();
		const sub = await reg?.pushManager.getSubscription();
		this.state = sub && Notification.permission === 'granted' ? 'on' : 'off';
		if (sub) this.#syncedRegion = region.id;
	}

	/** Ask permission (must run from a tap), subscribe, and register with our server. */
	async enable(topics: Topic[] = this.topics) {
		if (!this.supported) return false;
		this.error = null;
		this.state = 'working';
		try {
			const perm = await Notification.requestPermission();
			if (perm !== 'granted') {
				this.state = perm === 'denied' ? 'denied' : 'off';
				return false;
			}
			const key = await fetch(`${API_BASE}/api/push/key`).then((r) => (r.ok ? r.json() : null));
			if (!key?.publicKey) throw new Error('Notifications are not available right now.');
			const reg = await navigator.serviceWorker.ready;
			const sub =
				(await reg.pushManager.getSubscription()) ??
				(await reg.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: b64ToBytes(key.publicKey)
				}));
			await this.#register(sub.endpoint, topics);
			this.topics = topics;
			this.state = 'on';
			return true;
		} catch (e) {
			this.error = e instanceof Error ? e.message : 'Could not turn on notifications.';
			this.state = 'off';
			return false;
		}
	}

	async setTopics(topics: Topic[]) {
		this.topics = topics;
		if (!topics.length) return this.disable();
		const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
		if (sub) await this.#register(sub.endpoint, topics);
		this.#save();
	}

	async disable() {
		const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
		if (sub) {
			await fetch(`${API_BASE}/api/push/unsubscribe`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ endpoint: sub.endpoint })
			}).catch(() => {});
			await sub.unsubscribe().catch(() => {});
		}
		this.state = 'off';
	}

	/** Keep the server's region in step when you move or pick another region. */
	async syncRegion() {
		if (this.state !== 'on' || this.#syncedRegion === region.id) return;
		const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
		if (sub) await this.#register(sub.endpoint, this.topics).catch(() => {});
	}

	async #register(endpoint: string, topics: Topic[]) {
		const r = await fetch(`${API_BASE}/api/push/subscribe`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ endpoint, region: region.id, topics })
		});
		if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'Could not save your choice.');
		this.#syncedRegion = region.id;
		this.#save();
	}

	#save() {
		try {
			localStorage.setItem(KEY, JSON.stringify({ topics: this.topics }));
		} catch {
			/* ignore */
		}
	}
}
export const push = new Push();
