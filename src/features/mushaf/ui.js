// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $, $$, AD, Q, W2A, aEnd, aText, ar, bs, copy, esc, hizbOfA, juzOfW, mark, nA, pageOfA, ref, refTxt, sName, save, st, stamp, toast, today } from '../../app/context';
import { khRead } from '../khatmah/ui';
import { A } from '../audio/ui';
import { go } from '../../app/router';
import { closeSheet, sheet } from '../../ui/components/sheet';
import { openTafsir } from '../tafsir/ui';
// ---------- MUSHAF ----------
// Surah header — option A "emerald cartouche" (Figma: App Icons — Rahl & Phone Shop › Surah Header).
// The band stretches with the line width; strokes stay hairline and the stars keep their shape.
const octa=(R,k)=>Array.from({length:16},(_,i)=>{const a=Math.PI/8*i-Math.PI/2,r=i%2?R*k:R;return (r*Math.cos(a)).toFixed(2)+','+(r*Math.sin(a)).toFixed(2)}).join(' ');
const band=`<svg class="shb" viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true"><path d="M26 0H374L400 22L374 44H26L0 22Z" fill="var(--shbg)"/><path d="M28.5 3.5H371.5L394 22L371.5 40.5H28.5L6 22Z" fill="none" stroke="var(--gold)" stroke-width="1.3" vector-effect="non-scaling-stroke"/><path d="M30.5 6.5H369.5L389 22L369.5 37.5H30.5L11 22Z" fill="none" stroke="var(--gold)" stroke-width=".7" stroke-opacity=".55" vector-effect="non-scaling-stroke"/></svg>`;
const star=`<i class="sst" aria-hidden="true"><svg viewBox="-12 -12 24 24"><polygon points="${octa(11,.72)}" fill="var(--gold)"/><polygon points="${octa(5,.6)}" fill="var(--shbg)"/></svg></i>`;
const shead=s=>{const m=Q.S[s],n=m[3];return `<div class="sh">${band}${star}<small>${m[2]?'مدنية':'مكية'}</small><b>سُورَةُ ${esc(sName(s))}</b><small>${ar(n)} ${n<=10?'آيات':'آية'}</small>${star}</div>`};
const basm=()=>`<div class="ln bas">${Q.w.slice(0,4).map(esc).map(w=>`<span>${w}</span>`).join('')}</div>`;
let readT;
function wordHTML(w){const ai=W2A[w];let h=`<span class="w" data-a="${ai}">${esc(Q.w[w])}</span>`;if(w===aEnd(ai)-1)h+=`<span class="am w" data-a="${ai}">${mark(ref(ai).n)}</span>`;return h}
function renderPage(){
  const p=st.page, s0=Q.p[p-1], e0=p<604?Q.p[p]:Q.w.length;
  const li=bs(Q.l,s0); let html='';
  for(let k=li;k<Q.l.length&&Q.l[k]<e0;k++){
    const a=Q.l[k], b=k+1<Q.l.length?Q.l[k+1]:Q.w.length;
    const si=Q.s.indexOf(a);
    if(si>=0){html+=shead(si);if(si!==0&&si!==8)html+=basm()}
    const words=[];for(let w=a;w<b;w++)words.push(wordHTML(w));
    html+=`<div class="ln${p<=2?' c':''}">${words.join('')}</div>`;
  }
  const fw=Q.w[s0]?s0:0, ai=W2A[fw], r=ref(ai);
  $('#stage').innerHTML=`<div class="pg" id="pg"><div class="phead"><span>${esc(sName(r.s))}</span><span>الجزء ${ar(juzOfW(s0))} · الحزب ${ar(hizbOfA(ai))}</span></div><div class="lines" id="lines">${html}</div><div class="pfoot">${ar(p)}</div></div>`;
  fit(); deco();
  $('#mSurah').textContent=sName(r.s);$('#mMeta').textContent='صفحة '+ar(p)+' · الجزء '+ar(juzOfW(s0));
  $('#pRange').value=p; $('#pnav').style.display='';
  $('#mBm').classList.toggle('on',st.bm.some(b=>pageOfA(b)===p));
  if(st.ayah<ai||pageOfA(st.ayah)!==p){st.ayah=ai}
  const rs=ref(st.ayah).s+1; st.recent=[rs-1,...st.recent.filter(x=>x!==rs-1)].slice(0,6);
  save(); clearTimeout(readT); readT=setTimeout(()=>{const t=today();st.log[t]=st.log[t]||[];if(!st.log[t].includes(p)){st.log[t].push(p);save()}khRead(p)},4000);
}
function fit(){const L=$('#lines');if(!L)return;const box=L.clientWidth;L.style.setProperty('--qs','5.6cqw');
  const lns=[...L.querySelectorAll('.ln:not(.bas)')];lns.forEach(l=>l.classList.remove('short'));
  const nat=lns.map(ln=>{let s=0;for(const k of ln.children)s+=k.getBoundingClientRect().width;return s});
  const max=Math.max(1,...nat), first=L.querySelector('.ln');if(!first)return;
  const cur=parseFloat(getComputedStyle(first).fontSize), pageOne=st.page<=2;
  const ratio=Math.min(pageOne?1.6:1.25,(box*(pageOne?0.8:0.97))/max);
  L.style.setProperty('--qs',(cur*ratio).toFixed(2)+'px');
  if(!pageOne)lns.forEach((l,k)=>{if(nat[k]*ratio<box*0.7)l.classList.add('short')})}
function deco(){const set=(arr,c)=>arr.forEach(i=>$$(`#stage .w[data-a="${i}"]`).forEach(e=>e.classList.add(c)));set(st.bm,'bm');set(st.fav,'fav');if(typeof A!=='undefined'&&A.cur>=0&&!A.inBas)set([A.cur],'play')}
function renderFlow(){
  const s=ref(st.ayah).s, a0=Q.S[s][4], n=Q.S[s][3];let html=shead(s)+(s!==0&&s!==8?basm():'');let lastP=0;
  for(let i=a0;i<a0+n;i++){const p=pageOfA(i);if(p!==lastP&&i!==a0)html+=`<span class="pb">${ar(p)}</span>`;lastP=p;
    html+=`<span class="w" data-a="${i}">${esc(aText(i))}</span> <span class="am w" data-a="${i}">${mark(i-a0+1)}</span> `}
  $('#stage').innerHTML=`<div class="flow" style="--fs:${st.fs}px">${html}</div>`;deco();
  $('#mSurah').textContent=sName(s);$('#mMeta').textContent=(Q.S[s][2]?'مدنية':'مكية')+' · '+ar(n)+(n<=10?' آيات':' آية');$('#pnav').style.display='none';
  const el=$(`#stage .w[data-a="${st.ayah}"]`);if(el&&st.ayah!==a0)setTimeout(()=>el.scrollIntoView({block:'center'}),30);
}
function renderMushaf(){document.body.classList.remove('night','sepia');if(st.rtheme)document.body.classList.add(st.rtheme);
  $('#mMode').classList.toggle('on',st.mode==='flow');st.mode==='flow'?renderFlow():renderPage()}
const setPage=p=>{st.page=Math.min(604,Math.max(1,p));renderPage()};
function openAyah(i){st.ayah=i;st.page=pageOfA(i);go('mushaf');setTimeout(()=>{$$(`#stage .w[data-a="${i}"]`).forEach(e=>e.classList.add('sel'));const el=$(`#stage .w[data-a="${i}"]`);el&&el.scrollIntoView({block:'center'});setTimeout(()=>$$('.w.sel').forEach(e=>e.classList.remove('sel')),2200)},60)}
function openSurah(s){openAyah(Q.S[s][4]);closeSheet()}
$('#pNext').onclick=()=>setPage(st.page+1);$('#pPrev').onclick=()=>setPage(st.page-1);
$('#pRange').oninput=e=>setPage(+e.target.value);
$('#mMode').onclick=()=>{st.mode=st.mode==='flow'?'page':'flow';if(st.mode==='page')st.page=pageOfA(st.ayah);save();renderMushaf()};
$('#mBm').onclick=()=>{const first=W2A[Q.p[st.page-1]];const has=st.bm.findIndex(b=>pageOfA(b)===st.page);if(has>=0){stamp('bm',st.bm[has],0);st.bm.splice(has,1);toast('أُزيلت الإشارة')}else{st.bm.push(first);stamp('bm',first,1);toast('أُضيفت إشارة مرجعية للصفحة '+ar(st.page))}save();renderMushaf()};
document.addEventListener('keydown',e=>{if(!$('#v-mushaf').classList.contains('on')||st.mode!=='page'||$('#sheet').classList.contains('on')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;if(e.key==='ArrowLeft')setPage(st.page+1);if(e.key==='ArrowRight')setPage(st.page-1)});
let tx=null,ty=0;$('#stage').addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
$('#stage').addEventListener('touchend',e=>{if(tx===null||st.mode!=='page')return;const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;tx=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)setPage(st.page+(dx>0?1:-1))});
const ro=new ResizeObserver(()=>{if($('#v-mushaf').classList.contains('on')&&st.mode==='page')fit()});ro.observe($('#stage'));

// ayah action sheet
$('#stage').addEventListener('click',e=>{const w=e.target.closest('.w');if(!w)return;ayahSheet(+w.dataset.a)});
const ICO={bm:'<path d="M6 3h12v18l-6-4-6 4Z"/>',fav:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',note:'<path d="M5 4h14v12l-4 4H5Z"/><path d="M15 20v-4h4"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',taf:'<path d="M5 4h10l4 4v12H5Z"/><path d="M8 12h8M8 16h6"/>',play:'<path d="M8 5v14l11-7Z"/>',hifz:'<path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7Z"/>',share:'<path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/>'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24">${ICO[k]}</svg>`;
function ayahSheet(i){
  $$('.w.sel').forEach(e=>e.classList.remove('sel'));$$(`#stage .w[data-a="${i}"]`).forEach(e=>e.classList.add('sel'));
  st.ayah=i;save();const r=ref(i);
  const on=(a)=>a.includes(i)?' on':'', mem=st.mem.includes(i);
  sheet(refTxt(i),`<div class="prev">${esc(aText(i))} <span class="am">${mark(r.n)}</span></div>
  <div class="tag" style="margin-top:8px">صفحة ${ar(pageOfA(i))} · الجزء ${ar(juzOfW(Q.a[i]))} · الحزب ${ar(hizbOfA(i))}${Q.sj.some(x=>x>=Q.a[i]&&x<aEnd(i))?' · <b style="color:var(--goldk)">موضع سجدة ۩</b>':''}</div>
  <div class="acts">
   <button data-x="bm" class="${on(st.bm)}">${ic('bm')}إشارة</button>
   <button data-x="fav" class="${on(st.fav)}">${ic('fav')}مفضلة</button>
   <button data-x="note" class="${st.notes[i]?'on':''}">${ic('note')}ملاحظة</button>
   <button data-x="copy">${ic('copy')}نسخ</button>
   <button data-x="mem" class="${mem?'on':''}">${ic('hifz')}${mem?'محفوظة':'حفظتها'}</button>
   <button data-x="taf">${ic('taf')}التفسير</button>
   <button data-x="play">${ic('play')}استماع</button>
   <button data-x="sur">${ic('share')}بداية السورة</button>
  </div><div id="noteBox" ${st.notes[i]?'':'hidden'} style="margin-top:12px"><textarea id="noteTxt" placeholder="اكتب تدبّرك أو ملاحظتك على هذه الآية">${esc(st.notes[i]||'')}</textarea><button class="btn pri" id="noteSave" style="margin-top:8px">حفظ الملاحظة</button></div>`,b=>{
    b.querySelector('.acts').onclick=e=>{const x=e.target.closest('[data-x]')?.dataset.x;if(!x)return;
      const tg=(kind,msgOn,msgOff)=>{const arr=st[kind],k=arr.indexOf(i);k>=0?arr.splice(k,1):arr.push(i);stamp(kind,i,k<0);toast(k>=0?msgOff:msgOn);save();ayahSheet(i);if(st.mode==='page')renderPage();else renderFlow();$$(`#stage .w[data-a="${i}"]`).forEach(e=>e.classList.add('sel'))};
      if(x==='bm')tg('bm','أُضيفت إشارة مرجعية','أُزيلت الإشارة');
      if(x==='fav')tg('fav','أُضيفت إلى المفضلة','أُزيلت من المفضلة');
      if(x==='mem')tg('mem','سُجّلت محفوظة','أُلغي التسجيل');
      if(x==='note'){b.querySelector('#noteBox').hidden=false;b.querySelector('#noteTxt').focus()}
      if(x==='copy')copy(aText(i)+' ['+refTxt(i)+']');
      if(x==='taf')openTafsir(i);
      if(x==='play'){closeSheet();A.playFrom(i)}
      if(x==='sur'){closeSheet();openAyah(Q.S[r.s][4])}};
    b.querySelector('#noteSave').onclick=()=>{const v=b.querySelector('#noteTxt').value.trim();if(v)st.notes[i]=v.slice(0,5000);else delete st.notes[i];stamp('notes',i,!!v);save();toast(v?'حُفظت الملاحظة':'حُذفت الملاحظة')}
  })}

// index + search
let idxTab='s', IM=null, FOLD=null;
const fold=t=>t.normalize('NFC').replace(/[ً-ٰٟۖ-ࣰۭ-ࣳـ]/g,'').replace(/[أإآٱٲٳ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/\s+/g,' ').trim();
function indexSheet(){sheet('الفهرس',`<input id="ixQ" type="search" placeholder="ابحث: اسم سورة، رقم صفحة، 2:255، أو كلمة من آية" style="width:100%;margin-bottom:10px" autocomplete="off">
  <div class="tabs"><button data-t="s">السور</button><button data-t="j">الأجزاء</button><button data-t="h">الأحزاب</button></div><div id="ixL"></div>`,b=>{
  const L=b.querySelector('#ixL');
  const list=()=>{b.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x.dataset.t===idxTab));
    if(idxTab==='s')L.innerHTML=Q.S.map((s,k)=>`<button class="ix" data-a="${s[4]}"><span class="n">${k+1}</span><span><b>${esc(s[0])}</b><small>${s[2]?'مدنية':'مكية'} · ${ar(s[3])} آية</small></span><em>ص ${ar(pageOfA(s[4]))}</em></button>`).join('');
    if(idxTab==='j')L.innerHTML=Q.j.map((w,k)=>{const a=W2A[w],r=ref(a);return `<button class="ix" data-a="${a}"><span class="n">${k+1}</span><span><b>الجزء ${ar(k+1)}</b><small>يبدأ من ${esc(sName(r.s))} ${ar(r.n)}</small></span><em>ص ${ar(pageOfA(a))}</em></button>`}).join('');
    if(idxTab==='h')L.innerHTML=Q.h.map((a,k)=>{const r=ref(a);return `<button class="ix" data-a="${a}"><span class="n">${k+1}</span><span><b>الحزب ${ar(k+1)}</b><small>${esc(sName(r.s))} ${ar(r.n)} · الجزء ${ar(Math.floor(k/2)+1)}</small></span><em>ص ${ar(pageOfA(a))}</em></button>`}).join('')};
  list();
  b.querySelector('.tabs').onclick=e=>{const t=e.target.closest('[data-t]');if(t){idxTab=t.dataset.t;b.querySelector('#ixQ').value='';list()}};
  L.onclick=e=>{const x=e.target.closest('[data-a]');if(x){closeSheet();openAyah(+x.dataset.a)}};
  let qt;b.querySelector('#ixQ').oninput=e=>{clearTimeout(qt);qt=setTimeout(()=>search(e.target.value,L,list),180)};
})}
async function search(q,L,list){q=q.trim().replace(/[٠-٩]/g,d=>AD.indexOf(d));if(!q){list();return}
  let m=q.match(/^(\d{1,3})\s*[:：.\/]\s*(\d{1,3})$/);if(m){const s=+m[1]-1,a=+m[2];if(Q.S[s]&&a>=1&&a<=Q.S[s][3]){const i=Q.S[s][4]+a-1;L.innerHTML=res([i]);return}}
  m=q.match(/^(?:ص|صفحة)?\s*(\d{1,3})$/);const out=[];
  if(m){const n=+m[1];if(n>=1&&n<=114)out.push(`<button class="ix" data-a="${Q.S[n-1][4]}"><span class="n">${n}</span><span><b>${esc(sName(n-1))}</b><small>سورة رقم ${ar(n)}</small></span></button>`);if(n>=1&&n<=604){const a=W2A[Q.p[n-1]];out.push(`<button class="ix" data-a="${a}"><span class="n">ص</span><span><b>الصفحة ${ar(n)}</b><small>${esc(sName(ref(a).s))}</small></span></button>`)}L.innerHTML=out.join('')||'<p class="empty">لا نتائج.</p>';return}
  const fq=fold(q);
  Q.S.forEach((s,k)=>{if(fold(s[0]).includes(fq))out.push(`<button class="ix" data-a="${s[4]}"><span class="n">${k+1}</span><span><b>${esc(s[0])}</b><small>سورة</small></span></button>`)});
  if(fq.length>=2){if(!FOLD){L.innerHTML='<p class="empty">جارٍ تجهيز فهرس البحث…</p>';try{IM=await (await fetch('imla.json')).json()}catch(e){IM=null}
      FOLD=[];for(let i=0;i<nA;i++){const ws=[];for(let w=Q.a[i];w<aEnd(i);w++)ws.push(IM&&IM[w]?IM[w]:Q.w[w]);FOLD.push(' '+fold(ws.join(' '))+' ')}}
    const hits=[];for(let i=0;i<nA&&hits.length<60;i++)if(FOLD[i].includes(fq))hits.push(i);
    let count=0;for(let i=0;i<nA;i++)if(FOLD[i].includes(fq))count++;
    if(hits.length)out.push(`<p class="tag" style="margin:10px 0 0">${ar(count)} آية تحتوي «${esc(q)}»${count>60?' — تُعرض أول ٦٠':''}</p>`+res(hits))}
  L.innerHTML=out.join('')||'<p class="empty">لا نتائج.</p>'}
const res=arr=>arr.map(i=>`<button class="li" data-a="${i}"><span class="q">${esc(aText(i))}</span><small>${esc(sName(ref(i).s))} ${ar(ref(i).n)}</small></button>`).join('');
$('#mIndex').onclick=indexSheet;
$('#mSet').onclick=()=>sheet('إعدادات القراءة',`<div class="tag" style="margin-bottom:8px">لون الصفحة</div><div class="seg" id="rt"><button data-r="">عاجي</button><button data-r="sepia">ورقي</button><button data-r="night">ليلي</button></div>
 <div class="tag" style="margin:18px 0 8px">حجم الخط في وضع السورة</div><div class="row"><button class="step" id="fsM">−</button><b id="fsV" style="min-width:60px;text-align:center"></b><button class="step" id="fsP">+</button></div>
 <p class="tag" style="margin-top:14px">في وضع الصفحة يتكيّف الخط تلقائياً ليطابق سطور المصحف الخمسة عشر.</p>`,b=>{
  const upd=()=>{b.querySelectorAll('#rt button').forEach(x=>x.classList.toggle('on',x.dataset.r===st.rtheme));b.querySelector('#fsV').textContent=ar(st.fs)};upd();
  b.querySelector('#rt').onclick=e=>{const x=e.target.closest('[data-r]');if(x){st.rtheme=x.dataset.r;save();upd();renderMushaf()}};
  b.querySelector('#fsM').onclick=()=>{st.fs=Math.max(18,st.fs-2);save();upd();if(st.mode==='flow')renderFlow()};
  b.querySelector('#fsP').onclick=()=>{st.fs=Math.min(48,st.fs+2);save();upd();if(st.mode==='flow')renderFlow()}});
$('#shB').addEventListener('click',e=>{const x=e.target.closest('.li[data-a]');if(x&&!e.target.closest('#ixL')){closeSheet();openAyah(+x.dataset.a)}});

export { band, star, shead, basm, readT, wordHTML, renderPage, fit, deco, renderFlow, renderMushaf, setPage, openAyah, openSurah, tx, ty, ro, ICO, ic, ayahSheet, idxTab, IM, FOLD, fold, indexSheet, search, res };
