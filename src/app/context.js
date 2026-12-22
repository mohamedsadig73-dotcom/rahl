// @ts-nocheck
import { ENV } from './env';
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { ar as arDigits, bs as bsearch, createQuran, mark as ayahMark } from '../core/quran';
import { today as todayStr } from '../core/date';
import { openStore, sanitize as sanitizeState } from '../core/store';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const AD='٠١٢٣٤٥٦٧٨٩', ar=arDigits;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>todayStr();
// ---------- state (core/store: rahl.v1, migrated from noor.v1, with backup and corrupt-data protection) ----------
const LS=(()=>{try{const l=localStorage;return {getItem:k=>l.getItem(k),setItem:(k,v)=>l.setItem(k,v),removeItem:k=>l.removeItem(k),keys:()=>Object.keys(l)}}catch(e){return {getItem:()=>null,setItem:()=>{throw new Error('storage unavailable')}}}})();
// hooks set by later modules (keeps this module free of imports from features)
const hooks={onChange:null};
const STORE=openStore({storage:LS,key:ENV.storageKey,legacyKey:ENV.legacyKey,onSaveError:()=>toast('تعذّر حفظ بياناتك على هذا الجهاز — قد تكون مساحة المتصفح ممتلئة أو التصفح خاصاً'),onChange:()=>{if(hooks.onChange)hooks.onChange()}});
const st=STORE.state;
if(STORE.report.status==='corrupt')console.warn(ENV.storageKey+' was unreadable; kept as',STORE.report.corruptKey);
const sanitize=sanitizeState;
// change stamps: the last add/remove time of each bookmark, favourite, memorized ayah and note (lets sync propagate deletions)
const stamp=(kind,id,on)=>STORE.stamp(kind,id,on);
const flush=()=>STORE.flush();
const save=()=>STORE.save();
addEventListener('pagehide',()=>{if(STORE.pending)flush()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&STORE.pending)flush()});
const toast=(m,ms=1800)=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),ms)};
const copy=async txt=>{try{await navigator.clipboard.writeText(txt);toast('تم النسخ')}catch(e){toast('تعذّر النسخ في هذا المتصفح')}};

let Q, W2A, nA, QX;
function setQuran(data){Q=data;QX=createQuran(data);nA=QX.nA;W2A=QX.w2a}
// ---------- data helpers (core/quran) ----------
const bs=bsearch;
const aEnd=i=>QX.aEnd(i);
const surOf=i=>QX.surOf(i);
const ref=i=>QX.ref(i);
const aText=i=>QX.aText(i);
const pageOfA=i=>QX.pageOfA(i);
const juzOfW=w=>QX.juzOfW(w);
const hizbOfA=i=>QX.hizbOfA(i);
const sName=s=>QX.sName(s);
const refTxt=i=>{const r=ref(i);return 'سورة '+sName(r.s)+' — الآية '+ar(r.n)};
const mark=ayahMark;

export { hooks, $, $$, AD, ar, esc, today, LS, STORE, st, sanitize, stamp, flush, save, toast, copy, Q, W2A, nA, QX, setQuran, bs, aEnd, surOf, ref, aText, pageOfA, juzOfW, hizbOfA, sName, refTxt, mark };
