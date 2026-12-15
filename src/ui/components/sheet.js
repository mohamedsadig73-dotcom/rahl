// @ts-nocheck
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $, $$ } from '../../app/context';
// ---------- sheet ----------
function sheet(title,html,after){$('#sheet').classList.remove('big');$('#shT').textContent=title;$('#shB').innerHTML=html;$('#sheet').classList.add('on');$('#scrim').classList.add('on');$('#shB').scrollTop=0;after&&after($('#shB'))}
function closeSheet(){$('#sheet').classList.remove('on');$('#scrim').classList.remove('on');$$('.w.sel').forEach(e=>e.classList.remove('sel'))}
$('#shX').onclick=closeSheet;$('#scrim').onclick=closeSheet;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
const soon=name=>sheet(name,`<p style="margin:0 0 14px">هذه الميزة ضمن المراحل القادمة من بناء «رَحْل»، وستعتمد على مصادر موثّقة ومنسوبة لأصحابها.</p><div class="soon" style="display:inline-block">قيد التطوير</div>`);

export { sheet, closeSheet, soon };
