import { addDays } from '../../core/date';
import type { Quran } from '../../core/quran';

export interface HifzPlan { start: number; dir: 'fwd' | 'back' | string; amt: string; today?: Portion | null; [k: string]: unknown }
export interface Portion { d: string; a: number; b: number; done: boolean }
export interface SrsCard { iv: number; ef: number; due: string }

/** page (1..604) → ayah indexes that start on it; built once per Quran index */
export function pageAyahsOf(q: Quran): (p: number) => number[] {
  let map: number[][] | null = null;
  return (p) => {
    if (!map) { map = []; for (let i = 0; i < q.nA; i++) { const pg = q.pageOfA(i); (map[pg] = map[pg] || []).push(i); } }
    return map[p] || [];
  };
}

/** Order of memorization: forward from the start ayah, or surah by surah backwards (from the start surah to al-Fatiha). */
export function hpSeq(h: HifzPlan, q: Quran): number[] {
  const out: number[] = [];
  const S = q.data.S;
  if (h.dir === 'back') { for (let s = q.ref(h.start).s; s >= 0; s--) for (let i = S[s]![4]; i < S[s]![4] + S[s]![3]; i++) out.push(i); }
  else for (let i = h.start; i < q.nA; i++) out.push(i);
  return out;
}

/**
 * Today's new portion: from the first unmemorized ayah in the plan's order, within one surah:
 * amt 'page' to the end of its page, 'half' about half that page by word count, or a number of ayahs.
 * Returns the portion and whether the plan was changed (a new portion assigned for today).
 */
export function hpPortion(h: HifzPlan, mem: Set<number>, q: Quran, pageAyahs: (p: number) => number[], t: string): { portion: Portion | null; changed: boolean } {
  if (h.today && h.today.d === t) return { portion: h.today, changed: false };
  const seq = hpSeq(h, q);
  const k = seq.findIndex((i) => !mem.has(i));
  if (k < 0) return { portion: null, changed: false };
  const a = seq[k]!, s = q.ref(a).s, pg = q.pageOfA(a);
  let b = a;
  const sameSur = (i: number) => q.ref(i).s === s;
  if (h.amt === 'page' || h.amt === 'half') {
    const pa = pageAyahs(pg).filter((i) => i >= a && sameSur(i));
    if (h.amt === 'page') b = pa[pa.length - 1] ?? a;
    else {
      const wc = (i: number) => q.aEnd(i) - q.data.a[i]!;
      const tot = pa.reduce((n, i) => n + wc(i), 0);
      let c = 0;
      for (const i of pa) { b = i; c += wc(i); if (c >= tot / 2) break; }
    }
  } else {
    const n = +h.amt;
    for (let j = k; j < seq.length && j < k + n; j++) { if (!sameSur(seq[j]!) || mem.has(seq[j]!)) break; b = seq[j]!; }
  }
  h.today = { d: t, a, b, done: false };
  return { portion: h.today, changed: true };
}

/** Pages fully memorized get a review card (first reviews spread over 7 days); pages no longer complete lose theirs. */
export function srsSync(srs: Record<number, SrsCard>, mem: Set<number>, pageAyahs: (p: number) => number[], t: string): void {
  let k = 0;
  for (let p = 1; p <= 604; p++) {
    const pa = pageAyahs(p);
    const full = pa.length > 0 && pa.every((i) => mem.has(i));
    if (full && !srs[p]) srs[p] = { iv: 1, ef: 2.5, due: addDays(t, 1 + (k++ % 7)) };
    else if (!full && srs[p]) delete srs[p];
  }
}

/** Review result: 0 forgot (back to 1 day), 1 hesitant (interval × ease), 2 solid (interval × ease × 1.3, ease up). */
export function srsRate(r: SrsCard | undefined, grade: 0 | 1 | 2, t: string): boolean {
  if (!r) return false;
  if (grade === 0) { r.iv = 1; r.ef = Math.max(1.3, r.ef - 0.2); }
  else if (grade === 1) { r.iv = Math.max(2, Math.round(r.iv * r.ef)); }
  else { r.iv = Math.max(3, Math.round(r.iv * r.ef * 1.3)); r.ef = Math.min(3, r.ef + 0.1); }
  r.due = addDays(t, r.iv);
  return true;
}
