import { describe, expect, it } from 'vitest';
import { REGIONS } from '../src/lib/regions';
import { roadAlerts, stormFor, STORM_INCHES } from '../src/lib/shared/alerts';
import { changes } from '../worker/src/notify';
import { isPushEndpoint, sendPush } from '../worker/src/webpush';
import type { Snapshot } from '../src/lib/shared/types';
import { recordedSnapshot } from './recorded';

const slc = REGIONS.find((r) => r.id === 'salt-lake')!;
const withSnow = (s: Snapshot, inches: number): Snapshot => {
	const weather = structuredClone(s.weather);
	weather[slc.storm[0]] = {
		...weather[slc.storm[0]],
		snow7d: {
			inches,
			updated: 1,
			fetchedAt: 1,
			days: [
				{ date: '2026-12-25', inches: inches / 2 },
				{ date: '2026-12-26', inches: inches / 2 }
			]
		}
	};
	return { ...s, weather };
};

describe('big storm', () => {
	it(`fires at ${STORM_INCHES}″ or more, not below`, () => {
		const s = recordedSnapshot();
		expect(stormFor(withSnow(s, 11), slc)).toBeNull();
		const storm = stormFor(withSnow(s, 18), slc)!;
		expect(storm.inches).toBe(18);
		expect(storm.key).toBe('salt-lake|2026-12-25');
	});
});

describe('change notifications', () => {
	it('stays quiet without a previous snapshot or without changes', () => {
		const s = recordedSnapshot();
		expect(changes(null, s, 0)).toEqual([]);
		expect(changes(s, s, 0)).toEqual([]);
	});
	it('announces a new road alert and a new storm, once', () => {
		const prev = recordedSnapshot();
		const next = withSnow(structuredClone(prev), 20);
		const lcc = next.corridors.find((c) => c.id === 'little-cottonwood')!;
		lcc.status = 'CLOSED';
		lcc.reason = 'Closed for avalanche control.';
		const out = changes(prev, next, 5);
		const road = out.find((m) => m.topic === 'roads' && m.region === 'salt-lake')!;
		expect(road.title).toBe('Little Cottonwood Canyon: Closed');
		expect(road.url).toBe('/corridor/little-cottonwood');
		const storm = out.find((m) => m.topic === 'storm' && m.region === 'salt-lake')!;
		expect(storm.title).toMatch(/20″/);
		expect(storm.dedupeMs).toBe(48 * 3_600_000);
		expect(roadAlerts(next, slc)[0].status).toBe('CLOSED');
	});
});

describe('web push', () => {
	it('only sends to real push services', () => {
		expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
		expect(isPushEndpoint('https://web.push.apple.com/QK')).toBe(true);
		expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
		expect(isPushEndpoint('https://evil.example.com/fcm.googleapis.com')).toBe(false);
		expect(isPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
		expect(isPushEndpoint(42)).toBe(false);
	});
	it('signs a VAPID JWT that verifies with the public key', async () => {
		const kp = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign',
			'verify'
		])) as CryptoKeyPair;
		const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
		const raw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
		const pub = Buffer.from(raw).toString('base64url');
		let auth = '';
		const realFetch = globalThis.fetch;
		globalThis.fetch = (async (_u: string, init: RequestInit) => {
			auth = (init.headers as Record<string, string>).Authorization;
			return new Response(null, { status: 201 });
		}) as typeof fetch;
		try {
			const status = await sendPush('https://fcm.googleapis.com/fcm/send/abc', {
				publicKey: pub,
				privateJwk: JSON.stringify(jwk),
				subject: 'https://example.com'
			});
			expect(status).toBe(201);
		} finally {
			globalThis.fetch = realFetch;
		}
		const [, t, k] = /^vapid t=([^,]+), k=(.+)$/.exec(auth)!;
		expect(k).toBe(pub);
		const [h, c, sig] = t.split('.');
		expect(JSON.parse(Buffer.from(c, 'base64url').toString()).aud).toBe('https://fcm.googleapis.com');
		const ok = await crypto.subtle.verify(
			{ name: 'ECDSA', hash: 'SHA-256' },
			kp.publicKey,
			Buffer.from(sig, 'base64url'),
			new TextEncoder().encode(`${h}.${c}`)
		);
		expect(ok).toBe(true);
	});
});
