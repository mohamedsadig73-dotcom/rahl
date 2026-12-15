// @ts-nocheck
// Continuous recitation stream (S9). One <audio> element plays ONE MediaSource for the whole session; each ayah's MP3
// (the same EveryAyah file as before) is appended to it in order. The element never switches files, so there is no gap
// between ayahs and no new "start of playback" that Android may refuse while the screen is locked.
// Falls back to the per-file player when Media Source + MP3 is unavailable or the server does not allow reading the files.

const MS = typeof window !== 'undefined' ? (window.ManagedMediaSource || window.MediaSource) : null;
export const streamSupported = () => !!MS && typeof MS.isTypeSupported === 'function' && MS.isTypeSupported('audio/mpeg');

/**
 * @param au      the <audio> element
 * @param hooks   { ahead(k): string[]  — predicted next URLs after the current segment,
 *                  boundary(): void    — the current segment finished (run the player's transition),
 *                  started(src): void  — a segment became current,
 *                  error(src, e): void — the current segment could not be loaded,
 *                  unusable(e): void   — streaming cannot work here (CORS/MSE); switch to the per-file player }
 */
export function createStream(au, hooks) {
  let ms = null, sb = null, url = null, segs = [], idx = -1, chain = Promise.resolve(), token = 0, pending = false, everOk = false;
  const bufs = new Map(); // url → Promise<ArrayBuffer>

  const get = (src) => {
    if (!bufs.has(src)) {
      const p = fetch(src, { mode: 'cors' }).then((r) => { if (!r.ok) { const e = new Error('HTTP ' + r.status); e.http = r.status; throw e; } return r.arrayBuffer(); });
      p.catch(() => bufs.delete(src));
      bufs.set(src, p);
      if (bufs.size > 10) { const keep = new Set([...segs.slice(Math.max(0, idx)).map((s) => s.src), src]); for (const k of bufs.keys()) if (!keep.has(k) && bufs.size > 10) bufs.delete(k); }
    }
    return bufs.get(src);
  };
  const serial = (fn) => (chain = chain.then(fn, fn));
  const idle = () => new Promise((r) => (!sb || !sb.updating ? r() : sb.addEventListener('updateend', () => r(), { once: true })));
  const active = () => !!ms && ms.readyState !== 'closed' && au.src === url;

  function open() {
    return new Promise((resolve, reject) => {
      if (url) URL.revokeObjectURL(url);
      ms = new MS(); url = URL.createObjectURL(ms); sb = null; segs = []; idx = -1;
      if (window.ManagedMediaSource) au.disableRemotePlayback = true;
      ms.addEventListener('sourceopen', () => { try { sb = ms.addSourceBuffer('audio/mpeg'); sb.mode = 'sequence'; resolve(); } catch (e) { reject(e); } }, { once: true });
      au.src = url;
    });
  }
  const tail = () => (sb && sb.buffered.length ? sb.buffered.end(sb.buffered.length - 1) : 0);
  async function appendSeg(src, buf) {
    await idle();
    const start = segs.length ? segs[segs.length - 1].end : 0;
    sb.timestampOffset = start;
    sb.appendBuffer(buf);
    await idle();
    const end = tail();
    // some engines accept MP3 in Media Source (isTypeSupported says yes) but buffer nothing: treat as unusable
    if (!(end > start + 0.01)) { const e = new Error('appended audio was not buffered'); e.unusable = true; throw e; }
    const seg = { src, start, end };
    segs.push(seg);
    return seg;
  }
  async function dropAfter(k) { // remove queued segments after index k
    if (segs.length <= k + 1) return;
    const from = k >= 0 ? segs[k].end : 0;
    segs.length = k + 1;
    await idle();
    if (tail() > from + 0.01) { sb.remove(from, tail()); await idle(); }
  }
  async function trimBehind() {
    const s = segs[idx]; if (!s || s.start < 60) return;
    await idle(); try { if (sb.buffered.length && sb.buffered.start(0) < s.start - 30) { sb.remove(0, s.start - 30); await idle(); } } catch (e) { /* ignore */ }
  }

  /** Make src the current segment and play it. Seamless when it is the queued next segment at a boundary. */
  function play(src) {
    const my = ++token;
    // fast path, synchronous: the player asks for exactly what is already queued next
    if (active() && idx >= 0 && segs[idx + 1] && segs[idx + 1].src === src && au.currentTime >= segs[idx].end - 0.35) {
      idx++; hooks.started(src); serial(() => fillAhead(my)).catch(() => {}); serial(trimBehind).catch(() => {});
      if (au.paused) au.play().catch(() => {});
      return Promise.resolve();
    }
    pending = true;
    return serial(async () => {
      if (my !== token) return;
      const fresh = !active();
      if (fresh) await open();
      let buf;
      try { buf = await get(src); }
      catch (e) {
        if (my !== token) return;
        pending = false;
        if (!e.http && navigator.onLine && !everOk) { hooks.unusable(e); return; } // CORS refused (or similar): stream cannot work here
        hooks.error(src, e); return;
      }
      if (my !== token) return;
      const atBoundary = fresh || idx < 0 || au.currentTime >= segs[idx].end - 0.35;
      await dropAfter(idx);
      let seg;
      try { seg = await appendSeg(src, buf); }
      catch (e) { pending = false; if (e.unusable && !everOk) { hooks.unusable(e); return; } throw e; }
      everOk = true;
      idx = segs.length - 1; pending = false;
      if (Math.abs(au.currentTime - seg.start) > 0.05 && !(atBoundary && au.currentTime < seg.start)) au.currentTime = seg.start; // jump, or skip audio the player no longer wants
      hooks.started(src);
      if (au.paused) await au.play();
      await fillAhead(my);
    }).catch((e) => { pending = false; if (my === token) { if (e && e.name === 'NotAllowedError') throw e; hooks.error(src, e); } });
  }

  /** Fetch and append the predicted next segments (2 ahead), replacing queued audio the player no longer expects. */
  async function fillAhead(my) {
    const want = hooks.ahead(2);
    for (let j = 0; j < want.length; j++) {
      if (my !== token) return;
      const k = idx + 1 + j;
      if (segs[k] && segs[k].src === want[j]) continue;
      let buf; try { buf = await get(want[j]); } catch (e) { return; } // try again when it becomes current
      if (my !== token) return;
      await dropAfter(k - 1);
      await appendSeg(want[j], buf);
    }
    if (segs.length > idx + 1 + want.length) await dropAfter(idx + want.length);
  }

  /** Called on timeupdate / waiting: when the current segment has played out, run the player's transition. */
  function check() {
    if (!active() || idx < 0 || pending || au.paused) return;
    const s = segs[idx];
    if (au.currentTime >= s.end - 0.12) hooks.boundary();
  }
  au.addEventListener('timeupdate', check);
  au.addEventListener('waiting', check);

  return {
    play,
    /** the player stopped or switched mode: forget the stream */
    reset() { token++; pending = false; segs = []; idx = -1; if (url) { URL.revokeObjectURL(url); url = null; } ms = null; sb = null; },
    /** after the player's settings changed: re-plan the queued segments */
    replan() { if (active() && idx >= 0) { const my = token; serial(() => fillAhead(my)).catch(() => {}); } },
    active,
    progress() { const s = segs[idx]; return s && s.end > s.start ? Math.min(1, Math.max(0, (au.currentTime - s.start) / (s.end - s.start))) : 0; },
    current() { return segs[idx] ? segs[idx].src : ''; },
  };
}
