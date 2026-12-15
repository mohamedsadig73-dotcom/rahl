import { bs } from './quran';
import type { QuranData } from './types';

export interface IntegrityFacts {
  surahs: number; ayahs: number; ayahSum: number; pages: number;
  /** pages whose line count (text lines + surah headers + basmalas) is 15; pages 1–2 count as valid */
  fullPages: number; juz: number; hizb: number; sajdas: number;
}

/** Structural facts of the data, computed exactly as the app's «سلامة النص» screen always did. */
export function integrityFacts(Q: QuranData): IntegrityFacts {
  let fullPages = 0;
  for (let p = 0; p < 604; p++) {
    const s0 = Q.p[p]!, e0 = p < 603 ? Q.p[p + 1]! : Q.w.length;
    let n = 0;
    for (let k = bs(Q.l, s0); k < Q.l.length && Q.l[k]! < e0; k++) n++;
    // a surah start adds a header line, plus a basmala line except for al-Fatiha (0) and at-Tawbah (8)
    Q.s.forEach((x, si) => { if (x >= s0 && x < e0) n += si === 0 || si === 8 ? 1 : 2; });
    if (n === 15 || p < 2) fullPages++;
  }
  return {
    surahs: Q.S.length, ayahs: Q.a.length, ayahSum: Q.S.reduce((n, s) => n + s[3], 0), pages: Q.p.length,
    fullPages, juz: Q.j.length, hizb: Q.h.length, sajdas: Q.sj.length,
  };
}

export const integrityOk = (f: IntegrityFacts) =>
  f.surahs === 114 && f.ayahs === 6236 && f.ayahSum === 6236 && f.pages === 604 && f.fullPages === 604 &&
  f.juz === 30 && f.hizb === 60 && f.sajdas === 15;

/** SHA-256 (hex) of the text as fingerprinted: words joined with '\n'. */
export async function textSha(Q: Pick<QuranData, 'w'>): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(Q.w.join('\n')));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
