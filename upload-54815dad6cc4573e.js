// Works with no signal: fetch the newest copy when online, fall back to the saved one.
const CACHE='core-0113c5c816-h1', FILES=["./", "index.html", "upload-c0efc68d39e9b47b.js", "upload-89a009260fdf9b28.js", "upload-fb6b75c145550304.json", "upload-f2bd1ec6b0ef823d.png", "upload-fe21efd195c6ffd6.png", "upload-9f5408c06a41e40e.png"];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('core-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const fonts=u=>u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||(u.origin!==location.origin&&!fonts(u)))return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(fonts(u)){const hit=await c.match(e.request);if(hit)return hit}
    try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),4000);
      const r=await fetch(e.request.url,{signal:ctl.signal,cache:'no-cache'});clearTimeout(t);
      if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}
    catch(err){return (await c.match(e.request,{ignoreSearch:true}))||(e.request.mode==='navigate'?c.match('index.html'):Response.error())}
  }));
});
