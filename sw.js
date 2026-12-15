// Service worker: permette di installare l'app e di giocare anche senza rete.
// Strategia "prima la rete": con la connessione si prende sempre la versione più recente (così gli aggiornamenti arrivano subito
// e l'avviso "Aggiorna" funziona come prima); senza rete si usa l'ultima copia salvata. Firebase e gli altri siti non passano da qui.
const CACHE = 'stackitup-app';
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await caches.delete(CACHE); // via le copie vecchie (gli script hanno ?v= diverso a ogni versione)
    const c = await caches.open(CACHE);
    const html = await (await fetch('./', { cache: 'no-cache' })).text();
    const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]); // tutti gli script della pagina
    await c.addAll([...SHELL, ...files].map((u) => new Request(u, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/version.json') || u.pathname.endsWith('/sw.js')) return; // controllo aggiornamenti: sempre in rete
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(r, { cache: 'no-cache' });
      if (res.ok) c.put(r, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(r, { ignoreSearch: false }) || (r.mode === 'navigate' ? await c.match('./') : null) || await c.match(r, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
