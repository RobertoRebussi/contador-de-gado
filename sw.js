const C='contador-v6', PESADOS=['modelo.onnx','ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'];
const ARQ=['./','index.html','auto.js','video.js','manifest.webmanifest','icone.png',...PESADOS];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(ARQ)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(n=>Promise.all(n.filter(k=>k.startsWith('contador-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const guarda=(q,r)=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(q,k));}return r;};
self.addEventListener('fetch',e=>{const q=e.request;
  if(PESADOS.some(p=>q.url.endsWith(p))) e.respondWith(caches.match(q).then(g=>g||fetch(q).then(r=>guarda(q,r))));
  // o resto: com internet pega a versão nova; sem internet usa a guardada
  else e.respondWith(fetch(q,{cache:'no-cache'}).then(r=>guarda(q,r)).catch(()=>caches.match(q,{ignoreSearch:true})));
});
