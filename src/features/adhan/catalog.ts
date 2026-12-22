// Adhan recordings from the Islamic Network adhan library (aladhan.com/play), served from cdn.aladhan.com.
// The id → muezzin mapping below is copied from the <option> list of https://aladhan.com/play (read 2026-12-22);
// `src` keeps the library's own English label word for word, so every attribution can be checked against it.
// Not included: a3 ("Adhan from Karl Jenkins' Mass for Peace") — it is an excerpt of a choral concert work, not a call to prayer recording.
// Copyright of each recording stays with its muezzin; the library permits apps to use the files.

export interface Adhan { id: string; name: string; src: string }
export const CDN = 'https://cdn.aladhan.com/audio/adhans/';
export const ADHANS: Adhan[] = [
  { id: 'a9', name: 'مشاري راشد العفاسي (أذان ٣)', src: 'Yet Another Adhan by Mishary Rashid Alafasy' },
  { id: 'a7', name: 'مشاري راشد العفاسي (أذان ٢)', src: 'Another Adhan by Mishary Rashid Alafasy' },
  { id: 'a4', name: 'مشاري راشد العفاسي (قناة دبي ون)', src: "Adhan from Dubai's One TV by Mishary Rashid Alafasy" },
  { id: 'a1', name: 'أحمد النفيس', src: 'Adhan by Ahmad al-Nafees' },
  { id: 'a11-mansour-al-zahrani', name: 'منصور الزهراني', src: 'Adhan by Mansour Al-Zahrani' },
  { id: 'a2', name: 'الحافظ مصطفى أوزجان (تركيا)', src: 'Adhan by Hafiz Mustafa Özcan from Turkey' },
];
export const adhanUrl = (id: string) => CDN + encodeURIComponent(id) + '.mp3';
export const byId = (id: string) => ADHANS.find((a) => a.id === id);

/** The five prayers that get an adhan (not sunrise). */
export const ADHAN_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

export interface AdhanPrefs { on: boolean; main: string; fajr: string /* an id, or 'same' */ }
export const defaultAdhanPrefs = (): AdhanPrefs => ({ on: false, main: 'a9', fajr: 'same' });
export function cleanAdhanPrefs(x: unknown): AdhanPrefs {
  const d = defaultAdhanPrefs(), o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return {
    on: typeof o.on === 'boolean' ? o.on : d.on,
    main: typeof o.main === 'string' && byId(o.main) ? o.main : d.main,
    fajr: o.fajr === 'same' || (typeof o.fajr === 'string' && byId(o.fajr)) ? (o.fajr as string) : d.fajr,
  };
}
/** Which recording plays for a prayer. */
export const adhanFor = (prayer: string, p: AdhanPrefs) => (prayer === 'fajr' && p.fajr !== 'same' ? p.fajr : p.main);
/** The recordings this device should keep offline. */
export const neededIds = (p: AdhanPrefs) => [...new Set([p.main, adhanFor('fajr', p)])];

/** A prayer whose time came within the last `windowMs` and that has not played yet (key `${ymd}:${prayer}`). */
export function dueAdhan(times: Record<string, Date>, ymd: string, now: Date, played: (key: string) => boolean, windowMs = 120000) {
  for (const k of ADHAN_KEYS) {
    const at = times[k]; if (!at) continue;
    const late = now.getTime() - at.getTime();
    if (late >= 0 && late < windowMs && !played(`${ymd}:${k}`)) return { prayer: k, key: `${ymd}:${k}`, at };
  }
  return null;
}
/** A notification tap plays the adhan only if it was received within this long (an old notification stays silent). */
export const TAP_FRESH_MS = 30 * 60000;
