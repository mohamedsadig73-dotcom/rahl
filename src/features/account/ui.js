// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $, $$, aText, ar, copy, esc, flush, ref, refTxt, sName, sanitize, save, st, toast, today } from '../../app/context';
import { streak } from '../home/ui';
import { renderSync } from './sync-ui';
import { openAyah } from '../mushaf/ui';
import { eraseDevice } from './erase.js';
import { syncStop } from './sync-ui';
// ---------- ACCOUNT ----------
let checks=[];
function setChecks(c){checks=c}
function renderAccount(){
  const days=Object.keys(st.log).filter(k=>st.log[k].length);$('#aPages').textContent=ar(days.reduce((n,k)=>n+st.log[k].length,0));$('#aDays').textContent=ar(days.length);$('#aStreak').textContent=ar(streak());
  const lst=(arr,empty)=>arr.length?[...arr].sort((a,b)=>a-b).map(i=>`<button class="li" data-a="${i}"><span class="q">${esc(aText(i))}</span><small>${esc(sName(ref(i).s))} ${ar(ref(i).n)}</small></button>`).join(''):`<p class="empty">${empty}</p>`;
  $('#aBm').innerHTML=lst(st.bm,'لا توجد إشارات بعد — اضغط على أي آية ثم «إشارة».');
  $('#aFav').innerHTML=lst(st.fav,'أضف آياتك المفضلة من قائمة الآية في المصحف.');
  const nk=Object.keys(st.notes).map(Number);$('#aNotes').innerHTML=nk.length?nk.sort((a,b)=>a-b).map(i=>`<button class="li" data-a="${i}" style="flex-direction:column;align-items:stretch"><small>${esc(refTxt(i))}</small><span style="font-size:15px;white-space:pre-wrap">${esc(st.notes[i])}</span></button>`).join(''):'<p class="empty">لا ملاحظات بعد.</p>';
  // empty lists: one short line instead of three empty headings
  const nb=st.bm.length,nf=st.fav.length,nn=nk.length;
  $('#aBmSec').hidden=!nb;$('#aFavSec').hidden=!nf;$('#aNotesSec').hidden=!nn;$('#aEmpty').hidden=!!(nb||nf||nn);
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

// ---------- erase this device's data (inline confirmation, no browser dialog) ----------
const wipeOpen=(on)=>{$('#wipeBox').hidden=!on;$('#wipeAsk').setAttribute('aria-expanded',String(on));if(on)$('#wipeDo').focus()};
$('#wipeAsk').onclick=()=>wipeOpen($('#wipeBox').hidden);
$('#wipeNo').onclick=()=>{wipeOpen(false);$('#wipeAsk').focus()};
$('#wipeDo').onclick=async()=>{const b=$('#wipeDo');b.disabled=true;b.textContent='جارٍ المسح…';syncStop();
  const serverOk=await eraseDevice();
  try{sessionStorage.setItem('rahl.erased',serverOk?'1':'notify')}catch(e){/* ignore */}
  history.replaceState(null,'','#account');location.reload()};
// after the reload: say what happened
try{const e=sessionStorage.getItem('rahl.erased');if(e){sessionStorage.removeItem('rahl.erased');setTimeout(()=>e==='account'?toast('حُذف حسابك ومُسحت بياناتك من هذا الجهاز',4000):e==='1'?toast('مُسحت بياناتك من هذا الجهاز',3000):toast('مُسحت بياناتك من هذا الجهاز. تعذّر الوصول إلى خادم التنبيهات الآن؛ أُلغي الاشتراك، فيحذف الخادم بياناته عند أول محاولة إرسال.',6000),400)}}catch(e){/* ignore */}

export { checks, setChecks, renderAccount, applyTheme };
