import { describe, it, expect } from 'vitest';
import { classifyPause, shouldResume, expired, WINDOW, ROUTE_GAP } from './resume';

const base = { appPlaying: true, cur: 10, paused: true, ended: false, now: 1_000_000, lastDeviceChange: 0 };

describe('classifyPause', () => {
  it('a pause the app did not make, mid-recitation, is a system interruption', () => {
    expect(classifyPause(base)).toEqual({ kind: 'system', at: base.now });
  });
  it('pauses made by the listener or the app are not interruptions', () => {
    expect(classifyPause({ ...base, appPlaying: false })).toBeNull();
    expect(classifyPause({ ...base, cur: -1 })).toBeNull();
  });
  it('a pause that has already resumed (track change) or an ended file is not an interruption', () => {
    expect(classifyPause({ ...base, paused: false })).toBeNull();
    expect(classifyPause({ ...base, ended: true })).toBeNull();
  });
  it('a device change at the moment of the pause means headphones/Bluetooth: route', () => {
    expect(classifyPause({ ...base, lastDeviceChange: base.now - 500 })!.kind).toBe('route');
    expect(classifyPause({ ...base, lastDeviceChange: base.now + 800 })!.kind).toBe('route');
    expect(classifyPause({ ...base, lastDeviceChange: base.now - ROUTE_GAP - 1 })!.kind).toBe('system');
  });
});

describe('shouldResume', () => {
  const t0 = 5_000_000;
  it('system: resumes when the listener comes back, not on network events', () => {
    const i = { kind: 'system' as const, at: t0 };
    expect(shouldResume(i, 'visible', t0 + 60_000)).toBe(true);
    expect(shouldResume(i, 'online', t0 + 60_000)).toBe(false);
    expect(shouldResume(i, 'probe', t0 + 60_000)).toBe(false);
  });
  it('network: resumes when the connection returns or the server answers again', () => {
    const i = { kind: 'network' as const, at: t0 };
    expect(shouldResume(i, 'online', t0 + 1)).toBe(true);
    expect(shouldResume(i, 'probe', t0 + 1)).toBe(true);
    expect(shouldResume(i, 'visible', t0 + 1)).toBe(false);
  });
  it('route (headphones unplugged): never resumes by itself', () => {
    const i = { kind: 'route' as const, at: t0 };
    for (const tr of ['visible', 'online', 'probe'] as const) expect(shouldResume(i, tr, t0 + 1)).toBe(false);
  });
  it('an old interruption is dropped', () => {
    expect(shouldResume({ kind: 'system', at: t0 }, 'visible', t0 + WINDOW.system + 1)).toBe(false);
    expect(shouldResume({ kind: 'network', at: t0 }, 'online', t0 + WINDOW.network + 1)).toBe(false);
    expect(expired({ kind: 'system', at: t0 }, t0 + WINDOW.system + 1)).toBe(true);
    expect(expired({ kind: 'system', at: t0 }, t0 + 1)).toBe(false);
    expect(shouldResume(null, 'visible', t0)).toBe(false);
  });
});
