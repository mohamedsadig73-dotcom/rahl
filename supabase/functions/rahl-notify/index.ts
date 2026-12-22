// rahl-notify — sends prayer notifications. Called every minute by pg_cron (x-cron-key), and by the app for a test alert.
// Deployed with verify_jwt = false: it does its own authentication (cron key) and the test path only reaches a device
// that is already subscribed, at most once a minute.
import * as adhanMod from 'npm:adhan@4.4.6';
import { send, newVapidKeys, type Subscription } from './push.ts';
import { dueNow, message, cleanPrefs } from './schedule.ts';
import type { Adhan, PrayerSettings } from './logic.ts';

const adhan = ((adhanMod as unknown as { default?: Adhan }).default ?? adhanMod) as unknown as Adhan;
const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
}
const cors = (origin: string) => ({ 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type, apikey, authorization', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400', Vary: 'Origin' });
const json = (x: unknown, status = 200, origin = '*') => new Response(JSON.stringify(x), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

interface Row extends Subscription { id: string; place: string; lat: number; lng: number; tz: string; method: string; madhab: string; prefs: unknown; fails: number }
interface Config { app_url: string; vapid_public: string | null; vapid_private: JsonWebKey | null; cron_key: string }

async function config(): Promise<Config & { vapid_public: string; vapid_private: JsonWebKey }> {
  const c = (await (await rest('rahl_notify_config?id=eq.1&select=*')).json())[0] as Config;
  if (c.vapid_public && c.vapid_private) return c as Config & { vapid_public: string; vapid_private: JsonWebKey };
  const k = await newVapidKeys(); // created once, on the server; the private half never leaves the database
  await rest('rahl_notify_config?id=eq.1&vapid_public=is.null', { method: 'PATCH', body: JSON.stringify({ vapid_public: k.publicKey, vapid_private: k.privateJwk }) });
  const again = (await (await rest('rahl_notify_config?id=eq.1&select=*')).json())[0] as Config; // whoever wrote first wins
  return again as Config & { vapid_public: string; vapid_private: JsonWebKey };
}

/** Claims an alert (insert-if-absent). Only the caller that inserted the row sends, so overlapping runs never duplicate. */
async function claim(sub: string, key: string): Promise<boolean> {
  const r = await rest('rahl_notify_sent', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ sub, key }) });
  return r.ok && ((await r.json()) as unknown[]).length === 1;
}

async function deliver(c: Config & { vapid_public: string; vapid_private: JsonWebKey }, s: Row, data: Record<string, unknown>): Promise<number> {
  const keys = { publicKey: c.vapid_public, privateJwk: c.vapid_private };
  let st = 0;
  try { st = await send(s, { ...data, url: c.app_url + '#prayer' }, keys, c.app_url, 600); } catch { st = 0; }
  if (st === 404 || st === 410) await rest(`rahl_notify?id=eq.${s.id}`, { method: 'DELETE' }); // the browser dropped the subscription
  else if (st >= 200 && st < 300) await rest(`rahl_notify?id=eq.${s.id}`, { method: 'PATCH', body: JSON.stringify({ fails: 0, last_sent_at: new Date().toISOString() }) });
  else await rest(`rahl_notify?id=eq.${s.id}`, { method: 'PATCH', body: JSON.stringify({ fails: s.fails + 1 }) });
  return st;
}

async function tick(c: Config & { vapid_public: string; vapid_private: JsonWebKey }) {
  const now = new Date(); let sent = 0, due = 0;
  const rows = (await (await rest('rahl_notify?select=*&fails=lt.50')).json()) as Row[];
  for (const s of rows) {
    const p: PrayerSettings = { mode: 'gps', name: s.place, lat: s.lat, lng: s.lng, tz: s.tz, method: s.method, madhab: s.madhab };
    let list; try { list = dueNow(adhan, p, cleanPrefs(s.prefs), now); } catch { continue; }
    for (const d of list) { due++;
      if (!(await claim(s.id, d.key))) continue;
      const m = message(d, s.place || '', s.tz);
      if ((await deliver(c, s, m)) === 201) sent++;
    }
  }
  if (now.getUTCMinutes() === 7) await rest(`rahl_notify_sent?at=lt.${new Date(now.getTime() - 3 * 86400_000).toISOString()}`, { method: 'DELETE' });
  return { subs: rows.length, due, sent };
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') || '*';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) }); // CORS preflight: a 204 must have no body
  if (req.method !== 'POST') return json({ error: 'method' }, 405, origin);
  const c = await config();
  if (req.headers.get('x-cron-key')) {
    if (req.headers.get('x-cron-key') !== c.cron_key) return json({ error: 'forbidden' }, 403);
    return json(await tick(c));
  }
  // test alert for one already-subscribed device, at most once a minute
  let body: { test?: string } = {}; try { body = await req.json(); } catch { /* empty */ }
  if (!body.test) return json({ vapid: c.vapid_public }, 200, origin);
  const rows = (await (await rest(`rahl_notify?select=*&endpoint=eq.${encodeURIComponent(body.test)}`)).json()) as Row[];
  if (!rows.length) return json({ error: 'not subscribed' }, 404, origin);
  if (!(await claim(rows[0]!.id, 'test:' + Math.floor(Date.now() / 60_000)))) return json({ error: 'wait a minute' }, 429, origin);
  const st = await deliver(c, rows[0]!, { title: 'تنبيهات رَحْل تعمل ✓', body: 'سيصلك تنبيه بمواقيت الصلاة التي اخترتها.', tag: 'rahl-test' });
  return json({ status: st }, st === 201 ? 200 : 502, origin);
});
