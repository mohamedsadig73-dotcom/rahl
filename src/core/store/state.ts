/** The persisted app state (localStorage key `noor.v1`). Field names are kept short and unchanged for compatibility. */
export const STORAGE_KEY = 'noor.v1';
export const BACKUP_KEY = 'noor.v1.backup';
export const CORRUPT_KEY_PREFIX = 'noor.v1.corrupt.';
export const SCHEMA_V = 2;

export type Stamp = [time: number, on: 0 | 1];
export interface AppState {
  page: number; ayah: number; mode: 'page' | 'flow';
  bm: number[]; fav: number[]; mem: number[];
  notes: Record<number, string>;
  log: Record<string, number[]>;
  goal: number; recent: number[];
  theme: 'auto' | 'light' | 'dark'; rtheme: '' | 'sepia' | 'night';
  fs: number; tfs?: number; hHide: boolean; hSur: number;
  audio?: Record<string, unknown>; pr?: Record<string, unknown>; srs?: Record<string, unknown>;
  /** change stamps per item, 'kind:id' → [time, on] */
  ct: Record<string, Stamp>;
  kh?: Record<string, unknown> | null; hp?: Record<string, unknown> | null;
  v?: number; _t?: number; _synced?: number;
  [k: string]: unknown;
}

export const defaults = (): AppState => ({
  page: 1, ayah: 0, mode: 'page', bm: [], fav: [], notes: {}, mem: [], log: {}, goal: 5, recent: [],
  theme: 'auto', rtheme: '', fs: 27, hHide: true, hSur: 1, ct: {},
});

const isInt = (x: unknown, lo: number, hi: number): x is number => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : null);
const ints = (a: unknown, lo: number, hi: number): number[] => (Array.isArray(a) ? [...new Set(a.filter((x) => isInt(x, lo, hi)))] : []);

/** Keeps only valid fields (unchanged rules since schema v2). Used for local data, restored backups and synced data. */
export function sanitize(input: unknown): Partial<AppState> {
  const out: Obj = {};
  const o = obj(input);
  if (!o) return out as Partial<AppState>;
  if (isInt(o.page, 1, 604)) out.page = o.page;
  if (isInt(o.ayah, 0, 6235)) out.ayah = o.ayah;
  if (o.mode === 'page' || o.mode === 'flow') out.mode = o.mode;
  for (const k of ['bm', 'fav', 'mem']) if (k in o) out[k] = ints(o[k], 0, 6235);
  if ('recent' in o) out.recent = ints(o.recent, 0, 113).slice(0, 6);
  const notes = obj(o.notes);
  if (notes) { const n: Record<number, string> = {}; for (const [k, v] of Object.entries(notes)) if (isInt(+k, 0, 6235) && typeof v === 'string') n[+k] = v.slice(0, 5000); out.notes = n; }
  const log = obj(o.log);
  if (log) { const l: Record<string, number[]> = {}; for (const [d, v] of Object.entries(log)) if (/^\d{4}-\d{2}-\d{2}$/.test(d)) l[d] = ints(v, 1, 604); out.log = l; }
  if (isInt(o.goal, 1, 60)) out.goal = o.goal;
  if (isInt(o.fs, 14, 60)) out.fs = o.fs;
  if (isInt(o.tfs, 12, 40)) out.tfs = o.tfs;
  if (isInt(o.hSur, 0, 113)) out.hSur = o.hSur;
  if (o.theme === 'auto' || o.theme === 'light' || o.theme === 'dark') out.theme = o.theme;
  if (o.rtheme === '' || o.rtheme === 'sepia' || o.rtheme === 'night') out.rtheme = o.rtheme;
  if (typeof o.hHide === 'boolean') out.hHide = o.hHide;
  for (const k of ['audio', 'pr', 'srs', 'ct']) if (obj(o[k])) out[k] = o[k];
  for (const k of ['kh', 'hp']) if (k in o) out[k] = obj(o[k]);
  if (Number.isFinite(o._t)) out._t = o._t;
  if (Number.isFinite(o._synced)) out._synced = o._synced;
  return out as Partial<AppState>;
}
