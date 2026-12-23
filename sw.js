// Keeps the whole app on the phone so it works without internet.
const VERSION = '20261223210107';                       // replaced when publishing
const CACHE = 'spanish-app-' + VERSION;      // the web address is shared with other pages: only touch our own caches
const FILES = ['./', 'style.css', 'manifest.webmanifest',
  'js/app.js', 'js/check.js', 'js/session.js', 'js/store.js', 'js/speech.js', 'js/dictionary.js', 'js/ts-fsrs.js',
  'js/ui.js', 'js/words.js', 'js/play.js', 'js/parts.js', 'js/sound.js', 'js/conjugate.js', 'js/cards.js', 'js/sync.js', 'js/article.js', 'content/deck.json', 'content/grammar.json', 'content/mexico.json',
  'content/words.json', 'content/dictionary.json', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('spanish-app-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});
