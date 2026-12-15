import type { AyahRef, QuranData } from './types';

/** Index of the last element ≤ x in an ascending array (0 when x is before the first element). */
export const bs = (arr: ArrayLike<number>, x: number): number => {
  let lo = 0, hi = arr.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m]! <= x) lo = m; else hi = m - 1; }
  return lo;
};

export interface Quran {
  readonly data: QuranData;
  /** word index → ayah index */
  readonly w2a: Uint16Array;
  /** number of ayahs (6236) */
  readonly nA: number;
  /** one past the last word of ayah i */
  aEnd(i: number): number;
  /** surah index (0..113) of ayah i */
  surOf(i: number): number;
  ref(i: number): AyahRef;
  /** global ayah index from surah index (0-based) and ayah number (1-based) */
  idx(s: number, n: number): number;
  aText(i: number): string;
  /** page (1..604) of ayah i — the page of its first word */
  pageOfA(i: number): number;
  /** juz (1..30) of word w */
  juzOfW(w: number): number;
  /** hizb (1..60) of ayah i */
  hizbOfA(i: number): number;
  sName(s: number): string;
}

export function createQuran(Q: QuranData): Quran {
  const nA = Q.a.length;
  const aEnd = (i: number) => (i + 1 < nA ? Q.a[i + 1]! : Q.w.length);
  const w2a = new Uint16Array(Q.w.length);
  for (let i = 0; i < nA; i++) w2a.fill(i, Q.a[i], aEnd(i));
  const surOf = (i: number) => {
    let lo = 0, hi = 113;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (Q.S[m]![4] <= i) lo = m; else hi = m - 1; }
    return lo;
  };
  return {
    data: Q, w2a, nA, aEnd, surOf,
    ref: (i) => { const s = surOf(i); return { s, n: i - Q.S[s]![4] + 1 }; },
    idx: (s, n) => Q.S[s]![4] + n - 1,
    aText: (i) => Q.w.slice(Q.a[i], aEnd(i)).join(' '),
    pageOfA: (i) => bs(Q.p, Q.a[i]!) + 1,
    juzOfW: (w) => bs(Q.j, w) + 1,
    hizbOfA: (i) => bs(Q.h, i) + 1,
    sName: (s) => Q.S[s]![0],
  };
}
