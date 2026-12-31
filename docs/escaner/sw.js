// Siempre pide la versión nueva; si no hay internet usa la última guardada.
const C='escaner-1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;const k=u.origin+u.pathname;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(k,c)).catch(()=>{}))}return r}).catch(async x=>{const r=await caches.match(k);if(r)return r;throw x}))});
