/* Tafsir texts: QUL (Tarteel) via spa5k/tafsir_api, stored per surah as t/<book>/<surah>.json = {g: texts, m: group index per ayah}. */
export const TAF = {
  ik: { n: 'ابن كثير', src: '«تفسير القرآن العظيم» للحافظ إسماعيل بن عمر ابن كثير (ت ٧٧٤هـ). ما بين المعقوفين الصغيرين حواشي المحقق على فروق النسخ الخطية.' },
  sa: { n: 'السعدي', src: '«تيسير الكريم الرحمن في تفسير كلام المنان» للشيخ عبد الرحمن بن ناصر السعدي (ت ١٣٧٦هـ).' },
  mu: { n: 'الميسر', src: '«التفسير الميسر» — نخبة من العلماء، مجمع الملك فهد لطباعة المصحف الشريف. يسبقه في بعض السور تعريف بالسورة كما ورد في النسخة المصدر.' },
} as const;
export type TafsirKey = keyof typeof TAF;
export interface TafsirFile { g: string[]; m: number[] }

export const tafsirUrl = (k: TafsirKey, surah1: number) => `t/${k}/${surah1}.json`;

/** The ayahs (0-based within the surah) that share one tafsir passage with ayah n. */
export function groupRange(m: number[], n: number): [number, number] {
  const g = m[n];
  let a0 = n, a1 = n;
  while (a0 > 0 && m[a0 - 1] === g) a0--;
  while (a1 < m.length - 1 && m[a1 + 1] === g) a1++;
  return [a0, a1];
}

/** Tafsir text → HTML. The text is escaped first; [[…]] editor footnotes, {n} ayah references, an optional surah intro before «[التفسير]». */
export function tafsirHtml(t: string, esc: (s: string) => string, ar: (n: number | string) => string): string {
  let h = esc(t);
  h = h.replace(/\[\[([\s\S]+?)\]\]/g, '<span class="fn">$1</span>').replace(/\{(\d+)\}/g, (_m, n) => `<span class="an">﴿${ar(n)}﴾</span>`);
  const para = (x: string) => x.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${p}</p>`).join('');
  const k = h.indexOf('[التفسير]');
  if (k >= 0) return `<div class="intro"><div class="lbl">تعريف بالسورة</div>${para(h.slice(0, k))}</div>` + para(h.slice(k + 9));
  return para(h);
}
