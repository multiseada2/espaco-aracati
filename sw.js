/* Espaço Aracati — service worker v30 (v6.0, cache-first, offline total)
   v4.4: rede primeiro para todo /data/* (o catálogo compartilhado e
   qualquer arquivo de dados futuro nunca servem cópia velha do cache)
   v5.0: precache troca Gloock/Inter 500 por IBM Plex Mono 400 (sistema
   Glein: Inter 400 + mono); gloock-400 e inter-500 saem do cache.
   v5.1: só o número do cache (os arquivos mudaram: landing.js/css,
   app.js/css, landing.html, index.html).
   v6.0: redesign profundo Trama viva; número do cache e volta da
   Gloock ao precache (fonte display do novo visual). */
var CACHE = 'espaco-aracati-v30';
var ASSETS = [
  './',
  './index.html',
  './landing.html',
  './manifest.webmanifest',
  './robots.txt',
  './sitemap.xml',
  './assets/css/app.css',
  './assets/css/landing.css',
  './assets/fonts/gloock-400.woff2',
  './assets/fonts/inter-400.woff2',
  './assets/fonts/plex-mono-400.woff2',
  './assets/js/github-sync.js',
  './assets/js/landing.js',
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
  './assets/img/ea-pal-100-cut.webp',
  './assets/img/ea-pal-101-cut.webp',
  './assets/img/ea-ren-200-cut.webp',
  './assets/img/ea-ren-201-cut.webp',
  './assets/img/ea-cer-300-cut.webp',
  './assets/img/ea-cer-301-cut.webp',
  './assets/img/ea-cou-400-cut.webp',
  './assets/img/ea-cou-401-cut.webp',
  './assets/img/ea-mad-500-cut.webp',
  './assets/img/ea-tec-600-cut.webp',
  './assets/img/ea-fib-700-cut.webp',
  './assets/img/ea-out-800-cut.webp'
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
  /* Nunca intercepta requisições externas (API do GitHub) */
  if (reqUrl.origin !== self.location.origin) return;

  /* Arquivos de dados (/data/*) são rede primeiro: o cache-first
     serviria dado velho e as peças novas não apareceriam. Sem rede,
     usa a cópia guardada; sem cópia, responde 503. A chave é o caminho
     sem o ?v= do cache-buster: cada leitura gravaria com uma chave
     diferente e a cópia offline nunca seria encontrada. */
  if (/\/data\//i.test(reqUrl.pathname)) {
    var dataKey = new Request(reqUrl.pathname);
    event.respondWith(
      fetch(event.request, { cache: 'no-store' }).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(dataKey, copy); });
        }
        return response;
      }).catch(function () {
        return caches.match(dataKey).then(function (cached) {
          if (cached) return cached;
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        });
      })
    );
    return;
  }

  /* Rotas de API (só existem em testes locais, atrás de ?ghapi=)
     nunca passam pelo cache: a resposta é dinâmica e o
     cache-first serviria dado velho. */
  if (reqUrl.pathname.indexOf('/gh-api/') === 0) {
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
