// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { renderPlan } from './plan-ui';
import { $, Q, W2A, aText, ar, esc, mark, nA, save, st, stamp } from '../../app/context';
// ---------- HIFZ ----------
function renderHifz(){
  renderPlan();
  const mem=new Set(st.mem);$('#hAy').textContent=ar(mem.size);$('#hPct').textContent=(mem.size/nA*100).toLocaleString('ar-EG',{maximumFractionDigits:mem.size<63?2:1})+'٪';
  $('#hSur').textContent=ar(Q.S.filter(s=>{for(let i=s[4];i<s[4]+s[3];i++)if(!mem.has(i))return false;return true}).length);
  $('#juzg').innerHTML=Q.j.map((w,k)=>{const a0=W2A[w],a1=k<29?W2A[Q.j[k+1]]:nA;let c=0;for(let i=a0;i<a1;i++)if(mem.has(i))c++;const p=Math.round(c/(a1-a0)*100);return `<span style="--p:${p}" class="${p>55?'hi':''}" title="الجزء ${k+1}: ${p}%">${k+1}</span>`}).join('');
  const sel=$('#hSel');if(!sel.options.length)sel.innerHTML=Q.S.map((s,k)=>`<option value="${k}">${ar(k+1)}. ${esc(s[0])}</option>`).join('');
  sel.value=st.hSur;$('#hHide').classList.toggle('on',st.hHide);$('#hPracSum').textContent='سورة '+Q.S[st.hSur][0];
  const s=Q.S[st.hSur];
  if(!$('#hPractice').open){$('#hList').innerHTML='';return}
  let h='';for(let i=s[4];i<s[4]+s[3];i++){const d=mem.has(i);h+=`<div class="ay ${st.hHide&&!d?'hide':''} ${d?'done':''}" data-a="${i}"><div class="q">${esc(aText(i))} <span class="am">${mark(i-s[4]+1)}</span></div><div class="row"><span class="tag">الآية ${ar(i-s[4]+1)}</span><span class="row"><button class="tog" data-h="rev">${st.hHide?'اكشف':'أخفِ'}</button><button class="tog ${d?'on':''}" data-h="mem">${d?'محفوظة ✓':'حفظتها'}</button></span></div></div>`}
  $('#hList').innerHTML=h;
  let all=true;for(let i=s[4];i<s[4]+s[3];i++)if(!mem.has(i)){all=false;break}$('#hAll').textContent=all?'إلغاء تحديد السورة':'تحديد السورة كمحفوظة';
}
// opened before the Quran data has loaded (a quick tap while the app starts): the first render after loading builds the list
$('#hPractice').addEventListener('toggle',()=>{if($('#hPractice').open&&Q)renderHifz()});
$('#hSel').onchange=e=>{st.hSur=+e.target.value;save();renderHifz()};
$('#hHide').onclick=()=>{st.hHide=!st.hHide;save();renderHifz()};
$('#hAll').onclick=()=>{const s=Q.S[st.hSur],mem=new Set(st.mem);let all=true;for(let i=s[4];i<s[4]+s[3];i++)if(!mem.has(i))all=false;for(let i=s[4];i<s[4]+s[3];i++){all?mem.delete(i):mem.add(i);stamp('mem',i,!all)}st.mem=[...mem];save();renderHifz()};
$('#hList').onclick=e=>{const b=e.target.closest('[data-h]'),card=e.target.closest('.ay');if(!card)return;const i=+card.dataset.a;
  if(!b){card.classList.toggle('hide');return}
  if(b.dataset.h==='rev'){card.classList.toggle('hide');b.textContent=card.classList.contains('hide')?'اكشف':'أخفِ'}
  if(b.dataset.h==='mem'){const k=st.mem.indexOf(i);k>=0?st.mem.splice(k,1):st.mem.push(i);stamp('mem',i,k<0);save();renderHifz()}};

export { renderHifz };
