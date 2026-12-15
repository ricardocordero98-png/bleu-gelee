// Bleu Gelée · service worker
// Guarda una copia de la app para que abra aunque la señal esté mala o GitHub no responda.
const CACHE='bleu-gelee-v2';
const SHELL=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png',
 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js'];

self.addEventListener('install',e=>{
 self.skipWaiting();
 e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})))));
});
self.addEventListener('activate',e=>e.waitUntil(
 caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));

// Red primero (máx. 4 s); si no contesta, usa la copia guardada.
function netFirst(req,key){
 return new Promise(resolve=>{
  let done=false;
  const fallback=()=>caches.match(key||req,{ignoreSearch:true}).then(r=>r||caches.match('index.html'));
  const t=setTimeout(()=>fallback().then(r=>{if(r&&!done){done=true;resolve(r)}}),4000);
  fetch(req).then(res=>{
   if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(key||req,copy))}
   if(!done){done=true;clearTimeout(t);resolve(res)}
  }).catch(()=>fallback().then(r=>{if(!done){done=true;clearTimeout(t);resolve(r||Response.error())}}));
 });
}
self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(req.mode==='navigate'){e.respondWith(netFirst(req,'index.html'));return}
 if(url.origin===location.origin){e.respondWith(netFirst(req));return}
 if(url.hostname==='cdn.jsdelivr.net'){
  e.respondWith(caches.match(req).then(r=>r||fetch(req).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(req,c))}return res})));
 }
 // Supabase y lo demás: directo a internet, sin caché.
});

self.addEventListener('push',e=>{
let d={};try{d=e.data?e.data.json():{}}catch(_){d={body:e.data&&e.data.text()}}
e.waitUntil(self.registration.showNotification(d.title||'Bleu Gelée',{body:d.body||'',tag:d.tag||undefined,icon:'icon-192.png',badge:'icon-192.png',data:{url:'./'}}));
});
self.addEventListener('notificationclick',e=>{
e.notification.close();
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{
for(const c of cs){if('focus' in c)return c.focus()}
return self.clients.openWindow('./');
}));
});
