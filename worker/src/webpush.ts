// Web Push without a payload (RFC 8030 + VAPID, RFC 8292). The push only wakes the
// service worker, which then fetches the message from /api/push/inbox — so there's
// no payload encryption to get wrong, and message text never sits at the push service.

const b64url = (buf: ArrayBuffer | Uint8Array) =>
	btoa(String.fromCharCode(...new Uint8Array(buf)))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
const enc = new TextEncoder();

/**
 * Push services we will send to. A subscription endpoint is a URL the browser hands
 * us; limiting hosts stops anyone using our Worker to POST to arbitrary servers.
 */
const PUSH_HOSTS = [
	/^fcm\.googleapis\.com$/,
	/^updates\.push\.services\.mozilla\.com$/,
	/^web\.push\.apple\.com$/,
	/(^|\.)push\.apple\.com$/,
	/(^|\.)notify\.windows\.com$/
];
export function isPushEndpoint(endpoint: unknown): endpoint is string {
	if (typeof endpoint !== 'string' || endpoint.length > 1024) return false;
	try {
		const u = new URL(endpoint);
		return u.protocol === 'https:' && PUSH_HOSTS.some((h) => h.test(u.hostname));
	} catch {
		return false;
	}
}

export interface Vapid {
	/** Uncompressed P-256 public key, base64url (65 bytes). */
	publicKey: string;
	/** Private key as a JWK JSON string (kty EC, crv P-256, x, y, d). */
	privateJwk: string;
	/** Contact for push services: an https URL or mailto:. */
	subject: string;
}

const keyCache = new Map<string, Promise<CryptoKey>>();
function signingKey(jwk: string) {
	let k = keyCache.get(jwk);
	if (!k) {
		k = crypto.subtle.importKey('jwk', JSON.parse(jwk), { name: 'ECDSA', namedCurve: 'P-256' }, false, [
			'sign'
		]);
		keyCache.set(jwk, k);
	}
	return k;
}

async function vapidJwt(audience: string, v: Vapid, now: number): Promise<string> {
	const header = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
	const claims = b64url(
		enc.encode(JSON.stringify({ aud: audience, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject }))
	);
	const sig = await crypto.subtle.sign(
		{ name: 'ECDSA', hash: 'SHA-256' },
		await signingKey(v.privateJwk),
		enc.encode(`${header}.${claims}`)
	);
	return `${header}.${claims}.${b64url(sig)}`; // WebCrypto's ECDSA output is already JOSE r||s
}

/** Send one empty push. Returns the HTTP status (201/202 = queued, 404/410 = subscription gone). */
export async function sendPush(endpoint: string, v: Vapid, now = Date.now()): Promise<number> {
	if (!isPushEndpoint(endpoint)) return 400;
	const aud = new URL(endpoint).origin;
	const res = await fetch(endpoint, {
		method: 'POST',
		headers: {
			Authorization: `vapid t=${await vapidJwt(aud, v, now)}, k=${v.publicKey}`,
			TTL: '43200',
			Urgency: 'normal',
			'Content-Length': '0'
		},
		signal: AbortSignal.timeout(8000)
	});
	return res.status;
}
