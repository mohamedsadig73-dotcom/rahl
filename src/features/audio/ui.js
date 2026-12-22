// @ts-nocheck
import { ENV } from '../../app/env';
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $, $$, Q, W2A, aText, ar, esc, mark, nA, pageOfA, ref, refTxt, sName, save, st, toast } from '../../app/context';
import { renderFlow, renderPage } from '../mushaf/ui';
import { go } from '../../app/router';
import { surOf } from '../../app/context';
import { streamSupported, createStream } from './stream';
import { predict } from './plan';
import { classifyPause, shouldResume, expired } from './resume';
// ---------- AUDIO ----------
// app icon for the media notification / lock screen (otherwise Android shows the browser's icon)
const ARTWORK=[{src:new URL('icon-192.png',document.baseURI).href,sizes:'192x192',type:'image/png'},{src:new URL('icon-512.png',document.baseURI).href,sizes:'512x512',type:'image/png'}];
const RECITERS=[['Alafasy_128kbps','مشاري راشد العفاسي'],['Husary_128kbps','محمود خليل الحصري'],['Abdul_Basit_Murattal_192kbps','عبد الباسط عبد الصمد (مرتل)'],['Minshawy_Murattal_128kbps','محمد صديق المنشاوي (مرتل)'],['MaherAlMuaiqly128kbps','ماهر المعيقلي'],['Abdurrahmaan_As-Sudais_192kbps','عبد الرحمن السديس'],['Saood_ash-Shuraym_128kbps','سعود الشريم'],['Ghamadi_40kbps','سعد الغامدي']];
const AU='https://everyayah.com/data/';
const ap=st.audio=Object.assign({rec:RECITERS[0][0],rep:1,rng:1,spd:1,bas:true,fol:true,cont:false},st.audio||{});
const pad=n=>String(n).padStart(3,'0');
const aUrl=(i,rec=ap.rec)=>{const r=ref(i);return `${AU}${rec}/${pad(r.s+1)}${pad(r.n)}.mp3`};
const BASM_URL=rec=>`${AU}${rec}/001001.mp3`;
const au=$('#au'), au2=$('#au2');
const A={repOv:0,retried:false,skips:0,cur:-1,from:0,to:0,playing:false,repLeft:0,rngLeft:0,inBas:false,sleepAt:0,sleepEnd:false,failed:false,intr:null,
  playFrom(i,to){const s=ref(i).s;this.from=i;this.to=to??(Q.S[s][4]+Q.S[s][3]-1);this.rngLeft=ap.rng-1;this.start(i)},
  start(i){this.intr=null;stopProbe();this.cur=i;this.repLeft=(this.repOv||ap.rep)-1;const r=ref(i);
    const needBas=ap.bas&&r.n===1&&r.s!==0&&r.s!==8;this.inBas=needBas;this.load(needBas?BASM_URL(ap.rec):aUrl(i));this.ui();hl()},
  load(src){this.curSrc=src;au.playbackRate=ap.spd;const blocked=e=>{if(e&&e.name==='NotAllowedError'){this.playing=false;this.ui();toast('اضغط تشغيل للمتابعة')}};
    if(useStream){this.playing=true;STREAM.play(src).catch(blocked);return} // S9: continuous stream
    au.src=src;au.playbackRate=ap.spd;const p=au.play();this.playing=true;if(p)p.catch(blocked);this.preload()},
  preload(){const n=this.nextIdx();if(n>=0)au2.src=aUrl(n)},
  nextIdx(){if(this.cur<this.to)return this.cur+1;if(this.rngLeft!==0)return this.from;if(ap.cont&&this.cur+1<nA)return this.cur+1;return -1},
  ended(){if(this.inBas){this.inBas=false;this.load(aUrl(this.cur));this.ui();hl();return}
    if(this.sleepEnd&&this.cur>=this.to){this.stop();toast('انتهت السورة — أُوقفت التلاوة');return}
    if(this.repLeft!==0){this.repLeft--;this.load(aUrl(this.cur));return}
    if(this.cur<this.to){this.start(this.cur+1);return}
    if(this.rngLeft!==0){this.rngLeft--;this.start(this.from);return}
    if(ap.cont&&this.cur+1<nA){const s=ref(this.cur+1).s;this.from=this.cur+1;this.to=Q.S[s][4]+Q.S[s][3]-1;this.start(this.cur+1);return}
    this.playing=false;this.repOv=0;st.ayah=this.cur;this.cur=-1;this.ui();hl();toast('اكتملت التلاوة')},
  toggle(){this.intr=null;stopProbe();if(this.cur<0){this.playFrom(st.ayah);return}if(au.paused){au.play().catch(()=>this.fail());this.playing=true}else{au.pause();this.playing=false}this.ui()},
  step(d){if(this.cur<0)return;const n=Math.min(nA-1,Math.max(0,this.cur+d));if(n>this.to||n<this.from){const s=ref(n).s;this.from=Q.S[s][4];this.to=Q.S[s][4]+Q.S[s][3]-1}this.start(n)},
  stop(){this.intr=null;stopProbe();au.pause();au.removeAttribute('src');if(STREAM)STREAM.reset();this.playing=false;this.cur=-1;this.repOv=0;this.sleepAt=0;this.sleepEnd=false;this.ui();hl()},
  onErr(){if(this.cur<0)return;
    if(!this.retried&&navigator.onLine){this.retried=true;const src=this.curSrc;setTimeout(()=>{if(this.cur>=0&&this.curSrc===src)this.load(src)},900);return}
    this.retried=false;this.skips++;if(this.skips>=3||!navigator.onLine){this.skips=0;this.fail();return}
    toast('تعذّر تحميل هذه الآية — تم تخطيها');this.inBas=false;this.repLeft=0;this.ended()},
  fail(){this.playing=false;this.failed=true;au.pause();this.ui();
    if(this.cur>=0){this.intr={kind:'network',at:Date.now()};startProbe()} // resume by itself when the connection returns
    const msg=/claude/.test(location.hostname)?'التلاوة لا تعمل داخل معاينة Claude لأنها تمنع تحميل الصوت من الإنترنت؛ افتح التطبيق من رابطه على GitHub Pages.':!navigator.onLine?'لا يوجد اتصال بالإنترنت. للاستماع دون اتصال حمّل السورة مسبقاً من «الاستماع دون اتصال».':'تعذّر الوصول إلى خادم التلاوات (EveryAyah). حاول بعد قليل أو اختر قارئاً آخر.';
    $('#lNotice').hidden=false;$('#lNotice').textContent=msg;toast('تعذّر تشغيل الصوت')},
  // resume after an interruption the listener did not make (see resume.ts)
  resume(how){const i=this.intr;this.intr=null;stopProbe();if(!i||this.cur<0)return;
    if(i.kind==='network'){this.failed=false;$('#lNotice').hidden=true;this.start(this.cur);toast('عاد الاتصال — استُؤنفت التلاوة')}
    else{const p=au.play();this.playing=true;this.ui();toast('استُؤنفت التلاوة');if(p)p.catch(e=>{this.playing=false;this.ui();if(e&&e.name==='NotAllowedError')toast('اضغط تشغيل للمتابعة')})}
    au.dispatchEvent(new CustomEvent('rahl:resume',{detail:i.kind+' ← '+how}))},
  ui(){const on=this.cur>=0, i=on?this.cur:st.ayah, r=ref(i);
    const ic=this.playing?'<rect x="7" y="5" width="3.5" height="14" rx="1"/><rect x="13.5" y="5" width="3.5" height="14" rx="1"/>':'<path d="M8 5v14l11-7Z"/>';
    $('#aPlayIc').innerHTML=ic;$('#mPPic').innerHTML=ic;$('#aPlay').setAttribute('aria-label',this.playing?'إيقاف مؤقت':'تشغيل');
    $('#disc').classList.toggle('spin',this.playing);
    $('#lName').textContent=sName(r.s);$('#lText').innerHTML=esc(aText(i))+` <span class="am">${mark(r.n)}</span>`;
    $('#lRef').textContent=(this.inBas?'البسملة · ':'')+refTxt(i);
    $('#lQari').textContent=(RECITERS.find(x=>x[0]===ap.rec)||RECITERS[0])[1]+((this.repOv||ap.rep)>1?` · تكرار ${(this.repOv||ap.rep)<0?'∞':ar(this.repOv||ap.rep)}`:'');
    const v=location.hash.slice(1)||'home';$('#mini').hidden=!on||v==='listen';
    $('#mTn').textContent=sName(r.s)+' · '+ar(r.n);$('#mTs').textContent=(RECITERS.find(x=>x[0]===ap.rec)||RECITERS[0])[1];
    if('mediaSession' in navigator&&on){try{navigator.mediaSession.metadata=new MediaMetadata({title:'سورة '+sName(r.s)+' — '+ar(r.n),artist:(RECITERS.find(x=>x[0]===ap.rec)||RECITERS[0])[1],album:'رَحْل',artwork:ARTWORK})}catch(e){}}}
};
function hl(){$$('#stage .w.play').forEach(e=>e.classList.remove('play'));if(A.cur<0||A.inBas)return;
  const onM=$('#v-mushaf').classList.contains('on');
  if(onM&&ap.fol&&st.mode==='page'&&pageOfA(A.cur)!==st.page){st.page=pageOfA(A.cur);st.ayah=A.cur;renderPage();return}
  if(onM&&ap.fol&&st.mode==='flow'&&ref(A.cur).s!==ref(st.ayah).s){st.ayah=A.cur;renderFlow();return}
  const els=$$(`#stage .w[data-a="${A.cur}"]`);els.forEach(e=>e.classList.add('play'));
  if(onM&&ap.fol&&els[0]){const r=els[0].getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-160)els[0].scrollIntoView({block:'center',behavior:'smooth'})}}
// ---------- S9: continuous stream transport ----------
const STREAM=streamSupported()?createStream(au,{
  ahead:k=>A.cur<0?[]:predict({cur:A.cur,from:A.from,to:A.to,repLeft:A.repLeft,rngLeft:A.rngLeft,inBas:A.inBas,sleepEnd:A.sleepEnd},
    {rep:A.repOv||ap.rep,bas:ap.bas,cont:ap.cont,nA,S:Q.S,surOf,ayahUrl:i=>aUrl(i),basmalaUrl:BASM_URL(ap.rec)},k),
  boundary:()=>{A.ended();if(A.cur<0||!A.playing){au.pause();if(A.cur<0){STREAM.reset();au.removeAttribute('src')}}}, // recitation finished: close the stream
  started:src=>{A.retried=false;A.skips=0;$('#lNotice').hidden=true;au.dispatchEvent(new CustomEvent('rahl:segment',{detail:src}))},
  error:src=>{if(A.cur>=0&&A.curSrc===src)A.onErr()},
  unusable:e=>{useStream=false;STREAM.reset();au.removeAttribute('src');au.dispatchEvent(new CustomEvent('rahl:mode',{detail:'file — '+((e&&e.message)||'stream unavailable')}));if(A.cur>=0&&A.curSrc)A.load(A.curSrc)},
}):null;
let useStream=!!STREAM;
const replan=()=>{if(STREAM&&useStream&&A.cur>=0)STREAM.replan()};
const audioMode=()=>useStream?'stream':'file';
au.addEventListener('ended',()=>{if(!(STREAM&&STREAM.active()))A.ended()});
au.addEventListener('error',()=>{if(au.getAttribute('src'))A.onErr()});
au.addEventListener('playing',()=>{if(!(STREAM&&STREAM.active()))au.dispatchEvent(new CustomEvent('rahl:segment',{detail:A.curSrc}));A.retried=false;A.skips=0;$('#lNotice').hidden=true;if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing'});
au.addEventListener('pause',()=>{if('mediaSession' in navigator)navigator.mediaSession.playbackState='paused';
  const at=Date.now();setTimeout(()=>{ // settle: a pause followed by the next ayah's play is a track change, not an interruption
    const i=classifyPause({appPlaying:A.playing,cur:A.cur,paused:au.paused,ended:au.ended,now:at,lastDeviceChange:lastDev});if(!i)return;
    A.playing=false;A.intr=i;A.ui();au.dispatchEvent(new CustomEvent('rahl:interrupt',{detail:i.kind}));
    if(i.kind==='route')toast('توقفت التلاوة بعد تغيّر السماعة — اضغط تشغيل للمتابعة')},700)});
// ---------- auto-resume after an interruption ----------
let lastDev=0,probeT=0;
try{navigator.mediaDevices&&navigator.mediaDevices.addEventListener('devicechange',()=>{lastDev=Date.now();
  if(A.intr&&A.intr.kind==='system'&&Math.abs(lastDev-A.intr.at)<=2000){A.intr={kind:'route',at:A.intr.at};au.dispatchEvent(new CustomEvent('rahl:interrupt',{detail:'route'}))}})}catch(e){}
function tryResume(tr){const i=A.intr;if(!i)return;const now=Date.now();if(expired(i,now)){A.intr=null;stopProbe();return}if(A.cur>=0&&shouldResume(i,tr,now))A.resume(tr)}
function stopProbe(){if(probeT){clearInterval(probeT);probeT=0}}
function startProbe(){stopProbe();probeT=setInterval(()=>{if(!A.intr||A.intr.kind!=='network'){stopProbe();return}if(expired(A.intr,Date.now())){A.intr=null;stopProbe();return}
  if(navigator.onLine&&A.cur>=0)fetch(aUrl(A.cur),{method:'HEAD',mode:'cors',cache:'no-store'}).then(r=>{if(r.ok)tryResume('probe')}).catch(()=>{})},20000)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tryResume('visible')});
addEventListener('online',()=>tryResume('online'));
au.addEventListener('timeupdate',()=>{$('#lProg').style.width=((STREAM&&STREAM.active())?STREAM.progress()*100:(au.duration?au.currentTime/au.duration*100:0))+'%';
  if(A.sleepAt&&Date.now()>=A.sleepAt){A.stop();toast('انتهى مؤقت النوم')}
  if(A.sleepAt){const m=Math.max(0,Math.ceil((A.sleepAt-Date.now())/60000));$('#slpLeft').textContent='يتوقف بعد '+ar(m)+' دقيقة'}});
// lock-screen / notification controls for recitation (the adhan borrows them while it plays, then calls this again)
function bindMediaSession(){if(!('mediaSession' in navigator))return;const ms=navigator.mediaSession;try{ms.setActionHandler('play',()=>{if(A.cur<0||au.paused)A.toggle()});ms.setActionHandler('pause',()=>{if(!au.paused)A.toggle()});ms.setActionHandler('stop',()=>A.stop());ms.setActionHandler('nexttrack',()=>A.step(1));ms.setActionHandler('previoustrack',()=>A.step(-1))}catch(e){}}
bindMediaSession();
$('#aPlay').onclick=()=>A.toggle();$('#mPP').onclick=()=>A.toggle();
$('#aNext').onclick=()=>A.step(1);$('#aPrev').onclick=()=>A.step(-1);$('#mNx').onclick=()=>A.step(1);
$('#mStop').onclick=()=>A.stop();$('#mT').onclick=()=>go('listen');
$('#mPlay').onclick=()=>{const first=W2A[Q.p[st.page-1]];A.playFrom(st.mode==='page'?Math.max(first,st.ayah):st.ayah)};
const pills=(id,vals,key,lab,after)=>{const el=$(id);const draw=()=>{el.innerHTML=vals.map(v=>`<button data-v="${v}" class="${ap[key]===v?'on':''}">${lab(v)}</button>`).join('')};draw();
  el.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;ap[key]=+b.dataset.v;save();draw();after&&after();replan()}};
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
    slp.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;const v=+b.dataset.v;A.sleepEnd=v===-1;A.sleepT=Date.now();A.sleepAt=v>0?Date.now()+v*60000:0;drawS();replan();if(v>0)$('#slpLeft').textContent='يتوقف بعد '+ar(v)+' دقيقة'};
    const tg=(id,key)=>{const b=$(id);const d=()=>b.classList.toggle('on',ap[key]);d();b.onclick=()=>{ap[key]=!ap[key];save();d();replan()}};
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
  replan();dlStatus()}
// play from the listen tab honours the chosen range
$('#aPlay').onclick=()=>{if(A.cur<0){const s=+$('#lSur').value,base=Q.S[s][4];A.playFrom(base+(+$('#lFrom').value||1)-1,base+(+$('#lTo').value||Q.S[s][3])-1)}else A.toggle()};
// offline download via Cache API (served by sw.js on the hosted version)
const ACACHE=ENV.audioCache;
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

export { bindMediaSession, ARTWORK, audioMode, RECITERS, AU, ap, pad, aUrl, BASM_URL, au, au2, A, hl, pills, inf, listenInit, renderListen, setRange, ACACHE, dlStatus, download };
