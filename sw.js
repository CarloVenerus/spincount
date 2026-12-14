// Tiene l'app disponibile anche offline. Per pubblicare una nuova versione cambia il numero qui sotto.
const CACHE = 'spincount-v4';
const FONTS = 'spincount-fonts';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Caratteri di Google Fonts: salvati la prima volta, poi usati anche offline.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (page) {
    // La pagina: prima la versione online (così gli aggiornamenti arrivano subito), la copia salvata se sei offline.
    e.respondWith(caches.open(CACHE).then(async cache => {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
        const res = await fetch(e.request, { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
        if (res.ok) { cache.put('./index.html', res.clone()); return res; }
        throw 0;
      } catch (err) {
        return (await cache.match('./index.html')) || (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
      }
    }));
    return;
  }
  // Icone e manifest: copia salvata subito, aggiornata in sottofondo.
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
