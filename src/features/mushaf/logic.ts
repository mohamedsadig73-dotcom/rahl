import { ymd } from '../../core/date';
import type { Quran } from '../../core/quran';

/** Ayah of the day: a fixed list of 30 ayahs (surah, ayah), rotated by day of the year. */
export const DAILY: [number, number][] = [[1, 2], [2, 152], [2, 186], [2, 286], [3, 139], [3, 190], [13, 28], [14, 7], [20, 114], [29, 69], [39, 53], [40, 60], [65, 3], [94, 6], [93, 5], [2, 255], [17, 82], [3, 8], [49, 13], [55, 13], [18, 10], [25, 74], [59, 22], [16, 97], [33, 41], [73, 20], [2, 201], [57, 4], [67, 2], [112, 1]];
export function dailyIdx(q: Quran, d: Date = new Date()): number {
  const n = Math.floor((+d - +new Date(d.getFullYear(), 0, 0)) / 864e5);
  const [s, a] = DAILY[n % DAILY.length]!;
  return q.data.S[s - 1]![4] + a - 1;
}

/** Consecutive days with reading logged, ending today (or yesterday when nothing is logged yet today). */
export function streak(log: Record<string, number[]>, now: Date = new Date()): number {
  let n = 0;
  const t = ymd(now);
  const d = new Date(now);
  for (;;) {
    const k = ymd(d);
    if ((log[k] || []).length) { n++; d.setDate(d.getDate() - 1); }
    else { if (n === 0 && k === t) { d.setDate(d.getDate() - 1); continue; } break; }
  }
  return n;
}

/** Arabic count of pages with the right noun form. */
export const pagesWord = (n: number, ar: (n: number) => string) => (n === 1 ? 'صفحة' : n === 2 ? 'صفحتان' : n <= 10 ? ar(n) + ' صفحات' : ar(n) + ' صفحة');
