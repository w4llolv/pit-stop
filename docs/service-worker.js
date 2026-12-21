/* Pit Stop: cache da página de abertura (casca) do GitHub Pages.
   O app em si roda no Google Apps Script e precisa de internet.
   Ao mudar qualquer arquivo da pasta docs/, suba o número de CACHE_NAME. */
'use strict';
const CACHE_NAME = 'pitstop-casca-v2';
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest',
  './icones/icone-32.png', './icones/icone-192.png', './icones/icone-512.png',
  './icones/icone-quadrado-180.png', './icones/icone-quadrado-192.png', './icones/icone-quadrado-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then(cache => cache.addAll(ARQUIVOS))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(chaves => Promise.all(chaves.filter(c => c !== CACHE_NAME).map(c => caches.delete(c))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // Rede primeiro (pega versão nova); sem internet, mostra a cópia guardada.
    event.respondWith(fetch(req).then(resp => {
      if (resp && resp.ok) { const copia = resp.clone(); caches.open(CACHE_NAME).then(c => c.put('./index.html', copia)); }
      return resp;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(req).then(guardado => guardado || fetch(req).then(resp => {
    if (resp && resp.ok) { const copia = resp.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copia)); }
    return resp;
  })));
});
