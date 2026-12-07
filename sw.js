// Service worker: permette di installare l'app e di aprirla anche senza internet.
// Pagine e codice dell'app: prima la rete (così arrivano sempre gli aggiornamenti), poi la copia salvata.
// Librerie e caratteri da altri siti: prima la copia salvata, poi la rete.
const CACHE = 'mylove-v1';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // I dati di Firebase (database e login) non passano mai da qui.
  if (/googleapis\.com$/.test(url.hostname) && !url.hostname.startsWith('fonts.')) return;
  if (url.hostname === 'firebaseinstallations.googleapis.com' || url.hostname.endsWith('firebaseapp.com')) return;

  const stessoSito = url.origin === self.location.origin;
  const libreria = url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdnjs.cloudflare.com';

  if (stessoSito) {
    e.respondWith(
      fetch(req).then(r => {
        if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return r;
      }).catch(() => caches.match(req, {ignoreSearch: req.mode === 'navigate'}).then(r => r || caches.match('./index.html')))
    );
  } else if (libreria) {
    e.respondWith(
      caches.match(req).then(salvata => salvata || fetch(req).then(r => {
        if (r.ok || r.type === 'opaque') { const copia = r.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return r;
      }))
    );
  }
});
