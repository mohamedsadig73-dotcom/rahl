// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { TAF, groupRange, tafsirHtml, tafsirUrl } from './';
import { $, Q, aText, ar, copy, esc, mark, nA, ref, refTxt, sName, save, st } from '../../app/context';
import { sheet } from '../../ui/components/sheet';
// ---------- TAFSIR ----------
// TAF: features/tafsir
const TCACHE=new Map();
async function tGet(k,s){const key=k+s;if(!TCACHE.has(key))TCACHE.set(key,fetch(tafsirUrl(k,s)).then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{TCACHE.delete(key);throw e}));return TCACHE.get(key)}
const tFmt=t=>tafsirHtml(t,esc,ar);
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
    const n=r.n-1, g=d.m[n];const [a0,a1]=groupRange(d.m,n);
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

export { TCACHE, tGet, tFmt, tState, openTafsir };
