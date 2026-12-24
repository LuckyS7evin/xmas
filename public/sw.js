// Hors ligne + mises à jour immédiates :
// - pages : réseau d'abord (nouvelle version dès l'ouverture), cache si hors ligne ou réseau > 3 s ;
// - assets/ (noms avec empreinte, jamais modifiés) : cache d'abord ;
// - le reste (manifest, icônes) : cache puis rafraîchi en arrière-plan.
const CACHE = 'traineau-v1';
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', 'manifest.webmanifest', 'favicon.svg'])));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function page(e) {
  const c = await caches.open(CACHE);
  const net = fetch(e.request).then((res) => { if (res.ok) c.put('./', res.clone()); return res; });
  e.waitUntil(net.catch(() => {}));
  try {
    return await Promise.race([net, new Promise((_, ko) => setTimeout(ko, 3000))]);
  } catch {
    return (await c.match('./')) || net;
  }
}

async function asset(r) {
  const c = await caches.open(CACHE);
  const hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok) c.put(r, res.clone());
  return res;
}

async function other(e) {
  const c = await caches.open(CACHE), r = e.request;
  const hit = await c.match(r, { ignoreSearch: true });
  const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

self.addEventListener('fetch', (e) => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin) return;
  if (r.mode === 'navigate') e.respondWith(page(e));
  else if (url.pathname.includes('/assets/')) e.respondWith(asset(r));
  else e.respondWith(other(e));
});
