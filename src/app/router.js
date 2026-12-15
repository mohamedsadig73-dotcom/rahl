// @ts-nocheck
import { renderDiag } from '../features/diag/ui';
// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.
import { $$ } from './context';
import { renderHome } from '../features/home/ui';
import { renderMushaf } from '../features/mushaf/ui';
import { renderHifz } from '../features/hifz/ui';
import { renderAccount } from '../features/account/ui';
import { A, renderListen } from '../features/audio/ui';
import { renderPrayer } from '../features/prayer/ui';
// ---------- routing ----------
const views=['home','mushaf','listen','hifz','account','prayer','diag'];
function route(){let v=location.hash.slice(1);if(!views.includes(v))v='home';
  $$('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  $$('nav.tab a').forEach(a=>a.classList.toggle('on',a.dataset.v===(v==='prayer'?'home':v)));
  if(v==='home')renderHome(); if(v==='mushaf')renderMushaf(); if(v==='hifz')renderHifz(); if(v==='account')renderAccount(); if(v==='listen')renderListen(); if(v==='prayer')renderPrayer(); if(v==='diag')renderDiag();
  if(A.cur>=0)A.ui();
  window.scrollTo(0,0)}
const go=v=>{if(location.hash==='#'+v)route();else location.hash=v};

export { views, route, go };
