/**
 * Web Push with no dependencies: Web Crypto only, so the same file runs in Supabase Edge (Deno) and in the tests (Node).
 *  - RFC 8291 message encryption ("aes128gcm" content coding, RFC 8188), one record.
 *  - RFC 8292 VAPID: an ES256 JWT that identifies this server to the push service.
 * The private VAPID key never leaves the database/server; the browser only gets the public key.
 */
const te = new TextEncoder();
type U8 = Uint8Array<ArrayBuffer>;
const enc = (t: string): U8 => te.encode(t) as U8;
const subtle = globalThis.crypto.subtle;

export const b64u = {
  enc(b: ArrayBuffer | Uint8Array): string {
    const u = b instanceof Uint8Array ? b : new Uint8Array(b);
    let s = ''; for (const x of u) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(s: string): U8 {
    const t = s.replace(/-/g, '+').replace(/_/g, '/'); const p = t + '='.repeat((4 - (t.length % 4)) % 4);
    const bin = atob(p); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
  },
};
const cat = (...a: Uint8Array[]): U8 => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of a) { o.set(x, k); k += x.length; } return o; };

async function hkdf(salt: U8, ikm: U8, info: U8, len: number): Promise<U8> {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8));
}

/** A VAPID key pair as JWK (private) + raw uncompressed public key (base64url), for storage in the database. */
export async function newVapidKeys(): Promise<{ publicKey: string; privateJwk: JsonWebKey }> {
  const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const raw = new Uint8Array(await subtle.exportKey('raw', kp.publicKey));
  return { publicKey: b64u.enc(raw), privateJwk: await subtle.exportKey('jwk', kp.privateKey) };
}

/** RFC 8292 Authorization header value for one push service origin. */
export async function vapidAuth(endpoint: string, keys: { publicKey: string; privateJwk: JsonWebKey }, subject: string, now = Date.now()): Promise<string> {
  const aud = new URL(endpoint).origin;
  const head = b64u.enc(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u.enc(enc(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const key = await subtle.importKey('jwk', keys.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(head + '.' + body)); // raw r||s (64 bytes), as JWS wants
  return `vapid t=${head}.${body}.${b64u.enc(sig)}, k=${keys.publicKey}`;
}

export interface Subscription { endpoint: string; p256dh: string; auth: string }

/**
 * RFC 8291: encrypt `payload` for the browser that owns `sub`. `eph` and `salt` are injectable only for tests.
 * Body = salt(16) | rs(4) | idlen(1) | as_public(65) | AES-128-GCM(payload | 0x02).
 */
export async function encrypt(sub: Subscription, payload: Uint8Array, eph?: CryptoKeyPair, salt: U8 = crypto.getRandomValues(new Uint8Array(16))): Promise<U8> {
  const uaPub = b64u.dec(sub.p256dh), authSecret = b64u.dec(sub.auth);
  if (uaPub.length !== 65 || uaPub[0] !== 4) throw new Error('bad p256dh');
  if (authSecret.length !== 16) throw new Error('bad auth');
  const as = eph ?? await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPub = new Uint8Array(await subtle.exportKey('raw', as.publicKey));
  const uaKey = await subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, cat(enc('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, ikm, enc('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc('Content-Encoding: nonce\0'), 12);
  const k = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([65]), asPub, ct);
}

/** Only real push services are accepted as endpoints, so the server can never be used to post elsewhere. */
export const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];
export function validEndpoint(e: string): boolean {
  try { const u = new URL(e); return u.protocol === 'https:' && PUSH_HOSTS.some((r) => r.test(u.hostname)) && e.length < 1024; } catch { return false; }
}

/** Sends one notification. Returns the HTTP status (201 = accepted; 404/410 = subscription gone). */
export async function send(sub: Subscription, data: unknown, keys: { publicKey: string; privateJwk: JsonWebKey }, subject: string, ttl = 600, fetcher: typeof fetch = fetch): Promise<number> {
  if (!validEndpoint(sub.endpoint)) return 400;
  const body = await encrypt(sub, enc(JSON.stringify(data)));
  const r = await fetcher(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: await vapidAuth(sub.endpoint, keys, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: 'high' },
    body,
  });
  return r.status;
}
