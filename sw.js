// Offline support and the Android "Share to Storybook Printer" entry.
// Bump VERSION whenever any file below changes, so phones pick up the new copy.
const VERSION = 'v4';
const SHELL = `shell-${VERSION}`;
const FILES = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './impose.js',
  './pictures.js',
  './config.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './vendor/pdf-lib.esm.min.js',
  './vendor/pdf.min.mjs',
  './vendor/pdf.worker.min.mjs',
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (url.origin !== location.origin) return;

  // A PDF shared from another app: park it, then open the app on it.
  if (ev.request.method === 'POST' && url.pathname.endsWith('/share')) {
    ev.respondWith(
      (async () => {
        const form = await ev.request.formData();
        const file = form.get('story');
        if (file && typeof file !== 'string') {
          const inbox = await caches.open('share-inbox');
          await inbox.put(
            'shared-story',
            new Response(file, { headers: { 'content-type': 'application/pdf', 'x-file-name': encodeURIComponent(file.name || 'story.pdf') } }),
          );
        }
        return Response.redirect('./?shared=1', 303);
      })(),
    );
    return;
  }

  if (ev.request.method !== 'GET') return;
  // Network first, so updates arrive as soon as there is signal; the cache keeps it working offline.
  ev.respondWith(
    fetch(ev.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put(ev.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(ev.request, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))),
  );
});
