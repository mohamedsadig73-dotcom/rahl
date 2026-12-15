/**
 * Resuming a recitation after it was interrupted by something other than the listener.
 *
 * Decisions only (no DOM): the player feeds it what happened and asks whether to resume.
 *  - system  : the platform paused playback (a phone call, an alarm, another app taking audio)
 *              → resume when the listener comes back to the app.
 *  - network : the recitation failed because the connection dropped
 *              → resume as soon as the connection is back (or a probe reaches the server).
 *  - route   : the audio output changed at the moment of the pause (headphones unplugged,
 *              Bluetooth disconnected) → never resume by itself, so the recitation does not
 *              suddenly play from the phone speaker.
 * An interruption older than its window is dropped: coming back an hour later should not
 * start the recitation unexpectedly.
 */
export type Kind = 'system' | 'network' | 'route';
export interface Interruption { kind: Kind; at: number }
export type Trigger = 'visible' | 'online' | 'probe';

export const WINDOW: Record<Kind, number> = { system: 15 * 60_000, network: 30 * 60_000, route: 0 };
/** A device change this close to a pause means the output route changed. */
export const ROUTE_GAP = 2_000;

export interface PauseFacts {
  /** The app still considers itself playing (it did not pause on purpose). */
  appPlaying: boolean;
  /** A recitation is loaded (index of the current ayah, -1 when none). */
  cur: number;
  /** The element is paused now (checked after a short settle, not at the event). */
  paused: boolean;
  /** The element stopped because the file ended (handled by the player, not an interruption). */
  ended: boolean;
  now: number;
  /** Time of the last audio device change, 0 if none. */
  lastDeviceChange: number;
}

export function classifyPause(f: PauseFacts): Interruption | null {
  if (!f.appPlaying || f.cur < 0 || !f.paused || f.ended) return null;
  const route = f.lastDeviceChange > 0 && Math.abs(f.now - f.lastDeviceChange) <= ROUTE_GAP;
  return { kind: route ? 'route' : 'system', at: f.now };
}

export function shouldResume(i: Interruption | null, trigger: Trigger, now: number): boolean {
  if (!i || i.kind === 'route') return false;
  if (now - i.at > WINDOW[i.kind]) return false;
  if (i.kind === 'system') return trigger === 'visible';
  return trigger === 'online' || trigger === 'probe';
}

export function expired(i: Interruption | null, now: number): boolean {
  return !!i && (i.kind === 'route' || now - i.at > WINDOW[i.kind]);
}
