// UT Roads Worker: cron poller + read-only API. Static assets (the built
// SvelteKit app) are served by the ASSETS binding for every other path.

import { checkIntegrity } from '../../src/lib/shared/integrity';
import type { Snapshot, SourceName } from '../../src/lib/shared/types';
import { makeGet, poll, SNAPSHOT_KEY, UDOT_BUDGET_PER_RUN } from './poll';
import { handleEta, handleRoute } from './route';
import { changes } from './notify';
import { SEASON_KEY } from './season';
import { SOURCE_EVERY_MIN, sourceState } from '../../src/lib/shared/sources';
import { handleApp } from './app-api';
import type { Store } from './store';

export { Store } from './store';

export interface Env {
	SNAPSHOT: KVNamespace;
	ASSETS: Fetcher;
	STORE: DurableObjectNamespace<Store>;
	UDOT_API_KEY: string;
	/** Web Push (VAPID). Public key is a plain var; the private JWK is a secret. */
	VAPID_PUBLIC_KEY?: string;
	VAPID_PRIVATE_JWK?: string;
	/** Optional: forward app-waitlist sign-ups by email (Resend). Both are secrets. */
	RESEND_API_KEY?: string;
	NOTIFY_EMAIL?: string;
	/** Optional: bearer token for GET /api/admin/signups (CSV export). Secret. */
	ADMIN_TOKEN?: string;
}

export const store = (env: Env) => env.STORE.get(env.STORE.idFromName('ut-roads'));

const STALE_MS = 15 * 60_000;

async function readSnapshot(env: Env): Promise<{ text: string; snap: Snapshot } | null> {
	const text = await env.SNAPSHOT.get(SNAPSHOT_KEY);
	if (!text) return null;
	return { text, snap: JSON.parse(text) as Snapshot };
}

/** Headers on every API response. */
export const API_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Cross-Origin-Resource-Policy': 'same-site'
};

export function json(body: unknown, init: ResponseInit = {}): Response {
	return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
		...init,
		headers: { 'Content-Type': 'application/json; charset=utf-8', ...API_HEADERS, ...(init.headers ?? {}) }
	});
}

async function handleSnapshot(req: Request, env: Env): Promise<Response> {
	const s = await readSnapshot(env);
	if (!s)
		return json(
			{ error: 'No snapshot yet — the first poll has not completed.' },
			{ status: 503, headers: { 'Cache-Control': 'no-store' } }
		);
	const etag = `"${s.snap.generatedAt}"`;
	const headers = {
		ETag: etag,
		'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
		'Access-Control-Allow-Origin': '*'
	};
	if (req.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
	return json(s.text, { headers });
}

async function handleHealth(env: Env): Promise<Response> {
	const s = await readSnapshot(env);
	const now = Date.now();
	if (!s)
		return json(
			{ ok: false, error: 'no snapshot' },
			{ status: 503, headers: { 'Cache-Control': 'no-store' } }
		);
	const problems = checkIntegrity(s.snap);
	const sources = Object.fromEntries(
		Object.entries(s.snap.sources).map(([k, h]) => [
			k,
			{
				...h,
				ageSeconds: h?.fetchedAt ? Math.round((now - h.fetchedAt) / 1000) : null,
				everyMinutes: SOURCE_EVERY_MIN[k as SourceName] ?? null,
				state: sourceState(h, SOURCE_EVERY_MIN[k as SourceName] ?? 30, now)
			}
		])
	);
	const core = ['udot-events', 'udot-roadconditions'] as const;
	const stale = core.filter((k) => {
		const f = s.snap.sources[k]?.fetchedAt;
		return !f || now - f > STALE_MS;
	});
	const ok = problems.length === 0 && stale.length === 0;
	return json(
		{
			ok,
			generatedAt: s.snap.generatedAt,
			snapshotAgeSeconds: Math.round((now - s.snap.generatedAt) / 1000),
			udotCallsLastRun: s.snap.run?.udotCalls ?? null,
			udotBudgetPerRun: UDOT_BUDGET_PER_RUN,
			cronIntervalMinutes: 2,
			lastRunMs: s.snap.run?.durationMs ?? null,
			staleCoreSources: stale,
			integrity: { ok: problems.length === 0, problems },
			sources
		},
		{ status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
	);
}

export async function runPoll(env: Env, now = Date.now()): Promise<Snapshot> {
	const start = Date.now();
	let prev: Snapshot | null = null;
	try {
		prev = (await readSnapshot(env))?.snap ?? null;
		if (prev && prev.version !== 1) prev = null;
	} catch {
		prev = null;
	}
	const { snapshot, udotCalls } = await poll(env, prev, now, makeGet());
	snapshot.run = { udotCalls, durationMs: Date.now() - start };
	await env.SNAPSHOT.put(SNAPSHOT_KEY, JSON.stringify(snapshot));
	// Push what changed (and anything still pending from a big batch). Never fails the poll.
	try {
		const vapid =
			env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_JWK
				? {
						publicKey: env.VAPID_PUBLIC_KEY,
						privateJwk: env.VAPID_PRIVATE_JWK,
						subject: 'https://ovroads.schuette-markus.workers.dev/about'
					}
				: null;
		await store(env).notify(changes(prev, snapshot, now), vapid, now);
	} catch (e) {
		console.log('notify failed', e instanceof Error ? e.message : e);
	}
	// Uptime history for /status: the sources this run tried, and whether each worked.
	try {
		const tried = Object.entries(snapshot.sources)
			.filter(([, h]) => h?.attemptedAt === now)
			.map(([k, h]): [string, boolean] => [k, !!h?.ok]);
		await store(env).recordHealth(tried, now);
	} catch (e) {
		console.log('health record failed', e instanceof Error ? e.message : e);
	}
	return snapshot;
}

export default {
	async fetch(req, env, ctx): Promise<Response> {
		const url = new URL(req.url);
		if (url.pathname === '/api/snapshot') return handleSnapshot(req, env);
		if (url.pathname === '/api/health') return handleHealth(env);
		if (url.pathname === '/api/route') return handleRoute(req, ctx);
		if (url.pathname === '/api/eta') return handleEta(req, ctx);
		if (url.pathname === '/api/season') {
			const text = await env.SNAPSHOT.get(SEASON_KEY);
			return text
				? json(text, { headers: { 'Cache-Control': 'public, max-age=1800' } })
				: json({ error: 'not ready yet' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
		}
		if (
			url.pathname.startsWith('/api/push/') ||
			url.pathname.startsWith('/api/signup') ||
			url.pathname.startsWith('/api/admin/') ||
			url.pathname === '/api/hit' ||
			url.pathname === '/api/stats' ||
			url.pathname === '/api/uptime'
		)
			return handleApp(req, env, ctx);
		if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, { status: 404 });
		// Renamed pages (2026-12-24): keep old links and home-screen bookmarks working.
		const moved: Record<string, string> = { '/map': '/roads', '/utah': '/', '/mountain': '/resorts' };
		if (moved[url.pathname]) return Response.redirect(new URL(moved[url.pathname], url).toString(), 301);
		return env.ASSETS.fetch(req);
	},
	async scheduled(controller, env, ctx): Promise<void> {
		ctx.waitUntil(runPoll(env, controller.scheduledTime));
	}
} satisfies ExportedHandler<Env>;
