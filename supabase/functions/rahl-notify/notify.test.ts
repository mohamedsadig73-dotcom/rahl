import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createECDH, createPublicKey, verify as nodeVerify, randomBytes } from 'node:crypto';
// @ts-expect-error no types: the reference decryptor used by the web-push ecosystem (independent implementation of RFC 8188/8291)
import ece from 'http_ece';
import * as adhanLib from 'adhan';
import { encrypt, vapidAuth, newVapidKeys, validEndpoint, send, b64u } from './push.ts';
import { dueNow, message, cleanPrefs, defaultPrefs } from './schedule.ts';
import { prTimes, defaultPrayer, type Adhan } from './logic.ts';

const adhan = adhanLib as unknown as Adhan;

/** A browser-side subscription: P-256 key pair + 16-byte auth secret, as the push service would hold. */
function browser() {
  const ua = createECDH('prime256v1'); ua.generateKeys();
  const auth = randomBytes(16);
  return { ua, auth, sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: b64u.enc(ua.getPublicKey()), auth: b64u.enc(auth) } };
}

describe('Web Push encryption (RFC 8291) — checked against an independent decryptor', () => {
  it('the browser can decrypt what the server sends', async () => {
    const b = browser(); const msg = JSON.stringify({ title: 'حان الآن وقت صلاة الظهر', body: 'الدوحة · ١١:٣٠ ص' });
    const body = await encrypt(b.sub, new TextEncoder().encode(msg));
    const out = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: b.ua, authSecret: b.auth });
    expect(out.toString('utf8')).toBe(msg);
  });
  it('header layout: salt, record size 4096, 65-byte sender key', async () => {
    const b = browser(); const body = await encrypt(b.sub, new Uint8Array([1, 2, 3]));
    expect(new DataView(body.buffer).getUint32(16)).toBe(4096); expect(body[20]).toBe(65); expect(body[21]).toBe(4);
    expect(body.length).toBe(16 + 4 + 1 + 65 + 3 + 1 + 16);
  });
  it('every message uses a fresh key and salt', async () => {
    const b = browser(); const p = new Uint8Array([7]);
    const [x, y] = [await encrypt(b.sub, p), await encrypt(b.sub, p)];
    expect(b64u.enc(x.slice(0, 16))).not.toBe(b64u.enc(y.slice(0, 16)));
  });
  it('rejects malformed browser keys', async () => {
    const b = browser();
    await expect(encrypt({ ...b.sub, p256dh: 'AAAA' }, new Uint8Array(1))).rejects.toThrow();
    await expect(encrypt({ ...b.sub, auth: 'AAAA' }, new Uint8Array(1))).rejects.toThrow();
  });
});

describe('VAPID (RFC 8292)', () => {
  it('signs a valid ES256 JWT for the push service origin, verifiable with the public key', async () => {
    const keys = await newVapidKeys(); const now = 1_766_000_000_000;
    const h = await vapidAuth('https://fcm.googleapis.com/fcm/send/abc', keys, 'https://example.org/rahl/', now);
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h)!; expect(m).toBeTruthy();
    const claims = JSON.parse(Buffer.from(b64u.dec(m[2]!)).toString());
    expect(claims).toEqual({ aud: 'https://fcm.googleapis.com', exp: now / 1000 + 43200, sub: 'https://example.org/rahl/' });
    expect(m[4]).toBe(keys.publicKey);
    const pub = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: keys.privateJwk.x!, y: keys.privateJwk.y! }, format: 'jwk' });
    const ok = nodeVerify('sha256', Buffer.from(m[1] + '.' + m[2]), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(b64u.dec(m[3]!)));
    expect(ok).toBe(true);
  });
});

describe('endpoint allow-list (the server never posts anywhere else)', () => {
  it('accepts the browsers\' push services only', () => {
    for (const e of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/QX', 'https://wns2-par02p.notify.windows.com/w/?token=x'])
      expect(validEndpoint(e)).toBe(true);
    for (const e of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x', 'https://localhost/x', 'nonsense'])
      expect(validEndpoint(e)).toBe(false);
  });
  it('send() refuses an unknown host without any network call', async () => {
    let called = false; const keys = await newVapidKeys(); const b = browser();
    const st = await send({ ...b.sub, endpoint: 'https://evil.com/x' }, {}, keys, 'mailto:x@y', 600, (async () => { called = true; return new Response(); }) as typeof fetch);
    expect(st).toBe(400); expect(called).toBe(false);
  });
  it('send() posts encrypted body with the right headers', async () => {
    const keys = await newVapidKeys(); const b = browser(); let seen: RequestInit | undefined;
    const st = await send(b.sub, { title: 't' }, keys, 'mailto:x@y', 600, (async (_u: string, i: RequestInit) => { seen = i; return new Response(null, { status: 201 }); }) as typeof fetch);
    expect(st).toBe(201);
    const h = seen!.headers as Record<string, string>;
    expect(h['Content-Encoding']).toBe('aes128gcm'); expect(h.TTL).toBe('600'); expect(h.Urgency).toBe('high'); expect(h.Authorization).toMatch(/^vapid t=/);
    expect(ece.decrypt(Buffer.from(seen!.body as Uint8Array), { version: 'aes128gcm', privateKey: b.ua, authSecret: b.auth }).toString()).toBe('{"title":"t"}');
  });
});

describe('schedule: same prayer times as the app', () => {
  it('logic.ts is an exact copy of the app\'s prayer logic', () => {
    expect(readFileSync(new URL('./logic.ts', import.meta.url), 'utf8')).toBe(readFileSync(new URL('../../../src/features/prayer/logic.ts', import.meta.url), 'utf8'));
  });
  const p = defaultPrayer(); // Doha, Qatar method
  const day = new Date(2026, 11, 20); const t = prTimes(adhan, p, day);
  it('due exactly at each prayer time, once per window', () => {
    const at = t.dhuhr!; const prefs = defaultPrefs();
    const d = dueNow(adhan, p, prefs, new Date(at.getTime() + 30_000));
    expect(d.map((x) => x.prayer)).toEqual(['dhuhr']); expect(d[0]!.key).toBe('2026-12-20:dhuhr:0');
    expect(dueNow(adhan, p, prefs, new Date(at.getTime() - 1000))).toEqual([]);
    expect(dueNow(adhan, p, prefs, new Date(at.getTime() + 200_000))).toEqual([]);
  });
  it('"before" alerts fire that many minutes earlier; disabled prayers never fire', () => {
    const prefs = { ...defaultPrefs(), asr: { on: true, before: 10 }, isha: { on: false, before: 0 } };
    expect(dueNow(adhan, p, prefs, new Date(t.asr!.getTime() - 10 * 60_000 + 5_000)).map((x) => x.key)).toEqual(['2026-12-20:asr:10']);
    expect(dueNow(adhan, p, prefs, new Date(t.isha!.getTime() + 5_000))).toEqual([]);
    expect(dueNow(adhan, p, prefs, new Date(t.sunrise!.getTime() + 5_000))).toEqual([]); // sunrise off by default
  });
  it('fajr shortly after midnight in another timezone still resolves to the right local day', () => {
    const kh = { ...p, name: 'الخرطوم', lat: 15.5007, lng: 32.5599, tz: 'Africa/Khartoum', method: 'Egyptian' };
    const f = prTimes(adhan, kh, new Date(2026, 11, 21)).fajr!;
    expect(dueNow(adhan, kh, defaultPrefs(), new Date(f.getTime() + 1000)).map((x) => x.key)).toEqual(['2026-12-21:fajr:0']);
  });
  it('messages: title = prayer and time; body = what and where', () => {
    const at = t.dhuhr!; const tm = new Intl.DateTimeFormat('ar-u-nu-arab', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Qatar' }).format(at);
    const m0 = message({ key: '', prayer: 'dhuhr', name: 'الظهر', at, fire: at, before: 0 }, 'الدوحة', 'Asia/Qatar');
    expect(m0.title).toBe('الظهر ' + tm); expect(m0.body).toBe('حان الآن وقت صلاة الظهر · الدوحة'); expect(m0.tag).toBe('rahl-dhuhr');
    expect(message({ key: '', prayer: 'asr', name: 'العصر', at, fire: at, before: 10 }, 'الدوحة', 'Asia/Qatar').body).toBe('صلاة العصر بعد ١٠ دقائق · الدوحة');
    expect(message({ key: '', prayer: 'asr', name: 'العصر', at, fire: at, before: 15 }, 'الدوحة', 'Asia/Qatar').body).toBe('صلاة العصر بعد ١٥ دقيقة · الدوحة');
    expect(message({ key: '', prayer: 'sunrise', name: 'الشروق', at, fire: at, before: 0 }, 'الدوحة', 'Asia/Qatar').body).toBe('وقت الشروق · الدوحة');
    expect(message({ key: '', prayer: 'dhuhr', name: 'الظهر', at, fire: at, before: 0 }, '', 'Asia/Qatar').body).toBe('حان الآن وقت صلاة الظهر');
    // at-time prayer alerts carry the prayer so a tap plays its adhan; early alerts and sunrise do not
    expect(m0.adhan).toBe('dhuhr');
    expect(message({ key: '', prayer: 'asr', name: 'العصر', at, fire: at, before: 10 }, '', 'Asia/Qatar').adhan).toBeUndefined();
    expect(message({ key: '', prayer: 'sunrise', name: 'الشروق', at, fire: at, before: 0 }, '', 'Asia/Qatar').adhan).toBeUndefined();
  });
  it('cleanPrefs drops unknown keys and offsets', () => {
    expect(cleanPrefs({ fajr: { on: true, before: 7 }, evil: { on: true }, isha: { on: 'yes', before: 10 } })).toEqual({ fajr: { on: true, before: 0 }, isha: { on: false, before: 10 } });
    expect(cleanPrefs(null)).toEqual({});
  });
});
