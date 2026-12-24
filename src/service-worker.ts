/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
// UT Roads service worker:
//  • caches the app's own build files (hashed, immutable) so repeat visits are instant
//    and the app opens offline — live data (/api/*) always goes to the network;
//  • shows push notifications: a push carries no payload, so we fetch the message
//    text from /api/push/inbox (see worker/src/webpush.ts).
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';

const sw = self as unknown as ServiceWorkerGlobalScope;
const build = immutable.map((f) => f.path as string);
const files = assets.map((f) => f.path as string);
const CACHE = `ut-roads-${version}`;
// Any page's HTML is the same SPA shell; '/' avoids the /index.html → / redirect.
const SHELL = '/';
const PRECACHE = [...build, ...files.filter((f) => /\.(png|svg|webmanifest|woff2)$/.test(f)), SHELL];

sw.addEventListener('install', (e) => {
	e.waitUntil(
		caches
			.open(CACHE)
			.then((c) => c.addAll(PRECACHE))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (e) => {
	e.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin || url.pathname.startsWith('/api/')) return;
	// Pages: network first (fresh HTML and SEO copy), cached app shell when offline.
	if (req.mode === 'navigate') {
		e.respondWith(fetch(req).catch(async () => (await caches.match(SHELL)) ?? Response.error()));
		return;
	}
	// Build assets are content-hashed: cache first.
	if (PRECACHE.includes(url.pathname)) {
		e.respondWith(caches.match(url.pathname).then((hit) => hit ?? fetch(req)));
	}
});

interface Msg {
	id: number;
	title: string;
	body: string;
	url: string;
	topic: string;
}

sw.addEventListener('push', (e) => {
	e.waitUntil(
		(async () => {
			let messages: Msg[] = [];
			try {
				const sub = await sw.registration.pushManager.getSubscription();
				if (sub) {
					const r = await fetch('/api/push/inbox', {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ endpoint: sub.endpoint })
					});
					if (r.ok) messages = (await r.json()).messages ?? [];
				}
			} catch {
				/* fall through to the generic notice */
			}
			// Browsers require a visible notification for every push.
			if (!messages.length)
				messages = [
					{
						id: 0,
						title: 'UT Roads',
						body: 'New road and snow updates near you.',
						url: '/resorts',
						topic: 'roads'
					}
				];
			await Promise.all(
				messages.map((m) =>
					sw.registration.showNotification(m.title, {
						body: m.body,
						icon: '/icons/icon-192.png',
						badge: '/icons/badge-96.png',
						tag: `${m.topic}-${m.id}`,
						data: { url: m.url }
					})
				)
			);
		})()
	);
});

sw.addEventListener('notificationclick', (e) => {
	e.notification.close();
	const target = new URL((e.notification.data?.url as string) ?? '/resorts', sw.location.origin).href;
	e.waitUntil(
		(async () => {
			const open = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
			const win = open.find((c) => new URL(c.url).origin === sw.location.origin) as WindowClient | undefined;
			if (win) {
				await win.focus();
				return win.navigate(target);
			}
			return sw.clients.openWindow(target);
		})()
	);
});
