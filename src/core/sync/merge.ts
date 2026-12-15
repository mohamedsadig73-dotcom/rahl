/* Field-wise merge of two app states (local L, remote R). Logic unchanged from v1.0.
 * - scalar settings: from the side saved last (_t)
 * - bookmarks, favourites, memorized ayahs, notes: per item by the newest change stamp (ct), so deletions propagate;
 *   items without stamps (older data) are kept from either side
 * - reading log and khatma pages: union · hifz review (srs): the later due date · khatma: same plan merges, else newer */
type Obj = Record<string, any>;
const uniq = <T>(a: T[]): T[] => [...new Set(a)];

export function mergeState(L: Obj, R: Obj): Obj {
  const o: Obj = Object.assign({}, (R._t || 0) > (L._t || 0) ? R : L);
  const lc: Obj = L.ct || {}, rc: Obj = R.ct || {};
  o.ct = Object.assign({}, rc);
  for (const [k, v] of Object.entries(lc)) if (!o.ct[k] || v[0] >= o.ct[k][0]) o.ct[k] = v;
  const pick = (kind: string, id: string | number, inL: boolean, inR: boolean): 'L' | 'R' | null => {
    const a = lc[kind + ':' + id], b = rc[kind + ':' + id];
    if (a && (!b || a[0] >= b[0])) return a[1] ? 'L' : null;
    if (b) return b[1] ? 'R' : null;
    return inL ? 'L' : inR ? 'R' : null;
  };
  for (const k of ['bm', 'fav', 'mem']) {
    const Ls = new Set<number>(L[k] || []), Rs = new Set<number>(R[k] || []);
    o[k] = uniq([...Ls, ...Rs]).filter((id) => pick(k, id, Ls.has(id), Rs.has(id)));
  }
  const Ln: Obj = L.notes || {}, Rn: Obj = R.notes || {};
  o.notes = {};
  for (const id of uniq([...Object.keys(Ln), ...Object.keys(Rn)])) {
    const w = pick('notes', id, id in Ln, id in Rn);
    if (w) o.notes[id] = (w === 'L' ? Ln[id] : Rn[id]) ?? Ln[id] ?? Rn[id];
  }
  o.log = {};
  for (const d of uniq([...Object.keys(L.log || {}), ...Object.keys(R.log || {})])) o.log[d] = uniq([...((L.log || {})[d] || []), ...((R.log || {})[d] || [])]);
  o.srs = Object.assign({}, R.srs || {});
  for (const [p, v] of Object.entries<Obj>(L.srs || {})) if (!o.srs[p] || v.due > o.srs[p].due) o.srs[p] = v;
  const lk = L.kh, rk = R.kh;
  if (lk && rk && lk.start === rk.start && lk.from === rk.from) {
    o.kh = Object.assign({}, lk, { read: uniq([...lk.read, ...rk.read]) });
    o.kh.log = {};
    for (const d of uniq([...Object.keys(lk.log || {}), ...Object.keys(rk.log || {})])) o.kh.log[d] = Math.max((lk.log || {})[d] || 0, (rk.log || {})[d] || 0);
  } else o.kh = lk && rk ? (lk.start >= rk.start ? lk : rk) : lk || rk || null;
  o.hp = L.hp || R.hp || null;
  return o;
}
