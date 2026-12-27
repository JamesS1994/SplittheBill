// Bump VERSION whenever the app changes so phones pick up the update.
const VERSION = 'splitbill-1.1.1';
const READER = 'splitbill-reader-1'; // the big photo-reading files, kept across app updates; bump if vendor/ changes
const SHELL = ['./', 'index.html', 'app.js', 'reader.js', 'manifest.webmanifest', 'vendor/figtree.woff2', 'icons/torn-icon.svg', 'icons/torn-icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Other apps on the same github.io address share this storage, so only ever clear our own caches.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('splitbill-') && k !== VERSION && k !== READER).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const big = /\/vendor\/(tesseract|worker|eng)/.test(u.pathname);
  e.respondWith(caches.open(big ? READER : VERSION).then(async c => {
    if (big) { const hit = await c.match(e.request); if (hit) return hit; }
    // GitHub Pages lets browsers keep files for 10 minutes; 'no-cache' always checks for a newer one
    try { const r = await (big ? fetch(e.request) : fetch(u.href, { cache: 'no-cache' })); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { const hit = await c.match(e.request) || (e.request.mode === 'navigate' && await c.match('index.html')); if (hit) return hit; throw err; }
  }));
});
