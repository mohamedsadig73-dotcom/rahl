/**
 * Which notifications are due now. Prayer times come from the app's own logic (logic.ts is a byte-for-byte copy of
 * src/features/prayer/logic.ts, checked by a test), with the same adhan version, so the alert matches the time shown in the app.
 */
import { prTimes, ymdIn, PN, type Adhan, type PrayerSettings } from './logic.ts';

export const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Key = (typeof KEYS)[number];
export interface Pref { on: boolean; before: number }
export type Prefs = Partial<Record<Key, Pref>>;
export const BEFORE = [0, 5, 10, 15, 20, 30, 45, 60];
export const defaultPrefs = (): Prefs => ({ fajr: { on: true, before: 0 }, sunrise: { on: false, before: 15 }, dhuhr: { on: true, before: 0 }, asr: { on: true, before: 0 }, maghrib: { on: true, before: 0 }, isha: { on: true, before: 0 } });

/** Keeps only known prayers and allowed offsets, whatever a client sent. */
export function cleanPrefs(x: unknown): Prefs {
  const out: Prefs = {}; const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  for (const k of KEYS) { const v = o[k] as Partial<Pref> | undefined; if (!v || typeof v !== 'object') continue;
    out[k] = { on: v.on === true, before: BEFORE.includes(Number(v.before)) ? Number(v.before) : 0 }; }
  return out;
}

export interface Due { key: string; prayer: Key; name: string; at: Date; fire: Date; before: number }
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Notifications whose fire time fell in (now − window, now]. The key identifies one alert, for de-duplication. */
export function dueNow(adhan: Adhan, p: PrayerSettings, prefs: Prefs, now: Date, windowMs = 150_000): Due[] {
  const out: Due[] = []; const today = ymdIn(p.tz, now);
  for (const off of [-1, 0, 1]) {
    const day = new Date(today); day.setDate(day.getDate() + off);
    const t = prTimes(adhan, p, day);
    for (const [k, name] of PN) { const pr = prefs[k as Key]; if (!pr || !pr.on) continue;
      const at = t[k]; if (!at) continue; const fire = new Date(at.getTime() - pr.before * 60_000);
      const lag = now.getTime() - fire.getTime();
      if (lag >= 0 && lag < windowMs) out.push({ key: `${ymd(day)}:${k}:${pr.before}`, prayer: k as Key, name, at, fire, before: pr.before }); }
  }
  return out;
}

const AR = (n: number) => new Intl.NumberFormat('ar-u-nu-arab').format(n);
const mins = (n: number) => (n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتين' : n <= 10 ? `${AR(n)} دقائق` : `${AR(n)} دقيقة`);

/** The notification text, as prayer apps show it: title = prayer and its time; body = what it is, and the place. */
export function message(d: Due, place: string, tz: string): { title: string; body: string; tag: string } {
  const time = new Intl.DateTimeFormat('ar-u-nu-arab', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(d.at);
  const sun = d.prayer === 'sunrise';
  const what = d.before > 0 ? `${sun ? 'الشروق' : `صلاة ${d.name}`} بعد ${mins(d.before)}` : sun ? 'وقت الشروق' : `حان الآن وقت صلاة ${d.name}`;
  return { title: `${d.name} ${time}`, body: place ? `${what} · ${place}` : what, tag: `rahl-${d.prayer}`, ...(d.before === 0 && !sun ? { adhan: d.prayer } : {}) };
}
