'use strict';
const CACHE_PREFIX = 'viable-org-app-';
const CACHE = CACHE_PREFIX + 'v20';
const scope = new URL(self.registration.scope);
const url = p => new URL(p, scope).href;
const shell = url('./');
const files = ['./Viable-Personal.zip','./install-qr.png','./docs/pdf.min.mjs','./docs/pdf.worker.min.mjs','./docs/zip.js','./ocr/worker.min.js','./ocr/tesseract-core-lstm.wasm.js','./ocr/kor.traineddata','./ocr/eng.traineddata','./photo.js?v=20','./ocr/tesseract.min.js','./','./ipad.css?v=20','./install.js?v=20','./downloads.js?v=20','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
const allowed = new Set(files.map(url));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    if ((await Promise.all(files.map(file => cache.match(url(file))))).every(Boolean)) {
      await self.skipWaiting();
      return;
    }
    // If private authentication intercepts the initial request, don't cache a login page.
    const entries = await Promise.all(files.map(async file => {
      const target = url(file);
      const res = await fetch(target, {credentials:'same-origin',cache:'reload',redirect:'error'});
      if (!res.ok || res.type === 'opaque') throw new Error('Asset unavailable: ' + file);
      if (file === './' && !(await res.clone().text()).includes('id="initial-data"')) {
        throw new Error('App shell denied');
      }
      const type = res.headers.get('content-type') || '';
      if (file.split('?')[0].endsWith('.png') && !type.includes('image/')) throw new Error('Icon denied');
      if (file.split('?')[0].endsWith('.css') && !type.includes('text/css')) throw new Error('CSS denied');
      if (file.split('?')[0].endsWith('.js') && !/(javascript|ecmascript)/i.test(type)) throw new Error('JS denied');
      return [target,res];
    }));
    await Promise.all(entries.map(([target,res]) => cache.put(target,res)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const target = new URL(event.request.url);
  if (target.origin !== scope.origin) return;
  const isShell = target.pathname === scope.pathname || target.pathname === new URL('index.html',scope).pathname;
  if (event.request.mode === 'navigate' && isShell) {
    event.respondWith((async () => {
      const cached = await (await caches.open(CACHE)).match(shell);
      try {
        const response = await fetch(event.request);
        if (response.ok && (await response.clone().text()).includes('id="initial-data"')) {
          await (await caches.open(CACHE)).put(shell,response.clone());
          return response;
        }
        // Respect the server's current access decision rather than serving private data.
        return response;
      } catch (error) {
        return cached || Response.error();
      }
    })());
    return;
  }
  if (!allowed.has(target.href)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(target.href);
    return cached || fetch(event.request);
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'CHECK_OFFLINE_READY') return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const ready = (await Promise.all(files.map(p => cache.match(url(p))))).every(Boolean);
    if (event.ports[0]) event.ports[0].postMessage({ready,cache:CACHE});
  })());
});
