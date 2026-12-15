// @ts-nocheck
// Legacy application code, moved verbatim from index.html (stage S1).
// Pieces move out into core/* and features/* in later stages.
{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const AD='٠١٢٣٤٥٦٧٨٩', ar=n=>String(n).replace(/\d/g,d=>AD[d]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='noor.v1';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
let st={page:1,ayah:0,mode:'page',bm:[],fav:[],notes:{},mem:[],log:{},goal:5,recent:[],theme:'auto',rtheme:'',fs:27,hHide:true,hSur:1};
const SCHEMA_V=2;
const isInt=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
function sanitize(o){const out={};if(!o||typeof o!=='object')return out;
  const ints=(a,lo,hi)=>Array.isArray(a)?[...new Set(a.filter(x=>isInt(x,lo,hi)))]:[];
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:null;
  if(isInt(o.page,1,604))out.page=o.page;if(isInt(o.ayah,0,6235))out.ayah=o.ayah;
  if(o.mode==='page'||o.mode==='flow')out.mode=o.mode;
  for(const k of ['bm','fav','mem'])if(k in o)out[k]=ints(o[k],0,6235);
  if('recent' in o)out.recent=ints(o.recent,0,113).slice(0,6);
  if(obj(o.notes)){out.notes={};for(const [k,v] of Object.entries(o.notes))if(isInt(+k,0,6235)&&typeof v==='string')out.notes[+k]=v.slice(0,5000)}
  if(obj(o.log)){out.log={};for(const [d,v] of Object.entries(o.log))if(/^\d{4}-\d{2}-\d{2}$/.test(d))out.log[d]=ints(v,1,604)}
  if(isInt(o.goal,1,60))out.goal=o.goal;if(isInt(o.fs,14,60))out.fs=o.fs;if(isInt(o.tfs,12,40))out.tfs=o.tfs;if(isInt(o.hSur,0,113))out.hSur=o.hSur;
  if(['auto','light','dark'].includes(o.theme))out.theme=o.theme;if(['','sepia','night'].includes(o.rtheme))out.rtheme=o.rtheme;
  if(typeof o.hHide==='boolean')out.hHide=o.hHide;
  for(const k of ['audio','pr','srs','ct'])if(obj(o[k]))out[k]=o[k];
  for(const k of ['kh','hp'])if(k in o)out[k]=obj(o[k]);
  if(Number.isFinite(o._t))out._t=o._t;if(Number.isFinite(o._synced))out._synced=o._synced;
  return out}
try{Object.assign(st,sanitize(JSON.parse(localStorage.getItem(KEY)||'{}')))}catch(e){}
st.v=SCHEMA_V;delete st.qib;st.ct=st.ct||{};
// change stamps: the last add/remove time of each bookmark, favourite, memorized ayah and note (lets sync propagate deletions)
const stamp=(kind,id,on)=>{st.ct[kind+':'+id]=[Date.now(),on?1:0]};
let saveT,saveWarned=false;
function flush(){clearTimeout(saveT);saveT=null;try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){if(!saveWarned){saveWarned=true;toast('تعذّر حفظ بياناتك على هذا الجهاز — قد تكون مساحة المتصفح ممتلئة أو التصفح خاصاً')}}}
const save=()=>{st._t=Date.now();clearTimeout(saveT);saveT=setTimeout(flush,250);if(typeof syncSoon==='function')syncSoon()};
addEventListener('pagehide',()=>{if(saveT)flush()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveT)flush()});
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),1800)};
const copy=async txt=>{try{await navigator.clipboard.writeText(txt);toast('تم النسخ')}catch(e){toast('تعذّر النسخ في هذا المتصفح')}};

let Q, W2A, nA;
// ---------- data helpers ----------
const bs=(arr,x)=>{let lo=0,hi=arr.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(arr[m]<=x)lo=m;else hi=m-1}return lo};
const aEnd=i=>i+1<nA?Q.a[i+1]:Q.w.length;
const surOf=i=>{let lo=0,hi=113;while(lo<hi){const m=(lo+hi+1)>>1;if(Q.S[m][4]<=i)lo=m;else hi=m-1}return lo};
const ref=i=>{const s=surOf(i);return{s,n:i-Q.S[s][4]+1}};
const aText=i=>Q.w.slice(Q.a[i],aEnd(i)).join(' ');
const pageOfA=i=>bs(Q.p,Q.a[i])+1;
const juzOfW=w=>bs(Q.j,w)+1;
const hizbOfA=i=>bs(Q.h,i)+1;
const sName=s=>Q.S[s][0];
const refTxt=i=>{const r=ref(i);return 'سورة '+sName(r.s)+' — الآية '+ar(r.n)};
const mark=n=>'۝'+ar(n);

// ---------- routing ----------
const views=['home','mushaf','listen','hifz','account','prayer'];
function route(){let v=location.hash.slice(1);if(!views.includes(v))v='home';
  $$('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  $$('nav.tab a').forEach(a=>a.classList.toggle('on',a.dataset.v===(v==='prayer'?'home':v)));
  if(v==='home')renderHome(); if(v==='mushaf')renderMushaf(); if(v==='hifz')renderHifz(); if(v==='account')renderAccount(); if(v==='listen')renderListen(); if(v==='prayer')renderPrayer();
  if(A.cur>=0)A.ui();
  window.scrollTo(0,0)}
const go=v=>{if(location.hash==='#'+v)route();else location.hash=v};

// ---------- sheet ----------
function sheet(title,html,after){$('#sheet').classList.remove('big');$('#shT').textContent=title;$('#shB').innerHTML=html;$('#sheet').classList.add('on');$('#scrim').classList.add('on');$('#shB').scrollTop=0;after&&after($('#shB'))}
function closeSheet(){$('#sheet').classList.remove('on');$('#scrim').classList.remove('on');$$('.w.sel').forEach(e=>e.classList.remove('sel'))}
$('#shX').onclick=closeSheet;$('#scrim').onclick=closeSheet;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
const soon=name=>sheet(name,`<p style="margin:0 0 14px">هذه الميزة ضمن المراحل القادمة من بناء «رَحْل»، وستعتمد على مصادر موثّقة ومنسوبة لأصحابها.</p><div class="soon" style="display:inline-block">قيد التطوير</div>`);

// ---------- HOME ----------
const DAILY=[[1,2],[2,152],[2,186],[2,286],[3,139],[3,190],[13,28],[14,7],[20,114],[29,69],[39,53],[40,60],[65,3],[94,6],[93,5],[2,255],[17,82],[3,8],[49,13],[55,13],[18,10],[25,74],[59,22],[16,97],[33,41],[73,20],[2,201],[57,4],[67,2],[112,1]];
function dailyIdx(){const d=new Date(),n=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);const [s,a]=DAILY[n%DAILY.length];return Q.S[s-1][4]+a-1}
function streak(){let n=0;const d=new Date();for(;;){const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');if((st.log[k]||[]).length){n++;d.setDate(d.getDate()-1)}else{if(n===0&&k===today()){d.setDate(d.getDate()-1);continue}break}}return n}
const pagesWord=n=>n===1?'صفحة':n===2?'صفحتان':n<=10?ar(n)+' صفحات':ar(n)+' صفحة';
function renderHome(){
  const h=new Date().getHours();
  $('#hello').textContent=h<12?'صباح الخير، مرحباً بك':h<17?'السلام عليكم ورحمة الله':'مساء الخير، مرحباً بك';
  let hij='';try{hij=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab',{day:'numeric',month:'long',year:'numeric'}).format(new Date())}catch(e){}
  const greg=new Intl.DateTimeFormat('ar-u-nu-arab',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
  $('#dates').innerHTML=(hij?'<b>'+esc(hij)+'</b> · ':'')+esc(greg);
  const i=st.ayah, r=ref(i);
  $('#contName').textContent='سورة '+sName(r.s);
  $('#contMeta').textContent='الآية '+ar(r.n)+' · صفحة '+ar(st.page)+' · الجزء '+ar(juzOfW(Q.p[st.page-1]));
  $('#contBar').style.width=(st.page/604*100).toFixed(1)+'%';
  const di=dailyIdx();$('#dailyText').innerHTML=esc(aText(di))+' <span class="am">'+mark(ref(di).n)+'</span>';$('#dailyRef').textContent=refTxt(di);
  $('#dailyDate').textContent=new Intl.DateTimeFormat('ar-u-nu-arab',{day:'numeric',month:'short'}).format(new Date());
  const ks=khStat(), done=ks&&!ks.finished?ks.todayDone:(st.log[today()]||[]).length, g=ks&&!ks.finished?ks.target:st.goal;
  $('#goalNum').textContent=ar(done);$('#goalOf').textContent='من '+pagesWord(g);$('#goalVal').textContent=pagesWord(g);
  $('#ringArc').style.strokeDashoffset=326.7*(1-Math.min(1,done/g));
  const sk=streak();$('#streak').textContent=sk?ar(sk)+' أيام متتالية':'ابدأ سلسلتك اليوم';
  renderPrayCard();renderKh();
  $('#recent').innerHTML=st.recent.length?st.recent.map(s=>`<button class="chip" data-s="${s}">${esc(sName(s))}</button>`).join(''):'<div class="empty">لم تقرأ بعد — ابدأ من «اقرأ».</div>';
}
$('#contBtn').onclick=()=>go('mushaf');
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$('#tafsirQk').onclick=()=>openTafsir(st.ayah);
$('#dailyOpen').onclick=()=>openAyah(dailyIdx());
$('#dailyCopy').onclick=()=>{const i=dailyIdx();copy(aText(i)+' ['+refTxt(i)+']')};
$('#gMinus').onclick=()=>{st.goal=Math.max(1,st.goal-1);save();renderHome()};
$('#gPlus').onclick=()=>{st.goal=Math.min(60,st.goal+1);save();renderHome()};
$('#recent').onclick=e=>{const b=e.target.closest('[data-s]');if(b)openSurah(+b.dataset.s)};

// ---------- MUSHAF ----------
const frame=`<svg viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="3" width="398" height="38" rx="5" fill="color-mix(in srgb,var(--gold) 12%,transparent)" stroke="var(--gold)" stroke-width="1.2"/><rect x="6" y="7" width="388" height="30" rx="3" fill="none" stroke="var(--gold)" stroke-width=".6"/><path d="M20 22l8-8 8 8-8 8zM364 22l8-8 8 8-8 8z" fill="none" stroke="var(--gold)" stroke-width="1"/></svg>`;
const shead=s=>`<div class="sh">${frame}<b>سُورَةُ ${esc(sName(s))}</b></div>`;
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
  $('#mSurah').textContent=sName(s);$('#mMeta').textContent=(Q.S[s][2]?'مدنية':'مكية')+' · '+ar(n)+' آية';$('#pnav').style.display='none';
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

// ---------- TAFSIR ----------
const TAF={ik:{n:'ابن كثير',src:'«تفسير القرآن العظيم» للحافظ إسماعيل بن عمر ابن كثير (ت ٧٧٤هـ). ما بين المعقوفين الصغيرين حواشي المحقق على فروق النسخ الخطية.'},
  sa:{n:'السعدي',src:'«تيسير الكريم الرحمن في تفسير كلام المنان» للشيخ عبد الرحمن بن ناصر السعدي (ت ١٣٧٦هـ).'},
  mu:{n:'الميسر',src:'«التفسير الميسر» — نخبة من العلماء، مجمع الملك فهد لطباعة المصحف الشريف. يسبقه في بعض السور تعريف بالسورة كما ورد في النسخة المصدر.'}};
const TCACHE=new Map();
async function tGet(k,s){const key=k+s;if(!TCACHE.has(key))TCACHE.set(key,fetch(`t/${k}/${s}.json`).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{TCACHE.delete(key);throw e}));return TCACHE.get(key)}
function tFmt(t){let h=esc(t);
  h=h.replace(/\[\[([\s\S]+?)\]\]/g,'<span class="fn">$1</span>').replace(/\{(\d+)\}/g,(m,n)=>`<span class="an">﴿${ar(n)}﴾</span>`);
  const para=x=>x.split(/\n{1,}/).map(p=>p.trim()).filter(Boolean).map(p=>`<p>${p}</p>`).join('');
  const k=h.indexOf('[التفسير]');
  if(k>=0)return `<div class="intro"><div class="lbl">تعريف بالسورة</div>${para(h.slice(0,k))}</div>`+para(h.slice(k+9));
  return para(h)}
let tState={k:'ik'};
async function openTafsir(i){
  const r=ref(i), s=r.s+1;tState.i=i;st.ayah=i;save();
  sheet('التفسير — '+sName(r.s)+' '+ar(r.n),`<div class="tabs" id="tTabs">${Object.entries(TAF).map(([k,v])=>`<button data-k="${k}" class="${k===tState.k?'on':''}">${v.n}</button>`).join('')}</div>
   <div class="prev" id="tAy"></div><div class="tag" id="tGrp" style="margin-top:6px"></div>
   <div class="tf" id="tTx" style="--tfs:${st.tfs||18}px;margin-top:12px"><p class="empty">جارٍ التحميل…</p></div>
   <div class="tsrc" id="tSrc"></div>
   <div class="tnav"><button class="btn" id="tNx">→ التالية</button><span class="row"><button class="step" id="tFm" aria-label="تصغير الخط">ص</button><button class="step" id="tFp" aria-label="تكبير الخط" style="font-size:22px">ك</button><button class="btn" id="tCp">نسخ</button></span><button class="btn" id="tPv">السابقة ←</button></div>`,async b=>{
    $('#sheet').classList.add('big');
    const k=tState.k;b.querySelectorAll('#tTabs button').forEach(x=>x.onclick=()=>{tState.k=x.dataset.k;openTafsir(i)});
    b.querySelector('#tSrc').innerHTML=esc(TAF[k].src)+'<br>المصدر الرقمي: المكتبة القرآنية الشاملة (QUL) من Tarteel، عبر مستودع tafsir_api.';
    let d;try{d=await tGet(k,s)}catch(e){b.querySelector('#tTx').innerHTML='<p class="empty">تعذّر تحميل التفسير. تحقق من الاتصال.</p>';return}
    if(tState.i!==i||tState.k!==k)return;
    const n=r.n-1, g=d.m[n];let a0=n,a1=n;while(a0>0&&d.m[a0-1]===g)a0--;while(a1<d.m.length-1&&d.m[a1+1]===g)a1++;
    const base=Q.S[r.s][4];tState.a0=base+a0;tState.a1=base+a1;
    let ay='';for(let x=a0;x<=a1;x++)ay+=esc(aText(base+x))+` <span class="am">${mark(x+1)}</span> `;b.querySelector('#tAy').innerHTML=ay;
    b.querySelector('#tGrp').textContent=a1>a0?`يتناول هذا الموضع الآيات ${ar(a0+1)}–${ar(a1+1)} معاً كما في الأصل.`:'';
    b.querySelector('#tTx').innerHTML=tFmt(d.g[g]);
    b.querySelector('#tNx').onclick=()=>{if(tState.a1+1<nA)openTafsir(tState.a1+1)};
    b.querySelector('#tPv').onclick=()=>{if(tState.a0>0)openTafsir(tState.a0-1)};
    const fs=dv=>{st.tfs=Math.min(30,Math.max(14,(st.tfs||18)+dv));save();b.querySelector('#tTx').style.setProperty('--tfs',st.tfs+'px')};
    b.querySelector('#tFm').onclick=()=>fs(-2);b.querySelector('#tFp').onclick=()=>fs(2);
    b.querySelector('#tCp').onclick=()=>copy(d.g[g].replace(/\[\[[\s\S]+?\]\]/g,'')+'\n\n— تفسير '+TAF[k].n+'، '+refTxt(i));
  })}

// ---------- AUDIO ----------
const RECITERS=[['Alafasy_128kbps','مشاري راشد العفاسي'],['Husary_128kbps','محمود خليل الحصري'],['Abdul_Basit_Murattal_192kbps','عبد الباسط عبد الصمد (مرتل)'],['Minshawy_Murattal_128kbps','محمد صديق المنشاوي (مرتل)'],['MaherAlMuaiqly128kbps','ماهر المعيقلي'],['Abdurrahmaan_As-Sudais_192kbps','عبد الرحمن السديس'],['Saood_ash-Shuraym_128kbps','سعود الشريم'],['Ghamadi_40kbps','سعد الغامدي']];
const AU='https://everyayah.com/data/';
const ap=st.audio=Object.assign({rec:RECITERS[0][0],rep:1,rng:1,spd:1,bas:true,fol:true,cont:false},st.audio||{});
const pad=n=>String(n).padStart(3,'0');
const aUrl=(i,rec=ap.rec)=>{const r=ref(i);return `${AU}${rec}/${pad(r.s+1)}${pad(r.n)}.mp3`};
const BASM_URL=rec=>`${AU}${rec}/001001.mp3`;
const au=$('#au'), au2=$('#au2');
const A={repOv:0,retried:false,skips:0,cur:-1,from:0,to:0,playing:false,repLeft:0,rngLeft:0,inBas:false,sleepAt:0,sleepEnd:false,failed:false,
  playFrom(i,to){const s=ref(i).s;this.from=i;this.to=to??(Q.S[s][4]+Q.S[s][3]-1);this.rngLeft=ap.rng-1;this.start(i)},
  start(i){this.cur=i;this.repLeft=(this.repOv||ap.rep)-1;const r=ref(i);
    const needBas=ap.bas&&r.n===1&&r.s!==0&&r.s!==8;this.inBas=needBas;this.load(needBas?BASM_URL(ap.rec):aUrl(i));this.ui();hl()},
  load(src){au.src=src;au.playbackRate=ap.spd;const p=au.play();this.playing=true;if(p)p.catch(e=>{if(e.name==='NotAllowedError'){this.playing=false;this.ui();toast('اضغط تشغيل للمتابعة')}});this.preload()},
  preload(){const n=this.nextIdx();if(n>=0)au2.src=aUrl(n)},
  nextIdx(){if(this.cur<this.to)return this.cur+1;if(this.rngLeft!==0)return this.from;if(ap.cont&&this.cur+1<nA)return this.cur+1;return -1},
  ended(){if(this.inBas){this.inBas=false;this.load(aUrl(this.cur));this.ui();hl();return}
    if(this.sleepEnd&&this.cur>=this.to){this.stop();toast('انتهت السورة — أُوقفت التلاوة');return}
    if(this.repLeft!==0){this.repLeft--;this.load(aUrl(this.cur));return}
    if(this.cur<this.to){this.start(this.cur+1);return}
    if(this.rngLeft!==0){this.rngLeft--;this.start(this.from);return}
    if(ap.cont&&this.cur+1<nA){const s=ref(this.cur+1).s;this.from=this.cur+1;this.to=Q.S[s][4]+Q.S[s][3]-1;this.start(this.cur+1);return}
    this.playing=false;this.repOv=0;st.ayah=this.cur;this.cur=-1;this.ui();hl();toast('اكتملت التلاوة')},
  toggle(){if(this.cur<0){this.playFrom(st.ayah);return}if(au.paused){au.play().catch(()=>this.fail());this.playing=true}else{au.pause();this.playing=false}this.ui()},
  step(d){if(this.cur<0)return;const n=Math.min(nA-1,Math.max(0,this.cur+d));if(n>this.to||n<this.from){const s=ref(n).s;this.from=Q.S[s][4];this.to=Q.S[s][4]+Q.S[s][3]-1}this.start(n)},
  stop(){au.pause();au.removeAttribute('src');this.playing=false;this.cur=-1;this.repOv=0;this.sleepAt=0;this.sleepEnd=false;this.ui();hl()},
  onErr(){if(this.cur<0)return;
    if(!this.retried&&navigator.onLine){this.retried=true;const src=au.src;setTimeout(()=>{if(this.cur>=0&&au.src===src)this.load(src)},900);return}
    this.retried=false;this.skips++;if(this.skips>=3||!navigator.onLine){this.skips=0;this.fail();return}
    toast('تعذّر تحميل هذه الآية — تم تخطيها');this.inBas=false;this.repLeft=0;this.ended()},
  fail(){this.playing=false;this.failed=true;au.pause();this.ui();
    const msg=/claude/.test(location.hostname)?'التلاوة لا تعمل داخل معاينة Claude لأنها تمنع تحميل الصوت من الإنترنت؛ افتح التطبيق من رابطه على GitHub Pages.':!navigator.onLine?'لا يوجد اتصال بالإنترنت. للاستماع دون اتصال حمّل السورة مسبقاً من «الاستماع دون اتصال».':'تعذّر الوصول إلى خادم التلاوات (EveryAyah). حاول بعد قليل أو اختر قارئاً آخر.';
    $('#lNotice').hidden=false;$('#lNotice').textContent=msg;toast('تعذّر تشغيل الصوت')},
  ui(){const on=this.cur>=0, i=on?this.cur:st.ayah, r=ref(i);
    const ic=this.playing?'<rect x="7" y="5" width="3.5" height="14" rx="1"/><rect x="13.5" y="5" width="3.5" height="14" rx="1"/>':'<path d="M8 5v14l11-7Z"/>';
    $('#aPlayIc').innerHTML=ic;$('#mPPic').innerHTML=ic;$('#aPlay').setAttribute('aria-label',this.playing?'إيقاف مؤقت':'تشغيل');
    $('#disc').classList.toggle('spin',this.playing);
    $('#lName').textContent=sName(r.s);$('#lText').innerHTML=esc(aText(i))+` <span class="am">${mark(r.n)}</span>`;
    $('#lRef').textContent=(this.inBas?'البسملة · ':'')+refTxt(i);
    $('#lQari').textContent=(RECITERS.find(x=>x[0]===ap.rec)||RECITERS[0])[1]+((this.repOv||ap.rep)>1?` · تكرار ${(this.repOv||ap.rep)<0?'∞':ar(this.repOv||ap.rep)}`:'');
    const v=location.hash.slice(1)||'home';$('#mini').hidden=!on||v==='listen';
    $('#mTn').textContent=sName(r.s)+' · '+ar(r.n);$('#mTs').textContent=(RECITERS.find(x=>x[0]===ap.rec)||RECITERS[0])[1];
    if('mediaSession' in navigator&&on){try{navigator.mediaSession.metadata=new MediaMetadata({title:'سورة '+sName(r.s)+' — '+ar(r.n),artist:(RECITERS.find(x=>x[0]===ap.rec)||RECITERS[0])[1],album:'رَحْل'})}catch(e){}}}
};
function hl(){$$('#stage .w.play').forEach(e=>e.classList.remove('play'));if(A.cur<0||A.inBas)return;
  const onM=$('#v-mushaf').classList.contains('on');
  if(onM&&ap.fol&&st.mode==='page'&&pageOfA(A.cur)!==st.page){st.page=pageOfA(A.cur);st.ayah=A.cur;renderPage();return}
  if(onM&&ap.fol&&st.mode==='flow'&&ref(A.cur).s!==ref(st.ayah).s){st.ayah=A.cur;renderFlow();return}
  const els=$$(`#stage .w[data-a="${A.cur}"]`);els.forEach(e=>e.classList.add('play'));
  if(onM&&ap.fol&&els[0]){const r=els[0].getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-160)els[0].scrollIntoView({block:'center',behavior:'smooth'})}}
au.addEventListener('ended',()=>A.ended());
au.addEventListener('error',()=>{if(au.getAttribute('src'))A.onErr()});
au.addEventListener('playing',()=>{A.retried=false;A.skips=0;$('#lNotice').hidden=true;if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing'});
au.addEventListener('pause',()=>{if('mediaSession' in navigator)navigator.mediaSession.playbackState='paused'});
au.addEventListener('timeupdate',()=>{$('#lProg').style.width=(au.duration?au.currentTime/au.duration*100:0)+'%';
  if(A.sleepAt&&Date.now()>=A.sleepAt){A.stop();toast('انتهى مؤقت النوم')}
  if(A.sleepAt){const m=Math.max(0,Math.ceil((A.sleepAt-Date.now())/60000));$('#slpLeft').textContent='يتوقف بعد '+ar(m)+' دقيقة'}});
if('mediaSession' in navigator){const ms=navigator.mediaSession;try{ms.setActionHandler('play',()=>{if(A.cur<0||au.paused)A.toggle()});ms.setActionHandler('pause',()=>{if(!au.paused)A.toggle()});ms.setActionHandler('stop',()=>A.stop());ms.setActionHandler('nexttrack',()=>A.step(1));ms.setActionHandler('previoustrack',()=>A.step(-1))}catch(e){}}
$('#aPlay').onclick=()=>A.toggle();$('#mPP').onclick=()=>A.toggle();
$('#aNext').onclick=()=>A.step(1);$('#aPrev').onclick=()=>A.step(-1);$('#mNx').onclick=()=>A.step(1);
$('#mStop').onclick=()=>A.stop();$('#mT').onclick=()=>go('listen');
$('#mPlay').onclick=()=>{const first=W2A[Q.p[st.page-1]];A.playFrom(st.mode==='page'?Math.max(first,st.ayah):st.ayah)};
const pills=(id,vals,key,lab,after)=>{const el=$(id);const draw=()=>{el.innerHTML=vals.map(v=>`<button data-v="${v}" class="${ap[key]===v?'on':''}">${lab(v)}</button>`).join('')};draw();
  el.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;ap[key]=+b.dataset.v;save();draw();after&&after()}};
const inf=v=>v===-1?'∞':ar(v);
let listenInit=false;
function renderListen(){
  if(!listenInit){listenInit=true;
    $('#lSur').innerHTML=Q.S.map((s,k)=>`<option value="${k}">${ar(k+1)}. ${esc(s[0])}</option>`).join('');
    $('#lRec').innerHTML=RECITERS.map(r=>`<option value="${r[0]}">${esc(r[1])}</option>`).join('');
    pills('#pRep',[1,2,3,5,10,-1],'rep',inf,()=>{A.repOv=0;A.repLeft=ap.rep-1;A.ui()});
    pills('#pRng',[1,2,3,5,-1],'rng',inf,()=>{A.rngLeft=ap.rng-1});
    pills('#pSpd',[0.75,1,1.25,1.5],'spd',v=>ar(v)+'×',()=>{au.playbackRate=ap.spd});
    const slp=$('#pSlp'),opts=[[0,'إيقاف'],[15,'١٥ د'],[30,'٣٠ د'],[60,'٦٠ د'],[-1,'نهاية السورة']];
    const drawS=()=>{const cur=A.sleepEnd?-1:A.sleepAt?Math.round((A.sleepAt-A.sleepT)/60000):0;slp.innerHTML=opts.map(o=>`<button data-v="${o[0]}" class="${cur===o[0]?'on':''}">${o[1]}</button>`).join('');$('#slpLeft').textContent=A.sleepEnd?'يتوقف عند نهاية المقطع':''};drawS();
    slp.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;const v=+b.dataset.v;A.sleepEnd=v===-1;A.sleepT=Date.now();A.sleepAt=v>0?Date.now()+v*60000:0;drawS();if(v>0)$('#slpLeft').textContent='يتوقف بعد '+ar(v)+' دقيقة'};
    const tg=(id,key)=>{const b=$(id);const d=()=>b.classList.toggle('on',ap[key]);d();b.onclick=()=>{ap[key]=!ap[key];save();d()}};
    tg('#oBas','bas');tg('#oFol','fol');tg('#oCont','cont');
    $('#lSur').onchange=e=>{const s=+e.target.value;$('#lFrom').value=1;$('#lTo').value=Q.S[s][3];setRange()};
    $('#lFrom').onchange=setRange;$('#lTo').onchange=setRange;
    $('#lRec').onchange=e=>{ap.rec=e.target.value;save();if(A.cur>=0)A.start(A.cur);else A.ui();dlStatus()};
    $('#dlBtn').onclick=download;
  }
  const i=A.cur>=0?A.cur:st.ayah, r=ref(i), s=r.s;
  $('#lSur').value=s;$('#lRec').value=ap.rec;
  $('#lFrom').max=$('#lTo').max=Q.S[s][3];
  if(A.cur>=0&&ref(A.from).s===s){$('#lFrom').value=A.from-Q.S[s][4]+1;$('#lTo').value=A.to-Q.S[s][4]+1}else{$('#lFrom').value=r.n;$('#lTo').value=Q.S[s][3]}
  A.ui();dlStatus()}
function setRange(){const s=+$('#lSur').value,n=Q.S[s][3];let f=Math.min(n,Math.max(1,+$('#lFrom').value||1)),t=Math.min(n,Math.max(f,+$('#lTo').value||n));
  $('#lFrom').value=f;$('#lTo').value=t;const base=Q.S[s][4];
  if(A.cur>=0){A.from=base+f-1;A.to=base+t-1;A.rngLeft=ap.rng-1;if(A.cur<A.from||A.cur>A.to){if(A.playing)A.start(A.from);else{A.cur=-1;st.ayah=A.from;save();A.ui()}}}else{st.ayah=base+f-1;A.from=base+f-1;A.to=base+t-1;save();A.ui()}
  dlStatus()}
// play from the listen tab honours the chosen range
$('#aPlay').onclick=()=>{if(A.cur<0){const s=+$('#lSur').value,base=Q.S[s][4];A.playFrom(base+(+$('#lFrom').value||1)-1,base+(+$('#lTo').value||Q.S[s][3])-1)}else A.toggle()};
// offline download via Cache API (served by sw.js on the hosted version)
const ACACHE='noor-audio-v1';
async function dlStatus(){const s=+$('#lSur').value;if(!('caches' in window)){$('#dlTxt').textContent='';return}
  try{const c=await caches.open(ACACHE);const n=Q.S[s][3];let have=0;for(let a=0;a<n;a++)if(await c.match(aUrl(Q.S[s][4]+a)))have++;
    $('#dlProg').style.width=(have/n*100)+'%';$('#dlTxt').textContent=have===n?'محمّلة ✓':have?ar(have)+' / '+ar(n):'';$('#dlBtn').textContent=have===n?'حذف التحميل':'تحميل السورة'}catch(e){$('#dlTxt').textContent=''}}
async function download(){const s=+$('#lSur').value,n=Q.S[s][3],base=Q.S[s][4];
  if(!('caches' in window)){toast('المتصفح لا يدعم التحميل');return}
  let c;try{c=await caches.open(ACACHE)}catch(e){toast('التحميل غير متاح في هذه المعاينة');return}
  if($('#dlBtn').textContent==='حذف التحميل'){for(let a=0;a<n;a++)await c.delete(aUrl(base+a));dlStatus();toast('حُذف التحميل');return}
  $('#dlBtn').disabled=true;let ok=0,fail=0,full=false;try{navigator.storage&&navigator.storage.persist&&await navigator.storage.persist()}catch(e){}
  const urls=[];for(let a=0;a<n;a++)urls.push(aUrl(base+a));if(s!==0&&s!==8)urls.push(BASM_URL(ap.rec));
  for(let k=0;k<urls.length;k+=4){await Promise.all(urls.slice(k,k+4).map(async u=>{try{if(await c.match(u)){ok++;return}let r;try{r=await fetch(u,{mode:'cors'});if(!r.ok)throw 0}catch(e){r=await fetch(u,{mode:'no-cors'})}await c.put(u,r);ok++}catch(e){if(e&&e.name==='QuotaExceededError')full=true;fail++}}));
    $('#dlProg').style.width=((ok+fail)/urls.length*100)+'%';$('#dlTxt').textContent=ar(ok)+' / '+ar(urls.length)}
  $('#dlBtn').disabled=false;toast(full?'امتلأت مساحة التخزين المتاحة للمتصفح — حُمّل جزء من السورة فقط':fail?'تعذّر تحميل '+ar(fail)+' ملفاً — تحقق من الاتصال':'حُمّلت السورة للاستماع دون اتصال');dlStatus()}

// ---------- HIFZ ----------
function renderHifz(){
  renderPlan();
  const mem=new Set(st.mem);$('#hAy').textContent=ar(mem.size);$('#hPct').textContent=(mem.size/nA*100).toLocaleString('ar-EG',{maximumFractionDigits:mem.size<63?2:1})+'٪';
  $('#hSur').textContent=ar(Q.S.filter(s=>{for(let i=s[4];i<s[4]+s[3];i++)if(!mem.has(i))return false;return true}).length);
  $('#juzg').innerHTML=Q.j.map((w,k)=>{const a0=W2A[w],a1=k<29?W2A[Q.j[k+1]]:nA;let c=0;for(let i=a0;i<a1;i++)if(mem.has(i))c++;const p=Math.round(c/(a1-a0)*100);return `<span style="--p:${p}" class="${p>55?'hi':''}" title="الجزء ${k+1}: ${p}%">${k+1}</span>`}).join('');
  const sel=$('#hSel');if(!sel.options.length)sel.innerHTML=Q.S.map((s,k)=>`<option value="${k}">${ar(k+1)}. ${esc(s[0])}</option>`).join('');
  sel.value=st.hSur;$('#hHide').classList.toggle('on',st.hHide);
  const s=Q.S[st.hSur];let h='';for(let i=s[4];i<s[4]+s[3];i++){const d=mem.has(i);h+=`<div class="ay ${st.hHide&&!d?'hide':''} ${d?'done':''}" data-a="${i}"><div class="q">${esc(aText(i))} <span class="am">${mark(i-s[4]+1)}</span></div><div class="row"><span class="tag">الآية ${ar(i-s[4]+1)}</span><span class="row"><button class="tog" data-h="rev">${st.hHide?'اكشف':'أخفِ'}</button><button class="tog ${d?'on':''}" data-h="mem">${d?'محفوظة ✓':'حفظتها'}</button></span></div></div>`}
  $('#hList').innerHTML=h;
  let all=true;for(let i=s[4];i<s[4]+s[3];i++)if(!mem.has(i)){all=false;break}$('#hAll').textContent=all?'إلغاء تحديد السورة':'تحديد السورة كمحفوظة';
}
$('#hSel').onchange=e=>{st.hSur=+e.target.value;save();renderHifz()};
$('#hHide').onclick=()=>{st.hHide=!st.hHide;save();renderHifz()};
$('#hAll').onclick=()=>{const s=Q.S[st.hSur],mem=new Set(st.mem);let all=true;for(let i=s[4];i<s[4]+s[3];i++)if(!mem.has(i))all=false;for(let i=s[4];i<s[4]+s[3];i++){all?mem.delete(i):mem.add(i);stamp('mem',i,!all)}st.mem=[...mem];save();renderHifz()};
$('#hList').onclick=e=>{const b=e.target.closest('[data-h]'),card=e.target.closest('.ay');if(!card)return;const i=+card.dataset.a;
  if(!b){card.classList.toggle('hide');return}
  if(b.dataset.h==='rev'){card.classList.toggle('hide');b.textContent=card.classList.contains('hide')?'اكشف':'أخفِ'}
  if(b.dataset.h==='mem'){const k=st.mem.indexOf(i);k>=0?st.mem.splice(k,1):st.mem.push(i);stamp('mem',i,k<0);save();renderHifz()}};

// ---------- ACCOUNT ----------
let checks=[];
function renderAccount(){
  const days=Object.keys(st.log).filter(k=>st.log[k].length);$('#aPages').textContent=ar(days.reduce((n,k)=>n+st.log[k].length,0));$('#aDays').textContent=ar(days.length);$('#aStreak').textContent=ar(streak());
  const lst=(arr,empty)=>arr.length?[...arr].sort((a,b)=>a-b).map(i=>`<button class="li" data-a="${i}"><span class="q">${esc(aText(i))}</span><small>${esc(sName(ref(i).s))} ${ar(ref(i).n)}</small></button>`).join(''):`<p class="empty">${empty}</p>`;
  $('#aBm').innerHTML=lst(st.bm,'لا توجد إشارات بعد — اضغط على أي آية ثم «إشارة».');
  $('#aFav').innerHTML=lst(st.fav,'أضف آياتك المفضلة من قائمة الآية في المصحف.');
  const nk=Object.keys(st.notes).map(Number);$('#aNotes').innerHTML=nk.length?nk.sort((a,b)=>a-b).map(i=>`<button class="li" data-a="${i}" style="flex-direction:column;align-items:stretch"><small>${esc(refTxt(i))}</small><span style="font-size:15px;white-space:pre-wrap">${esc(st.notes[i])}</span></button>`).join(''):'<p class="empty">لا ملاحظات بعد.</p>';
  $$('#themeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.t===st.theme));
  renderSync();
  $('#checks').innerHTML=checks.map(c=>`<span class="${c[2]?'ok':'bad'}">${c[2]?'✓':'✗'}</span><span>${c[0]}</span><span>${c[1]}</span>`).join('');
}
$('#v-account').addEventListener('click',e=>{const x=e.target.closest('.li[data-a]');if(x)openAyah(+x.dataset.a)});
const applyTheme=()=>{if(st.theme==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=st.theme};
$('#themeSeg').onclick=e=>{const b=e.target.closest('[data-t]');if(b){st.theme=b.dataset.t;save();applyTheme();renderAccount()}};
$('#bkCopy').onclick=()=>copy(JSON.stringify({rahl:1,date:today(),...st}));
$('#bkShow').onclick=()=>{$('#bkBox').hidden=!$('#bkBox').hidden};
$('#bkDo').onclick=()=>{try{const o=JSON.parse($('#bkTxt').value);if(!o.rahl&&!o.noor)throw 0;const clean=sanitize(o);if(!Object.keys(clean).length)throw 0;Object.assign(st,clean);save();flush();applyTheme();toast('تمت الاستعادة');renderAccount()}catch(e){toast('النص غير صالح')}};

// ---------- PRAYER TIMES & QIBLA ----------
const CITIES=[['الدوحة',25.2854,51.531,'Asia/Qatar','Qatar'],['الوكرة',25.1659,51.5976,'Asia/Qatar','Qatar'],['الريان',25.2919,51.4244,'Asia/Qatar','Qatar'],['الخور',25.6839,51.5058,'Asia/Qatar','Qatar'],
 ['مكة المكرمة',21.4225,39.8262,'Asia/Riyadh','UmmAlQura'],['المدينة المنورة',24.4672,39.6111,'Asia/Riyadh','UmmAlQura'],['الرياض',24.7136,46.6753,'Asia/Riyadh','UmmAlQura'],['جدة',21.4858,39.1925,'Asia/Riyadh','UmmAlQura'],['الدمام',26.4207,50.0888,'Asia/Riyadh','UmmAlQura'],
 ['دبي',25.2048,55.2708,'Asia/Dubai','Dubai'],['أبوظبي',24.4539,54.3773,'Asia/Dubai','Dubai'],['الكويت',29.3759,47.9774,'Asia/Kuwait','Kuwait'],
 ['الخرطوم',15.5007,32.5599,'Africa/Khartoum','Egyptian'],['أم درمان',15.6445,32.4777,'Africa/Khartoum','Egyptian'],['بورتسودان',19.6158,37.2164,'Africa/Khartoum','Egyptian'],['القاهرة',30.0444,31.2357,'Africa/Cairo','Egyptian']];
const METHODS=[['Qatar','قطر'],['UmmAlQura','أم القرى (السعودية)'],['Dubai','الإمارات'],['Kuwait','الكويت'],['Egyptian','الهيئة المصرية العامة للمساحة'],['MuslimWorldLeague','رابطة العالم الإسلامي'],['Karachi','جامعة العلوم الإسلامية بكراتشي'],['MoonsightingCommittee','لجنة رؤية الهلال'],['NorthAmerica','أمريكا الشمالية (ISNA)'],['Turkey','تركيا'],['Singapore','سنغافورة وماليزيا']];
const TZM={'Asia/Qatar':'Qatar','Asia/Riyadh':'UmmAlQura','Asia/Dubai':'Dubai','Asia/Muscat':'Dubai','Asia/Kuwait':'Kuwait','Africa/Khartoum':'Egyptian','Africa/Cairo':'Egyptian','Europe/Istanbul':'Turkey','Asia/Singapore':'Singapore','Asia/Kuala_Lumpur':'Singapore','Asia/Karachi':'Karachi','America/New_York':'NorthAmerica','America/Chicago':'NorthAmerica','America/Los_Angeles':'NorthAmerica','Europe/London':'MoonsightingCommittee'};
st.pr=Object.assign({mode:'city',city:0,name:CITIES[0][0],lat:CITIES[0][1],lng:CITIES[0][2],tz:CITIES[0][3],method:CITIES[0][4],madhab:'Shafi'},st.pr||{});
const PN=[['fajr','الفجر'],['sunrise','الشروق'],['dhuhr','الظهر'],['asr','العصر'],['maghrib','المغرب'],['isha','العشاء']];
const hasAdhan=()=>typeof adhan!=='undefined';
function ymdIn(tz,base=new Date()){const p=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(base).split('-').map(Number);return new Date(p[0],p[1]-1,p[2])}
function prTimes(day){const p=st.pr,m=adhan.CalculationMethod[p.method]?adhan.CalculationMethod[p.method]():adhan.CalculationMethod.MuslimWorldLeague();m.madhab=p.madhab==='Hanafi'?adhan.Madhab.Hanafi:adhan.Madhab.Shafi;return new adhan.PrayerTimes(new adhan.Coordinates(p.lat,p.lng),day,m)}
const tfmt=d=>new Intl.DateTimeFormat('ar-u-nu-arab',{hour:'numeric',minute:'2-digit',timeZone:st.pr.tz}).format(d);
function nextPrayer(){const now=new Date(),day=ymdIn(st.pr.tz),t=prTimes(day);
  for(const [k,n] of PN){if(k==='sunrise')continue;if(t[k]>now)return{k,n,at:t[k],t}}
  const nd=new Date(day);nd.setDate(nd.getDate()+1);const t2=prTimes(nd);return{k:'fajr',n:'الفجر',at:t2.fajr,t,tomorrow:true}}
const leftTxt=ms=>{const m=Math.max(0,Math.round(ms/60000)),h=Math.floor(m/60),r=m%60;return 'بعد '+(h?ar(h)+' س ':'')+ar(r)+' د'};
function renderPrayCard(){const card=$('#prayCard');if(!hasAdhan()){card.hidden=true;return}
  try{const nx=nextPrayer(),t=nx.t;$('#pcName').textContent=nx.n+' '+tfmt(nx.at);$('#pcLeft').textContent=leftTxt(nx.at-new Date())+' · '+st.pr.name;
    $('#pcRow').innerHTML=PN.map(([k,n])=>`<span class="${!nx.tomorrow&&k===nx.k?'on':''}">${n}<b>${tfmt(t[k])}</b></span>`).join('')}catch(e){card.hidden=true}}
let qibInit=false;
function renderPrayer(){if(!hasAdhan()){$('#prWhere').textContent='تعذّر تحميل مكتبة الحساب.';return}
  const p=st.pr;$('#prWhere').textContent=(p.mode==='gps'?'موقعك الحالي':p.name)+' · طريقة '+(METHODS.find(m=>m[0]===p.method)||['',p.method])[1];
  const nx=nextPrayer(),t=nx.t;
  $('#prBig').innerHTML=PN.map(([k,n])=>`<div class="${!nx.tomorrow&&k===nx.k?'on':''}"><small>${n}</small><b>${tfmt(t[k])}</b>${!nx.tomorrow&&k===nx.k?`<small>${leftTxt(nx.at-new Date())}</small>`:''}</div>`).join('');
  const cs=$('#prCity');if(!cs.options.length){cs.innerHTML='<option value="-1">اختر مدينة…</option>'+CITIES.map((c,i)=>`<option value="${i}">${esc(c[0])}</option>`).join('');
    $('#prMethod').innerHTML=METHODS.map(m=>`<option value="${m[0]}">طريقة الحساب: ${esc(m[1])}</option>`).join('')}
  cs.value=p.mode==='city'?p.city:-1;$('#prMethod').value=p.method;$$('#prMadhab button').forEach(b=>b.classList.toggle('on',b.dataset.m===p.madhab));
  let rows='<tr><th>اليوم</th>'+PN.map(x=>`<th>${x[1]}</th>`).join('')+'</tr>';const d0=ymdIn(p.tz);
  for(let k=0;k<30;k++){const d=new Date(d0);d.setDate(d.getDate()+k);const tt=prTimes(d);
    rows+=`<tr class="${k===0?'on':''}"><td>${new Intl.DateTimeFormat('ar-u-nu-arab',{weekday:'short',day:'numeric',month:'numeric'}).format(d)}</td>${PN.map(x=>`<td>${tfmt(tt[x[0]])}</td>`).join('')}</tr>`}
  $('#prTab').innerHTML=rows;
  const q=adhan.Qibla(new adhan.Coordinates(p.lat,p.lng));qibDeg=q;$('#needle').setAttribute('transform',`rotate(${q.toFixed(1)} 100 100)`);
  $('#qDeg').textContent=ar(Math.round(q))+'°';$('#qTxt').textContent='اتجاه الكعبة المشرفة من '+(p.mode==='gps'?'موقعك':p.name)+' مقيساً من الشمال الجغرافي باتجاه عقارب الساعة. شغّل البوصلة وضع الجوال مسطحاً، ثم أدِر جسمك حتى يشير السهم الذهبي إلى الأعلى.'}
const setCity=i=>{const c=CITIES[i];Object.assign(st.pr,{mode:'city',city:i,name:c[0],lat:c[1],lng:c[2],tz:c[3],method:c[4]});save();renderPrayer();renderPrayCard()};
$('#prCity').onchange=e=>{const i=+e.target.value;if(i>=0)setCity(i)};
$('#prMethod').onchange=e=>{st.pr.method=e.target.value;save();renderPrayer()};
$('#prMadhab').onclick=e=>{const b=e.target.closest('[data-m]');if(b){st.pr.madhab=b.dataset.m;save();renderPrayer()}};
$('#prGps').onclick=()=>{if(!navigator.geolocation){toast('تحديد الموقع غير مدعوم');return}toast('جارٍ تحديد موقعك…');
  navigator.geolocation.getCurrentPosition(pos=>{const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
    Object.assign(st.pr,{mode:'gps',name:'موقعي',lat:+pos.coords.latitude.toFixed(4),lng:+pos.coords.longitude.toFixed(4),tz,method:TZM[tz]||st.pr.method});save();renderPrayer();renderPrayCard();toast('حُدّث الموقع')},
    ()=>toast('لم يُسمح بتحديد الموقع — اختر مدينتك من القائمة'),{enableHighAccuracy:false,timeout:15000,maximumAge:3600000})};
let compassOn=false,qibDeg=0;
function onOrient(e){let hd=null;if(e.webkitCompassHeading!=null)hd=e.webkitCompassHeading;else if(e.absolute&&e.alpha!=null)hd=360-e.alpha;if(hd==null)return;
  $('#rose').style.transform=`rotate(${-hd}deg)`;const diff=((qibDeg-hd)%360+540)%360-180;
  $('#qTxt').textContent=Math.abs(diff)<5?'أنت الآن باتجاه القبلة ✓':(diff>0?'استدر يميناً ':'استدر يساراً ')+ar(Math.round(Math.abs(diff)))+'°'}
$('#qCompass').onclick=async()=>{if(compassOn)return;try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted'){toast('لم يُسمح باستخدام البوصلة');return}}
  addEventListener('deviceorientationabsolute',onOrient);addEventListener('deviceorientation',onOrient);compassOn=true;$('#qCompass').textContent='البوصلة تعمل';
  setTimeout(()=>{if($('#rose').style.transform==='')$('#qTxt').textContent='لم يُعثر على حسّاس بوصلة في هذا الجهاز. استخدم الدرجة المكتوبة مع بوصلة أخرى.'},3000)}catch(e){toast('البوصلة غير متاحة')}};
$('#prayCard').onclick=()=>go('prayer');$('#qBtn').onclick=()=>{go('prayer');setTimeout(()=>$('#qibla').scrollIntoView({block:'start'}),80)};
setInterval(()=>{const v=location.hash.slice(1)||'home';if(v==='home'&&Q)renderPrayCard();if(v==='prayer'&&Q)renderPrayer()},30000);

// ---------- KHATMA ----------
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const addDays=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
function khStat(){const k=st.kh;if(!k)return null;const read=new Set(k.read),total=605-k.from;let done=0;for(let p=k.from;p<=604;p++)if(read.has(p))done++;
  let next=k.from;while(next<=604&&read.has(next))next++;const t=today(),todayDone=(k.log&&k.log[t])||0;
  const left=total-done, daysLeft=Math.max(1,k.days-dayDiff(k.start,t)), target=Math.max(1,Math.ceil((left+todayDone)/daysLeft));
  return{total,done,left,next,todayDone,target,daysLeft,finished:left===0,endDate:addDays(k.start,k.days-1)}}
function khRead(p){const k=st.kh;if(!k||p<k.from||k.read.includes(p))return;k.read.push(p);const t=today();k.log=k.log||{};k.log[t]=(k.log[t]||0)+1;save()}
function renderKh(){const box=$('#khBox'),s=khStat();$('#khBtnT').textContent=s?'إعدادات الختمة':'خطة ختمة';
  if(!s){box.innerHTML='';return}
  if(s.finished){box.innerHTML=`<div class="khw"><b>تمّت الختمة، تقبّل الله منك</b><div class="tag">بدأتها ${esc(st.kh.start)} — يمكنك بدء ختمة جديدة من «إعدادات الختمة».</div></div>`;return}
  const to=Math.min(604,s.next+Math.max(0,s.target-s.todayDone)-1);
  box.innerHTML=`<div class="khw"><div class="row" style="justify-content:space-between"><b>وِرد الختمة اليوم</b><span class="tag">${ar(s.todayDone)} / ${ar(s.target)} صفحة</span></div>
   <div style="margin-top:4px">${s.todayDone>=s.target?'أتممت ورد اليوم، بارك الله فيك.':`من صفحة ${ar(s.next)} إلى ${ar(to)} — ${esc(sName(ref(W2A[Q.p[s.next-1]]).s))}`}</div>
   <div class="bar"><i style="width:${(s.done/s.total*100).toFixed(1)}%"></i></div><div class="tag" style="margin-top:6px">أنجزت ${ar(s.done)} من ${ar(s.total)} صفحة · متبقٍّ ${ar(s.daysLeft)} يوماً</div>
   ${s.todayDone<s.target?`<button class="btn pri" id="khGo" style="margin-top:10px">ابدأ الورد</button>`:''}</div>`;
  const g=$('#khGo');if(g)g.onclick=()=>{st.page=s.next;st.mode='page';st.ayah=W2A[Q.p[s.next-1]];save();go('mushaf')}}
const APP_URL='https://mohamedsadig73-dotcom.github.io/rahl/';
function gcalUrl(title,days,time,details){const [h,m]=time.split(':');const d=today().replace(/-/g,'');const st0=`${d}T${h}${m}00`;const e=new Date(`${today()}T${time}`);e.setMinutes(e.getMinutes()+20);
  const en=`${d}T${String(e.getHours()).padStart(2,'0')}${String(e.getMinutes()).padStart(2,'0')}00`;const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Qatar';
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(title)+'&dates='+st0+'/'+en+'&ctz='+encodeURIComponent(tz)+'&recur='+encodeURIComponent('RRULE:FREQ=DAILY;COUNT='+days)+'&details='+encodeURIComponent(details)}
function icsFile(title,days,time,details){const [h,m]=time.split(':');const d=today().replace(/-/g,'');const uid=Date.now()+'@rahl';
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rahl//AR','BEGIN:VEVENT','UID:'+uid,'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART:'+d+'T'+h+m+'00','DURATION:PT20M','RRULE:FREQ=DAILY;COUNT='+days,'SUMMARY:'+title,'DESCRIPTION:'+details.replace(/\n/g,'\\n'),'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:'+title,'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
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

// ---------- HIFZ PLAN (spaced review by page) ----------
let PAGE_AY=null;
function pageAyahs(p){if(!PAGE_AY){PAGE_AY=[];for(let i=0;i<nA;i++){const pg=pageOfA(i);(PAGE_AY[pg]=PAGE_AY[pg]||[]).push(i)}}return PAGE_AY[p]||[]}
st.srs=st.srs||{};
function hpSeq(){const h=st.hp,out=[];if(h.dir==='back'){for(let s=ref(h.start).s;s>=0;s--)for(let i=Q.S[s][4];i<Q.S[s][4]+Q.S[s][3];i++)out.push(i)}else for(let i=h.start;i<nA;i++)out.push(i);return out}
function hpPortion(){const h=st.hp,mem=new Set(st.mem);if(h.today&&h.today.d===today()&&!h.today.done)return h.today;
  if(h.today&&h.today.d===today()&&h.today.done)return h.today;
  const seq=hpSeq();const k=seq.findIndex(i=>!mem.has(i));if(k<0)return null;const a=seq[k],s=ref(a).s,pg=pageOfA(a);let b=a;
  const sameSur=i=>ref(i).s===s;
  if(h.amt==='page'||h.amt==='half'){const pa=pageAyahs(pg).filter(i=>i>=a&&sameSur(i));
    if(h.amt==='page')b=pa[pa.length-1]??a;else{const wc=i=>aEnd(i)-Q.a[i];const tot=pa.reduce((n,i)=>n+wc(i),0);let c=0;for(const i of pa){b=i;c+=wc(i);if(c>=tot/2)break}}}
  else{const n=+h.amt;for(let j=k;j<seq.length&&j<k+n;j++){if(!sameSur(seq[j])||mem.has(seq[j]))break;b=seq[j]}}
  h.today={d:today(),a,b,done:false};save();return h.today}
function srsSync(){const mem=new Set(st.mem);let k=0;
  for(let p=1;p<=604;p++){const pa=pageAyahs(p);const full=pa.length&&pa.every(i=>mem.has(i));
    if(full&&!st.srs[p]){st.srs[p]={iv:1,ef:2.5,due:addDays(today(),1+(k++%7))}}else if(!full&&st.srs[p])delete st.srs[p]}}
function srsRate(p,q){const r=st.srs[p];if(!r)return;if(q===0){r.iv=1;r.ef=Math.max(1.3,r.ef-.2)}else if(q===1){r.iv=Math.max(2,Math.round(r.iv*r.ef))}else{r.iv=Math.max(3,Math.round(r.iv*r.ef*1.3));r.ef=Math.min(3,r.ef+.1)}
  r.due=addDays(today(),r.iv);save()}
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
    const L=box.querySelector('#hpLearn');if(L)L.onclick=()=>{st.hSur=ref(por.a).s;st.hHide=true;save();renderHifz();setTimeout(()=>{const el=$(`#hList .ay[data-a="${por.a}"]`);el&&el.scrollIntoView({block:'center',behavior:'smooth'});for(let i=por.a;i<=por.b;i++){const c=$(`#hList .ay[data-a="${i}"]`);c&&(c.style.borderColor='var(--gold)')}},60)};
    const S=box.querySelector('#hpListen');if(S)S.onclick=()=>{A.repOv=3;A.playFrom(por.a,por.b);toast('تكرار كل آية ٣ مرات لهذا الورد فقط')};
    const D=box.querySelector('#hpDone');if(D)D.onclick=()=>{const m=new Set(st.mem);for(let i=por.a;i<=por.b;i++){m.add(i);stamp('mem',i,1)}st.mem=[...m];st.hp.today.done=true;save();toast('سُجّل الحفظ، وستدخل صفحاته جدول المراجعة');renderHifz()}}
  box.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{srsRate(+x.dataset.p,+x.dataset.r);toast('سُجّلت المراجعة');renderHifz()});
  box.querySelectorAll('[data-o]').forEach(x=>x.onclick=()=>openAyah(pageAyahs(+x.dataset.o)[0]));
}

// ---------- SYNC (Supabase: email magic link, one row per user, field-wise merge) ----------
const SB={url:'https://frwkdyqjkjorvytszmjf.supabase.co',key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZyd2tkeXFqa2pvcnZ5dHN6bWpmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMDY2NTUsImV4cCI6MjExMjg4MjY1NX0.1gUJQWJSx-mJsJ-WfaAX8MOKBdWGiSDtW-JQPYebLk8'}; // public anon key: access is enforced by RLS
let sbc=null,sbUser=null,syncT=null,syncing=false;
const uniq=a=>[...new Set(a)];
function mergeState(L,R){const o=Object.assign({},(R._t||0)>(L._t||0)?R:L);
  const lc=L.ct||{},rc=R.ct||{};o.ct=Object.assign({},rc);for(const [k,v] of Object.entries(lc))if(!o.ct[k]||v[0]>=o.ct[k][0])o.ct[k]=v;
  const pick=(kind,id,inL,inR)=>{const a=lc[kind+':'+id],b=rc[kind+':'+id];if(a&&(!b||a[0]>=b[0]))return a[1]?'L':null;if(b)return b[1]?'R':null;return inL?'L':inR?'R':null};
  for(const k of ['bm','fav','mem']){const Ls=new Set(L[k]||[]),Rs=new Set(R[k]||[]);o[k]=uniq([...Ls,...Rs]).filter(id=>pick(k,id,Ls.has(id),Rs.has(id)))}
  const Ln=L.notes||{},Rn=R.notes||{};o.notes={};for(const id of uniq([...Object.keys(Ln),...Object.keys(Rn)])){const w=pick('notes',id,id in Ln,id in Rn);if(w)o.notes[id]=(w==='L'?Ln[id]:Rn[id])??Ln[id]??Rn[id]}
  o.log={};for(const d of uniq([...Object.keys(L.log||{}),...Object.keys(R.log||{})]))o.log[d]=uniq([...((L.log||{})[d]||[]),...((R.log||{})[d]||[])]);
  o.srs=Object.assign({},R.srs||{});for(const [p,v] of Object.entries(L.srs||{}))if(!o.srs[p]||v.due>o.srs[p].due)o.srs[p]=v;
  const lk=L.kh,rk=R.kh;if(lk&&rk&&lk.start===rk.start&&lk.from===rk.from){o.kh=Object.assign({},lk,{read:uniq([...lk.read,...rk.read])});o.kh.log={};for(const d of uniq([...Object.keys(lk.log||{}),...Object.keys(rk.log||{})]))o.kh.log[d]=Math.max((lk.log||{})[d]||0,(rk.log||{})[d]||0)}
  else o.kh=(lk&&rk)?(lk.start>=rk.start?lk:rk):(lk||rk||null);
  o.hp=L.hp||R.hp||null;return o}
function loadSB(){return new Promise((res,rej)=>{if(window.supabase)return res();const s=document.createElement('script');s.src='lib/supabase.min.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
async function syncInit(){if(!SB.url||!SB.key)return;try{await loadSB();sbc=window.supabase.createClient(SB.url,SB.key,{auth:{persistSession:true,detectSessionInUrl:true}});
  const {data}=await sbc.auth.getSession();sbUser=data.session?.user||null;sbc.auth.onAuthStateChange((_e,s)=>{const was=sbUser;sbUser=s?.user||null;if(sbUser&&!was)syncNow();renderSync()});if(sbUser)syncNow();renderSync()}catch(e){console.warn('sync init',e)}}
async function syncNow(manual){if(!sbc||!sbUser||syncing)return;syncing=true;renderSync();
  try{let done=false;
    for(let attempt=0;attempt<4&&!done;attempt++){ // read → merge → compare-and-swap write; retry if another device wrote in between
      const {data,error}=await sbc.from('rahl_state').select('data,rev').eq('user_id',sbUser.id).maybeSingle();if(error)throw error;
      const merged=data?.data?mergeState(st,Object.assign(sanitize(data.data),{ct:data.data.ct||{}})):st;
      const {data:rev,error:e2}=await sbc.rpc('rahl_push',{p_data:merged,p_base:data?data.rev:null});if(e2)throw e2;
      if(rev!==null){Object.assign(st,merged);st._t=Date.now();done=true}}
    if(!done)throw new Error('conflict');
    st._synced=Date.now();flush();if(manual)toast('تمت المزامنة');route()}catch(e){console.warn(e);if(manual)toast('تعذّرت المزامنة — تحقق من الاتصال')}
  syncing=false;renderSync()}
addEventListener('online',()=>{if(sbUser)syncNow()});
function syncSoon(){if(!sbUser)return;clearTimeout(syncT);syncT=setTimeout(()=>syncNow(),8000)}
function renderSync(){const b=$('#syncBox');if(!b)return;
  if(!SB.url){b.innerHTML='<p class="tag" style="margin:0;line-height:1.8">تتيح المزامنة حفظ إشاراتك وملاحظاتك وتقدّمك في حساب، فتنتقل معك بين الجوال والحاسوب. <b>جاهزة برمجياً، وتُفعَّل بعد ربط قاعدة البيانات.</b> حتى ذلك الحين استخدم «نسخة احتياطية» أدناه.</p>';return}
  if(!sbUser){b.innerHTML=`<p class="tag" style="margin:0 0 10px;line-height:1.7">أدخل بريدك، يصلك رابط دخول دون كلمة مرور. بعد الدخول تُدمج بيانات هذا الجهاز مع حسابك دون حذف شيء.</p>
    <div class="row"><input type="email" id="sbMail" placeholder="بريدك الإلكتروني" style="flex:1;min-width:200px" autocomplete="email" dir="ltr"><button class="btn pri" id="sbGo">أرسل رابط الدخول</button></div>`;
    b.querySelector('#sbGo').onclick=async()=>{const m=b.querySelector('#sbMail').value.trim();if(!/^\S+@\S+\.\S+$/.test(m)){toast('بريد غير صحيح');return}
      const {error}=await sbc.auth.signInWithOtp({email:m,options:{emailRedirectTo:APP_URL}});toast(error?'تعذّر الإرسال: '+error.message:'أُرسل الرابط — افتح بريدك على هذا الجهاز')};return}
  const last=st._synced?new Intl.DateTimeFormat('ar-u-nu-arab',{hour:'numeric',minute:'2-digit',day:'numeric',month:'short'}).format(st._synced):'—';
  b.innerHTML=`<div class="row" style="justify-content:space-between"><span><b dir="ltr">${esc(sbUser.email||'')}</b><br><span class="tag">آخر مزامنة: ${last}${syncing?' · جارٍ…':''}</span></span><span class="row"><button class="btn" id="sbNow">مزامنة الآن</button><button class="btn" id="sbOut">خروج</button></span></div>`;
  b.querySelector('#sbNow').onclick=()=>syncNow(true);b.querySelector('#sbOut').onclick=async()=>{await sbc.auth.signOut();sbUser=null;renderSync();toast('سُجّل الخروج — بياناتك باقية على هذا الجهاز')}}

// ---------- boot ----------
async function load(){
  const r=await fetch('quran.json');const total=+r.headers.get('content-length')||0;const rd=r.body.getReader();const parts=[];let got=0;
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$('#lbar').style.width=(total?got/total*100:Math.min(95,got/16e3))+'%';$('#lpct').textContent=(got/1048576).toFixed(1)+' م.ب'}
  const buf=new Uint8Array(got);let o=0;for(const p of parts){buf.set(p,o);o+=p.length}
  Q=JSON.parse(new TextDecoder().decode(buf));nA=Q.a.length;W2A=new Uint16Array(Q.w.length);
  for(let i=0;i<nA;i++)W2A.fill(i,Q.a[i],aEnd(i));
  // integrity checks
  let pg15=0;for(let p=0;p<604;p++){const s0=Q.p[p],e0=p<603?Q.p[p+1]:Q.w.length;let n=0;for(let k=bs(Q.l,s0);k<Q.l.length&&Q.l[k]<e0;k++)n++;Q.s.forEach((x,si)=>{if(x>=s0&&x<e0)n+=si===0||si===8?1:2});if(n===15||p<2)pg15++}
  const sumA=Q.S.reduce((n,s)=>n+s[3],0);
  checks=[['عدد السور',ar(Q.S.length),Q.S.length===114],['عدد الآيات',ar(nA),nA===6236&&sumA===6236],['عدد الصفحات',ar(Q.p.length),Q.p.length===604],['صفحات من ١٥ سطراً',ar(pg15)+' / ٦٠٤',pg15===604],['الأجزاء والأحزاب',ar(Q.j.length)+' / '+ar(Q.h.length),Q.j.length===30&&Q.h.length===60],['مواضع السجود',ar(Q.sj.length),Q.sj.length===15]];
  try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(Q.w.join('\n')));const hex=[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');checks.push(['بصمة النص SHA-256',hex.slice(0,12)+'…',hex===Q.sha])}catch(e){checks.push(['بصمة النص SHA-256','غير متاحة',true])}
  if(document.fonts){try{await document.fonts.load('30px Hafs','بِسۡمِ')}catch(e){}}
  applyTheme();route();syncInit();const L=$('#load');L.style.opacity=0;setTimeout(()=>L.remove(),320);
}
window.addEventListener('hashchange',route);
if(!import.meta.env.DEV&&'serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&!/claude/.test(location.hostname)){navigator.serviceWorker.register('sw.js').catch(()=>{})}
load().catch(e=>{$('#load').querySelector('div').innerHTML='<b>رَحْل</b><p>تعذّر تحميل نص المصحف. أعد فتح الصفحة.</p>';console.error(e)});
}
