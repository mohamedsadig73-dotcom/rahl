/**
 * Moves Cache Storage entries from former cache names to new ones (noor-* → rahl-*), entry by entry.
 * The former cache is deleted only after every entry is present in the new one; if interrupted, the next call resumes.
 */
export async function moveCaches(pairs: ReadonlyArray<readonly [string, string]>): Promise<{ from: string; moved: number; done: boolean }[]> {
  const out: { from: string; moved: number; done: boolean }[] = [];
  if (typeof caches === 'undefined') return out;
  for (const [from, to] of pairs) {
    if (!(await caches.has(from))) continue;
    const src = await caches.open(from), dst = await caches.open(to);
    let moved = 0, ok = true;
    for (const req of await src.keys()) {
      try {
        if (await dst.match(req)) continue;
        const r = await src.match(req);
        if (r) { await dst.put(req, r); moved++; }
      } catch { ok = false; }
    }
    if (ok) {
      const left = (await src.keys()).length, have = await Promise.all((await src.keys()).map((r) => dst.match(r)));
      ok = have.every(Boolean) && left === have.length;
    }
    if (ok) await caches.delete(from);
    out.push({ from, moved, done: ok });
  }
  return out;
}
