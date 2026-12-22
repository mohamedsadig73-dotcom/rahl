// @ts-nocheck
// In-app adhan: plays the full adhan when a prayer time comes while the app is open, and when a prayer notification is tapped.
// Recordings: Islamic Network adhan library (see catalog.ts). Kept offline in the audio cache; the service worker serves them from there.
// Settings stay on this device: `<storageKey>.adhan` = { prefs, played: { 'YYYY-MM-DD:prayer': ms } }.
import { $, st, toast } from '../../app/context';
import { ENV } from '../../app/env';
import { PN, prTimes, ymdIn } from '../prayer';
import { au, bindMediaSession, ARTWORK } from '../audio/ui.js';
import { ADHANS, ADHAN_KEYS, TAP_FRESH_MS, adhanFor, adhanUrl, byId, cleanAdhanPrefs, dueAdhan, neededIds } from './catalog';

const AK = ENV.storageKey + '.adhan';
let S = (() => { try { return JSON.parse(localStorage.getItem(AK)) || {}; } catch (e) { return {}; } })();
S.prefs = cleanAdhanPrefs(S.prefs); S.played = S.played && typeof S.played === 'object' ? S.played : {};
const keep = () => { if (window.__rahlErasing) return; try { localStorage.setItem(AK, JSON.stringify(S)); } catch (e) { /* storage full: settings stay for this session */ } };
const played = (k) => !!S.played[k];
const markPlayed = (k) => { S.played[k] = Date.now(); const ks = Object.keys(S.played).sort(); while (ks.length > 20) delete S.played[ks.shift()]; keep(); };
const pname = (k) => (PN.find((x) => x[0] === k) || [k, k])[1];
const ymdStr = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// ---------- player ----------
const A = new Audio(); A.preload = 'none';
let now = null; // { kind: 'adhan'|'preview', id, prayer? }
function bar() {
  let b = $('#adhanBar'); if (b) return b;
  b = document.createElement('div'); b.id = 'adhanBar'; b.className = 'adhanbar'; b.hidden = true; b.setAttribute('role', 'status');
  b.innerHTML = '<div class="abtxt"><b id="abTitle"></b><span class="tag" id="abSub"></span></div><button class="btn pri" id="abBtn"></button>';
  document.body.appendChild(b);
  $('#abBtn').onclick = () => (A.paused && now ? start() : stop());
  return b;
}
function showBar(blocked) {
  if (!now || now.kind !== 'adhan') return;
  const b = bar(); b.hidden = false;
  $('#abTitle').textContent = 'أذان ' + pname(now.prayer);
  $('#abSub').textContent = (byId(now.id) || {}).name || '';
  $('#abBtn').textContent = blocked ? '▶ تشغيل الأذان' : '■ إيقاف';
}
const hideBar = () => { const b = $('#adhanBar'); if (b) b.hidden = true; };
// Media notification / lock screen while the adhan plays: app icon, prayer and muezzin; controls act on the adhan.
function mediaSession() {
  if (!('mediaSession' in navigator) || !now) return; const ms = navigator.mediaSession;
  try {
    ms.metadata = new MediaMetadata({ title: now.kind === 'adhan' ? 'أذان ' + pname(now.prayer) : 'الأذان', artist: (byId(now.id) || {}).name || '', album: 'رَحْل', artwork: ARTWORK });
    ms.setActionHandler('play', () => { if (now && A.paused) A.play().then(() => showBar(false)).catch(() => {}); });
    ms.setActionHandler('pause', () => { A.pause(); showBar(true); });
    ms.setActionHandler('stop', () => stop());
    ms.setActionHandler('nexttrack', null); ms.setActionHandler('previoustrack', null);
  } catch (e) { /* older browsers */ }
}
function releaseMedia() { try { if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) { /* */ } bindMediaSession(); }
A.addEventListener('playing', () => { mediaSession(); try { navigator.mediaSession.playbackState = 'playing'; } catch (e) { /* */ } });
A.addEventListener('pause', () => { try { if (now) navigator.mediaSession.playbackState = 'paused'; } catch (e) { /* */ } });
async function start() {
  try { await A.play(); showBar(false); } catch (e) { showBar(true); } // autoplay blocked: one tap starts it
  renderAdhanCard();
}
function stop() { A.pause(); try { A.currentTime = 0; } catch (e) { /* not loaded */ } now = null; hideBar(); releaseMedia(); renderAdhanCard(); }
A.addEventListener('ended', () => { now = null; hideBar(); releaseMedia(); renderAdhanCard(); });
A.addEventListener('error', () => { if (!now) return; const k = now.kind; now = null; hideBar(); releaseMedia(); renderAdhanCard(); toast(k === 'preview' ? 'تعذّر تشغيل المعاينة — تحقّق من الاتصال' : 'تعذّر تشغيل الأذان — نزّله على الجهاز من صفحة الصلاة'); });

function load(id, kind, prayer) { A.pause(); now = { kind, id, prayer }; A.src = adhanUrl(id); }
/** Plays the adhan of `prayer` now (pausing any recitation). */
export function playAdhan(prayer) {
  if (!ADHAN_KEYS.includes(prayer)) return;
  try { if (au && !au.paused) au.pause(); } catch (e) { /* no recitation */ }
  load(adhanFor(prayer, S.prefs), 'adhan', prayer); start();
}
function preview(id) {
  if (now && now.kind === 'preview' && now.id === id && !A.paused) { stop(); return; }
  load(id, 'preview'); A.play().catch(() => { now = null; toast('تعذّر تشغيل المعاينة'); }); renderAdhanCard();
}

// ---------- offline copies ----------
let dl = { busy: false, have: {} };
async function cacheHas(id) { try { return !!(await (await caches.open(ENV.audioCache)).match(adhanUrl(id))); } catch (e) { return false; } }
async function refreshHave() { for (const a of ADHANS) dl.have[a.id] = await cacheHas(a.id); renderAdhanCard(); }
async function download() {
  if (dl.busy || !S.prefs.on) return;
  let c; try { c = await caches.open(ENV.audioCache); } catch (e) { return; }
  dl.busy = true; renderAdhanCard(); let fail = 0;
  for (const id of neededIds(S.prefs)) {
    const u = adhanUrl(id);
    try { if (await c.match(u)) { dl.have[id] = true; continue; }
      let r; try { r = await fetch(u, { mode: 'cors' }); if (!r.ok) throw 0; } catch (e) { r = await fetch(u, { mode: 'no-cors' }); }
      await c.put(u, r); dl.have[id] = true;
    } catch (e) { fail++; if (e && e.name === 'QuotaExceededError') toast('مساحة الجهاز لا تكفي لحفظ الأذان'); }
  }
  dl.busy = false; renderAdhanCard();
  if (fail && navigator.onLine) toast('تعذّر تنزيل الأذان — سيُعاد المحاولة لاحقاً');
}

// ---------- when to play ----------
function check() {
  if (!S.prefs.on || typeof adhan === 'undefined' || !st.pr) return;
  let t; try { t = prTimes(adhan, st.pr, ymdIn(st.pr.tz)); } catch (e) { return; }
  const d = dueAdhan(t, ymdStr(st.pr.tz), new Date(), played);
  if (d && !(now && now.kind === 'adhan')) { markPlayed(d.key); playAdhan(d.prayer); }
}
/** A tapped prayer notification (via URL `?adhan=<prayer>&t=<ms>` or a message from the service worker). */
function fromTap(prayer, t) {
  if (!S.prefs.on || !ADHAN_KEYS.includes(prayer) || !(Date.now() - (+t || 0) < TAP_FRESH_MS)) return;
  const key = ymdStr(st.pr.tz) + ':' + prayer;
  if (played(key) || (now && now.kind === 'adhan')) return;
  markPlayed(key); playAdhan(prayer);
}

// ---------- card on the prayer page ----------
const opts = (sel, extra) => (extra || '') + ADHANS.map((a) => `<option value="${a.id}"${a.id === sel ? ' selected' : ''}>${a.name}</option>`).join('');
export function renderAdhanCard() {
  const box = $('#adhanSec'); if (!box) return;
  const p = S.prefs, need = neededIds(p), ready = need.every((id) => dl.have[id]);
  $('#adOn').checked = p.on;
  $('#adBody').hidden = !p.on;
  $('#adMain').innerHTML = opts(p.main);
  $('#adFajr').innerHTML = opts(p.fajr, `<option value="same"${p.fajr === 'same' ? ' selected' : ''}>نفس المؤذن</option>`);
  const playing = (id) => now && now.kind === 'preview' && now.id === id && !A.paused;
  $('#adMainP').textContent = playing(p.main) ? '■' : '▶';
  const fid = adhanFor('fajr', p); $('#adFajrP').textContent = playing(fid) ? '■' : '▶';
  $('#adState').textContent = !p.on ? '' : dl.busy ? 'جارٍ تنزيل الأذان على الجهاز…' : ready ? 'محفوظ على الجهاز ✓ يعمل دون إنترنت' : 'سيُنزَّل على الجهاز عند توفر الاتصال';
}
function onChange(e) {
  const el = e.target;
  if (el.id === 'adOn') S.prefs.on = el.checked;
  else if (el.id === 'adMain') S.prefs.main = el.value;
  else if (el.id === 'adFajr') S.prefs.fajr = el.value;
  else return;
  S.prefs = cleanAdhanPrefs(S.prefs); keep(); renderAdhanCard(); download();
}

export function initAdhan() {
  if ($('#adhanSec')) {
    $('#adhanSec').addEventListener('change', onChange);
    $('#adMainP').onclick = () => preview(S.prefs.main);
    $('#adFajrP').onclick = () => preview(adhanFor('fajr', S.prefs));
    refreshHave().then(download);
  }
  addEventListener('online', download);
  setInterval(check, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); check();
  const q = new URLSearchParams(location.search);
  if (q.has('adhan')) { const pr = q.get('adhan'), t = q.get('t'); history.replaceState(null, '', location.pathname + location.hash); fromTap(pr, t); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { const d = e.data || {}; if (d.type === 'rahl-adhan') fromTap(d.prayer, d.t); });
}
export const adhanState = () => ({ on: S.prefs.on, main: S.prefs.main, fajr: S.prefs.fajr, offline: neededIds(S.prefs).filter((id) => dl.have[id]), playing: now ? now.kind + ':' + now.id : '' });
