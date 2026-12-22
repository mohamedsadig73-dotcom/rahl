// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { SUPABASE, mergeState as mergeStates, supabaseRemote, syncOnce } from '../../core/sync';
import { $, esc, hooks, flush, sanitize, st, toast } from '../../app/context';
import { route } from '../../app/router';
import { APP_URL } from '../khatmah/ui';
import { deleteAccount, eraseDevice } from './erase.js';
// ---------- SYNC (Supabase: email magic link, one row per user, field-wise merge) ----------
const SB=SUPABASE; // public anon key: access is enforced by RLS
let sbc=null,sbUser=null,syncT=null,syncing=false;
const mergeState=mergeStates;
function loadSB(){return new Promise((res,rej)=>{if(window.supabase)return res();const s=document.createElement('script');s.src='lib/supabase.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
async function syncInit(){if(!SB.url||!SB.key)return;try{await loadSB();sbc=window.supabase.createClient(SB.url,SB.key,{auth:{persistSession:true,detectSessionInUrl:true}});
  const {data}=await sbc.auth.getSession();sbUser=data.session?.user||null;sbc.auth.onAuthStateChange((_e,s)=>{const was=sbUser;sbUser=s?.user||null;if(sbUser&&!was)syncNow();renderSync()});if(sbUser)syncNow();renderSync()}catch(e){console.warn('sync init',e)}}
async function syncNow(manual){if(!sbc||!sbUser||syncing)return;syncing=true;renderSync();
  try{ // read → merge → compare-and-swap write, retried if another device wrote in between (core/sync)
    const merged=await syncOnce(st,supabaseRemote(sbc,sbUser.id),sanitize);
    Object.assign(st,merged);st._t=Date.now();
    st._synced=Date.now();flush();if(manual)toast('تمت المزامنة');route()}catch(e){console.warn(e);if(manual)toast('تعذّرت المزامنة — تحقق من الاتصال')}
  syncing=false;renderSync()}
addEventListener('online',()=>{if(sbUser)syncNow()});
function syncStop(){clearTimeout(syncT);syncT=null;hooks.onChange=null}
function syncSoon(){if(!sbUser)return;clearTimeout(syncT);syncT=setTimeout(()=>syncNow(),8000)}
hooks.onChange=syncSoon;
function renderSync(){const t=$('#aTag');if(t)t.textContent=!SB.url?'بياناتك محفوظة على هذا الجهاز.':sbUser?'بياناتك محفوظة على هذا الجهاز، وتُزامَن تلقائياً مع حسابك وأجهزتك الأخرى.':'بياناتك محفوظة على هذا الجهاز. سجّل الدخول في «المزامنة بين الأجهزة» لتنتقل معك إلى أجهزتك الأخرى.';
  const b=$('#syncBox');if(!b)return;
  if(!SB.url){b.innerHTML='<p class="tag" style="margin:0;line-height:1.8">تتيح المزامنة حفظ إشاراتك وملاحظاتك وتقدّمك في حساب، فتنتقل معك بين الجوال والحاسوب. <b>جاهزة برمجياً، وتُفعَّل بعد ربط قاعدة البيانات.</b> حتى ذلك الحين استخدم «نسخة احتياطية» أدناه.</p>';return}
  if(!sbUser){b.innerHTML=`<p class="tag" style="margin:0 0 10px;line-height:1.7">أدخل بريدك، يصلك رابط دخول دون كلمة مرور. بعد الدخول تُدمج بيانات هذا الجهاز مع حسابك دون حذف شيء.</p>
    <div class="row"><input type="email" id="sbMail" placeholder="بريدك الإلكتروني" style="flex:1;min-width:200px" autocomplete="email" dir="ltr"><button class="btn pri" id="sbGo">أرسل رابط الدخول</button></div>`;
    b.querySelector('#sbGo').onclick=async()=>{const m=b.querySelector('#sbMail').value.trim();if(!/^\S+@\S+\.\S+$/.test(m)){toast('بريد غير صحيح');return}
      const {error}=await sbc.auth.signInWithOtp({email:m,options:{emailRedirectTo:APP_URL}});toast(error?'تعذّر الإرسال: '+error.message:'أُرسل الرابط — افتح بريدك على هذا الجهاز')};return}
  const last=st._synced?new Intl.DateTimeFormat('ar-u-nu-arab',{hour:'numeric',minute:'2-digit',day:'numeric',month:'short'}).format(st._synced):'—';
  b.innerHTML=`<div class="row" style="justify-content:space-between"><span><b dir="ltr">${esc(sbUser.email||'')}</b><br><span class="tag">آخر مزامنة: ${last}${syncing?' · جارٍ…':''}</span></span><span class="row"><button class="btn" id="sbNow">مزامنة الآن</button><button class="btn" id="sbOut">خروج</button></span></div>
    <div class="row" style="margin-top:10px"><button class="btn" id="delAsk" aria-expanded="false" aria-controls="delBox">حذف الحساب</button></div>
    <div id="delBox" class="dangerbox" hidden>
      <p style="margin:0 0 10px;line-height:1.8">يُحذف حسابك <b dir="ltr">${esc(sbUser.email||'')}</b> ونسخة بياناتك المحفوظة فيه على الخادم نهائياً، ولا يمكن التراجع، ولا تعود بياناتك إلى أجهزتك الأخرى. ما على أجهزتك يبقى عليها حتى تمسحه منها.</p>
      <label class="nsw" style="margin-bottom:10px"><input type="checkbox" id="delLocal"><span>امسح بياناتي من هذا الجهاز أيضاً</span></label>
      <div class="row"><button class="btn danger" id="delDo">نعم، احذف حسابي نهائياً</button><button class="btn" id="delNo">إلغاء</button></div>
    </div>`;
  b.querySelector('#sbNow').onclick=()=>syncNow(true);b.querySelector('#sbOut').onclick=async()=>{await sbc.auth.signOut();sbUser=null;renderSync();toast('سُجّل الخروج — بياناتك باقية على هذا الجهاز')};
  const box=b.querySelector('#delBox'),ask=b.querySelector('#delAsk');
  ask.onclick=()=>{box.hidden=!box.hidden;ask.setAttribute('aria-expanded',String(!box.hidden));if(!box.hidden)b.querySelector('#delDo').focus()};
  b.querySelector('#delNo').onclick=()=>{box.hidden=true;ask.setAttribute('aria-expanded','false');ask.focus()};
  b.querySelector('#delDo').onclick=async()=>{const btn=b.querySelector('#delDo'),local=b.querySelector('#delLocal').checked;btn.disabled=true;btn.textContent='جارٍ الحذف…';syncStop();
    try{await deleteAccount(sbc)}catch(e){console.warn('delete account',e);btn.disabled=false;btn.textContent='نعم، احذف حسابي نهائياً';hooks.onChange=syncSoon;
      toast('تعذّر حذف الحساب — لم يُحذف شيء. تحقّق من الاتصال وحاول مجدداً',5000);return}
    sbUser=null;delete st._synced;
    if(local){await eraseDevice();try{sessionStorage.setItem('rahl.erased','account')}catch(e){/* ignore */}history.replaceState(null,'','#account');location.reload();return}
    flush();hooks.onChange=syncSoon;renderSync();toast('حُذف حسابك وبياناته من الخادم. بياناتك باقية على هذا الجهاز',5000)}}

export { SB, sbc, sbUser, syncT, syncing, mergeState, loadSB, syncInit, syncNow, syncSoon, syncStop, renderSync };
