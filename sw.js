/* Espaço Aracati — service worker v15 (cache-first, offline total) */
var CACHE = 'espaco-aracati-v15';
var ASSETS = [
  './',
  './index.html',
  './landing.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/firebase-vendor.js',
  './assets/js/cloud-sync.js',
  './assets/js/app.js',
  './assets/js/qrcode-generator.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.svg',
  './assets/icons/icon-512.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/img/ea-pal-100.jpg',
  './assets/img/ea-pal-101.jpg',
  './assets/img/ea-ren-200.jpg',
  './assets/img/ea-ren-201.jpg',
  './assets/img/ea-cer-300.jpg',
  './assets/img/ea-cer-301.jpg',
  './assets/img/ea-cou-400.jpg',
  './assets/img/ea-cou-401.jpg',
  './assets/img/ea-mad-500.jpg',
  './assets/img/ea-tec-600.jpg',
  './assets/img/ea-fib-700.jpg',
  './assets/img/ea-out-800.jpg',
  './assets/img/ea-pal-100-cut.png',
  './assets/img/ea-pal-101-cut.png',
  './assets/img/ea-ren-200-cut.png',
  './assets/img/ea-ren-201-cut.png',
  './assets/img/ea-cer-300-cut.png',
  './assets/img/ea-cer-301-cut.png',
  './assets/img/ea-cou-400-cut.png',
  './assets/img/ea-cou-401-cut.png',
  './assets/img/ea-mad-500-cut.png',
  './assets/img/ea-tec-600-cut.png',
  './assets/img/ea-fib-700-cut.png',
  './assets/img/ea-out-800-cut.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    /* Instalação tolerante: cada arquivo é guardado por conta própria.
       Se uma foto de demonstração ainda não existir, só ela fica de fora
       — o resto do cache (e o offline) continua funcionando.
       Não chama skipWaiting() aqui de propósito: quando já existe uma versão
       aberta no balcão, o app mostra o aviso de nova versão e só atualiza
       quando a pessoa tocar em "Atualizar agora" (mensagem 'skipWaiting'). */
    caches.open(CACHE).then(function (cache) {
      return Promise.all(ASSETS.map(function (url) {
        return cache.add(url).catch(function () { /* arquivo ausente: ignora */ });
      }));
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var reqUrl;
  try { reqUrl = new URL(event.request.url); } catch (e) { return; }
  /* Nunca intercepta requisições externas (Firebase / emuladores em outras portas) */
  if (reqUrl.origin !== self.location.origin) return;

  /* firebase-config.js é opcional e NÃO entra em ASSETS: tenta a rede primeiro;
     se existir (200), guarda cópia para offline; se não existir (404) ou offline
     sem cópia, devolve JS vazio sem erro. */
  if (/\/assets\/js\/firebase-config\.js$/i.test(reqUrl.pathname)) {
    event.respondWith(
      fetch(event.request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
          return response;
        }
        caches.open(CACHE).then(function (cache) { cache.delete(event.request); });
        return new Response('/* firebase-config.js ausente */\n', {
          status: 200,
          headers: { 'Content-Type': 'application/javascript; charset=utf-8' }
        });
      }).catch(function () {
        return caches.match(event.request).then(function (cached) {
          if (cached) return cached;
          return new Response('/* firebase-config.js offline */\n', {
            status: 200,
            headers: { 'Content-Type': 'application/javascript; charset=utf-8' }
          });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        if (response && response.ok && reqUrl.origin === self.location.origin) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      }).catch(function () {
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    })
  );
});
