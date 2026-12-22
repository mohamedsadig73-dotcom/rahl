// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { hpPortion as hpPortionL, hpSeq as hpSeqL, pageAyahsOf, srsRate as srsRateL, srsSync as srsSyncL } from './';
import { $, Q, QX, ar, esc, pageOfA, ref, sName, save, st, stamp, toast, today } from '../../app/context';
import { renderHifz } from './ui';
import { A } from '../audio/ui';
import { openAyah } from '../mushaf/ui';
// ---------- HIFZ PLAN (spaced review by page) ----------
let PA=null;
function pageAyahs(p){if(!PA)PA=pageAyahsOf(QX);return PA(p)}
st.srs=st.srs||{};
const hpSeq=()=>hpSeqL(st.hp,QX);
function hpPortion(){const r=hpPortionL(st.hp,new Set(st.mem),QX,pageAyahs,today());if(r.changed)save();return r.portion}
const srsSync=()=>srsSyncL(st.srs,new Set(st.mem),pageAyahs,today());
function srsRate(p,q){if(srsRateL(st.srs[p],q,today()))save()}
function renderPlan(){const box=$('#hPlan');box.classList.add('plan');srsSync();
  const due=Object.keys(st.srs).map(Number).filter(p=>st.srs[p].due<=today()).sort((a,b)=>a-b);
  const total=Object.keys(st.srs).length;
  const review=due.length?due.slice(0,12).map(p=>{const a=pageAyahs(p)[0];return `<div class="rv"><b>صفحة ${ar(p)} · ${esc(sName(ref(a).s))}</b><button class="tog" data-o="${p}">افتح</button><button class="tog" data-r="0" data-p="${p}">صعبة</button><button class="tog" data-r="1" data-p="${p}">جيدة</button><button class="tog" data-r="2" data-p="${p}">سهلة</button></div>`}).join('')+(due.length>12?`<p class="tag">و${ar(due.length-12)} صفحات أخرى</p>`:''):`<p class="empty">لا مراجعة مستحقة اليوم.${total?` في جدول المراجعة ${ar(total)} صفحة.`:' الصفحات التي تُتمّ حفظها تدخل جدول المراجعة تلقائياً.'}</p>`;
  if(!st.hp){box.innerHTML=`<h2 style="font-size:18px">خطة الحفظ</h2><p class="tag" style="margin:6px 0 0;line-height:1.7">ورد حفظ يومي ثابت، ومراجعة متباعدة للصفحات المحفوظة: تعود الصفحة السهلة بعد أيام أطول، والصعبة في اليوم التالي.</p>
    <div class="tag" style="margin:14px 0 8px">الاتجاه</div><div class="seg" id="hpDir"><button data-v="back" class="on">من الناس صعوداً (جزء عمّ أولاً)</button><button data-v="fwd">من الفاتحة نزولاً</button></div>
    <div class="tag" style="margin:14px 0 8px">البداية</div><select id="hpStart" style="width:100%;min-height:44px">${Q.S.map((s,k)=>`<option value="${k}" ${k===113?'selected':''}>${ar(k+1)}. ${esc(s[0])}</option>`).join('')}</select>
    <div class="tag" style="margin:14px 0 8px">مقدار الحفظ اليومي</div><div class="pills" id="hpAmt">${[['3','٣ آيات'],['5','٥ آيات'],['10','١٠ آيات'],['half','نصف صفحة'],['page','صفحة']].map((x,i)=>`<button class="tog ${i===1?'on':''}" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>
    <button class="btn pri" id="hpGo" style="margin-top:16px">ابدأ الخطة</button><h3>مراجعة اليوم</h3>${review}`;
    let dir='back',amt='5';
    box.querySelector('#hpDir').onclick=e=>{const x=e.target.closest('[data-v]');if(!x)return;dir=x.dataset.v;box.querySelectorAll('#hpDir button').forEach(y=>y.classList.toggle('on',y===x));box.querySelector('#hpStart').value=dir==='back'?113:0};
    box.querySelector('#hpAmt').onclick=e=>{const x=e.target.closest('[data-v]');if(!x)return;amt=x.dataset.v;box.querySelectorAll('#hpAmt button').forEach(y=>y.classList.toggle('on',y===x))};
    box.querySelector('#hpGo').onclick=()=>{st.hp={dir,amt,start:Q.S[+box.querySelector('#hpStart').value][4],since:today()};save();renderHifz()};
  }else{const por=hpPortion();let todayHtml;
    if(!por)todayHtml='<p class="empty">أتممت حفظ المقطع المختار في خطتك. ابدأ خطة جديدة من «تعديل الخطة».</p>';
    else{const ra=ref(por.a),rb=ref(por.b),n=por.b-por.a+1;
      todayHtml=`<div class="khw" style="margin-top:8px"><b>${esc(sName(ra.s))}: ${ra.n===rb.n?'الآية '+ar(ra.n):'الآيات '+ar(ra.n)+'–'+ar(rb.n)}</b><div class="tag">${ar(n)} ${n<=10&&n>2?'آيات':'آية'} · صفحة ${ar(pageOfA(por.a))}</div>
       ${por.done?'<div style="margin-top:6px">أتممت ورد اليوم، بارك الله فيك. يظهر الورد التالي غداً.</div>':`<div class="row" style="margin-top:10px"><button class="btn pri" id="hpLearn">احفظه الآن</button><button class="btn" id="hpListen">استمع وكرّر ×٣</button><button class="btn" id="hpDone">أتممت الحفظ</button></div>`}</div>`}
    box.innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="font-size:18px">ورد الحفظ اليوم</h2><button class="tog" id="hpEdit">تعديل الخطة</button></div>${todayHtml}<h3>مراجعة اليوم (${ar(due.length)})</h3>${review}`;
    box.querySelector('#hpEdit').onclick=()=>{st.hp=null;save();renderHifz()};
    const L=box.querySelector('#hpLearn');if(L)L.onclick=()=>{st.hSur=ref(por.a).s;st.hHide=true;save();$('#hPractice').open=true;renderHifz();setTimeout(()=>{const el=$(`#hList .ay[data-a="${por.a}"]`);el&&el.scrollIntoView({block:'center',behavior:'smooth'});for(let i=por.a;i<=por.b;i++){const c=$(`#hList .ay[data-a="${i}"]`);c&&(c.style.borderColor='var(--gold)')}},60)};
    const S=box.querySelector('#hpListen');if(S)S.onclick=()=>{A.repOv=3;A.playFrom(por.a,por.b);toast('تكرار كل آية ٣ مرات لهذا الورد فقط')};
    const D=box.querySelector('#hpDone');if(D)D.onclick=()=>{const m=new Set(st.mem);for(let i=por.a;i<=por.b;i++){m.add(i);stamp('mem',i,1)}st.mem=[...m];st.hp.today.done=true;save();toast('سُجّل الحفظ، وستدخل صفحاته جدول المراجعة');renderHifz()}}
  box.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{srsRate(+x.dataset.p,+x.dataset.r);toast('سُجّلت المراجعة');renderHifz()});
  box.querySelectorAll('[data-o]').forEach(x=>x.onclick=()=>openAyah(pageAyahs(+x.dataset.o)[0]));
}

export { PA, pageAyahs, hpSeq, hpPortion, srsSync, srsRate, renderPlan };
