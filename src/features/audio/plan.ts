/**
 * Predicts the recitation segments that will follow the current one, by replaying the player's own transition rules
 * (A.ended / A.start in ui.js) on a copy of its state. Used only to fetch and append ahead; if a prediction turns out
 * wrong (e.g. a setting changed), the stream replaces the queued audio with what the player actually asks for.
 */
export interface PlayState {
  cur: number; from: number; to: number; repLeft: number; rngLeft: number; inBas: boolean; sleepEnd: boolean;
}
export interface PlanEnv {
  /** repeats per ayah (repOv || ap.rep); negative = endless */
  rep: number; bas: boolean; cont: boolean; nA: number;
  /** [first ayah index, ayah count] per surah */
  S: ReadonlyArray<readonly [unknown, unknown, unknown, number, number] | readonly unknown[]>;
  surOf(i: number): number;
  ayahUrl(i: number): string;
  basmalaUrl: string;
}

const first = (env: PlanEnv, s: number) => env.S[s]![4] as number;
const count = (env: PlanEnv, s: number) => env.S[s]![3] as number;

function startAt(st: PlayState, env: PlanEnv, i: number): string {
  st.cur = i; st.repLeft = env.rep - 1;
  const s = env.surOf(i), n = i - first(env, s) + 1;
  const needBas = env.bas && n === 1 && s !== 0 && s !== 8;
  st.inBas = needBas;
  return needBas ? env.basmalaUrl : env.ayahUrl(i);
}

/** One transition, exactly as A.ended(): the next segment's URL, or null when playback ends. Mutates st. */
export function nextSegment(st: PlayState, env: PlanEnv): string | null {
  if (st.inBas) { st.inBas = false; return env.ayahUrl(st.cur); }
  if (st.sleepEnd && st.cur >= st.to) return null;
  if (st.repLeft !== 0) { st.repLeft--; return env.ayahUrl(st.cur); }
  if (st.cur < st.to) return startAt(st, env, st.cur + 1);
  if (st.rngLeft !== 0) { st.rngLeft--; return startAt(st, env, st.from); }
  if (env.cont && st.cur + 1 < env.nA) { const s = env.surOf(st.cur + 1); st.from = st.cur + 1; st.to = first(env, s) + count(env, s) - 1; return startAt(st, env, st.cur + 1); }
  return null;
}

/** The next k segment URLs after the current state (fewer if playback ends). Does not change the given state. */
export function predict(state: PlayState, env: PlanEnv, k: number): string[] {
  const st = { ...state }, out: string[] = [];
  for (let j = 0; j < k; j++) { const u = nextSegment(st, env); if (!u) break; out.push(u); }
  return out;
}
