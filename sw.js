const V='carnet-v16';
const SHELL=['./','index.html','style.css?v=16','app.js?v=16','curated.js?v=16','i18n.js?v=16','budget.js?v=16','data/countries.json','data/cities.json?v=16','data/tz.json?v=16','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET')return;
  const mine=u.origin===location.origin, lib=/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com|basemaps\.cartocdn\.com/.test(u.host);
  if(!mine&&!lib)return;
  // réseau d'abord pour l'appli (mises à jour), cache en secours hors ligne
  e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(V).then(k=>k.put(e.request,c));}return r;}).catch(()=>caches.match(e.request)));
});
