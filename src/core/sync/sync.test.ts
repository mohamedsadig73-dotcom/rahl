import { describe, it, expect, vi } from 'vitest';
import { mergeState, syncOnce, SyncConflictError, supabaseRemote, type Remote } from './index';
import { sanitize } from '../store';

describe('mergeState (ported unchanged from tests/merge.test.js M1–M8)', () => {
  it('M1 deletion propagates', () => {
    const o = mergeState({ _t: 3, bm: [], ct: { 'bm:5': [200, 0] } }, { _t: 2, bm: [5], ct: { 'bm:5': [100, 1] } });
    expect(o.bm).not.toContain(5);
  });
  it('M2 re-adding after a deletion wins', () => {
    const o = mergeState({ _t: 3, bm: [5], ct: { 'bm:5': [300, 1] } }, { _t: 2, bm: [], ct: { 'bm:5': [200, 0] } });
    expect(o.bm).toContain(5);
  });
  it('M3 data without stamps: union, nothing lost', () => {
    const o = mergeState({ _t: 1, bm: [1] }, { _t: 2, bm: [2] });
    expect(o.bm).toEqual(expect.arrayContaining([1, 2]));
  });
  it('M4 note deletion newer than edit → removed', () => {
    const o = mergeState({ _t: 1, notes: { 7: 'a' }, ct: { 'notes:7': [100, 1] } }, { _t: 2, notes: {}, ct: { 'notes:7': [150, 0] } });
    expect('7' in o.notes).toBe(false);
  });
  it('M5 note edited after deletion → kept', () => {
    const o = mergeState({ _t: 1, notes: { 7: 'new' }, ct: { 'notes:7': [200, 1] } }, { _t: 2, notes: {}, ct: { 'notes:7': [150, 0] } });
    expect(o.notes[7]).toBe('new');
  });
  it('M6 same note edited on both → newest edit wins', () => {
    const o = mergeState({ _t: 1, notes: { 7: 'L' }, ct: { 'notes:7': [300, 1] } }, { _t: 2, notes: { 7: 'R' }, ct: { 'notes:7': [250, 1] } });
    expect(o.notes[7]).toBe('L');
  });
  it('M7 log union, khatma pages union, settings from newer device, later srs due', () => {
    const o = mergeState(
      { _t: 5, page: 10, log: { '2026-12-15': [1] }, srs: { 604: { due: '2026-12-20' } }, kh: { start: '2026-12-15', from: 1, read: [1], log: {} } },
      { _t: 2, page: 99, log: { '2026-12-15': [2] }, srs: { 604: { due: '2026-12-16' } }, kh: { start: '2026-12-15', from: 1, read: [2], log: {} } });
    expect(o.log['2026-12-15']).toHaveLength(2); expect(o.kh.read).toHaveLength(2); expect(o.page).toBe(10); expect(o.srs[604].due).toBe('2026-12-20');
  });
  it('M8 change stamps merge by newest per item', () => {
    const o = mergeState({ _t: 1, ct: { 'bm:1': [10, 1] } }, { _t: 2, ct: { 'bm:1': [20, 0], 'mem:3': [5, 1] } });
    expect(o.ct['bm:1'][0]).toBe(20); expect(o.ct['mem:3']).toBeTruthy();
  });
  it('different khatma plans: the newer plan wins; one side only: kept', () => {
    expect(mergeState({ kh: { start: '2026-12-01', from: 1, read: [] } }, { kh: { start: '2026-12-10', from: 1, read: [] } }).kh.start).toBe('2026-12-10');
    expect(mergeState({ kh: null }, { kh: { start: 'x', from: 1, read: [] } }).kh.start).toBe('x');
    expect(mergeState({}, {}).kh).toBeNull();
  });
});

/** In-memory server with the same compare-and-swap rule as rahl_push. */
class FakeServer implements Remote {
  row: { data: any; rev: number } | null = null;
  beforePush?: () => void;
  pushes = 0;
  async read() { return this.row ? { data: structuredClone(this.row.data), rev: this.row.rev } : null; }
  async push(data: any, base: number | null) {
    this.pushes++;
    this.beforePush?.();
    const cur = this.row ? this.row.rev : null;
    if (cur !== base) return null;
    this.row = { data: structuredClone(data), rev: (cur ?? 0) + 1 };
    return this.row.rev;
  }
}

describe('syncOnce (read → merge → compare-and-swap)', () => {
  it('first device: creates the row from local state', async () => {
    const s = new FakeServer(); const local = { _t: 1, bm: [3], ct: {} };
    expect(await syncOnce(local, s, sanitize)).toEqual(local);
    expect(s.row).toEqual({ data: local, rev: 1 });
  });
  it('second device: merges with what is on the server', async () => {
    const s = new FakeServer(); s.row = { data: { _t: 5, page: 9, bm: [1], ct: { 'bm:1': [5, 1] } }, rev: 3 };
    const out = await syncOnce({ _t: 2, page: 2, bm: [2], ct: { 'bm:2': [2, 1] } }, s, sanitize);
    expect(out.bm).toEqual(expect.arrayContaining([1, 2])); expect(out.page).toBe(9);
    expect(s.row!.rev).toBe(4);
  });
  it('another device writes in between: retries and keeps both changes', async () => {
    const s = new FakeServer(); s.row = { data: { _t: 1, bm: [1] }, rev: 1 };
    let once = true;
    s.beforePush = () => { if (once) { once = false; s.row = { data: { _t: 2, bm: [1, 7], ct: { 'bm:7': [9, 1] } }, rev: 2 }; } };
    const out = await syncOnce({ _t: 3, bm: [1, 4], ct: { 'bm:4': [10, 1] } }, s, sanitize);
    expect(out.bm).toEqual(expect.arrayContaining([1, 4, 7])); expect(s.pushes).toBe(2); expect(s.row!.rev).toBe(3);
  });
  it('gives up after 4 conflicting rounds without writing', async () => {
    const s = new FakeServer(); s.row = { data: {}, rev: 1 };
    s.beforePush = () => { s.row = { data: {}, rev: s.row!.rev + 1 }; };
    await expect(syncOnce({ _t: 1 }, s, sanitize)).rejects.toBeInstanceOf(SyncConflictError);
    expect(s.pushes).toBe(4);
  });
  it('invalid remote fields are dropped, remote change stamps kept', async () => {
    const s = new FakeServer(); s.row = { data: { _t: 9, page: 9999, bm: [5, 'x'], ct: { 'bm:5': [1, 1] } }, rev: 1 };
    const out = await syncOnce({ _t: 1, page: 3, ct: {} }, s, sanitize);
    expect(out.bm).toEqual([5]); expect(out.ct['bm:5']).toEqual([1, 1]); expect(out.page).toBeUndefined();
  });
  it('server errors propagate (caller shows «تعذّرت المزامنة»)', async () => {
    const r: Remote = { read: () => Promise.reject(new Error('offline')), push: async () => 1 };
    await expect(syncOnce({}, r, sanitize)).rejects.toThrow('offline');
  });
});

describe('supabaseRemote', () => {
  it('reads the user row and pushes through rahl_push with the base rev', async () => {
    const eq = vi.fn(() => ({ maybeSingle: async () => ({ data: { data: { a: 1 }, rev: 4 }, error: null }) }));
    const sbc = { from: vi.fn(() => ({ select: vi.fn(() => ({ eq })) })), rpc: vi.fn(async () => ({ data: 5, error: null })) };
    const r = supabaseRemote(sbc, 'u1');
    expect(await r.read()).toEqual({ data: { a: 1 }, rev: 4 });
    expect(sbc.from).toHaveBeenCalledWith('rahl_state'); expect(eq).toHaveBeenCalledWith('user_id', 'u1');
    expect(await r.push({ b: 2 }, 4)).toBe(5);
    expect(sbc.rpc).toHaveBeenCalledWith('rahl_push', { p_data: { b: 2 }, p_base: 4 });
  });
  it('throws server errors', async () => {
    const sbc = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: new Error('jwt') }) }) }) }), rpc: async () => ({ data: null, error: new Error('rls') }) };
    const r = supabaseRemote(sbc, 'u');
    await expect(r.read()).rejects.toThrow('jwt'); await expect(r.push({}, null)).rejects.toThrow('rls');
  });
});
