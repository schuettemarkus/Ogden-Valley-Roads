// One SQLite-backed Durable Object for the small amount of state UT Roads keeps:
// app waitlist sign-ups, push subscriptions, the per-region message inbox the
// service worker reads after a push, and simple per-IP rate limits.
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
		return { queued: messages.length, sent };
	}

	stats(): { signups: number; subs: number } {
		const n = (q: string) => this.sql.exec<{ n: number }>(q).toArray()[0]?.n ?? 0;
		return { signups: n('SELECT COUNT(*) AS n FROM signups'), subs: n('SELECT COUNT(*) AS n FROM subs') };
	}
}
