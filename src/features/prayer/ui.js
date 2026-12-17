// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $, $$, Q, ar, esc, save, st, toast } from '../../app/context';
import { CITIES, METHODS, PN, TZM, defaultPrayer, headingOf, nextPrayer as nextPrayerL, prTimes as prTimesL, qibla as qiblaL, qiblaTurn, ymdIn } from './';
import { go } from '../../app/router';
// ---------- PRAYER TIMES & QIBLA ----------
// CITIES, METHODS, TZM: features/prayer
st.pr=Object.assign(defaultPrayer(),st.pr||{});
// PN: features/prayer
const hasAdhan=()=>typeof adhan!=='undefined';
// ymdIn: features/prayer
const prTimes=day=>prTimesL(adhan,st.pr,day);
const tfmt=d=>new Intl.DateTimeFormat('ar-u-nu-arab',{hour:'numeric',minute:'2-digit',timeZone:st.pr.tz}).format(d);
const nextPrayer=()=>nextPrayerL(adhan,st.pr);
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
  const q=qiblaL(adhan,p.lat,p.lng);qibDeg=q;$('#needle').setAttribute('transform',`rotate(${q.toFixed(1)} 100 100)`);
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
function onOrient(e){const hd=headingOf(e);if(hd==null)return;
  $('#rose').style.transform=`rotate(${-hd}deg)`;const diff=qiblaTurn(qibDeg,hd);
  $('#qTxt').textContent=Math.abs(diff)<5?'أنت الآن باتجاه القبلة ✓':(diff>0?'استدر يميناً ':'استدر يساراً ')+ar(Math.round(Math.abs(diff)))+'°'}
$('#qCompass').onclick=async()=>{if(compassOn)return;try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted'){toast('لم يُسمح باستخدام البوصلة');return}}
  addEventListener('deviceorientationabsolute',onOrient);addEventListener('deviceorientation',onOrient);compassOn=true;$('#qCompass').textContent='البوصلة تعمل';
  setTimeout(()=>{if($('#rose').style.transform==='')$('#qTxt').textContent='لم يُعثر على حسّاس بوصلة في هذا الجهاز. استخدم الدرجة المكتوبة مع بوصلة أخرى.'},3000)}catch(e){toast('البوصلة غير متاحة')}};
$('#prayCard').onclick=()=>go('prayer');$('#qBtn').onclick=()=>{go('prayer');setTimeout(()=>$('#qibla').scrollIntoView({block:'start'}),80)};
setInterval(()=>{const v=location.hash.slice(1)||'home';if(v==='home'&&Q)renderPrayCard();if(v==='prayer'&&Q)renderPrayer()},30000);

export { hasAdhan, prTimes, tfmt, nextPrayer, leftTxt, renderPrayCard, qibInit, renderPrayer, setCity, compassOn, qibDeg, onOrient };
