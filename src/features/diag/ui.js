// @ts-nocheck
// Internal diagnostics (#diag) and the field-test checklist. Read-only except for its own two keys
// (<storageKey>.field, <storageKey>.audiolog); never changes app data.
import { ENV, BUILD, STAGE } from '../../app/env';
import { $, esc, ar, st, Q, nA, toast, copy } from '../../app/context';
import { checks } from '../account/ui';
import { A, audioMode } from '../audio/ui';
import { sbc, sbUser } from '../account/sync-ui';
import { notifyState } from '../prayer/notify.js';
import { adhanState } from '../adhan/ui.js';
import { byId, neededIds } from '../adhan/catalog';

const FKEY = ENV.storageKey + '.field', LKEY = ENV.storageKey + '.audiolog';
const jget = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const jset = (k, v) => { if (window.__rahlErasing) return; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full storage: diagnostics only */ } };

// ---------- audio event log (for the locked-screen test) ----------
const LOG = jget(LKEY, []);
const t = () => new Date().toTimeString().slice(0, 8);
const logEv = (ev, extra = '') => { LOG.push(`${t()} ${ev}${extra ? ' ' + extra : ''}`); if (LOG.length > 80) LOG.splice(0, LOG.length - 80); jset(LKEY, LOG); };
const au = $('#au');
// in stream mode the element plays a blob: URL; name the ayah the player is on instead
const srcName = () => ((au && au.currentSrc && !au.currentSrc.startsWith('blob:') ? au.currentSrc : A.curSrc) || '').split('/').slice(-2).join('/');
if (au) for (const ev of ['play', 'playing', 'pause', 'ended', 'waiting', 'stalled', 'error', 'abort']) {
  au.addEventListener(ev, () => logEv(ev, srcName() + (ev === 'error' && au.error ? ' code=' + au.error.code : '')));
}
addEventListener('rahl:cachemove', (e) => logEv('cachemove', JSON.stringify(e.detail)));
if (au) au.addEventListener('rahl:mode', (e) => logEv('mode', String(e.detail)));
if (au) au.addEventListener('rahl:interrupt', (e) => logEv('interrupt', String(e.detail)));
if (au) au.addEventListener('rahl:resume', (e) => logEv('resume', String(e.detail)));
if (au) au.addEventListener('rahl:segment', (e) => logEv('ayah', String(e.detail || '').split('/').slice(-2).join('/') + ' [' + audioMode() + ']'));
document.addEventListener('visibilitychange', () => logEv('screen:' + (document.hidden ? 'hidden' : 'visible')));
// page lifecycle: tells a frozen page (freeze → resume) from one the system closed and reloaded (app:start)
logEv('app:start', (performance.getEntriesByType('navigation')[0]?.type || '') + (document.wasDiscarded ? ' (discarded)' : ''));
document.addEventListener('freeze', () => logEv('page:freeze')); document.addEventListener('resume', () => logEv('page:resume'));
addEventListener('pagehide', (e) => logEv('page:hide', e.persisted ? 'bfcache' : '')); addEventListener('pageshow', (e) => { if (e.persisted) logEv('page:show', 'bfcache'); });
if (au) {
  au.addEventListener('emptied', () => logEv('emptied'));
  // progress mark driven by the audio itself (no timers): at most one line per 10 s of real time
  let lastBeat = 0;
  au.addEventListener('timeupdate', () => { const n = Date.now(); if (n - lastBeat < 10000) return; lastBeat = n; logEv('beat', `${srcName().split('/').pop()} t=${au.currentTime.toFixed(1)}${document.hidden ? ' (screen off)' : ''}`); });
}
// who stops playback: the app's own pause paths are logged with the screen state (screen off = lock-screen / system media command)
for (const m of ['toggle', 'stop', 'fail']) {
  const orig = A[m];
  const why = { toggle: (off) => (off ? 'system/lock-screen command' : 'user'), stop: () => 'stopped by the app', fail: () => 'could not load audio (network?)' };
  A[m] = function (...args) { const off = document.hidden; logEv('app:' + m, (au && !au.paused ? 'while playing' : 'while paused') + ` (screen ${off ? 'off' : 'on'} → ${why[m](off)})`); return orig.apply(this, args); };
}
if (au) au.addEventListener('pause', () => { if (A.cur < 0) logEv('finished', 'recitation complete'); else if (!au.ended) logEv('pause-origin', 'not from the end of an ayah'); });
addEventListener('online', () => logEv('net:online')); addEventListener('offline', () => logEv('net:offline'));

// ---------- staging marker ----------
if (STAGE === 'staging') {
  const r = document.createElement('a');
  r.href = '#diag'; r.textContent = 'نسخة تجريبية · بيانات منفصلة · التشخيص';
  r.style.cssText = 'position:fixed;top:0;inset-inline:0;z-index:9999;background:#7A4B00;color:#fff;font:600 12px/1.9 "IBM Plex Sans Arabic",sans-serif;text-align:center;text-decoration:none;padding-top:env(safe-area-inset-top)';
  document.body.appendChild(r); document.body.style.paddingTop = '24px';
}

// ---------- field tests ----------
const FIELD = [
  ['audio', 'التلاوة الحقيقية من EveryAyah', 'من «استمع» اختر سورة قصيرة واضغط تشغيل. جرّب قارئين على الأقل.', 'يُسمع صوت القارئ المختار بوضوح، وتظهر الآية الجارية.'],
  ['lock', 'استمرار الصوت والشاشة مقفلة', 'شغّل سورة طويلة (مثل الملك)، ثم اقفل الشاشة ٣ دقائق، ثم افتح وارجع إلى هذه الصفحة.', 'يستمر الصوت وينتقل من آية إلى أخرى. سجل الصوت أدناه يوضح ما حدث إن توقف.'],
  ['nav', 'الانتقال بين الآيات والسور والتكرار', 'جرّب نطاق آيات، والتكرار ×٣، والانتقال للآية التالية والسابقة، ثم سورتين متتاليتين.', 'الترتيب صحيح، والتكرار بالعدد المطلوب، وتتوقف التلاوة عند نهاية النطاق.'],
  ['offline', 'المصحف دون إنترنت', 'افتح التطبيق مرة متصلاً، ثم فعّل وضع الطيران وأغلق التطبيق وافتحه من جديد.', 'يفتح التطبيق وتظهر صفحات المصحف وتتنقل بينها.'],
  ['save', 'حفظ موضع القراءة والعلامات', 'اقرأ حتى صفحة معيّنة وضع علامة وملاحظة، ثم أغلق التطبيق تماماً وافتحه.', 'يعود إلى الصفحة نفسها، والعلامة والملاحظة موجودتان.'],
  ['compass', 'البوصلة وتحديد الموقع', 'من «مواقيت الصلاة» اضغط «استخدم موقعي»، ثم شغّل البوصلة وقف قرب نافذة.', 'يظهر اسم موقعك، وتتحرك البوصلة مع دوران الجوال، وتشير إلى القبلة.'],
  ['prayer', 'دقة مواقيت الصلاة', 'قارن مواقيت اليوم في التطبيق (الدوحة، طريقة قطر) بتقويم وزارة الأوقاف القطرية.', 'الفرق دقيقتان أو أقل لكل صلاة. اكتب الفرق في الملاحظة.'],
  ['login', 'تسجيل الدخول بالبريد', 'من «حسابي» أدخل بريدك واضغط «أرسل رابط الدخول»، ثم افتح الرابط من الجوال نفسه.', (STAGE === 'staging' ? 'يعود الرابط إلى النسخة التجريبية' : 'يعود الرابط إلى التطبيق') + ' ويظهر بريدك كمسجّل.'],
  ['sync', 'المزامنة بين جهازين', 'سجّل الدخول بالبريد نفسه على جهاز ثانٍ. أضف علامة في الأول، واضغط «مزامنة الآن» في الاثنين.', 'تظهر العلامة في الجهاز الثاني، وحذفها ينتقل كذلك.'],
  ['install', 'التثبيت على الشاشة الرئيسية', (STAGE === 'staging' ? 'ثبّت النسخة التجريبية' : 'ثبّت التطبيق') + ' (Android: القائمة ← إضافة إلى الشاشة الرئيسية؛ iPhone: مشاركة ← إضافة إلى الشاشة الرئيسية) وافتحها من الأيقونة.', STAGE === 'staging' ? 'تفتح بملء الشاشة باسم «رَحْل تجريبي»، ويبقى تطبيقك الأصلي كما هو.' : 'يفتح بملء الشاشة باسم «رَحْل» وبالأيقونة الجديدة.'],
];
const ST_LABEL = { '': 'لم يُنفَّذ', ok: 'نجح', fail: 'فشل', part: 'جزئياً' };

// ---------- checks ----------
async function collect() {
  const R = [];
  const add = (group, name, ok, val) => R.push({ group, name, ok, val: String(val) });
  add('الإصدار', 'البيئة', true, STAGE === 'staging' ? 'تجريبية (RAHAL STAGING)' : 'رسمية');
  add('الإصدار', 'رقم الإصدار', true, `${BUILD.version} · ${BUILD.commit} · ${BUILD.time.slice(0, 16).replace('T', ' ')}`);
  // service worker
  const sw = 'serviceWorker' in navigator;
  let reg = null; try { reg = sw ? await navigator.serviceWorker.getRegistration() : null; } catch (e) { /* ignore */ }
  const ks = 'caches' in window ? await caches.keys() : [];
  const own = STAGE === 'staging' ? 'rahlstg-shell-' : 'rahl-shell-';
  const shell = ks.find((k) => k.startsWith(own)) || '—';
  add('Service Worker', 'مدعوم ومسجّل', !!reg, sw ? (reg ? 'نعم' : 'غير مسجّل') : 'غير مدعوم');
  add('Service Worker', 'يتحكم في الصفحة', !!navigator.serviceWorker?.controller, navigator.serviceWorker?.controller ? 'نعم' : 'لا (يحدث في أول فتح)');
  add('Service Worker', 'تحديث بانتظار التفعيل', !reg?.waiting, reg?.waiting ? 'نعم — أغلق التطبيق وافتحه' : 'لا');
  add('Service Worker', 'ذاكرة الواجهة', shell !== '—', shell.replace(/^.*-shell-/, ''));
  if (shell !== '—') { // is this open page the version the cache holds? (no = an update arrived; reopen the app)
    const mine = [...document.scripts].map((s) => s.getAttribute('src') || '').find((s) => s.includes('assets/')) || '';
    const cached = await (await caches.open(shell)).match(mine.replace(/^\.\//, ''));
    add('Service Worker', 'الصفحة المفتوحة من الإصدار نفسه', !!cached, cached ? 'نعم' : 'لا — وصل تحديث: أغلق التطبيق وافتحه');
  }
  add('Service Worker', 'ذاكرات هذه النسخة', true, ks.filter((k) => k.startsWith(STAGE === 'staging' ? 'rahlstg-' : 'rahl-')).join('، ') || '—');
  // network
  add('الاتصال', 'المتصفح متصل', navigator.onLine, navigator.onLine ? 'نعم' : 'لا');
  const t0 = performance.now();
  let ea = 'غير متاح'; try { await fetch('https://everyayah.com/data/Alafasy_128kbps/001001.mp3', { method: 'HEAD', mode: 'no-cors', cache: 'no-store' }); ea = `متاح (${Math.round(performance.now() - t0)} م.ث)`; } catch (e) { /* offline */ }
  add('الاتصال', 'خادم التلاوات EveryAyah', ea.startsWith('متاح'), ea);
  // S9 prerequisites: can the app read recitation bytes (CORS), and can this browser stream MP3 through Media Source?
  let cors = 'غير متاح';
  try { const r = await fetch('https://everyayah.com/data/Alafasy_128kbps/112001.mp3', { mode: 'cors', cache: 'no-store' }); const b = await r.arrayBuffer(); cors = r.ok ? `مسموح (${(b.byteLength / 1024).toFixed(0)} ك.ب)` : 'HTTP ' + r.status; }
  catch (e) { cors = navigator.onLine ? 'غير مسموح (CORS)' : 'لا اتصال'; }
  add('الاتصال', 'قراءة ملفات التلاوة (CORS)', cors.startsWith('مسموح'), cors);
  const MS = window.ManagedMediaSource || window.MediaSource;
  const mse = MS ? (MS.isTypeSupported('audio/mpeg') ? 'مدعوم' + (window.ManagedMediaSource ? ' (Managed)' : '') : 'لا يدعم MP3') : 'غير مدعوم';
  add('الاتصال', 'التدفّق الصوتي المتصل (Media Source)', mse.startsWith('مدعوم'), mse);
  // storage
  const raw = localStorage.getItem(ENV.storageKey) || '';
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(ENV.storageKey));
  let est = null; try { est = await navigator.storage?.estimate?.(); } catch (e) { /* ignore */ }
  let pers = null; try { pers = await navigator.storage?.persisted?.(); } catch (e) { /* ignore */ }
  add('التخزين', 'مفتاح البيانات', true, raw ? `${ENV.storageKey} · ${(raw.length / 1024).toFixed(1)} ك.ب` : `${ENV.storageKey} · لم يُحفظ شيء بعد (جهاز جديد)`);
  if (ENV.legacyKey) { const left = Object.keys(localStorage).filter((k) => k === ENV.legacyKey || k.startsWith(ENV.legacyKey + '.')); const lc = ks.filter((k) => ENV.legacyCaches.some(([f]) => f === k)); add('التخزين', 'بقايا الاسم القديم (نور)', !left.length && !lc.length, left.length || lc.length ? 'ما زالت: ' + [...left, ...lc].join('، ') + ' (تُنقل عند الفتح التالي)' : 'لا شيء — نُقل كل شيء إلى rahl'); }
  add('التخزين', 'المحتوى', true, `صفحة ${ar(st.page)} · علامات ${ar(st.bm.length)} · ملاحظات ${ar(Object.keys(st.notes).length)} · محفوظ ${ar(st.mem.length)} آية`);
  add('التخزين', 'نسخة احتياطية / بيانات تالفة', !keys.some((k) => k.includes('.corrupt.')), `${keys.includes(ENV.storageKey + '.backup') ? 'احتياطية موجودة' : 'لا احتياطية'} · ${keys.some((k) => k.includes('.corrupt.')) ? 'يوجد بيانات تالفة محفوظة جانباً' : 'لا بيانات تالفة'}`);
  add('التخزين', 'مساحة المتصفح', true, est ? `${(est.usage / 1048576).toFixed(1)} م.ب من ${(est.quota / 1048576).toFixed(0)} م.ب` : 'غير معروفة');
  add('التخزين', 'تخزين دائم', pers !== false, pers ? 'ممنوح' : pers === false ? 'غير ممنوح (قد يحذفه المتصفح عند امتلاء المساحة)' : 'غير معروف');
  const audioN = ks.includes(ENV.audioCache) ? (await (await caches.open(ENV.audioCache)).keys()).length : 0;
  add('التخزين', 'تلاوات منزّلة', true, `${ar(audioN)} ملف`);
  // Quran + fonts
  add('المصحف', 'النص محمّل', !!Q && nA === 6236, Q ? `${ar(nA)} آية · ${ar(Q.w.length)} كلمة` : 'لا');
  add('المصحف', 'فحوص السلامة', checks.length > 0 && checks.every((c) => c[2]), checks.map((c) => (c[2] ? '✓ ' : '✗ ') + c[0]).join('، '));
  if (document.fonts) {
    try { await document.fonts.ready; } catch (e) { /* ignore */ }
    for (const [fam, sample, label] of [['Hafs', 'بِسۡمِ', 'خط المصحف (KFGQPC حفص)'], ['Amiri', 'سورة', 'خط العناوين (Amiri)'], ['IBM Plex Sans Arabic', 'الرئيسية', 'خط الواجهة (IBM Plex Sans Arabic)'], ['Inter', '2026', 'خط الأرقام اللاتينية (Inter)']]) {
      let ok = false; try { const f = await document.fonts.load(`16px "${fam}"`, sample); ok = f.length > 0 && f.every((x) => x.status === 'loaded'); } catch (e) { /* ignore */ }
      add('الخطوط', label, ok, ok ? 'محمّل' : 'لم يُحمَّل');
    }
  }
  // audio
  if (au) {
    const NS = ['فارغ', 'خامل', 'يحمّل', 'لا مصدر'], RS = ['لا بيانات', 'بيانات وصفية', 'الإطار الحالي', 'الإطار التالي', 'جاهز'];
    add('مشغّل الصوت', 'الحالة', !au.error, `${au.paused ? 'متوقف' : 'يعمل'} · ${RS[au.readyState]} · ${NS[au.networkState]}${au.error ? ' · خطأ ' + au.error.code : ''}`);
    add('مشغّل الصوت', 'طريقة التشغيل', true, audioMode() === 'stream' ? 'تدفّق متصل (Media Source)' : 'ملف لكل آية');
    add('مشغّل الصوت', 'الملف الحالي', true, srcName() || '—');
    add('مشغّل الصوت', 'القارئ والإعدادات', true, `${st.audio?.rec} · تكرار ${st.audio?.rep} · سرعة ${st.audio?.spd}`);
    add('مشغّل الصوت', 'عناصر التحكم من شاشة القفل', 'mediaSession' in navigator, 'mediaSession' in navigator ? `مدعومة (${navigator.mediaSession.playbackState})` : 'غير مدعومة');
    add('مشغّل الصوت', 'الآية الجارية', true, A.cur >= 0 ? ar(A.cur) : '—');
  }
  // supabase
  let health = 'غير متاح'; const t1 = performance.now();
  try { const r = await fetch(ENV.supabase.url + '/auth/v1/health', { headers: { apikey: ENV.supabase.key }, cache: 'no-store' }); health = r.ok ? `متاح (${Math.round(performance.now() - t1)} م.ث)` : 'HTTP ' + r.status; } catch (e) { /* offline */ }
  { const n = notifyState(); const perm = { granted: 'مسموحة', denied: 'مرفوضة', default: 'لم تُطلب بعد', unsupported: 'غير مدعومة' }[n.permission] || n.permission;
    add('تنبيهات الصلاة', 'دعم المتصفح والإذن', n.supported, n.supported ? 'مدعومة · الإذن: ' + perm : 'غير مدعومة في هذا المتصفح');
    add('تنبيهات الصلاة', 'الاشتراك', true, n.on ? 'مفعّلة · ' + n.endpointHost + (n.synced ? ' · الإعدادات مُرسلة' : ' · بانتظار إرسال الإعدادات') : 'غير مفعّلة'); }
  { const a = adhanState(), need = neededIds(a);
    add('الأذان', 'رفع الأذان داخل التطبيق', true, a.on ? 'مفعّل · ' + (byId(a.main) || {}).name + (a.fajr !== 'same' ? ' · الفجر: ' + (byId(a.fajr) || {}).name : '') : 'غير مفعّل');
    if (a.on) add('الأذان', 'النسخة على الجهاز', a.offline.length === need.length, a.offline.length === need.length ? 'محفوظ ✓' : 'غير محفوظ بعد (' + a.offline.length + '/' + need.length + ')'); }
  add('Supabase', 'المشروع', true, ENV.supabase.url.replace('https://', '').split('.')[0] + (STAGE === 'staging' ? ' (تجريبي)' : ''));
  add('Supabase', 'الاتصال بالخادم', health.startsWith('متاح'), health);
  add('Supabase', 'مكتبة المزامنة', !!sbc, sbc ? 'محمّلة' : 'غير محمّلة');
  add('Supabase', 'تسجيل الدخول', true, sbUser ? 'مسجّل: ' + (sbUser.email || '').replace(/^(.).*(@.*)$/, '$1***$2') : 'غير مسجّل');
  add('Supabase', 'آخر مزامنة', true, st._synced ? new Date(st._synced).toLocaleString('ar-u-nu-arab') : '—');
  add('الجهاز', 'المتصفح', true, navigator.userAgent);
  add('الجهاز', 'مثبّت على الشاشة الرئيسية', true, matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'نعم' : 'لا (يعمل في المتصفح)');
  return R;
}

function fieldHTML() {
  const res = jget(FKEY, {});
  return FIELD.map(([id, title, steps, expect], k) => {
    const r = res[id] || { s: '', n: '' };
    return `<div class="card" style="margin:10px 0;padding:14px" data-f="${id}"><b>${ar(k + 1)}. ${esc(title)}</b>
      <p style="margin:6px 0;font-size:14px"><b>الخطوات:</b> ${esc(steps)}</p><p style="margin:6px 0;font-size:14px"><b>النتيجة المتوقعة:</b> ${esc(expect)}</p>
      <div class="row" style="gap:6px;flex-wrap:wrap">${['ok', 'part', 'fail'].map((s) => `<button class="btn${r.s === s ? ' pri' : ''}" data-s="${s}">${ST_LABEL[s]}</button>`).join('')}</div>
      <textarea data-n rows="2" placeholder="ملاحظة (اختياري): ماذا حدث؟" style="width:100%;margin-top:8px">${esc(r.n)}</textarea></div>`;
  }).join('');
}

function report(R) {
  const res = jget(FKEY, {});
  return ['تقرير تشخيص رَحْل', ...R.map((x) => `${x.ok ? '✓' : '✗'} ${x.group} — ${x.name}: ${x.val}`), '', 'الاختبارات الميدانية:',
    ...FIELD.map(([id, title], k) => `${k + 1}. ${title}: ${ST_LABEL[res[id]?.s || '']}${res[id]?.n ? ' — ' + res[id].n : ''}`), '', 'سجل الصوت (آخر ٤٠):', ...LOG.slice(-40)].join('\n');
}

async function renderDiag() {
  const box = $('#diagBox');
  box.innerHTML = '<p class="tag">جارٍ الفحص…</p>';
  const R = await collect();
  const groups = [...new Set(R.map((x) => x.group))];
  box.innerHTML = groups.map((g) => `<div class="card" style="margin:10px 0;padding:12px 14px"><b>${esc(g)}</b>${R.filter((x) => x.group === g).map((x) =>
    `<div style="display:flex;gap:8px;margin-top:6px;font-size:14px;align-items:baseline"><span style="color:${x.ok ? 'var(--emerald,#0a7)' : '#c0392b'}">${x.ok ? '✓' : '✗'}</span><span style="min-width:40%">${esc(x.name)}</span><span style="opacity:.85;word-break:break-word" dir="auto">${esc(x.val)}</span></div>`).join('')}</div>`).join('')
    + `<div class="row" style="gap:8px;margin:12px 0"><button class="btn pri" id="dgCopy">نسخ التقرير الكامل</button><button class="btn" id="dgRe">إعادة الفحص</button><button class="btn" id="dgLogClr">مسح سجل الصوت</button></div>
    <h2 style="margin-top:22px">الاختبارات الميدانية</h2><p class="tag">نفّذ كل اختبار على جوالك، واختر النتيجة، ثم انسخ التقرير وأرسله.</p>${fieldHTML()}
    <h2 style="margin-top:22px">سجل الصوت</h2><pre dir="ltr" style="white-space:pre-wrap;font-size:12px;max-height:260px;overflow:auto" id="dgLog">${esc(LOG.slice(-40).join('\n') || '—')}</pre>`;
  $('#dgCopy').onclick = () => copy(report(R));
  $('#dgRe').onclick = renderDiag;
  $('#dgLogClr').onclick = () => { LOG.length = 0; jset(LKEY, LOG); $('#dgLog').textContent = '—'; toast('مُسح سجل الصوت'); };
  box.querySelectorAll('[data-f]').forEach((card) => {
    const id = card.dataset.f;
    const upd = (patch) => { const res = jget(FKEY, {}); res[id] = Object.assign({ s: '', n: '' }, res[id], patch); jset(FKEY, res); };
    card.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { upd({ s: b.dataset.s }); card.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('pri', x === b)); }));
    card.querySelector('[data-n]').oninput = (e) => upd({ n: e.target.value.slice(0, 1000) });
  });
}

export { renderDiag, FIELD, logEv };
