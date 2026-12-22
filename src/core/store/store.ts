import { BACKUP_KEY, CORRUPT_KEY_PREFIX, SCHEMA_V, STORAGE_KEY, defaults, sanitize, type AppState } from './state';

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem?(k: string): void; keys?(): string[] }

export interface StoreOptions {
  storage: StorageLike;
  /** storage key (default noor.v1); backup = key + '.backup', unreadable data = key + '.corrupt.<time>' */
  key?: string;
  /**
   * former key (noor.v1, from the app's earlier name). On open its data moves to `key` and, once written there, the
   * former key is removed; its other entries (former + '.x') move to key + '.x' ('.backup' → '.backup-1.0').
   * If both keys hold data, the newer by save time (_t) is used and the other is kept in key + '.previous'.
   */
  legacyKey?: string;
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
  /** the data was taken from the former key */
  migratedFrom?: string;
  /** the former key and its entries were removed */
  legacyRemoved?: boolean;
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
  /** stops all further writes for this page (used right before the user's data is erased, so nothing writes it back) */
  discard(): void;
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
  let adopted = false, hadLegacy = false;
  const tOf = (txt: string | null) => { try { const v = JSON.parse(txt ?? 'null'); return v && typeof v._t === 'number' ? v._t : 0; } catch { return 0; } };
  try {
    raw = storage.getItem(KEY);
    const legacy = opt.legacyKey ? storage.getItem(opt.legacyKey) : null;
    if (legacy !== null) {
      hadLegacy = true;
      if (raw === null) { raw = legacy; adopted = true; }
      else if (legacy !== raw) {
        const keepAside = tOf(legacy) > tOf(raw) ? raw : legacy;
        if (keepAside === raw) { raw = legacy; adopted = true; }
        try { storage.setItem(KEY + '.previous', JSON.stringify({ at: now(), raw: keepAside })); } catch { /* quota: keep going */ }
      }
      if (adopted) report.migratedFrom = opt.legacyKey;
    }
  } catch { /* storage unavailable: run in memory */ }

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
      if (!hasBackup || report.fromV !== SCHEMA_V || adopted) {
        try { storage.setItem(BKEY, JSON.stringify({ at: now(), fromV: report.fromV ?? null, raw, ...(adopted ? { from: opt.legacyKey } : {}) })); report.backedUp = true; } catch { /* quota: keep going */ }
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
  let warned = false, discarded = false;
  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (discarded) return;
    try { storage.setItem(KEY, JSON.stringify(st)); }
    catch { if (!warned) { warned = true; opt.onSaveError?.(); } }
  };
  // former key: write the data under the new key now, then remove the former key and move its other entries
  if (hadLegacy && opt.legacyKey) {
    let written = report.status === 'corrupt' ? !!report.corruptKey : false;
    if (report.status === 'ok') { try { storage.setItem(KEY, JSON.stringify(st)); written = true; } catch { /* quota: keep the former key */ } }
    if (written && storage.removeItem) {
      try {
        const L = opt.legacyKey;
        for (const k of storage.keys ? storage.keys() : []) {
          if (!k.startsWith(L + '.')) continue;
          const suffix = k.slice(L.length), to = KEY + (suffix === '.backup' ? '.backup-1.0' : suffix);
          const v = storage.getItem(k);
          if (v !== null && storage.getItem(to) === null) storage.setItem(to, v);
          storage.removeItem(k);
        }
        storage.removeItem(L);
        report.legacyRemoved = true;
      } catch { /* leave the rest for the next open */ }
    }
  }
  return {
    state: st, report, flush,
    get pending() { return timer !== null; },
    stamp: (kind, id, on) => { st.ct[kind + ':' + id] = [now(), on ? 1 : 0]; },
    discard: () => { discarded = true; if (timer) clearTimeout(timer); timer = null; },
    save: () => {
      if (discarded) return;
      st._t = now();
      if (timer) clearTimeout(timer);
      timer = setTimeout(flush, opt.debounceMs ?? 250);
      opt.onChange?.();
    },
  };
}
