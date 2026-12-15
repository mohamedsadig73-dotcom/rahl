// @ts-nocheck
import { ENV } from './env';
import { moveCaches } from '../core/cachemove';
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { integrityFacts, loadQuranData, textSha } from '../core/quran';
import { $, Q, ar, setQuran } from './context';
import { applyTheme, checks, setChecks } from '../features/account/ui';
import { route } from './router';
import { syncInit } from '../features/account/sync-ui';
// ---------- boot ----------
async function load(){
  const data=await loadQuranData('quran.json',(got,total)=>{$('#lbar').style.width=(total?got/total*100:Math.min(95,got/16e3))+'%';$('#lpct').textContent=(got/1048576).toFixed(1)+' م.ب'});
  setQuran(data);
  // integrity checks
  const f=integrityFacts(Q);
  setChecks([['عدد السور',ar(f.surahs),f.surahs===114],['عدد الآيات',ar(f.ayahs),f.ayahs===6236&&f.ayahSum===6236],['عدد الصفحات',ar(f.pages),f.pages===604],['صفحات من ١٥ سطراً',ar(f.fullPages)+' / ٦٠٤',f.fullPages===604],['الأجزاء والأحزاب',ar(f.juz)+' / '+ar(f.hizb),f.juz===30&&f.hizb===60],['مواضع السجود',ar(f.sajdas),f.sajdas===15]]);
  try{const hex=await textSha(Q);checks.push(['بصمة النص SHA-256',hex.slice(0,12)+'…',hex===Q.sha])}catch(e){checks.push(['بصمة النص SHA-256','غير متاحة',true])}
  if(document.fonts){try{await document.fonts.load('30px Hafs','بِسۡمِ')}catch(e){}}
  applyTheme();route();syncInit();const L=$('#load');L.style.opacity=0;setTimeout(()=>L.remove(),320);
}
window.addEventListener('hashchange',route);
if(!import.meta.env.DEV&&'serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&!/claude/.test(location.hostname)){navigator.serviceWorker.register('sw.js').catch(()=>{})}
// former name (نور): move downloaded recitations and cached tafsir to the rahl-* caches, after the app is up
if(ENV.legacyCaches&&ENV.legacyCaches.length)setTimeout(()=>moveCaches(ENV.legacyCaches).then(r=>{if(r.length)window.dispatchEvent(new CustomEvent('rahl:cachemove',{detail:r}))}).catch(()=>{}),1500);
load().catch(e=>{$('#load').querySelector('div').innerHTML='<b>رَحْل</b><p>تعذّر تحميل نص المصحف. أعد فتح الصفحة.</p>';console.error(e)});
export { load };
