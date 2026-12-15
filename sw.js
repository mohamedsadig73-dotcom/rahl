// Rahl service worker: app shell offline, tafsir cached on use, recitations served from the audio cache when downloaded.
const SHELL='noor-shell-v4', DATA='noor-data-v1', AUDIO='noor-audio-v1';
const CORE=['./','index.html','quran.json','imla.json','hafs.ttf','manifest.json','icon-192.png','icon-512.png','lib/adhan.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('noor-shell')&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.hostname==='everyayah.com'){e.respondWith(caches.open(AUDIO).then(c=>c.match(e.request.url)).then(r=>r||fetch(e.request)));return}
  if(e.request.method!=='GET')return;
  if(u.origin===location.origin&&u.pathname.includes('/t/')){e.respondWith(caches.open(DATA).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}));return}
  if(u.origin===location.origin){e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(hit=>{const net=fetch(e.request).then(r=>{if(r.ok)caches.open(SHELL).then(c=>c.put(e.request,r.clone()));return r}).catch(()=>hit);return hit||net}));return}
  if(u.hostname.endsWith('gstatic.com')||u.hostname.endsWith('googleapis.com')){e.respondWith(caches.open(SHELL).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);c.put(e.request,r.clone());return r}))}
});
