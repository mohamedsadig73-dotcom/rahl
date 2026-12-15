import { BACKUP_KEY, CORRUPT_KEY_PREFIX, SCHEMA_V, STORAGE_KEY, defaults, sanitize, type AppState } from './state';

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

export interface StoreOptions {
  storage: StorageLike;
  /** storage key (default noor.v1); backup = key + '.backup', unreadable data = key + '.corrupt.<time>' */
  key?: string;
  /** called once when a write fails (quota, private mode) */
  onSaveError?: () => void;
  /** called after every save() — used to schedule sync */
  onChange?: () => void;
  debounceMs?: number;
  now?: () => number;
}

export interface OpenReport {
  /** 'empty' first run · 'ok' read and valid · 'corrupt' unreadable (kept aside, started from defaults) */
  status: 'empty' | 'ok' | 'corrupt';
  /** stored schema version before this session (undefined when none) */
  fromV?: number;
  /** a backup of the untouched stored text was written to BACKUP_KEY */
  backedUp: boolean;
  /** key holding unreadable data, when status is 'corrupt' */
  corruptKey?: string;
}

export interface Store {
  readonly state: AppState;
  readonly report: OpenReport;
  /** record an add (on) or remove of an item, for sync */
  stamp(kind: string, id: number | string, on: boolean | 0 | 1): void;
  /** debounced write; sets _t */
  save(): void;
  /** immediate write of any pending change */
  flush(): void;
  /** true while a debounced write is pending */
  readonly pending: boolean;
}

/**
 * Opens the persisted state. Data-safety rules:
 * 1. The stored text is never overwritten before a copy exists: on the first run of a new schema version, or when no
 *    backup exists yet, the untouched text is copied to `noor.v1.backup` ({at, fromV, raw}).
 * 2. Unreadable data is moved aside to `noor.v1.corrupt.<time>` before the app starts from defaults.
 * 3. Field rules (sanitize) are the same as before.
 */
export function openStore(opt: StoreOptions): Store {
  const { storage } = opt;
  const KEY = opt.key ?? STORAGE_KEY, BKEY = opt.key ? opt.key + '.backup' : BACKUP_KEY, CPREFIX = opt.key ? opt.key + '.corrupt.' : CORRUPT_KEY_PREFIX;
  const now = opt.now ?? Date.now;
  const st = defaults();
  const report: OpenReport = { status: 'empty', backedUp: false };

  let raw: string | null = null;
  try { raw = storage.getItem(KEY); } catch { /* storage unavailable: run in memory */ }

  if (raw !== null) {
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { parsed = undefined; }
    const ok = !!parsed && typeof parsed === 'object' && !Array.isArray(parsed);
    if (ok) {
      report.status = 'ok';
      const v = (parsed as { v?: unknown }).v;
      report.fromV = typeof v === 'number' ? v : undefined;
      let hasBackup = false;
      try { hasBackup = storage.getItem(BKEY) !== null; } catch { /* ignore */ }
      if (!hasBackup || report.fromV !== SCHEMA_V) {
        try { storage.setItem(BKEY, JSON.stringify({ at: now(), fromV: report.fromV ?? null, raw })); report.backedUp = true; } catch { /* quota: keep going */ }
      }
      Object.assign(st, sanitize(parsed));
    } else {
      report.status = 'corrupt';
      const k = CPREFIX + now();
      try { storage.setItem(k, raw); report.corruptKey = k; } catch { /* ignore */ }
    }
  }
  st.v = SCHEMA_V;
  delete st.qib;
  st.ct = st.ct || {};

  let timer: ReturnType<typeof setTimeout> | null = null;
  let warned = false;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    try { storage.setItem(KEY, JSON.stringify(st)); }
    catch { if (!warned) { warned = true; opt.onSaveError?.(); } }
  };
  return {
    state: st, report, flush,
    get pending() { return timer !== null; },
    stamp: (kind, id, on) => { st.ct[kind + ':' + id] = [now(), on ? 1 : 0]; },
    save: () => {
      st._t = now();
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, opt.debounceMs ?? 250);
      opt.onChange?.();
    },
  };
}
