// @ts-nocheck
// Prayer notifications (Web Push). This device's subscription is sent to Supabase (rahl_notify_save) with its
// prayer settings; the edge function «rahl-notify» sends each alert at the time the app itself shows.
// State on the device only: `<storageKey>.notify` = { on, prefs, endpoint } — not synced (a subscription belongs to one device).
import { $, ar, st, toast } from '../../app/context';
import { ENV } from '../../app/env';
import { PN, prTimes as prTimesL, ymdIn } from './';
import { BEFORE, KEYS, defaultPrefs, cleanPrefs } from '../../../supabase/functions/rahl-notify/schedule.ts';

const NK = ENV.storageKey + '.notify';
const FN = ENV.supabase.url + '/functions/v1/rahl-notify';
const RPC = (name, body) => fetch(ENV.supabase.url + '/rest/v1/rpc/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ENV.supabase.key, Authorization: 'Bearer ' + ENV.supabase.key }, body: JSON.stringify(body) });

let N = (() => { try { return JSON.parse(localStorage.getItem(NK)) || {}; } catch (e) { return {}; } })();
N.prefs = Object.assign(defaultPrefs(), cleanPrefs(N.prefs || {}));
const keep = () => { if (window.__rahlErasing) return; try { localStorage.setItem(NK, JSON.stringify(N)); } catch (e) { /* storage full: settings stay for this session */ } };

export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const b64ToBytes = (s) => { const t = s.replace(/-/g, '+').replace(/_/g, '/'); const b = atob(t + '='.repeat((4 - (t.length % 4)) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const sig = () => JSON.stringify([st.pr.lat, st.pr.lng, st.pr.tz, st.pr.method, st.pr.madhab, st.pr.name, N.prefs]);

/** The place is rounded on the device to two decimals (about 1 km) before it is sent: enough for prayer times. */
export const coarse = (x) => Math.round(x * 100) / 100;

async function registration() { const r = await navigator.serviceWorker.getRegistration(); if (!r) throw new Error('no-sw'); return r; }

/** Sends this device's subscription and settings to the server (also used after any settings change). */
async function push(sub) {
  const j = sub.toJSON();
  const r = await RPC('rahl_notify_save', { p: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, place: st.pr.mode === 'gps' ? 'موقعك' : st.pr.name, lat: coarse(st.pr.lat), lng: coarse(st.pr.lng), tz: st.pr.tz, method: st.pr.method, madhab: st.pr.madhab, prefs: N.prefs } });
  if (!r.ok) throw new Error('save ' + r.status);
  N.endpoint = j.endpoint; N.sent = sig(); keep();
}

async function enable() {
  if (!supported()) return;
  if (isIOS() && !standalone()) { toast('على آيفون: ثبّت التطبيق على الشاشة الرئيسية أولاً'); return; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast(perm === 'denied' ? 'الإشعارات مرفوضة في إعدادات المتصفح' : 'لم تُفعَّل الإشعارات'); renderNotify(); return; }
  const btn = $('#nToggle'); btn.disabled = true; btn.textContent = 'جارٍ التفعيل…';
  try {
    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const k = await (await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
      if (!k.vapid) throw new Error('no-key');
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.vapid) });
    }
    await push(sub); N.on = true; keep(); toast('فُعّلت تنبيهات الصلاة');
  } catch (e) { toast('تعذّر تفعيل التنبيهات — تحقّق من الاتصال وحاول مجدداً'); }
  btn.disabled = false; renderNotify();
}

/** Removes this device's subscription and settings from the server, then from the browser. Returns false if the server
 * could not be reached (the browser subscription is still removed, so nothing more is sent to this device). */
export async function notifyOff() {
  let ok = true;
  try { const reg = await registration(); const sub = await reg.pushManager.getSubscription();
    if (sub) { ok = await RPC('rahl_notify_remove', { p_endpoint: sub.endpoint }).then((r) => r.ok, () => false); await sub.unsubscribe(); } } catch (e) { /* already gone */ }
  N.on = false; N.endpoint = null; N.sent = null; keep();
  return ok;
}

async function disable() {
  const btn = $('#nToggle'); btn.disabled = true;
  await notifyOff();
  btn.disabled = false; toast('أُوقفت تنبيهات الصلاة'); renderNotify();
}

async function test() {
  const b = $('#nTest'); b.disabled = true;
  try { const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: N.endpoint }) });
    toast(r.ok ? 'أُرسل تنبيه تجريبي — سيظهر خلال ثوانٍ' : r.status === 429 ? 'انتظر دقيقة قبل تجربة أخرى' : 'تعذّر الإرسال، حاول لاحقاً');
  } catch (e) { toast('تعذّر الإرسال — تحقّق من الاتصال'); }
  setTimeout(() => { b.disabled = false; }, 3000);
}

let resyncT = 0;
/** Called whenever prayer settings may have changed: re-sends them if notifications are on and something changed. */
export function notifyResync() {
  if (!N.on || !supported() || N.sent === sig()) return;
  clearTimeout(resyncT);
  resyncT = setTimeout(async () => { try { const sub = await (await registration()).pushManager.getSubscription();
    if (sub) await push(sub); else { N.on = false; keep(); renderNotify(); } } catch (e) { /* retried at next change or next open */ } }, 800);
}

/** On opening the prayer page: if the browser dropped or renewed the subscription, follow it. */
async function verify() {
  if (!N.on || !supported()) return;
  try { if (Notification.permission !== 'granted') { N.on = false; keep(); renderNotify(); return; }
    const sub = await (await registration()).pushManager.getSubscription();
    if (!sub) { N.on = false; keep(); renderNotify(); return; }
    if (sub.endpoint !== N.endpoint) await push(sub); else notifyResync();
  } catch (e) { /* offline: keep as is */ }
}

const OPT = (b) => (b === 0 ? 'عند الوقت' : 'قبل ' + ar(b) + ' د');
export function renderNotify() {
  const box = $('#notifySec'); if (!box) return;
  const ok = supported(), perm = ok ? Notification.permission : 'unsupported';
  const st_ = $('#nState'), hint = $('#nHint'), tg = $('#nToggle');
  if (!ok) { st_.textContent = 'غير مدعومة في هذا المتصفح'; hint.textContent = 'جرّب Chrome على أندرويد، أو التطبيق المثبّت على آيفون (iOS 16.4 فأحدث).'; tg.hidden = true; $('#nList').hidden = true; $('#nTest').hidden = true; return; }
  tg.hidden = false;
  st_.textContent = N.on ? 'مفعّلة على هذا الجهاز' : 'غير مفعّلة';
  hint.textContent = isIOS() && !standalone() ? 'على آيفون تعمل التنبيهات من التطبيق المثبّت فقط: مشاركة ← إضافة إلى الشاشة الرئيسية.'
    : perm === 'denied' ? 'الإشعارات مرفوضة: فعّلها لهذا الموقع من إعدادات المتصفح ثم عد هنا.'
    : N.on ? 'تصلك والتطبيق مغلق. يرسلها الخادم حسب موقعك وطريقة الحساب المختارة أعلاه.' : 'تنبيه على جوالك عند كل صلاة أو قبلها، حتى والتطبيق مغلق.';
  const pv = $('#nPriv'); if (pv) pv.hidden = false;
  tg.textContent = N.on ? 'إيقاف التنبيهات' : 'تفعيل التنبيهات'; tg.classList.toggle('pri', !N.on);
  $('#nTest').hidden = !N.on;
  let t = null; try { t = prTimesL(adhan, st.pr, ymdIn(st.pr.tz)); } catch (e) { /* adhan missing */ }
  const fmt = (d) => new Intl.DateTimeFormat('ar-u-nu-arab', { hour: 'numeric', minute: '2-digit', timeZone: st.pr.tz }).format(d);
  const L = $('#nList'); L.hidden = !N.on; // the per-prayer choices appear once alerts are on: before that they are noise
  L.innerHTML = KEYS.map((k) => { const p = N.prefs[k], nm = (PN.find((x) => x[0] === k) || [k, k])[1];
    return `<div class="nrow${p.on ? '' : ' off'}"><label class="nsw"><input type="checkbox" data-k="${k}"${p.on ? ' checked' : ''}><span>${nm}</span></label>`
      + `<span class="ntime">${t && t[k] ? fmt(t[k]) : ''}</span><select data-k="${k}" aria-label="موعد تنبيه ${nm}"${p.on ? '' : ' disabled'}>${BEFORE.map((b) => `<option value="${b}"${b === p.before ? ' selected' : ''}>${OPT(b)}</option>`).join('')}</select></div>`; }).join('');
}

function onList(e) {
  const el = e.target.closest('[data-k]'); if (!el) return; const k = el.dataset.k;
  if (el.type === 'checkbox') N.prefs[k].on = el.checked; else N.prefs[k].before = +el.value;
  keep(); renderNotify(); notifyResync();
}

export function initNotify() {
  if (!$('#notifySec')) return;
  $('#nToggle').onclick = () => (N.on ? disable() : enable());
  $('#nTest').onclick = test;
  $('#nList').addEventListener('change', onList);
  renderNotify(); verify();
}
export const notifyState = () => ({ supported: supported(), permission: supported() ? Notification.permission : 'unsupported', on: !!N.on, endpointHost: N.endpoint ? new URL(N.endpoint).host : '', synced: N.on ? N.sent === sig() : null });
