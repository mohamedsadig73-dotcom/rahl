import { describe, expect, it } from 'vitest';
import { ADHANS, adhanFor, adhanUrl, cleanAdhanPrefs, defaultAdhanPrefs, dueAdhan, neededIds } from './catalog';

describe('adhan catalog', () => {
  it('matches the aladhan.com/play option list word for word (a3 deliberately left out)', () => {
    expect(Object.fromEntries(ADHANS.map((a) => [a.id, a.src]))).toEqual({
      a9: 'Yet Another Adhan by Mishary Rashid Alafasy', a1: 'Adhan by Ahmad al-Nafees', a2: 'Adhan by Hafiz Mustafa Özcan from Turkey',
      a4: "Adhan from Dubai's One TV by Mishary Rashid Alafasy", a7: 'Another Adhan by Mishary Rashid Alafasy', 'a11-mansour-al-zahrani': 'Adhan by Mansour Al-Zahrani',
    });
    expect(adhanUrl('a11-mansour-al-zahrani')).toBe('https://cdn.aladhan.com/audio/adhans/a11-mansour-al-zahrani.mp3');
  });
  it('cleans prefs and picks the Fajr recording', () => {
    expect(cleanAdhanPrefs({ on: 'x', main: 'a3', fajr: 'zzz' })).toEqual(defaultAdhanPrefs());
    const p = cleanAdhanPrefs({ on: true, main: 'a1', fajr: 'a2' });
    expect(adhanFor('fajr', p)).toBe('a2'); expect(adhanFor('isha', p)).toBe('a1');
    expect(neededIds(p)).toEqual(['a1', 'a2']); expect(neededIds({ ...p, fajr: 'same' })).toEqual(['a1']);
  });
  it('is due only inside the window and only once', () => {
    const at = new Date('2026-12-22T14:40:00Z'), t = { fajr: new Date('2026-12-22T01:55:00Z'), sunrise: at, asr: at };
    expect(dueAdhan(t, '2026-12-22', new Date(at.getTime() - 1000), () => false)).toBeNull();
    expect(dueAdhan(t, '2026-12-22', new Date(at.getTime() + 30000), () => false)).toMatchObject({ prayer: 'asr', key: '2026-12-22:asr' });
    expect(dueAdhan(t, '2026-12-22', new Date(at.getTime() + 30000), (k) => k === '2026-12-22:asr')).toBeNull();
    expect(dueAdhan(t, '2026-12-22', new Date(at.getTime() + 180000), () => false)).toBeNull();
  });
});
