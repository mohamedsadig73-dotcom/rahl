// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { dailyIdx as dailyIdxL, pagesWord as pagesWordL, streak as streakL } from '../mushaf';
import { $, $$, Q, QX, aText, ar, copy, esc, juzOfW, mark, ref, refTxt, sName, save, st, today } from '../../app/context';
import { khStat, renderKh } from '../khatmah/ui';
import { renderPrayCard } from '../prayer/ui';
import { go } from '../../app/router';
import { openAyah, openSurah } from '../mushaf/ui';
import { openTafsir } from '../tafsir/ui';
// ---------- HOME ----------
// DAILY: features/mushaf
const dailyIdx=()=>dailyIdxL(QX);
const streak=()=>streakL(st.log);
const pagesWord=n=>pagesWordL(n,ar);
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
  // shown only when there is something to show: «تابع القراءة» above already covers a first visit
  $('#recentBox').hidden=!st.recent.length;
  $('#recent').innerHTML=st.recent.map(s=>`<button class="chip" data-s="${s}">${esc(sName(s))}</button>`).join('');
}
$('#contBtn').onclick=()=>go('mushaf');
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$('#tafsirQk').onclick=()=>openTafsir(st.ayah);
$('#dailyOpen').onclick=()=>openAyah(dailyIdx());
$('#dailyCopy').onclick=()=>{const i=dailyIdx();copy(aText(i)+' ['+refTxt(i)+']')};
$('#gMinus').onclick=()=>{st.goal=Math.max(1,st.goal-1);save();renderHome()};
$('#gPlus').onclick=()=>{st.goal=Math.min(60,st.goal+1);save();renderHome()};
$('#recent').onclick=e=>{const b=e.target.closest('[data-s]');if(b)openSurah(+b.dataset.s)};

export { dailyIdx, streak, pagesWord, renderHome };
