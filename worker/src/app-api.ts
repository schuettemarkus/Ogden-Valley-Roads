// App endpoints that write state: the app waitlist and push subscriptions.
//
//   POST /api/signup            { email, source? }        → app-store waitlist
//   POST /api/signup/remove     { email }                 → delete it (privacy page)
//   GET  /api/push/key                                     → VAPID public key
//   POST /api/push/subscribe    { endpoint, region, topics }
//   POST /api/push/unsubscribe  { endpoint }
//   POST /api/push/inbox        { endpoint }               → messages for the service worker
//   GET  /api/admin/signups     Authorization: Bearer …    → CSV (only if ADMIN_TOKEN is set)
//   POST /api/hit               { path, ref?, app? }       → count a page view (no cookies)
//   GET  /api/stats                                        → public analytics (aggregates only)
//   GET  /api/uptime                                       → per-hour source health, 30 days
//
// Same-origin JSON only, small bodies, per-IP rate limits (the IP is hashed, never stored).
import { REGIONS } from '../../src/lib/regions';
import { json, store, type Env } from './index';
import { isPushEndpoint } from './webpush';
import type { Hit, Topic } from './store';

const TOPICS: Topic[] = ['roads', 'storm'];
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i;
const H = 3_600_000;

// Pages we count; anything else is "other", so the table can't fill with junk paths.
const PAGES = new Set(['/', '/resorts', '/backcountry', '/roads', '/cameras', '/about', '/privacy', '/terms', '/analytics', '/status']);
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|node-fetch|go-http/i;
const cleanPath = (p: unknown) => {
	const s = String(p ?? '');
	if (PAGES.has(s)) return s;
	return /^\/corridor\/[a-z0-9-]{1,40}$/.test(s) ? '/corridor/*' : 'other';
};

/** Small public JSON, cached at this edge location for `ttl` seconds. */
async function cached(req: Request, ctx: ExecutionContext, ttl: number, make: () => Promise<unknown>) {
	const cache = (caches as unknown as { default: Cache }).default;
	const key = new Request(new URL(req.url).toString(), { method: 'GET' });
	const hit = await cache.match(key);
	if (hit) return hit;
	const res = json(await make(), {
		headers: { 'Cache-Control': `public, max-age=${ttl}`, 'Access-Control-Allow-Origin': '*' }
	});
	ctx.waitUntil(cache.put(key, res.clone()));
	return res;
}

const bad = (error: string, status = 400) =>
	json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

async function ipKey(req: Request, scope: string): Promise<string> {
	const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
	const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ut-roads:${scope}:${ip}`));
	return `${scope}:${[...new Uint8Array(d).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** JSON body from our own pages only, at most 4 KB. */
async function body(req: Request): Promise<Record<string, unknown> | Response> {
	if (req.method !== 'POST') return bad('POST only', 405);
	const origin = req.headers.get('Origin');
	if (origin && origin !== new URL(req.url).origin) return bad('cross-origin request refused', 403);
	if (!(req.headers.get('Content-Type') ?? '').includes('application/json')) return bad('JSON only', 415);
	const text = await req.text();
	if (text.length > 4096) return bad('body too large', 413);
	try {
		const v = JSON.parse(text);
		return v && typeof v === 'object' ? v : bad('expected an object');
	} catch {
		return bad('invalid JSON');
	}
}

function safeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let d = 0;
	for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return d === 0;
}

async function forwardSignup(env: Env, email: string, source: string) {
	if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) return;
	await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({
			from: 'UT Roads <onboarding@resend.dev>',
			to: [env.NOTIFY_EMAIL],
			subject: 'UT Roads: new app waitlist sign-up',
			text: `${email} asked to hear when the UT Roads app is in the app stores.\nSource: ${source}\nTime: ${new Date().toISOString()}`
		}),
		signal: AbortSignal.timeout(8000)
	}).catch(() => {});
}

export async function handleApp(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
	const url = new URL(req.url);
	const s = store(env);

	if (url.pathname === '/api/push/key') {
		return env.VAPID_PUBLIC_KEY
			? json({ publicKey: env.VAPID_PUBLIC_KEY }, { headers: { 'Cache-Control': 'public, max-age=3600' } })
			: bad('notifications are not configured', 503);
	}

	if (url.pathname === '/api/admin/signups') {
		const token = env.ADMIN_TOKEN;
		const auth = req.headers.get('Authorization') ?? '';
		if (!token || !safeEqual(auth, `Bearer ${token}`)) return bad('not found', 404);
		const rows = await s.signups();
		const csv = [
			'email,signed_up_at,source',
			...rows.map((r) => `${r.email},${new Date(r.at).toISOString()},${r.source ?? ''}`)
		].join('\n');
		return new Response(csv + '\n', {
			headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store' }
		});
	}

	if (url.pathname === '/api/stats') return cached(req, ctx, 300, () => s.stats());
	if (url.pathname === '/api/uptime') return cached(req, ctx, 120, () => s.healthHistory());

	const b = await body(req);
	if (b instanceof Response) return b;

	if (url.pathname === '/api/hit') {
		const ua = req.headers.get('User-Agent') ?? '';
		// Bots, and people who ask not to be tracked (Global Privacy Control / DNT), aren't counted.
		if (BOT_RE.test(ua) || req.headers.get('Sec-GPC') === '1' || req.headers.get('DNT') === '1')
			return new Response(null, { status: 204 });
		const ref = typeof b.ref === 'string' && /^[a-z0-9.-]{3,80}$/i.test(b.ref) ? b.ref.toLowerCase() : null;
		const hit: Hit = {
			path: cleanPath(b.path),
			ref: ref && ref !== url.hostname ? ref.replace(/^www\./, '') : null,
			kind: b.app === true ? 'app' : /Mobi|Android|iPhone|iPad/i.test(ua) ? 'mobile' : 'desktop'
		};
		ctx.waitUntil(s.hit(hit, req.headers.get('CF-Connecting-IP') ?? 'unknown', ua));
		return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
	}

	if (url.pathname === '/api/signup') {
		const email = String(b.email ?? '')
			.trim()
			.toLowerCase();
		if (email.length > 254 || !EMAIL_RE.test(email)) return bad('Please enter a valid email address.');
		if (!(await s.allow(await ipKey(req, 'signup'), 5, H)))
			return bad('Too many sign-ups from here — try again later.', 429);
		const source = String(b.source ?? 'web')
			.slice(0, 40)
			.replace(/[^\w -]/g, '');
		const isNew = await s.signup(email, source);
		if (isNew) ctx.waitUntil(forwardSignup(env, email, source));
		return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	}

	if (url.pathname === '/api/signup/remove') {
		const email = String(b.email ?? '').trim().toLowerCase();
		if (!(await s.allow(await ipKey(req, 'remove'), 10, H))) return bad('too many requests', 429);
		if (EMAIL_RE.test(email)) await s.removeSignup(email);
		return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	}

	const endpoint = b.endpoint;
	if (!isPushEndpoint(endpoint)) return bad('unknown push service');

	if (url.pathname === '/api/push/subscribe') {
		const region = String(b.region ?? '');
		if (!REGIONS.some((r) => r.id === region)) return bad('unknown region');
		const topics = Array.isArray(b.topics) ? TOPICS.filter((t) => (b.topics as unknown[]).includes(t)) : [];
		if (!topics.length) return bad('pick at least one topic');
		if (!(await s.allow(await ipKey(req, 'sub'), 30, H))) return bad('too many requests', 429);
		await s.subscribe(endpoint, region, topics);
		return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	}
	if (url.pathname === '/api/push/unsubscribe') {
		await s.unsubscribe(endpoint);
		return json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	}
	if (url.pathname === '/api/push/inbox') {
		return json({ messages: await s.inbox(endpoint) }, { headers: { 'Cache-Control': 'no-store' } });
	}
	return bad('not found', 404);
}
