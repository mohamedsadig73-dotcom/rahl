import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { createQuran, type Quran } from '../../core/quran';
import { predict, type PlanEnv, type PlayState } from './plan';

let q: Quran; let env: (o?: Partial<PlanEnv>) => PlanEnv;
const name = (u: string) => u.split('/').pop()!;
beforeAll(() => {
  q = createQuran(JSON.parse(readFileSync(new URL('../../../public/quran.json', import.meta.url), 'utf8')));
  const pad = (n: number) => String(n).padStart(3, '0');
  env = (o = {}) => ({ rep: 1, bas: true, cont: false, nA: q.nA, S: q.data.S, surOf: q.surOf, basmalaUrl: 'R/001001.mp3',
    ayahUrl: (i: number) => { const r = q.ref(i); return `R/${pad(r.s + 1)}${pad(r.n)}.mp3`; }, ...o });
});
// state right after A.playFrom(i, to) → A.start(i)
const startState = (i: number, to: number, o: Partial<PlayState> = {}): PlayState => ({ cur: i, from: i, to, repLeft: 0, rngLeft: 0, inBas: false, sleepEnd: false, ...o });

describe('predict mirrors the player (same sequences as e2e T13/T15)', () => {
  it('Al-Ikhlas: basmala, then ayahs 1→4, then the end', () => {
    const i = q.idx(111, 1);
    expect(predict(startState(i, q.idx(111, 4), { inBas: true }), env(), 10).map(name)).toEqual(['112001.mp3', '112002.mp3', '112003.mp3', '112004.mp3']);
  });
  it('repeat ×2 over 113:1–2 (basmala once, each ayah twice, stops at 2)', () => {
    const i = q.idx(112, 1);
    expect(predict(startState(i, q.idx(112, 2), { inBas: true, repLeft: 1 }), env({ rep: 2 }), 10).map(name)).toEqual(['113001.mp3', '113001.mp3', '113002.mp3', '113002.mp3']);
  });
  it('range repeat: a range played twice', () => {
    const i = q.idx(113, 1);
    expect(predict(startState(i, q.idx(113, 2), { rngLeft: 1 }), env({ bas: false }), 10).map(name)).toEqual(['114002.mp3', '114001.mp3', '114002.mp3']);
  });
  it('continue into the next surah, with its basmala; at-Tawbah gets none', () => {
    const last = q.idx(0, 7);
    expect(predict(startState(last, last), env({ cont: true }), 2).map(name)).toEqual(['001001.mp3', '002001.mp3']);
    const anfalEnd = q.idx(7, 75);
    expect(predict(startState(anfalEnd, anfalEnd), env({ cont: true }), 1).map(name)).toEqual(['009001.mp3']);
  });
  it('sleep at end of surah stops after the last ayah', () => {
    const i = q.idx(113, 5);
    expect(predict(startState(i, q.idx(113, 6), { sleepEnd: true }), env(), 5).map(name)).toEqual(['114006.mp3']);
  });
  it('endless repeat keeps repeating; prediction does not change the state', () => {
    const s = startState(q.idx(111, 1), q.idx(111, 4), { repLeft: -2 });
    const copy = { ...s };
    expect(predict(s, env({ rep: -1 }), 4).map(name)).toEqual(['112001.mp3', '112001.mp3', '112001.mp3', '112001.mp3']);
    expect(s).toEqual(copy);
  });
  it('last ayah of the Quran without continue: nothing follows', () => {
    expect(predict(startState(6235, 6235), env({ cont: true }), 3)).toEqual([]);
  });
});
