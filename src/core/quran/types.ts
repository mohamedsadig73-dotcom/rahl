/** Shape of public/quran.json (KFGQPC Uthmanic Hafs v3.0 text, KFGQPC 1441H page layout). */
export type SurahMeta = [nameAr: string, nameEn: string, madani: number, ayahCount: number, firstAyah: number];

export interface QuranData {
  v: number;
  src: string;
  /** SHA-256 of w.join('\n') */
  sha: string;
  /** words, with their marks */
  w: string[];
  /** first word index of every ayah (6236) */
  a: number[];
  /** first word index of every line */
  l: number[];
  /** first word index of every page (604) */
  p: number[];
  /** first word index of every surah (114) */
  s: number[];
  /** first word index of every juz (30) */
  j: number[];
  /** first ayah index of every hizb (60) */
  h: number[];
  /** word positions of the 15 sajdas */
  sj: number[];
  S: SurahMeta[];
}

export interface AyahRef { /** surah index 0..113 */ s: number; /** ayah number within the surah, from 1 */ n: number }
