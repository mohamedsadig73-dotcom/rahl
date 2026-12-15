import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createQuran, type Quran } from '../core/quran';
import { addDays, dayDiff, ymd } from '../core/date';
import { khStat, khRead, gcalUrl, icsText, type Khatmah } from './khatmah';
import { hpSeq, hpPortion, srsSync, srsRate, pageAyahsOf, type HifzPlan } from './hifz';
import { prTimes, nextPrayer, ymdIn, qibla, headingOf, qiblaTurn, smoothHeading, unwrap, screenHeading, norm360, defaultPrayer, CITIES, METHODS, TZM, type Adhan } from './prayer';
import { groupRange, tafsirHtml, tafsirUrl, TAF } from './tafsir';
import { dailyIdx, streak, pagesWord, DAILY } from './mushaf';

// the exact file the app ships (UMD), evaluated with a CommonJS module object
const adhan = (() => { const m = { exports: {} as any }; runInNewContext(readFileSync(new URL('../../public/lib/adhan.min.js', import.meta.url), 'utf8'), { module: m, exports: m.exports, Date, Math, Intl }); return m.exports as Adhan; })();
let q: Quran, pageAyahs: (p: number) => number[];
beforeAll(() => {
  q = createQuran(JSON.parse(readFileSync(new URL('../../public/quran.json', import.meta.url), 'utf8')));
  pageAyahs = pageAyahsOf(q);
});
const ar = (n: number | string) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]!);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

describe('core/date', () => {
  it('ymd, addDays across months/years, dayDiff', () => {
    expect(ymd(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02'); expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(dayDiff('2026-12-01', '2026-12-15')).toBe(14); expect(dayDiff('2026-12-15', '2026-12-15')).toBe(0);
  });
});

describe('khatmah', () => {
  const plan = (o: Partial<Khatmah> = {}): Khatmah => ({ start: '2026-12-01', from: 1, days: 30, read: [], log: {}, ...o });
  it('fresh 30-day plan: 604 pages → 21 a day, ends on day 30', () => {
    expect(khStat(plan(), '2026-12-01')).toEqual({ total: 604, done: 0, left: 604, next: 1, todayDone: 0, target: 21, daysLeft: 30, finished: false, endDate: '2026-12-30' });
  });
  it('reading updates progress and today’s target stays fixed during the day', () => {
    const k = plan();
    for (let p = 1; p <= 10; p++) expect(khRead(k, p, '2026-12-01')).toBe(true);
    expect(khRead(k, 5, '2026-12-01')).toBe(false);
    const s = khStat(k, '2026-12-01')!;
    expect(s).toMatchObject({ done: 10, next: 11, todayDone: 10, target: 21 });
  });
  it('late plans spread the rest over the days left; past the end the target is everything left', () => {
    expect(khStat(plan({ read: Array.from({ length: 300 }, (_, i) => i + 1) }), '2026-12-21')!.target).toBe(Math.ceil(304 / 10));
    expect(khStat(plan(), '2027-02-01')!.daysLeft).toBe(1);
  });
  it('starting from a later page, and a finished plan', () => {
    const k = plan({ from: 600, read: [600, 601, 602, 603, 604] });
    expect(khStat(k, '2026-12-02')).toMatchObject({ total: 5, done: 5, finished: true, next: 605 });
    expect(khRead(k, 3, '2026-12-02')).toBe(false);
    expect(khStat(null, '2026-12-01')).toBeNull();
  });
  it('calendar reminder: Google link and iCalendar text', () => {
    const u = new URL(gcalUrl('ورد الختمة', 30, '05:30', 'سطر1\nسطر2', '2026-12-15', 'Asia/Qatar'));
    expect(u.searchParams.get('dates')).toBe('20261215T053000/20261215T055000');
    expect(u.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY;COUNT=30'); expect(u.searchParams.get('ctz')).toBe('Asia/Qatar');
    const ics = icsText('ورد', 7, '21:00', 'a\nb', '2026-12-15', new Date('2026-12-15T10:00:00Z'));
    expect(ics.split('\r\n')).toEqual(expect.arrayContaining(['DTSTART:20261215T210000', 'RRULE:FREQ=DAILY;COUNT=7', 'DESCRIPTION:a\\nb', 'DTSTAMP:20261215T100000Z', 'END:VCALENDAR']));
  });
});

describe('hifz plan and spaced review', () => {
  it('page → ayahs covers all 6236 ayahs exactly once', () => {
    let n = 0; for (let p = 1; p <= 604; p++) n += pageAyahs(p).length;
    expect(n).toBe(6236); expect(pageAyahs(1)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('backwards order starts at the chosen surah and goes surah by surah to al-Fatiha', () => {
    const seq = hpSeq({ start: q.idx(113, 1), dir: 'back', amt: '3' }, q);
    expect(seq.slice(0, 6)).toEqual([q.idx(113, 1), q.idx(113, 2), q.idx(113, 3), q.idx(113, 4), q.idx(113, 5), q.idx(113, 6)]);
    expect(seq[6]).toBe(q.idx(112, 1)); expect(seq[seq.length - 1]).toBe(6);
  });
  it('n-ayah portion stops at the end of the surah and skips memorized ayahs', () => {
    const h: HifzPlan = { start: q.idx(113, 1), dir: 'back', amt: '10' };
    const r = hpPortion(h, new Set([q.idx(113, 1)]), q, pageAyahs, '2026-12-15');
    expect(r.changed).toBe(true); expect(r.portion).toEqual({ d: '2026-12-15', a: q.idx(113, 2), b: q.idx(113, 6), done: false });
    expect(hpPortion(h, new Set(), q, pageAyahs, '2026-12-15')).toEqual({ portion: h.today, changed: false });
  });
  it('page and half-page portions stay inside one page and one surah', () => {
    const page = hpPortion({ start: q.idx(1, 1), dir: 'fwd', amt: 'page' }, new Set(), q, pageAyahs, 't').portion!;
    expect(q.pageOfA(page.a)).toBe(2); expect(q.pageOfA(page.b)).toBe(2); expect(pageAyahs(2)).toContain(page.b);
    expect(pageAyahs(2).at(-1)).toBe(page.b);
    const half = hpPortion({ start: q.idx(1, 1), dir: 'fwd', amt: 'half' }, new Set(), q, pageAyahs, 't').portion!;
    expect(half.b).toBeGreaterThanOrEqual(half.a); expect(half.b).toBeLessThan(page.b);
  });
  it('everything memorized → no portion', () => {
    expect(hpPortion({ start: 6230, dir: 'fwd', amt: '3' }, new Set([6230, 6231, 6232, 6233, 6234, 6235]), q, pageAyahs, 't').portion).toBeNull();
  });
  it('review cards: created for complete pages, spread over 7 days, removed when a page is no longer complete', () => {
    const srs: Record<number, any> = {};
    const mem = new Set(pageAyahs(604).concat(pageAyahs(603)));
    srsSync(srs, mem, pageAyahs, '2026-12-15');
    expect(Object.keys(srs).map(Number)).toEqual([603, 604]);
    expect(srs[603]).toEqual({ iv: 1, ef: 2.5, due: '2026-12-16' }); expect(srs[604].due).toBe('2026-12-17');
    mem.delete(pageAyahs(603)[0]!); srsSync(srs, mem, pageAyahs, '2026-12-15');
    expect(Object.keys(srs)).toEqual(['604']);
  });
  it('rating: forgot / hesitant / solid', () => {
    const c = { iv: 4, ef: 2.5, due: '' };
    srsRate(c, 2, '2026-12-15'); expect(c).toEqual({ iv: 13, ef: 2.6, due: '2026-12-28' });
    srsRate(c, 1, '2026-12-15'); expect(c.iv).toBe(34);
    srsRate(c, 0, '2026-12-15'); expect(c).toEqual({ iv: 1, ef: 2.4, due: '2026-12-16' });
    const low = { iv: 1, ef: 1.3, due: '' }; srsRate(low, 0, 't'); expect(low.ef).toBe(1.3);
    expect(srsRate(undefined, 2, 't')).toBe(false);
  });
});

describe('prayer times (adhan 4.4.6, the shipped file)', () => {
  const doha = defaultPrayer();
  it('default location is Doha with the Qatar method', () => {
    expect(doha).toMatchObject({ name: 'الدوحة', tz: 'Asia/Qatar', method: 'Qatar', madhab: 'Shafi' });
  });
  it('the wrapper gives exactly what adhan gives', () => {
    const day = new Date(2026, 11, 15);
    const t = prTimes(adhan, doha, day);
    const m = adhan.CalculationMethod.Qatar!(); m.madhab = adhan.Madhab.Shafi;
    const ref = new adhan.PrayerTimes(new adhan.Coordinates(doha.lat, doha.lng), day, m);
    for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) expect(+t[k]!).toBe(+ref[k]!);
  });
  it('order of the day, Qatar isha = maghrib + 90 min, Hanafi asr later', () => {
    const t = prTimes(adhan, doha, new Date(2026, 11, 15));
    const seq = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map((k) => +t[k]!);
    expect([...seq].sort((a, b) => a - b)).toEqual(seq);
    expect((+t.isha! - +t.maghrib!) / 60000).toBe(90);
    expect(+prTimes(adhan, { ...doha, madhab: 'Hanafi' }, new Date(2026, 11, 15)).asr!).toBeGreaterThan(+t.asr!);
  });
  it('every listed city and method computes', () => {
    for (const c of CITIES) for (const [m] of METHODS) {
      const t = prTimes(adhan, { ...doha, lat: c[1], lng: c[2], tz: c[3], method: m }, new Date(2026, 5, 21));
      expect(+t.isha!).toBeGreaterThan(+t.fajr!);
    }
    for (const c of CITIES) expect(METHODS.map((m) => m[0])).toContain(c[4]);
    for (const m of Object.values(TZM)) expect(METHODS.map((x) => x[0])).toContain(m);
  });
  it('unknown method falls back to Muslim World League', () => {
    const day = new Date(2026, 11, 15);
    expect(+prTimes(adhan, { ...doha, method: 'Nope' }, day).fajr!).toBe(+prTimes(adhan, { ...doha, method: 'MuslimWorldLeague' }, day).fajr!);
  });
  it('day in the location’s timezone; next prayer; after isha → tomorrow’s fajr', () => {
    expect(ymd(ymdIn('Asia/Qatar', new Date('2026-12-15T22:30:00Z')))).toBe('2026-12-16');
    const t = prTimes(adhan, doha, ymdIn('Asia/Qatar', new Date('2026-12-15T06:00:00Z')));
    const beforeDhuhr = new Date(+t.dhuhr! - 60000);
    expect(nextPrayer(adhan, doha, beforeDhuhr)).toMatchObject({ k: 'dhuhr', n: 'الظهر' });
    const late = new Date(+t.isha! + 60000);
    const nx = nextPrayer(adhan, doha, late);
    expect(nx).toMatchObject({ k: 'fajr', tomorrow: true }); expect(+nx.at).toBeGreaterThan(+late);
  });
  it('qibla: south from Madinah, west-southwest from Doha, east from Cairo', () => {
    const md = CITIES[5]!, dh = CITIES[0]!, ca = CITIES[15]!;
    expect(qibla(adhan, md[1], md[2])).toBeGreaterThan(170); expect(qibla(adhan, md[1], md[2])).toBeLessThan(185);
    expect(qibla(adhan, dh[1], dh[2])).toBeGreaterThan(240); expect(qibla(adhan, dh[1], dh[2])).toBeLessThan(270);
    expect(qibla(adhan, ca[1], ca[2])).toBeGreaterThan(120); expect(qibla(adhan, ca[1], ca[2])).toBeLessThan(150);
  });
  it('compass heading and turn direction', () => {
    expect(headingOf({ webkitCompassHeading: 90 })).toBe(90);
    expect(headingOf({ absolute: true, alpha: 90 })).toBe(270);
    expect(headingOf({ absolute: false, alpha: 90 })).toBeNull();
    expect(qiblaTurn(255, 250)).toBe(5); expect(qiblaTurn(255, 260)).toBe(-5);
    expect(qiblaTurn(10, 350)).toBe(20); expect(qiblaTurn(350, 10)).toBe(-20);
  });
});

describe('tafsir', () => {
  it('passage groups from the shipped files: every ayah of every book has a passage', () => {
    for (const k of Object.keys(TAF) as (keyof typeof TAF)[]) for (const s of [1, 2, 114]) {
      const f = JSON.parse(readFileSync(new URL('../../public/' + tafsirUrl(k, s), import.meta.url), 'utf8'));
      expect(f.m).toHaveLength(q.data.S[s - 1]![3]);
      for (const g of f.m) expect(typeof f.g[g]).toBe('string');
    }
  });
  it('groupRange finds the ayahs that share a passage', () => {
    const m = [0, 1, 1, 1, 2, 3, 3];
    expect(groupRange(m, 2)).toEqual([1, 3]); expect(groupRange(m, 0)).toEqual([0, 0]); expect(groupRange(m, 6)).toEqual([5, 6]);
  });
  it('tafsirHtml escapes first, then formats footnotes, ayah references, paragraphs and the surah intro', () => {
    expect(tafsirHtml('<b>x</b>', esc, ar)).toBe('<p>&lt;b&gt;x&lt;/b&gt;</p>');
    expect(tafsirHtml('أ [[حاشية]] {12}\n\nب', esc, ar)).toBe('<p>أ <span class="fn">حاشية</span> <span class="an">﴿١٢﴾</span></p><p>ب</p>');
    expect(tafsirHtml('مقدمة\n[التفسير]\nنص', esc, ar)).toBe('<div class="intro"><div class="lbl">تعريف بالسورة</div><p>مقدمة</p></div><p>نص</p>');
  });
});

describe('reading (home screen)', () => {
  it('ayah of the day rotates through 30 valid ayahs', () => {
    for (const [s, a] of DAILY) expect(a).toBeLessThanOrEqual(q.data.S[s - 1]![3]);
    expect(dailyIdx(q, new Date(2026, 0, 1))).toBe(q.idx(1, 152));
    expect(q.ref(dailyIdx(q, new Date(2026, 0, 16)))).toEqual({ s: 16, n: 82 }); // index 16 = (17, 82)
    expect(q.ref(dailyIdx(q, new Date(2026, 0, 15)))).toEqual({ s: 1, n: 255 });
  });
  it('streak counts consecutive days, tolerating nothing read yet today', () => {
    const now = new Date(2026, 11, 15, 9);
    expect(streak({}, now)).toBe(0);
    expect(streak({ '2026-12-15': [1], '2026-12-14': [2], '2026-12-13': [3], '2026-12-11': [4] }, now)).toBe(3);
    expect(streak({ '2026-12-14': [2], '2026-12-13': [3] }, now)).toBe(2);
    expect(streak({ '2026-12-14': [] }, now)).toBe(0);
  });
  it('Arabic page count words', () => {
    expect([1, 2, 3, 10, 11, 20].map((n) => pagesWord(n, ar))).toEqual(['صفحة', 'صفحتان', '٣ صفحات', '١٠ صفحات', '١١ صفحة', '٢٠ صفحة']);
  });
});

describe('compass display', () => {
  it('heading from alpha 0 is north (0, not 360)', () => { expect(headingOf({ absolute: true, alpha: 0 })).toBe(0); });
  it('smoothing on the circle: 350° and 10° average to north, not south', () => {
    const h = smoothHeading(350, 10, 0.5); expect(Math.min(h, 360 - h)).toBeLessThan(0.001);
    expect(smoothHeading(null, 370)).toBe(10);
    expect(smoothHeading(100, 120, 0.25)).toBeGreaterThan(100); expect(smoothHeading(100, 120, 0.25)).toBeLessThan(110);
  });
  it('unwrap turns the short way across north', () => {
    expect(unwrap(359, 1)).toBe(361); expect(unwrap(361, 359)).toBe(359); expect(unwrap(720, 10)).toBe(730); expect(unwrap(10, 190)).toBe(-170);
  });
  it('screen rotation is added to the heading', () => { expect(screenHeading(350, 90)).toBe(80); expect(norm360(-30)).toBe(330); });
});
