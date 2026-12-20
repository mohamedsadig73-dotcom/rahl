/* Prayer times and qibla: calculations by the adhan library (v4.4.6, MIT, vendored as lib/adhan.min.js). */

/** [name, lat, lng, timezone, method] */
export type City = [string, number, number, string, string];
export const CITIES: City[] = [['الدوحة', 25.2854, 51.531, 'Asia/Qatar', 'Qatar'], ['الوكرة', 25.1659, 51.5976, 'Asia/Qatar', 'Qatar'], ['الريان', 25.2919, 51.4244, 'Asia/Qatar', 'Qatar'], ['الخور', 25.6839, 51.5058, 'Asia/Qatar', 'Qatar'],
  ['مكة المكرمة', 21.4225, 39.8262, 'Asia/Riyadh', 'UmmAlQura'], ['المدينة المنورة', 24.4672, 39.6111, 'Asia/Riyadh', 'UmmAlQura'], ['الرياض', 24.7136, 46.6753, 'Asia/Riyadh', 'UmmAlQura'], ['جدة', 21.4858, 39.1925, 'Asia/Riyadh', 'UmmAlQura'], ['الدمام', 26.4207, 50.0888, 'Asia/Riyadh', 'UmmAlQura'],
  ['دبي', 25.2048, 55.2708, 'Asia/Dubai', 'Dubai'], ['أبوظبي', 24.4539, 54.3773, 'Asia/Dubai', 'Dubai'], ['الكويت', 29.3759, 47.9774, 'Asia/Kuwait', 'Kuwait'],
  ['الخرطوم', 15.5007, 32.5599, 'Africa/Khartoum', 'Egyptian'], ['أم درمان', 15.6445, 32.4777, 'Africa/Khartoum', 'Egyptian'], ['بورتسودان', 19.6158, 37.2164, 'Africa/Khartoum', 'Egyptian'], ['القاهرة', 30.0444, 31.2357, 'Africa/Cairo', 'Egyptian']];
export const METHODS: [string, string][] = [['Qatar', 'قطر'], ['UmmAlQura', 'أم القرى (السعودية)'], ['Dubai', 'الإمارات'], ['Kuwait', 'الكويت'], ['Egyptian', 'الهيئة المصرية العامة للمساحة'], ['MuslimWorldLeague', 'رابطة العالم الإسلامي'], ['Karachi', 'جامعة العلوم الإسلامية بكراتشي'], ['MoonsightingCommittee', 'لجنة رؤية الهلال'], ['NorthAmerica', 'أمريكا الشمالية (ISNA)'], ['Turkey', 'تركيا'], ['Singapore', 'سنغافورة وماليزيا']];
/** timezone → default calculation method when the location comes from GPS */
export const TZM: Record<string, string> = { 'Asia/Qatar': 'Qatar', 'Asia/Riyadh': 'UmmAlQura', 'Asia/Dubai': 'Dubai', 'Asia/Muscat': 'Dubai', 'Asia/Kuwait': 'Kuwait', 'Africa/Khartoum': 'Egyptian', 'Africa/Cairo': 'Egyptian', 'Europe/Istanbul': 'Turkey', 'Asia/Singapore': 'Singapore', 'Asia/Kuala_Lumpur': 'Singapore', 'Asia/Karachi': 'Karachi', 'America/New_York': 'NorthAmerica', 'America/Chicago': 'NorthAmerica', 'America/Los_Angeles': 'NorthAmerica', 'Europe/London': 'MoonsightingCommittee' };
export const PN: [string, string][] = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];

export interface PrayerSettings { mode: 'city' | 'gps' | string; city?: number; name: string; lat: number; lng: number; tz: string; method: string; madhab: 'Shafi' | 'Hanafi' | string }
export const defaultPrayer = (): PrayerSettings => { const c = CITIES[0]!; return { mode: 'city', city: 0, name: c[0], lat: c[1], lng: c[2], tz: c[3], method: c[4], madhab: 'Shafi' }; };

/** Minimal surface of the adhan library used here. */
export interface Adhan {
  CalculationMethod: Record<string, () => { madhab: unknown }>;
  Madhab: { Shafi: unknown; Hanafi: unknown };
  Coordinates: new (lat: number, lng: number) => unknown;
  PrayerTimes: new (c: unknown, d: Date, m: unknown) => Record<string, Date>;
  Qibla: (c: unknown) => number;
}

/** The calendar day of `base` in timezone tz, as a local Date at midnight (what adhan expects). */
export function ymdIn(tz: string, base: Date = new Date()): Date {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(base).split('-').map(Number);
  return new Date(p[0]!, p[1]! - 1, p[2]!);
}

export function prTimes(adhan: Adhan, p: PrayerSettings, day: Date): Record<string, Date> {
  const m = adhan.CalculationMethod[p.method] ? adhan.CalculationMethod[p.method]!() : adhan.CalculationMethod.MuslimWorldLeague!();
  m.madhab = p.madhab === 'Hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  return new adhan.PrayerTimes(new adhan.Coordinates(p.lat, p.lng), day, m);
}

export interface NextPrayer { k: string; n: string; at: Date; t: Record<string, Date>; tomorrow?: boolean }
/** The next of the five prayers after `now` (sunrise is not a prayer); after isha it is tomorrow's fajr. */
export function nextPrayer(adhan: Adhan, p: PrayerSettings, now: Date = new Date()): NextPrayer {
  const day = ymdIn(p.tz, now), t = prTimes(adhan, p, day);
  for (const [k, n] of PN) { if (k === 'sunrise') continue; if (t[k]! > now) return { k, n, at: t[k]!, t }; }
  const nd = new Date(day); nd.setDate(nd.getDate() + 1);
  return { k: 'fajr', n: 'الفجر', at: prTimes(adhan, p, nd).fajr!, t, tomorrow: true };
}

export const qibla = (adhan: Adhan, lat: number, lng: number): number => adhan.Qibla(new adhan.Coordinates(lat, lng));

/** Compass heading (degrees from true/magnetic north, clockwise) from a deviceorientation event, or null. */
export function headingOf(e: { webkitCompassHeading?: number | null; absolute?: boolean; alpha?: number | null }): number | null {
  if (e.webkitCompassHeading != null) return e.webkitCompassHeading;
  if (e.absolute && e.alpha != null) return (360 - e.alpha) % 360;
  return null;
}
/** Signed turn (−180..180) from heading hd to the qibla bearing; positive = turn right. */
export const qiblaTurn = (qib: number, hd: number): number => ((qib - hd) % 360 + 540) % 360 - 180;

/** Normalises any angle to [0, 360). */
export const norm360 = (a: number): number => ((a % 360) + 360) % 360;

/**
 * Compass display helpers. Sensors are noisy and jump between 359° and 0°:
 *  - smoothHeading: exponential smoothing on the unit circle (never averages 350° and 10° into 180°);
 *  - unwrap: keeps a continuous rotation so the dial turns the short way across north
 *    (a CSS transition from 359° to 1° would otherwise spin almost a full turn);
 *  - screenHeading: corrects for the screen being rotated (landscape).
 */
export function smoothHeading(prev: number | null, next: number, k = 0.25): number {
  if (prev == null) return norm360(next);
  const r = Math.PI / 180;
  const x = (1 - k) * Math.cos(prev * r) + k * Math.cos(next * r);
  const y = (1 - k) * Math.sin(prev * r) + k * Math.sin(next * r);
  return norm360(Math.atan2(y, x) / r);
}
export const unwrap = (prevCum: number, next: number): number => prevCum + (((next - prevCum) % 360) + 540) % 360 - 180;
export const screenHeading = (hd: number, screenAngle = 0): number => norm360(hd + screenAngle);

/** Within this many degrees the listener faces the qibla. */
export const QIBLA_TOLERANCE = 5;
/** iOS reports compass accuracy in degrees; above this the reading is unreliable (calibrate). */
export const POOR_ACCURACY = 25;
