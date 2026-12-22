import { describe, it, expect, vi } from 'vitest';
import { openStore, sanitize, defaults, STORAGE_KEY, BACKUP_KEY, CORRUPT_KEY_PREFIX, SCHEMA_V, type StorageLike } from './index';

class Mem implements StorageLike {
  m = new Map<string, string>(); failSet = false; failGet = false;
  getItem(k: string) { if (this.failGet) throw new Error('denied'); return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { if (this.failSet) throw new DOMException('full', 'QuotaExceededError'); this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  keys() { return [...this.m.keys()]; }
}
const T = 1_765_000_000_000;
const real = {
  page: 42, ayah: 262, mode: 'flow', bm: [262, 7], fav: [1], mem: [0, 1, 2, 3, 4, 5, 6], notes: { 262: 'آية الكرسي' },
  log: { '2026-12-14': [40, 41, 42] }, goal: 10, recent: [1, 17], theme: 'dark', rtheme: 'sepia', fs: 30, tfs: 18, hHide: false, hSur: 66,
  audio: { r: 'Alafasy_128kbps', rep: 1 }, pr: { mode: 'city', city: 0 }, srs: { 0: [1, 2] }, ct: { 'bm:262': [T, 1] },
  kh: { start: '2026-12-01', days: 30 }, hp: null, v: 2, _t: T, _synced: T,
};

describe('openStore: reading and migrating noor.v1', () => {
  it('first run: defaults, nothing written until save', () => {
    const s = new Mem(); const st = openStore({ storage: s });
    expect(st.report).toEqual({ status: 'empty', backedUp: false });
    expect(st.state).toEqual({ ...defaults(), v: SCHEMA_V });
    expect(s.m.size).toBe(0);
  });
  it('a real v2 state round-trips unchanged (no data lost)', () => {
    const s = new Mem(); s.setItem(STORAGE_KEY, JSON.stringify(real));
    const st = openStore({ storage: s, now: () => T }); st.flush();
    expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toEqual(real);
    expect(st.report.status).toBe('ok'); expect(st.report.fromV).toBe(2);
  });
  it('keeps an untouched copy in noor.v1.backup on first open, and only once per schema version', () => {
    const s = new Mem(); const rawText = JSON.stringify(real); s.setItem(STORAGE_KEY, rawText);
    const a = openStore({ storage: s, now: () => T });
    expect(a.report.backedUp).toBe(true);
    expect(JSON.parse(s.m.get(BACKUP_KEY)!)).toEqual({ at: T, fromV: 2, raw: rawText });
    a.state.page = 100; a.flush();
    const b = openStore({ storage: s, now: () => T + 1 });
    expect(b.report.backedUp).toBe(false);
    expect(JSON.parse(s.m.get(BACKUP_KEY)!).raw).toBe(rawText);
    expect(b.state.page).toBe(100);
  });
  it('migrates a v1 (no version) state: backs it up, keeps valid fields, stamps v=2', () => {
    const s = new Mem(); const v1 = { page: 3, ayah: 20, bm: [20], notes: { 20: 'n' }, qib: 123, theme: 'light' };
    s.setItem(STORAGE_KEY, JSON.stringify(v1)); s.setItem(BACKUP_KEY, '{"old":1}');
    const st = openStore({ storage: s, now: () => T });
    expect(st.report).toMatchObject({ status: 'ok', fromV: undefined, backedUp: true });
    expect(JSON.parse(s.m.get(BACKUP_KEY)!).raw).toBe(JSON.stringify(v1));
    expect(st.state).toMatchObject({ page: 3, ayah: 20, bm: [20], notes: { 20: 'n' }, theme: 'light', v: 2, ct: {} });
    expect('qib' in st.state).toBe(false);
  });
  it('unreadable data is moved aside before anything overwrites it', () => {
    const s = new Mem(); s.setItem(STORAGE_KEY, '{"page":42,"bm":[1,2'); // truncated write
    const st = openStore({ storage: s, now: () => T });
    expect(st.report).toEqual({ status: 'corrupt', backedUp: false, corruptKey: CORRUPT_KEY_PREFIX + T });
    expect(s.m.get(CORRUPT_KEY_PREFIX + T)).toBe('{"page":42,"bm":[1,2');
    st.save(); st.flush();
    expect(s.m.get(CORRUPT_KEY_PREFIX + T)).toBe('{"page":42,"bm":[1,2');
  });
  it('non-object JSON (array, string, null) counts as unreadable', () => {
    for (const bad of ['[1,2]', '"x"', 'null']) {
      const s = new Mem(); s.setItem(STORAGE_KEY, bad);
      expect(openStore({ storage: s, now: () => T }).report.status).toBe('corrupt');
    }
  });
  it('storage that throws on read: runs in memory with defaults', () => {
    const s = new Mem(); s.failGet = true;
    const st = openStore({ storage: s });
    expect(st.report.status).toBe('empty'); expect(st.state.page).toBe(1);
  });
});

describe('save / flush / stamp', () => {
  it('save is debounced, sets _t and notifies; flush writes now', () => {
    vi.useFakeTimers();
    const s = new Mem(); const onChange = vi.fn();
    const st = openStore({ storage: s, onChange, now: () => T });
    st.state.goal = 9; st.save(); st.save();
    expect(onChange).toHaveBeenCalledTimes(2); expect(st.pending).toBe(true); expect(s.m.has(STORAGE_KEY)).toBe(false);
    vi.advanceTimersByTime(250);
    expect(st.pending).toBe(false); expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ goal: 9, _t: T });
    vi.useRealTimers();
  });
  it('a full storage reports the error once', () => {
    const s = new Mem(); const onSaveError = vi.fn(); const st = openStore({ storage: s, onSaveError });
    s.failSet = true; st.flush(); st.flush();
    expect(onSaveError).toHaveBeenCalledTimes(1);
  });
  it('stamp records time and state of an item', () => {
    const st = openStore({ storage: new Mem(), now: () => T });
    st.stamp('bm', 262, true); st.stamp('note', 5, 0);
    expect(st.state.ct).toEqual({ 'bm:262': [T, 1], 'note:5': [T, 0] });
  });
});

describe('sanitize (same rules as v1.0)', () => {
  it('drops invalid values', () => {
    expect(sanitize({ page: 605, ayah: -1, mode: 'x', bm: [1, 1, 'a', 9999], recent: [1, 2, 3, 4, 5, 6, 7, 200], notes: { 9999: 'x', 3: 4, 2: 'ok' },
      log: { bad: [1], '2026-01-01': [0, 1, 605] }, goal: 0, fs: 13, theme: 'blue', hHide: 'yes', kh: [1], audio: 'x' }))
      .toEqual({ bm: [1], recent: [1, 2, 3, 4, 5, 6], notes: { 2: 'ok' }, log: { '2026-01-01': [1] }, kh: null });
  });
  it('trims long notes to 5000 characters', () => {
    expect(sanitize({ notes: { 1: 'ب'.repeat(6000) } }).notes![1]!.length).toBe(5000);
  });
  it('non-objects give an empty result', () => {
    for (const x of [null, undefined, 3, 'a', [1]]) expect(sanitize(x)).toEqual({});
  });
});

describe('renamed key: noor.v1 → rahl.v1, former key removed', () => {
  const R = 'rahl.v1', N = 'noor.v1';
  it('first run: data moved to rahl.v1 at once, backed up, noor.v1 removed, nothing lost', () => {
    const s = new Mem(); const raw = JSON.stringify(real); s.setItem(N, raw);
    const st = openStore({ storage: s, key: R, legacyKey: N, now: () => T });
    expect(st.report).toMatchObject({ status: 'ok', migratedFrom: N, backedUp: true, legacyRemoved: true });
    expect(JSON.parse(s.m.get(R + '.backup')!)).toEqual({ at: T, fromV: 2, raw, from: N });
    expect(JSON.parse(s.m.get(R)!)).toEqual(real);
    expect(s.m.has(N)).toBe(false);
  });
  it('other entries of the former key move under the new name (old backup → rahl.v1.backup-1.0)', () => {
    const s = new Mem(); s.setItem(N, JSON.stringify(real)); s.setItem(N + '.backup', 'OLD'); s.setItem(N + '.audiolog', '[]'); s.setItem(N + '.corrupt.5', 'X');
    openStore({ storage: s, key: R, legacyKey: N, now: () => T });
    expect(s.m.get(R + '.backup-1.0')).toBe('OLD'); expect(s.m.get(R + '.audiolog')).toBe('[]'); expect(s.m.get(R + '.corrupt.5')).toBe('X');
    expect([...s.m.keys()].filter((k) => k.startsWith('noor'))).toEqual([]);
  });
  it('later runs: only rahl.v1, nothing to move', () => {
    const s = new Mem(); s.setItem(R, JSON.stringify({ ...real, page: 9 })); s.setItem(R + '.backup', '{}');
    const st = openStore({ storage: s, key: R, legacyKey: N, now: () => T });
    expect(st.report.migratedFrom).toBeUndefined(); expect(st.report.legacyRemoved).toBeUndefined(); expect(st.state.page).toBe(9);
  });
  it('both keys present: the newer (by save time) is used, the other kept in rahl.v1.previous', () => {
    const s = new Mem(); const mine = JSON.stringify({ ...real, page: 9, _t: 100 }), theirs = JSON.stringify({ ...real, page: 300, _t: 200 });
    s.setItem(R, mine); s.setItem(N, theirs);
    const st = openStore({ storage: s, key: R, legacyKey: N, now: () => T });
    expect(st.state.page).toBe(300); expect(JSON.parse(s.m.get(R + '.previous')!).raw).toBe(mine); expect(s.m.has(N)).toBe(false);
    const s2 = new Mem(); s2.setItem(R, theirs); s2.setItem(N, mine);
    expect(openStore({ storage: s2, key: R, legacyKey: N, now: () => T }).state.page).toBe(300);
    expect(JSON.parse(s2.m.get(R + '.previous')!).raw).toBe(mine);
  });
  it('if rahl.v1 cannot be written (full storage), noor.v1 is kept', () => {
    const s = new Mem(); s.setItem(N, JSON.stringify(real)); s.failSet = true;
    const st = openStore({ storage: s, key: R, legacyKey: N, now: () => T });
    expect(st.report.legacyRemoved).toBeUndefined(); expect(s.m.has(N)).toBe(true); expect(st.state.page).toBe(42);
  });
  it('corrupt noor.v1: set aside under rahl.v1.corrupt.*, then the former key removed', () => {
    const s = new Mem(); s.setItem(N, '{"page":4');
    const st = openStore({ storage: s, key: R, legacyKey: N, now: () => T });
    expect(st.report).toMatchObject({ status: 'corrupt', corruptKey: R + '.corrupt.' + T, migratedFrom: N, legacyRemoved: true });
    expect(s.m.get(R + '.corrupt.' + T)).toBe('{"page":4'); expect(s.m.has(N)).toBe(false);
  });
  it('saves write rahl.v1 only', () => {
    const s = new Mem(); const st = openStore({ storage: s, key: R, legacyKey: N }); st.flush();
    expect([...s.m.keys()]).toEqual([R]);
  });
  it('no former key (staging): unchanged behaviour', () => {
    const s = new Mem(); s.setItem('rahlstg.v1', JSON.stringify({ page: 5 }));
    const st = openStore({ storage: s, key: 'rahlstg.v1' }); st.flush();
    expect(st.state.page).toBe(5); expect(s.m.has(N)).toBe(false);
  });
});

describe('discard (before the user erases their data)', () => {
  it('a pending save and any later save or flush write nothing', () => {
    vi.useFakeTimers();
    const mem = new Mem();
    const s = openStore({ storage: mem, key: 'k', debounceMs: 50 });
    s.state.page = 9; s.save();
    s.discard();
    mem.m.clear();
    vi.advanceTimersByTime(100); s.save(); s.flush(); vi.advanceTimersByTime(100);
    expect(mem.m.size).toBe(0);
    expect(s.pending).toBe(false);
    vi.useRealTimers();
  });
});
