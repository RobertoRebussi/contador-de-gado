const C='contador-v1', ARQ=['./','index.html','manifest.webmanifest','icone.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(ARQ))));
// com internet pega a versão nova; sem internet usa a guardada no aparelho
self.addEventListener('fetch',e=>e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const k=r.clone();if(r.ok)caches.open(C).then(c=>c.put(e.request,k));return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true}))));
