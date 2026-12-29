// Keeps the guide working with no signal. Online, fresh files always win.
const CACHE = 'greece-guide-v4';
const FILES = ['./', 'guide.css', 'theme.js', 'guide.js', 'islands.js', 'land.js', 'together.js', 'play.js', 'trip.js', 'undo.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  '../fonts/cormorant-garamond-500-normal.woff2', '../fonts/cormorant-garamond-500-italic.woff2', '../fonts/libre-franklin-400-normal.woff2', '../fonts/libre-franklin-500-normal.woff2', '../fonts/gfs-didot-greek-400-normal.woff2'];
const URLS = new Set(FILES.map((f) => new URL(f, self.location).href));
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('greece-guide-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !URLS.has(url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 4000); // a weak signal should not hang the page
    try {
      const fresh = await fetch(url, { cache: 'no-cache', signal: stop.signal });
      if (fresh.ok) { const body = await fresh.clone().blob(); await cache.put(url, new Response(body, { headers: fresh.headers })); return fresh; }
      return (await cache.match(url)) || fresh;
    } catch { return (await cache.match(url)) || Response.error(); }
    finally { clearTimeout(timer); }
  })());
});
