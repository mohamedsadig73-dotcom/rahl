import type { QuranData } from './types';

/** Fetches quran.json, reporting progress (bytes received, total bytes or 0 when unknown). */
export async function loadQuranData(url: string, onProgress?: (got: number, total: number) => void): Promise<QuranData> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`quran.json: HTTP ${r.status}`);
  const total = +(r.headers.get('content-length') ?? 0) || 0;
  if (!r.body) { const t = await r.text(); onProgress?.(t.length, total); return JSON.parse(t) as QuranData; }
  const rd = r.body.getReader();
  const parts: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length; onProgress?.(got, total);
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf)) as QuranData;
}
