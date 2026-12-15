import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createQuran, bs, ar, mark, integrityFacts, integrityOk, textSha, type Quran, type QuranData } from './index';

const raw = readFileSync(new URL('../../../public/quran.json', import.meta.url));
const ref = JSON.parse(readFileSync(new URL('../../../tools/fingerprints.json', import.meta.url), 'utf8'));
let D: QuranData, q: Quran;
beforeAll(() => { D = JSON.parse(raw.toString('utf8')); q = createQuran(D); });

describe('fingerprint (text must never change)', () => {
  it('file and text hashes match the recorded baseline', async () => {
    expect(createHash('sha256').update(raw).digest('hex')).toBe(ref['quran.json']);
    expect(await textSha(D)).toBe(ref.text);
    expect(D.sha).toBe(ref.text);
  });
});

describe('integrity facts', () => {
  it('114 surahs, 6236 ayahs, 604 pages of 15 lines, 30 juz, 60 hizb, 15 sajdas', () => {
    const f = integrityFacts(D);
    expect(f).toEqual({ surahs: 114, ayahs: 6236, ayahSum: 6236, pages: 604, fullPages: 604, juz: 30, hizb: 60, sajdas: 15 });
    expect(integrityOk(f)).toBe(true);
  });
  it('detects a broken page layout', () => {
    const bad = { ...D, l: D.l.filter((_, k) => k !== 100) };
    expect(integrityOk(integrityFacts(bad))).toBe(false);
  });
});

describe('index helpers', () => {
  it('bs finds the last element ≤ x', () => {
    expect(bs([0, 10, 20], 0)).toBe(0); expect(bs([0, 10, 20], 9)).toBe(0);
    expect(bs([0, 10, 20], 10)).toBe(1); expect(bs([0, 10, 20], 99)).toBe(2);
  });
  it('maps every word to its ayah', () => {
    expect(q.w2a.length).toBe(D.w.length);
    for (let i = 0; i < q.nA; i += 97) { expect(q.w2a[D.a[i]!]).toBe(i); expect(q.w2a[q.aEnd(i) - 1]).toBe(i); }
    expect(q.w2a[D.w.length - 1]).toBe(6235);
  });
  it('surah ayah counts: al-Fatiha 7, al-Baqarah 286, an-Nas 6', () => {
    expect(D.S[0]![3]).toBe(7); expect(D.S[1]![3]).toBe(286); expect(D.S[113]![3]).toBe(6);
    expect(q.ref(6)).toEqual({ s: 0, n: 7 }); expect(q.ref(7)).toEqual({ s: 1, n: 1 }); expect(q.ref(6235)).toEqual({ s: 113, n: 6 });
  });
  it('idx and ref are inverse', () => {
    for (let i = 0; i < q.nA; i += 31) { const r = q.ref(i); expect(q.idx(r.s, r.n)).toBe(i); }
  });
  it('page numbers match the printed Madinah Mushaf', () => {
    const page = (s: number, n: number) => q.pageOfA(q.idx(s - 1, n));
    expect(page(1, 1)).toBe(1); expect(page(2, 1)).toBe(2); expect(page(2, 255)).toBe(42);
    expect(page(18, 1)).toBe(293); expect(page(36, 1)).toBe(440); expect(page(67, 1)).toBe(562);
    expect(page(78, 1)).toBe(582); expect(page(114, 1)).toBe(604);
  });
  it('juz and hizb boundaries', () => {
    expect(q.juzOfW(D.a[q.idx(1, 141)]!)).toBe(1); expect(q.juzOfW(D.a[q.idx(1, 142)]!)).toBe(2);
    expect(q.juzOfW(D.a[q.idx(77, 1)]!)).toBe(30);
    expect(q.hizbOfA(q.idx(1, 74))).toBe(1); expect(q.hizbOfA(q.idx(1, 75))).toBe(2);
    expect(q.hizbOfA(q.idx(86, 1))).toBe(60);
  });
  it('first and last sajda: al-A‘raf 206 and al-‘Alaq 19', () => {
    expect(q.ref(q.w2a[D.sj[0]!]!)).toEqual({ s: 6, n: 206 });
    expect(q.ref(q.w2a[D.sj[14]!]!)).toEqual({ s: 95, n: 19 });
  });
  it('ayah text is its words joined by spaces; al-Fatiha 1 has 4 words', () => {
    expect(q.aEnd(0) - D.a[0]!).toBe(4);
    expect(q.aText(0)).toBe(D.w.slice(0, 4).join(' '));
    expect(q.sName(0)).toBe(D.S[0]![0]);
  });
});

describe('digits', () => {
  it('Arabic-Indic digits and ayah marker', () => {
    expect(ar(2026)).toBe('٢٠٢٦'); expect(ar('ص 15')).toBe('ص ١٥');
    expect(mark(7)).toBe('۝٧'); expect(mark(286)).toBe('۝٢٨٦');
  });
});
