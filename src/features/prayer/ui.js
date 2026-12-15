// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $, $$, Q, ar, esc, save, st, toast } from '../../app/context';
import { CITIES, METHODS, PN, TZM, defaultPrayer, headingOf, nextPrayer as nextPrayerL, prTimes as prTimesL, qibla as qiblaL, qiblaTurn, ymdIn, smoothHeading, unwrap, screenHeading, QIBLA_TOLERANCE, POOR_ACCURACY } from './';
import { go } from '../../app/router';
import { STAGE } from '../../app/env';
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
  $('#qDeg').textContent=ar(Math.round(q))+'°';drawTicks();if(!compassOn)$('#qTxt').textContent=qIntro()}
const qIntro=()=>'اتجاه الكعبة المشرفة من '+(st.pr.mode==='gps'?'موقعك':st.pr.name)+' مقيساً من الشمال الجغرافي باتجاه عقارب الساعة. شغّل البوصلة وضع الجوال مسطحاً، ثم استدر حتى تصل الكعبة إلى المؤشر الذهبي في الأعلى.';
const setCity=i=>{const c=CITIES[i];Object.assign(st.pr,{mode:'city',city:i,name:c[0],lat:c[1],lng:c[2],tz:c[3],method:c[4]});save();renderPrayer();renderPrayCard()};
$('#prCity').onchange=e=>{const i=+e.target.value;if(i>=0)setCity(i)};
$('#prMethod').onchange=e=>{st.pr.method=e.target.value;save();renderPrayer()};
$('#prMadhab').onclick=e=>{const b=e.target.closest('[data-m]');if(b){st.pr.madhab=b.dataset.m;save();renderPrayer()}};
$('#prGps').onclick=()=>{if(!navigator.geolocation){toast('تحديد الموقع غير مدعوم');return}toast('جارٍ تحديد موقعك…');
  navigator.geolocation.getCurrentPosition(pos=>{const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
    Object.assign(st.pr,{mode:'gps',name:'موقعي',lat:+pos.coords.latitude.toFixed(4),lng:+pos.coords.longitude.toFixed(4),tz,method:TZM[tz]||st.pr.method});save();renderPrayer();renderPrayCard();toast('حُدّث الموقع')},
    ()=>toast('لم يُسمح بتحديد الموقع — اختر مدينتك من القائمة'),{enableHighAccuracy:false,timeout:15000,maximumAge:3600000})};
let compassOn=false,qibDeg=0;
// ---------- compass (redesigned): smoothed, short-way rotation, alignment feedback, calibration hint ----------
let ticksDone=false;
function drawTicks(){if(ticksDone)return;const g=$('#qTicks');if(!g)return;ticksDone=true;const P=(a,r)=>[100+r*Math.sin(a*Math.PI/180),100-r*Math.cos(a*Math.PI/180)];let h='';
  for(let a=0;a<360;a+=5){const maj=a%30===0,[x1,y1]=P(a,95),[x2,y2]=P(a,maj?85:90);h+=`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${a===0?'#E8C77F':'#EFE6D2'}" stroke-opacity="${a===0?1:maj?.75:.32}" stroke-width="${maj?1.6:1}" stroke-linecap="round"/>`}
  [[0,'ش'],[90,'ق'],[180,'ج'],[270,'غ']].forEach(([a,t])=>{const [x,y]=P(a,74);h+=`<text x="${x.toFixed(2)}" y="${(y+5).toFixed(2)}" transform="rotate(${a} ${x.toFixed(2)} ${y.toFixed(2)})" text-anchor="middle" font-family="IBM Plex Sans Arabic,sans-serif" font-size="15" font-weight="700" fill="${a===0?'#E8C77F':'#EFE6D2'}">${t}</text>`});
  for(let a=30;a<360;a+=30){if(a%90===0)continue;const [x,y]=P(a,76);h+=`<text x="${x.toFixed(2)}" y="${(y+3).toFixed(2)}" transform="rotate(${a} ${x.toFixed(2)} ${y.toFixed(2)})" text-anchor="middle" font-family="Inter,sans-serif" font-size="8" fill="#EFE6D2" fill-opacity=".55">${ar(a)}</text>`}
  g.innerHTML=h}
let hdS=null,rot=0,aligned=false,gotReading=false,frame=0,lastE=null,poor=false;
const ARW={r:'<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',l:'<svg viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6"/></svg>',ok:'<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'};
let rawHd=null,scrA=0,src='';
function onOrient(e){let hd=headingOf(e);if(hd==null)return;rawHd=hd;src=e.webkitCompassHeading!=null?'iOS':e.type;scrA=(screen.orientation&&screen.orientation.angle)||0;
  if(e.webkitCompassHeading==null)hd=screenHeading(hd,(screen.orientation&&screen.orientation.angle)||0); // Android: correct for a rotated screen
  hdS=smoothHeading(hdS,hd,0.22);gotReading=true;lastE=e;if(!frame)frame=requestAnimationFrame(paint)}
function paint(){frame=0;if(hdS==null)return;rot=unwrap(rot,-hdS);$('#rose').style.transform=`rotate(${rot.toFixed(2)}deg)`;
  const diff=qiblaTurn(qibDeg,hdS),ok=Math.abs(diff)<QIBLA_TOLERANCE,t=$('#qTurn');t.hidden=false;
  if(ok!==aligned){aligned=ok;$('#dial').classList.toggle('aligned',ok);t.classList.toggle('ok',ok);if(ok&&navigator.vibrate)try{navigator.vibrate(35)}catch(_){}}
  t.innerHTML=ok?ARW.ok+'<span>أنت باتجاه القبلة</span>':(diff>0?ARW.r:ARW.l)+`<span>${diff>0?'استدر يميناً':'استدر يساراً'} ${ar(Math.round(Math.abs(diff)))}°</span>`;
  $('#qTxt').textContent='اتجاهك الآن '+ar(Math.round(hdS))+'° — اجعل الجوال مسطحاً بعيداً عن المعادن.';
  if(STAGE==='staging'){const d=$('#qDbg');if(d){d.hidden=false;d.textContent=`فحص: الحسّاس ${Math.round(rawHd)}° · المعروض ${Math.round(hdS)}° · زاوية الشاشة ${scrA}° · المصدر ${src} · القبلة ${qibDeg.toFixed(1)}°`}}
  const acc=lastE&&lastE.webkitCompassAccuracy;const bad=acc!=null&&(acc<0||acc>POOR_ACCURACY);if(bad!==poor){poor=bad;$('#qCal').hidden=!bad}}
function compassStart(){addEventListener('deviceorientationabsolute',onOrient);addEventListener('deviceorientation',onOrient);addEventListener('compassneedscalibration',onCal);
  compassOn=true;const b=$('#qCompass');b.textContent='إيقاف البوصلة';b.setAttribute('aria-pressed','true');
  setTimeout(()=>{if(compassOn&&!gotReading){$('#qTxt').textContent='لم يُعثر على حسّاس بوصلة في هذا الجهاز. استخدم الدرجة المكتوبة مع بوصلة أخرى.'}},3000)}
function compassStop(){removeEventListener('deviceorientationabsolute',onOrient);removeEventListener('deviceorientation',onOrient);removeEventListener('compassneedscalibration',onCal);
  compassOn=false;hdS=null;gotReading=false;aligned=false;poor=false;rot=0;$('#rose').style.transform='';$('#dial').classList.remove('aligned');$('#qTurn').hidden=true;$('#qCal').hidden=true;
  const b=$('#qCompass');b.textContent='تشغيل البوصلة';b.setAttribute('aria-pressed','false');$('#qTxt').textContent=qIntro()}
function onCal(e){if(e&&e.preventDefault)e.preventDefault();poor=true;$('#qCal').hidden=false}
$('#qCompass').onclick=async()=>{if(compassOn){compassStop();return}try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){const r=await DeviceOrientationEvent.requestPermission();if(r!=='granted'){toast('لم يُسمح باستخدام البوصلة');return}}
  compassStart()}catch(e){toast('البوصلة غير متاحة')}};
$('#prayCard').onclick=()=>go('prayer');$('#qBtn').onclick=()=>{go('prayer');setTimeout(()=>$('#qibla').scrollIntoView({block:'start'}),80)};
setInterval(()=>{const v=location.hash.slice(1)||'home';if(v==='home'&&Q)renderPrayCard();if(v==='prayer'&&Q)renderPrayer()},30000);

export { hasAdhan, prTimes, tfmt, nextPrayer, leftTxt, renderPrayCard, qibInit, renderPrayer, setCity, compassOn, qibDeg, onOrient };
