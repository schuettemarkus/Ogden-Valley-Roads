// One SQLite-backed Durable Object for the small amount of state UT Roads keeps:
// app waitlist sign-ups, push subscriptions, the per-region message inbox the
// service worker reads after a push, simple per-IP rate limits, cookie-less page
// counts for the public /analytics page, and per-hour source health for /status.
//
// Workers KV can't hold this: the 2-minute snapshot already uses ~720 of the free
// plan's 1,000 KV writes a day. A SQLite Durable Object is free and isn't shared
// with that budget.
import { DurableObject } from 'cloudflare:workers';
import { isPushEndpoint, sendPush, type Vapid } from './webpush';

export type Topic = 'roads' | 'storm';
export type Message = {
	id: number;
	region: string;
	topic: Topic;
	title: string;
	body: string;
	url: string;
	at: number;
};

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Page views counted per visitor per day; more is a script, not a person. */
const MAX_VIEWS_PER_VISITOR = 300;
const ymd = (ms: number) => new Date(ms - 7 * HOUR).toISOString().slice(0, 10); // Utah day (MST)

export type Hit = { path: string; ref: string | null; kind: 'mobile' | 'desktop' | 'app' };
export type Stats = {
	updatedAt: number;
	days: { day: string; views: number; visitors: number; signups: number; pushes: number }[];
	pages: { path: string; n: number }[];
	refs: { host: string; n: number }[];
	devices: { mobile: number; desktop: number; app: number };
	signups: number;
	subscribers: number;
};
export type HealthHistory = {
	/** Per source: [hour (epoch h), ok, fail] for the last `days` days. */
	sources: Record<string, [number, number, number][]>;
	/** Poll runs per hour: [hour, runs]. */
	polls: [number, number][];
};
/** Pushes sent per notify call; the rest wait for the next poll (2 min). */
const PUSH_BATCH = 40;

export class Store extends DurableObject<unknown> {
	sql: SqlStorage;
	constructor(ctx: DurableObjectState, env: unknown) {
		super(ctx, env);
		this.sql = ctx.storage.sql;
		this.sql.exec(`
			CREATE TABLE IF NOT EXISTS signups (email TEXT PRIMARY KEY, at INTEGER NOT NULL, source TEXT);
			CREATE TABLE IF NOT EXISTS subs (
				endpoint TEXT PRIMARY KEY, region TEXT NOT NULL, topics TEXT NOT NULL,
				at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, pending INTEGER NOT NULL DEFAULT 0);
			CREATE TABLE IF NOT EXISTS messages (
				id INTEGER PRIMARY KEY AUTOINCREMENT, region TEXT NOT NULL, topic TEXT NOT NULL,
				title TEXT NOT NULL, body TEXT NOT NULL, url TEXT NOT NULL, at INTEGER NOT NULL);
			CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, window INTEGER NOT NULL, n INTEGER NOT NULL);
			CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
			CREATE TABLE IF NOT EXISTS daily (
				day TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0, visitors INTEGER NOT NULL DEFAULT 0,
				mobile INTEGER NOT NULL DEFAULT 0, desktop INTEGER NOT NULL DEFAULT 0, app INTEGER NOT NULL DEFAULT 0,
				pushes INTEGER NOT NULL DEFAULT 0);
			CREATE TABLE IF NOT EXISTS visitors (day TEXT NOT NULL, h TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, h));
			CREATE TABLE IF NOT EXISTS pages (day TEXT NOT NULL, path TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, path));
			CREATE TABLE IF NOT EXISTS refs (day TEXT NOT NULL, host TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, host));
			CREATE TABLE IF NOT EXISTS health (
				hour INTEGER NOT NULL, source TEXT NOT NULL, ok INTEGER NOT NULL, fail INTEGER NOT NULL,
				PRIMARY KEY (hour, source));
		`);
	}

	/** Fixed-window limiter: at most `max` calls per `windowMs` per key (keys are hashed IPs). */
	allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
		const w = Math.floor(now / windowMs);
		const row = this.sql
			.exec<{ window: number; n: number }>('SELECT window, n FROM limits WHERE key = ?', key)
			.toArray()[0];
		if (!row || row.window !== w) {
			this.sql.exec('INSERT OR REPLACE INTO limits (key, window, n) VALUES (?, ?, 1)', key, w);
			return true;
		}
		if (row.n >= max) return false;
		this.sql.exec('UPDATE limits SET n = n + 1 WHERE key = ?', key);
		return true;
	}

	/** Returns true when the address is new. */
	signup(email: string, source: string, now = Date.now()): boolean {
		const had = this.sql.exec('SELECT 1 FROM signups WHERE email = ?', email).toArray().length > 0;
		if (!had) this.sql.exec('INSERT INTO signups (email, at, source) VALUES (?, ?, ?)', email, now, source);
		return !had;
	}
	removeSignup(email: string): void {
		this.sql.exec('DELETE FROM signups WHERE email = ?', email);
	}
	signups(): { email: string; at: number; source: string | null }[] {
		return this.sql
			.exec<{ email: string; at: number; source: string | null }>(
				'SELECT email, at, source FROM signups ORDER BY at'
			)
			.toArray();
	}

	subscribe(endpoint: string, region: string, topics: Topic[], now = Date.now()): void {
		if (!isPushEndpoint(endpoint)) throw new Error('bad endpoint');
		const latest =
			this.sql.exec<{ id: number | null }>('SELECT MAX(id) AS id FROM messages').toArray()[0]?.id ?? 0;
		this.sql.exec(
			`INSERT INTO subs (endpoint, region, topics, at, seen) VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT(endpoint) DO UPDATE SET region = excluded.region, topics = excluded.topics`,
			endpoint,
			region,
			topics.join(','),
			now,
			latest
		);
	}
	unsubscribe(endpoint: string): void {
		this.sql.exec('DELETE FROM subs WHERE endpoint = ?', endpoint);
	}

	/** Messages this subscription hasn't seen yet (newest 3), marking them seen. */
	inbox(endpoint: string): Message[] {
		const sub = this.sql
			.exec<{ region: string; topics: string; seen: number }>(
				'SELECT region, topics, seen FROM subs WHERE endpoint = ?',
				endpoint
			)
			.toArray()[0];
		if (!sub) return [];
		const topics = sub.topics.split(',');
		const rows = this.sql
			.exec<Message>(
				'SELECT * FROM messages WHERE region = ? AND id > ? ORDER BY id DESC LIMIT 10',
				sub.region,
				sub.seen
			)
			.toArray()
			.filter((m) => topics.includes(m.topic));
		const max =
			this.sql.exec<{ id: number | null }>('SELECT MAX(id) AS id FROM messages').toArray()[0]?.id ?? sub.seen;
		this.sql.exec('UPDATE subs SET seen = ?, pending = 0 WHERE endpoint = ?', max, endpoint);
		return rows.slice(0, 3);
	}

	/** Has this key been notified within `withinMs`? Records it when not. */
	once(key: string, withinMs: number, now = Date.now()): boolean {
		const row = this.sql.exec<{ value: string }>('SELECT value FROM meta WHERE key = ?', key).toArray()[0];
		if (row && now - Number(row.value) < withinMs) return false;
		this.sql.exec('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, String(now));
		return true;
	}

	/**
	 * Queue messages and push to the matching subscribers. Subscribers left over from a
	 * big batch keep `pending = 1` and are sent on the next call.
	 */
	async notify(
		messages: (Omit<Message, 'id'> & { dedupe: string; dedupeMs: number })[],
		vapid: Vapid | null,
		now = Date.now()
	): Promise<{ queued: number; sent: number }> {
		messages = messages.filter((m) => this.once(m.dedupe, m.dedupeMs, now));
		for (const m of messages) {
			this.sql.exec(
				'INSERT INTO messages (region, topic, title, body, url, at) VALUES (?, ?, ?, ?, ?, ?)',
				m.region,
				m.topic,
				m.title,
				m.body,
				m.url,
				m.at
			);
			this.sql.exec(
				`UPDATE subs SET pending = 1 WHERE region = ? AND (',' || topics || ',') LIKE ?`,
				m.region,
				`%,${m.topic},%`
			);
		}
		this.sql.exec('DELETE FROM messages WHERE at < ?', now - 7 * DAY);
		this.sql.exec('DELETE FROM limits WHERE window < ?', Math.floor((now - DAY) / 3_600_000));
		if (!vapid) return { queued: messages.length, sent: 0 };
		const due = this.sql
			.exec<{ endpoint: string }>('SELECT endpoint FROM subs WHERE pending = 1 LIMIT ?', PUSH_BATCH)
			.toArray();
		let sent = 0;
		await Promise.all(
			due.map(async ({ endpoint }) => {
				try {
					const status = await sendPush(endpoint, vapid, now);
					if (status === 404 || status === 410 || status === 400) this.unsubscribe(endpoint);
					else if (status < 300) {
						sent++;
						this.sql.exec('UPDATE subs SET pending = 0 WHERE endpoint = ?', endpoint);
					}
				} catch {
					/* leave pending; retried next poll */
				}
			})
		);
		if (sent)
			this.sql.exec(
				'INSERT INTO daily (day, pushes) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET pushes = pushes + excluded.pushes',
				ymd(now),
				sent
			);
		return { queued: messages.length, sent };
	}

	/**
	 * Count one page view. The visitor is a SHA-256 of a random salt that changes every
	 * day + IP + browser, so visitors can't be followed from one day to the next; the
	 * IP itself is never stored, and yesterday's hashes and salts are deleted.
	 */
	async hit(h: Hit, ip: string, ua: string, now = Date.now()): Promise<void> {
		const day = ymd(now);
		let salt = this.sql.exec<{ value: string }>('SELECT value FROM meta WHERE key = ?', `salt:${day}`).toArray()[0]
			?.value;
		if (!salt) {
			salt = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
			this.sql.exec('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', `salt:${day}`, salt);
			this.sql.exec("DELETE FROM meta WHERE key LIKE 'salt:%' AND key != ?", `salt:${day}`);
			this.sql.exec('DELETE FROM visitors WHERE day != ?', day);
			this.sql.exec('DELETE FROM pages WHERE day < ?', ymd(now - 400 * DAY));
			this.sql.exec('DELETE FROM refs WHERE day < ?', ymd(now - 400 * DAY));
			this.sql.exec('DELETE FROM health WHERE hour < ?', Math.floor((now - 95 * DAY) / HOUR));
		}
		const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}|${ua}`));
		const vh = [...new Uint8Array(d).slice(0, 10)].map((b) => b.toString(16).padStart(2, '0')).join('');
		const seen = this.sql
			.exec<{ n: number }>('SELECT n FROM visitors WHERE day = ? AND h = ?', day, vh)
			.toArray()[0]?.n;
		if (seen !== undefined && seen >= MAX_VIEWS_PER_VISITOR) return;
		if (seen === undefined) this.sql.exec('INSERT INTO visitors (day, h, n) VALUES (?, ?, 1)', day, vh);
		else this.sql.exec('UPDATE visitors SET n = n + 1 WHERE day = ? AND h = ?', day, vh);
		const isNew = seen === undefined ? 1 : 0;
		this.sql.exec(
			`INSERT INTO daily (day, views, visitors, mobile, desktop, app) VALUES (?, 1, ?, ?, ?, ?)
			 ON CONFLICT(day) DO UPDATE SET views = views + 1, visitors = visitors + excluded.visitors,
			 mobile = mobile + excluded.mobile, desktop = desktop + excluded.desktop, app = app + excluded.app`,
			day,
			isNew,
			isNew && h.kind === 'mobile' ? 1 : 0,
			isNew && h.kind === 'desktop' ? 1 : 0,
			isNew && h.kind === 'app' ? 1 : 0
		);
		this.sql.exec(
			'INSERT INTO pages (day, path, n) VALUES (?, ?, 1) ON CONFLICT(day, path) DO UPDATE SET n = n + 1',
			day,
			h.path
		);
		if (h.ref && isNew)
			this.sql.exec(
				'INSERT INTO refs (day, host, n) VALUES (?, ?, 1) ON CONFLICT(day, host) DO UPDATE SET n = n + 1',
				day,
				h.ref
			);
	}

	/** Aggregate numbers for the public analytics page (no per-visitor data). */
	stats(days = 30, now = Date.now()): Stats {
		const n = (q: string) => this.sql.exec<{ n: number }>(q).toArray()[0]?.n ?? 0;
		const from = ymd(now - (days - 1) * DAY);
		const rows = this.sql
			.exec<{ day: string; views: number; visitors: number; pushes: number; mobile: number; desktop: number; app: number }>(
				'SELECT * FROM daily WHERE day >= ? ORDER BY day',
				from
			)
			.toArray();
		const byDay = new Map(rows.map((r) => [r.day, r]));
		const signupDays = new Map<string, number>();
		for (const { at } of this.sql.exec<{ at: number }>('SELECT at FROM signups').toArray()) {
			const k = ymd(at);
			if (k >= from) signupDays.set(k, (signupDays.get(k) ?? 0) + 1);
		}
		const out: Stats['days'] = [];
		for (let i = days - 1; i >= 0; i--) {
			const day = ymd(now - i * DAY);
			const r = byDay.get(day);
			out.push({
				day,
				views: r?.views ?? 0,
				visitors: r?.visitors ?? 0,
				signups: signupDays.get(day) ?? 0,
				pushes: r?.pushes ?? 0
			});
		}
		const sum = (k: 'mobile' | 'desktop' | 'app') => rows.reduce((a, r) => a + r[k], 0);
		return {
			updatedAt: now,
			days: out,
			pages: this.sql
				.exec<{ path: string; n: number }>(
					'SELECT path, SUM(n) AS n FROM pages WHERE day >= ? GROUP BY path ORDER BY n DESC LIMIT 12',
					from
				)
				.toArray(),
			refs: this.sql
				.exec<{ host: string; n: number }>(
					'SELECT host, SUM(n) AS n FROM refs WHERE day >= ? GROUP BY host ORDER BY n DESC LIMIT 10',
					from
				)
				.toArray(),
			devices: { mobile: sum('mobile'), desktop: sum('desktop'), app: sum('app') },
			signups: n('SELECT COUNT(*) AS n FROM signups'),
			subscribers: n('SELECT COUNT(*) AS n FROM subs')
		};
	}

	/** One poll run: which sources it tried and whether each worked. */
	recordHealth(results: [string, boolean][], now = Date.now()): void {
		const hour = Math.floor(now / HOUR);
		for (const [source, ok] of [['_poll', true] as [string, boolean], ...results])
			this.sql.exec(
				`INSERT INTO health (hour, source, ok, fail) VALUES (?, ?, ?, ?)
				 ON CONFLICT(hour, source) DO UPDATE SET ok = ok + excluded.ok, fail = fail + excluded.fail`,
				hour,
				source,
				ok ? 1 : 0,
				ok ? 0 : 1
			);
	}

	healthHistory(days = 30, now = Date.now()): HealthHistory {
		const from = Math.floor((now - days * DAY) / HOUR);
		const sources: HealthHistory['sources'] = {};
		const polls: HealthHistory['polls'] = [];
		for (const r of this.sql
			.exec<{ hour: number; source: string; ok: number; fail: number }>(
				'SELECT hour, source, ok, fail FROM health WHERE hour >= ? ORDER BY hour',
				from
			)
			.toArray()) {
			if (r.source === '_poll') polls.push([r.hour, r.ok]);
			else (sources[r.source] ??= []).push([r.hour, r.ok, r.fail]);
		}
		return { sources, polls };
	}
}
