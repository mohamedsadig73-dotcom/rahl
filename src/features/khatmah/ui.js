// @ts-nocheck
import { ENV } from '../../app/env';
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { gcalUrl as gcalUrlL, icsText, khRead as khReadL, khStat as khStatL } from './';
import { $, Q, W2A, ar, esc, ref, sName, save, st, toast, today } from '../../app/context';
import { go } from '../../app/router';
import { closeSheet, sheet } from '../../ui/components/sheet';
import { renderHome } from '../home/ui';
// ---------- KHATMA ----------
// dayDiff, addDays: core/date

const khStat=()=>khStatL(st.kh,today());
function khRead(p){if(khReadL(st.kh,p,today()))save()}
function renderKh(){const box=$('#khBox'),s=khStat();$('#khBtnT').textContent=s?'إعدادات الختمة':'خطة ختمة';
  if(!s){box.innerHTML='';return}
  if(s.finished){box.innerHTML=`<div class="khw"><b>تمّت الختمة، تقبّل الله منك</b><div class="tag">بدأتها ${esc(st.kh.start)} — يمكنك بدء ختمة جديدة من «إعدادات الختمة».</div></div>`;return}
  const to=Math.min(604,s.next+Math.max(0,s.target-s.todayDone)-1);
  box.innerHTML=`<div class="khw"><div class="row" style="justify-content:space-between"><b>وِرد الختمة اليوم</b><span class="tag">${ar(s.todayDone)} / ${ar(s.target)} صفحة</span></div>
   <div style="margin-top:4px">${s.todayDone>=s.target?'أتممت ورد اليوم، بارك الله فيك.':`من صفحة ${ar(s.next)} إلى ${ar(to)} — ${esc(sName(ref(W2A[Q.p[s.next-1]]).s))}`}</div>
   <div class="bar"><i style="width:${(s.done/s.total*100).toFixed(1)}%"></i></div><div class="tag" style="margin-top:6px">أنجزت ${ar(s.done)} من ${ar(s.total)} صفحة · متبقٍّ ${ar(s.daysLeft)} يوماً</div>
   ${s.todayDone<s.target?`<button class="btn pri" id="khGo" style="margin-top:10px">ابدأ الورد</button>`:''}</div>`;
  const g=$('#khGo');if(g)g.onclick=()=>{st.page=s.next;st.mode='page';st.ayah=W2A[Q.p[s.next-1]];save();go('mushaf')}}
const APP_URL=ENV.appUrl;
const gcalUrl=(title,days,time,details)=>gcalUrlL(title,days,time,details,today(),Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Qatar');
function icsFile(title,days,time,details){const body=icsText(title,days,time,details,today(),new Date());
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar'}));a.download='rahl-reminder.ics';document.body.appendChild(a);a.click();setTimeout(()=>a.remove(),500)}
function khSheet(){const k=st.kh,s=khStat();
  sheet('خطة الختمة',`${s?`<div class="khw" style="margin-top:0"><b>${s.finished?'تمّت الختمة':'ختمة جارية'}</b><div class="tag">من ${esc(k.start)} إلى ${esc(s.endDate)} · ${ar(k.days)} يوماً · أنجزت ${ar(s.done)} / ${ar(s.total)}</div></div>`:'<p style="margin-top:0">اختر مدة الختمة، فيحسب «رَحْل» وردك اليومي بالصفحات من موضعك ويعدّله تلقائياً إن تأخرت أو تقدّمت.</p>'}
   <div class="tag" style="margin:14px 0 8px">مدة الختمة الجديدة</div><div class="pills" id="khD">${[7,10,15,20,30,60].map(d=>`<button data-d="${d}" class="tog ${d===30?'on':''}">${ar(d)} يوماً</button>`).join('')}</div>
   <div class="tag" style="margin:14px 0 8px">البداية</div><div class="seg" id="khF"><button data-f="1" class="on">من الفاتحة</button><button data-f="cur">من صفحتي الحالية (${ar(st.page)})</button></div>
   <div class="tag" style="margin:14px 0 8px">وقت التذكير اليومي</div><input type="time" id="khT" value="${esc((k&&k.time)||'21:00')}">
   <div class="row" style="margin-top:16px"><button class="btn pri" id="khStart">${s?'بدء ختمة جديدة':'ابدأ الختمة'}</button>${s?'<button class="btn" id="khStop">إيقاف الختمة</button>':''}</div>
   ${s?`<h3 style="font-size:16px;margin:20px 0 6px">التذكير اليومي</h3><p class="tag" style="margin:0 0 8px;line-height:1.7">التطبيقات المثبتة من المتصفح لا ترسل تنبيهاً وهي مغلقة، لذلك يُضاف التذكير إلى تقويم جوالك فيصلك في موعده.</p>
   <div class="row"><a class="btn pri" id="khG" href="#" target="_blank" rel="noopener">إضافة إلى تقويم Google</a><button class="btn" id="khI">ملف تقويم (.ics)</button></div>`:''}`,b=>{
    let days=30,from=1;
    b.querySelector('#khD').onclick=e=>{const x=e.target.closest('[data-d]');if(!x)return;days=+x.dataset.d;b.querySelectorAll('#khD button').forEach(y=>y.classList.toggle('on',y===x))};
    b.querySelector('#khF').onclick=e=>{const x=e.target.closest('[data-f]');if(!x)return;from=x.dataset.f==='cur'?st.page:1;b.querySelectorAll('#khF button').forEach(y=>y.classList.toggle('on',y===x))};
    b.querySelector('#khStart').onclick=()=>{st.kh={start:today(),days,from,read:[],log:{},time:b.querySelector('#khT').value||'21:00'};save();toast('بدأت الختمة');khSheet();renderHome()};
    const stop=b.querySelector('#khStop');if(stop)stop.onclick=()=>{st.kh=null;save();closeSheet();renderHome();toast('أُوقفت الختمة')};
    const tIn=b.querySelector('#khT');tIn.onchange=()=>{if(st.kh){st.kh.time=tIn.value;save();upd()}};
    const det=()=>`حان وقت وِرد الختمة في رَحْل.\nافتح التطبيق: ${APP_URL}`;
    const upd=()=>{const g=b.querySelector('#khG');if(g&&st.kh){const sd=khStat();g.href=gcalUrl('وِرد الختمة — رَحْل',Math.max(1,sd.daysLeft),st.kh.time,det())}};upd();
    const ics=b.querySelector('#khI');if(ics)ics.onclick=()=>{const sd=khStat();icsFile('وِرد الختمة — رَحْل',Math.max(1,sd.daysLeft),st.kh.time,det())}})}
$('#khBtn').onclick=khSheet;

export { khStat, khRead, renderKh, APP_URL, gcalUrl, icsFile, khSheet };
