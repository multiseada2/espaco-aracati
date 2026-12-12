/* Espaço Aracati — vitrine pública (landing.js, v4.3)
   Extraído do <script> embutido da landing.html: a CSP da página
   (script-src 'self', igual à do index.html) bloqueia script
   embutido. O código abaixo é byte a byte o mesmo — nada mudou. */
/* Espaço Aracati — vitrine pública (landing.html).
   Lê os dados VIVOS do mesmo IndexedDB do app de gestão (espacoAracatiDB v2,
   stores pieces/artisans/settings, só leitura) e grava os pedidos dos
   clientes no store `orders`. Se o banco estiver vazio ou indisponível,
   usa o seed de demonstração embutido abaixo (copiado do seedDB() do app).
   Uma só tela, sem rolagem. */
(function () {
'use strict';

/* ---------------- dados (seed exato do app) ---------------- */
var SEED_ARTISANS = [
  { id: 'art-maria', name: 'Maria do Carmo', craft: 'Palha', since: '2021' },
  { id: 'art-francisca', name: 'Francisca Ribeiro', craft: 'Renda', since: '2019' },
  { id: 'art-jose', name: 'José Alves', craft: 'Cerâmica', since: '2020' },
  { id: 'art-ana', name: 'Ana Beatriz', craft: 'Couro', since: '2022' },
  { id: 'art-raimunda', name: 'Raimunda Sousa', craft: 'Madeira', since: '2018' },
  { id: 'art-lucia', name: 'Lúcia Ferreira', craft: 'Tecido', since: '2023' }
];
var SEED_PIECES = [
  { sku: 'EA-PAL-100', name: 'Cesto de palha trançada', artisanId: 'art-maria', category: 'Palha', technique: 'Trançado de palha', price: 120, qty: 18, minQty: 5, location: 'Vitrine Principal', description: 'Cesto médio de palha de carnaúba, trançado à mão.' },
  { sku: 'EA-PAL-101', name: 'Bolsa de palha', artisanId: 'art-maria', category: 'Palha', technique: 'Trançado de palha', price: 180, qty: 14, minQty: 4, location: 'Vitrine', description: 'Bolsa com alça de couro e forro de tecido.' },
  { sku: 'EA-REN-200', name: 'Toalha de renda', artisanId: 'art-francisca', category: 'Renda', technique: 'Renda de bilro', price: 320, qty: 10, minQty: 3, location: 'Vitrine Principal', description: 'Toalha de mesa em renda de bilro.' },
  { sku: 'EA-REN-201', name: 'Vestido de renda', artisanId: 'art-francisca', category: 'Renda', technique: 'Renda de bilro', price: 480, qty: 6, minQty: 2, location: 'Vitrine', description: 'Vestido infantil em renda.' },
  { sku: 'EA-CER-300', name: 'Vaso de cerâmica', artisanId: 'art-jose', category: 'Cerâmica', technique: 'Modelagem em torno', price: 140, qty: 22, minQty: 6, location: 'Salão 1', description: 'Vaso decorativo esmaltado.' },
  { sku: 'EA-CER-301', name: 'Panela de barro', artisanId: 'art-jose', category: 'Cerâmica', technique: 'Modelagem manual', price: 90, qty: 30, minQty: 8, location: 'Salão 1', description: 'Panela de barro para fogão a lenha.' },
  { sku: 'EA-COU-400', name: 'Carteira de couro', artisanId: 'art-ana', category: 'Couro', technique: 'Costura de couro', price: 210, qty: 16, minQty: 4, location: 'Vitrine', description: 'Carteira em couro curtido.' },
  { sku: 'EA-COU-401', name: 'Bolsa de couro', artisanId: 'art-ana', category: 'Couro', technique: 'Costura de couro', price: 420, qty: 9, minQty: 2, location: 'Vitrine Principal', description: 'Bolsa transversal de couro.' },
  { sku: 'EA-MAD-500', name: 'Escultura em madeira', artisanId: 'art-raimunda', category: 'Madeira', technique: 'Entalhe', price: 650, qty: 5, minQty: 1, location: 'Salão 2', description: 'Escultura de jangada em madeira.' },
  { sku: 'EA-TEC-600', name: 'Rede de tecido', artisanId: 'art-lucia', category: 'Tecido', technique: 'Tear manual', price: 380, qty: 8, minQty: 2, location: 'Salão 2', description: 'Rede de descanso em algodão.' },
  { sku: 'EA-FIB-700', name: 'Chapéu de fibra', artisanId: 'art-maria', category: 'Fibras', technique: 'Trançado de fibra', price: 68, qty: 25, minQty: 6, location: 'Salão 1', description: 'Chapéu de fibra de carnaúba.' },
  { sku: 'EA-OUT-800', name: 'Boneca artesanal', artisanId: 'art-francisca', category: 'Outros', technique: 'Costura e pintura', price: 90, qty: 9, minQty: 3, location: 'Salão 1', description: 'Boneca de pano com traje regional.' }
];
var PHOTOS = {
  'EA-PAL-100': 'assets/img/ea-pal-100.jpg', 'EA-PAL-101': 'assets/img/ea-pal-101.jpg',
  'EA-REN-200': 'assets/img/ea-ren-200.jpg', 'EA-REN-201': 'assets/img/ea-ren-201.jpg',
  'EA-CER-300': 'assets/img/ea-cer-300.jpg', 'EA-CER-301': 'assets/img/ea-cer-301.jpg',
  'EA-COU-400': 'assets/img/ea-cou-400.jpg', 'EA-COU-401': 'assets/img/ea-cou-401.jpg',
  'EA-MAD-500': 'assets/img/ea-mad-500.jpg', 'EA-TEC-600': 'assets/img/ea-tec-600.jpg',
  'EA-FIB-700': 'assets/img/ea-fib-700.jpg', 'EA-OUT-800': 'assets/img/ea-out-800.jpg'
};
/* recortes sem fundo (remoção de fundo no Canva, WebP com transparência,
   aparados na peça): a peça fica direto sobre o palco creme / dentro do
   arco, sem moldura. Os JPGs originais continuam intactos como fallback.
   Os PNGs originais dos recortes ficam no repositório como matrizes. */
var PHOTOS_CUT = {
  'EA-PAL-100': 'assets/img/ea-pal-100-cut.webp', 'EA-PAL-101': 'assets/img/ea-pal-101-cut.webp',
  'EA-REN-200': 'assets/img/ea-ren-200-cut.webp', 'EA-REN-201': 'assets/img/ea-ren-201-cut.webp',
  'EA-CER-300': 'assets/img/ea-cer-300-cut.webp', 'EA-CER-301': 'assets/img/ea-cer-301-cut.webp',
  'EA-COU-400': 'assets/img/ea-cou-400-cut.webp', 'EA-COU-401': 'assets/img/ea-cou-401-cut.webp',
  'EA-MAD-500': 'assets/img/ea-mad-500-cut.webp', 'EA-TEC-600': 'assets/img/ea-tec-600-cut.webp',
  'EA-FIB-700': 'assets/img/ea-fib-700-cut.webp', 'EA-OUT-800': 'assets/img/ea-out-800-cut.webp'
};
var DEFAULT_SETTINGS = { spaceName: 'Espaço Aracati', city: 'Aracati/CE', address: 'Terminal Rodoviário / Aracati · Ceará' };

/* ---------------- utilidades ---------------- */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, f) { return a + (b - a) * f; }
function mod(n, m) { return ((n % m) + m) % m; }
function cubicInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
/* saída suave estilo iOS (cubic-bezier(.22,1,.36,1)): começa rápido e
   pousa com uma cauda longa e macia, sem corte seco no fim */
function iosOut(x) { return 1 - Math.pow(1 - x, 4); }
function sineInOut(x) { return -(Math.cos(Math.PI * x) - 1) / 2; }
var BRL = (function () { try { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }); } catch (e) { return null; } })();
function fmtBRL(v) { if (BRL) return BRL.format(v); return 'R$ ' + Number(v).toFixed(2).replace('.', ','); }
function stockOf(p) {
  if (p.qty <= 0) return { key: 'out', label: 'Esgotado' };
  if (p.qty <= (p.minQty || 0)) return { key: 'low', label: 'Últimas unidades' };
  return { key: 'ok', label: 'Em estoque' };
}

/* ---------------- estado ---------------- */
var stage = $('stage'), rowEl = $('row'), roomEl = $('room'), shadowEl = $('shadow');
var menuBtn = $('menu-btn'), adminLink = $('admin-link');
var brandEl = $('brand'), navEl = $('nav'), summaryEl = $('summary'), pdpEl = $('pdp'), pdpTitleEl = $('pdp-title'), cardEl = $('card'), closeEl = $('close');
var lastTriggerEl = null;
var pieces = [], artisansById = {}, settings = DEFAULT_SETTINGS, liveData = false;
var allPieces = [];          /* peças carregadas (todas) */
var viewPieces = [];         /* peças após filtro de categoria/busca */
var nodes = [];              /* {p, el, spin, img, w, h, center, copy} */
var centerNode = null;       /* peça mais próxima do meio da tela (zoom de seleção) */
var copyCount = 3;           /* cópias por peça para a fileira infinita */
var catFilter = 'Todas', query = '';
var W = 0, H = 0, S = 1, SI = 1, BASE = 0, FH = 0, GAP = 0, PERIOD = 1, mobile = false;
var shortH = false; /* paisagem curta (celular deitado, H <= 560): a geometria
  de retrato e a de desktop não cabem numa tela de 360–390px de altura —
  título com 96–120px, peça minúscula ou cortada e botão fora da tela.
  Nesse modo a vista aberta tem layout próprio (título pequeno, peça na
  área livre à esquerda, card como painel lateral). */
/* largura do painel lateral do card em paisagem curta (mesmo valor do CSS) */
function cardW() { return shortH ? Math.min(320, Math.round(W * 0.42)) : 0; }
var scroll = 0, target = 0, vel = 0;
/* física do deslize (estilo iOS): a velocidade do arremesso é a média
   das amostras recentes do dedo (janela de 120 ms), não um único passo —
   sem tranco ao soltar. A cauda do decaimento exponencial é longa
   (constante de tempo 0,9 s; era 0,38 s): o deslize continua e para
   devagar, como a rolagem do iPhone. */
var FLING_TAU = 0.9, VEL_WINDOW_MS = 120, VEL_MAX = 6000, VEL_STOP = 8;
var rowDirty = false;
var velSamples = []; /* {dx, dt, t} — amostras recentes do arrastar */
var dragging = false, downX = 0, downY = 0, moved = 0, lastX = 0, lastT = 0, lastMoveT = 0, downNode = null;
var state = 'row';           /* row | opening | open | closing */
var openPiece = null, flyNode = null, flyFrom = null, flyTo = null, homeRect = null;
var clockT = 0, rafId = 0, lastTs = 0;
var px = { x: 0, y: 0 }, pxT = { x: 0, y: 0 };   /* parallax (alvo e suavizado) */
var roomOp = 0;
var reduced = false;
try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
var instant = false; /* deep-link #/peca/SKU/instant abre direto, sem animação */
var entered = false;
var entering = false; /* durante o 1 s da entrada, o layout não toca na opacidade */

/* ---------------- IndexedDB (só leitura) ---------------- */
function idbGetAll(store) {
  return new Promise(function (resolve, reject) {
    var tx, req;
    try {
      tx = idbDb.transaction(store, 'readonly');
      req = tx.objectStore(store).getAll();
    } catch (e) { reject(e); return; }
    req.onsuccess = function () { resolve(req.result || []); };
    req.onerror = function () { reject(req.error || new Error('read ' + store)); };
  });
}
var idbDb = null;
var lastOrder = null;
/* Sincronização entre abas (mesmo canal e mesma chave do admin): o admin
   avisa quando muda o banco (venda, edição) e a landing avisa quando grava
   um pedido. 100% local ao navegador, sem rede. */
var SYNC_CHANNEL = 'espaco-aracati-db', SYNC_LS_KEY = 'ea_db_sync_v1';
var LANDING_TAB_ID = 'lnd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
var syncSeq = 0, lastSyncMsgId = '', syncChannel = null, syncStarted = false;
function notifyLandingChange(reason) {
  var payload = { id: LANDING_TAB_ID + ':' + (++syncSeq), source: LANDING_TAB_ID, ts: Date.now(), reason: reason || 'order' };
  try { if (syncChannel) syncChannel.postMessage(payload); } catch (e) {}
  try { localStorage.setItem(SYNC_LS_KEY, JSON.stringify(payload)); } catch (e) {}
}
/* Grava um pedido no store `orders` (só esse store é escrito pela
   landing; peças, artesãs e configurações continuam só de leitura). */
function saveOrder(order) {
  return new Promise(function (resolve, reject) {
    if (!idbDb) { reject(new Error('Banco de dados indisponível')); return; }
    order.updatedAt = Date.now();
    var tx, req;
    try {
      tx = idbDb.transaction('orders', 'readwrite');
      req = tx.objectStore('orders').add(order);
    } catch (e) { reject(e); return; }
    req.onsuccess = function () { lastOrder = order; };
    /* só avisa o admin depois que a transação foi confirmada no banco */
    tx.oncomplete = function () {
      notifyLandingChange('order');
      if (window.CloudSync) window.CloudSync.onLocalChange('orders');
      resolve(order);
    };
    req.onerror = function () { reject(req.error || new Error('Não consegui gravar o pedido')); };
    tx.onerror = function () { reject(tx.error || new Error('Não consegui gravar o pedido')); };
    tx.onabort = function () { reject(tx.error || new Error('Não consegui gravar o pedido')); };
  });
}
/* Lê peças, artesãs e configurações da conexão JÁ aberta (idbDb). */
function readLive() {
  return new Promise(function (resolve, reject) {
    try {
      if (!idbDb.objectStoreNames.contains('pieces') || !idbDb.objectStoreNames.contains('artisans')) { resolve(null); return; }
      Promise.all([idbGetAll('pieces'), idbGetAll('artisans'), idbGetAll('settings')]).then(function (res) {
        var pcs = res[0] || [], arts = res[1] || [], sets = res[2] || [];
        var st = null;
        sets.forEach(function (s) { if (s && s.key === 'main') st = s.value; });
        if (!pcs.length) { resolve(null); return; }
        resolve({ pieces: pcs, artisans: arts, settings: st || null });
      }).catch(reject);
    } catch (e) { reject(e); }
  });
}
/* Reaproveita a conexão aberta; só reabre o banco se ainda não houver
   conexão ou se a leitura falhar (conexão fechada pelo navegador). */
function loadLiveData() {
  if (idbDb) {
    return readLive().catch(function () { idbDb = null; return openAndReadLive(); });
  }
  return openAndReadLive();
}
function openAndReadLive() {
  return new Promise(function (resolve) {
    var done = false;
    function finish(result) { if (!done) { done = true; resolve(result); } }
    var timer = setTimeout(function () { finish(null); }, 3000);
    var req;
    try {
      if (!('indexedDB' in window)) { clearTimeout(timer); finish(null); return; }
      req = indexedDB.open('espacoAracatiDB', 2);
    } catch (e) { clearTimeout(timer); finish(null); return; }
    req.onupgradeneeded = function (ev) {
      /* Banco ainda não existe (oldVersion 0): cria TODOS os stores
         vazios, com exatamente o mesmo esquema do app (idbOpen), para o
         pedido poder ser gravado mesmo num aparelho que nunca abriu o
         admin. Quando o admin abrir depois, ele vê os stores vazios e
         semeia os dados de demonstração normalmente (loadDB), sem
         apagar os pedidos já feitos. Nunca criar um banco parcial (só
         com `orders`): isso impediria o admin de criar os outros stores.
         Se o banco já existe (v1), cria só o store de pedidos, sem
         tocar em nenhum dado — o mesmo store que o app cria na migração v2. */
      try {
        var d = req.result, os;
        if (!d.objectStoreNames.contains('pieces')) {
          os = d.createObjectStore('pieces', { keyPath: 'id' });
          os.createIndex('sku', 'sku', { unique: true });
          os.createIndex('artisanId', 'artisanId', { unique: false });
          os.createIndex('category', 'category', { unique: false });
          os.createIndex('location', 'location', { unique: false });
          os.createIndex('status', 'labelStatus', { unique: false });
        }
        if (!d.objectStoreNames.contains('artisans')) d.createObjectStore('artisans', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('sales')) {
          os = d.createObjectStore('sales', { keyPath: 'id' });
          os.createIndex('date', 'date', { unique: false });
          os.createIndex('operator', 'operator', { unique: false });
          os.createIndex('payment', 'payment', { unique: false });
        }
        if (!d.objectStoreNames.contains('saleItems')) {
          os = d.createObjectStore('saleItems', { keyPath: 'id' });
          os.createIndex('saleId', 'saleId', { unique: false });
          os.createIndex('sku', 'sku', { unique: false });
          os.createIndex('artisanId', 'artisanId', { unique: false });
        }
        if (!d.objectStoreNames.contains('users')) d.createObjectStore('users', { keyPath: 'username' });
        if (!d.objectStoreNames.contains('cycles')) d.createObjectStore('cycles', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('popsChecklists')) d.createObjectStore('popsChecklists', { keyPath: 'date' });
        if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
        if (!d.objectStoreNames.contains('orders')) {
          os = d.createObjectStore('orders', { keyPath: 'id' });
          os.createIndex('status', 'status', { unique: false });
          os.createIndex('createdAt', 'createdAt', { unique: false });
        }
      } catch (e) {}
    };
    req.onsuccess = function () {
      clearTimeout(timer);
      idbDb = req.result;
      idbDb.onversionchange = function () { try { idbDb.close(); } catch (e) {} idbDb = null; };
      readLive().then(finish, function () { finish(null); });
    };
    req.onerror = function () { clearTimeout(timer); finish(null); };
    req.onblocked = function () { clearTimeout(timer); finish(null); };
  });
}
function applyData(data) {
  if (data) {
    liveData = true;
    allPieces = data.pieces.slice();
    artisansById = {}; /* artesãs removidas no admin não ficam em cache */
    data.artisans.forEach(function (a) { artisansById[a.id] = a; });
    if (data.settings) settings = data.settings;
  } else {
    liveData = false;
    allPieces = SEED_PIECES.slice();
    SEED_ARTISANS.forEach(function (a) { artisansById[a.id] = a; });
    settings = DEFAULT_SETTINGS;
  }
  /* peças sem artesã conhecida caem no seed da artesã, foto por SKU */
  allPieces.forEach(function (p) {
    if (!artisansById[p.artisanId]) artisansById[p.artisanId] = { id: p.artisanId, name: 'Artesã do coletivo', craft: p.category || '' };
    if (!p.photo && !p.photoUrl && PHOTOS[p.sku]) p.photo = PHOTOS[p.sku];
  });
  /* mantém a categoria e a busca que o cliente já escolheu */
  var catOk = catFilter === 'Todas' || allPieces.some(function (p) { return p.category === catFilter; });
  if (!catOk) catFilter = 'Todas';
  viewPieces = filterPieces();
  updateSummary();
  /* endereço da loja no painel: vem das configurações, não do texto fixo */
  var visitAddr = document.getElementById('nav-visit-address');
  if (visitAddr) visitAddr.textContent = settings.address || DEFAULT_SETTINGS.address;
  buildCats();
  buildSRList();
}
function updateSummary() {
  var total = 0, n = allPieces.length, arts = {};
  allPieces.forEach(function (p) { total += (p.qty || 0); arts[p.artisanId] = true; });
  $('summary-text').textContent = n + ' peças · ' + total + ' em estoque · ' + Object.keys(arts).length + ' artesãs';
  var dot = document.querySelector('#summary .dot');
  dot.className = 'dot' + (liveData ? '' : ' demo');
  dot.title = liveData ? 'Dados ao vivo da loja' : 'Dados de demonstração';
}
function artisanOf(p) { return artisansById[p.artisanId] || { name: 'Artesã do coletivo', craft: '' }; }

/* ---------------- categorias e busca ---------------- */
function buildCats() {
  var cats = ['Todas'];
  allPieces.forEach(function (p) { if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category); });
  var ul = $('cats');
  ul.innerHTML = cats.map(function (c) {
    return '<li><a href="#" data-cat="' + esc(c) + '"' + (c === catFilter ? ' class="on"' : '') + '><span class="sq">' + esc(c) + '</span></a></li>';
  }).join('');
  var links = ul.querySelectorAll('a');
  for (var i = 0; i < links.length; i++) {
    links[i].addEventListener('click', function (ev) {
      ev.preventDefault();
      catFilter = this.getAttribute('data-cat');
      applyFilter();
      setMenu(false);
    });
  }
}
function filterPieces() {
  var q = query.trim().toLowerCase();
  return allPieces.filter(function (p) {
    if (catFilter !== 'Todas' && p.category !== catFilter) return false;
    if (!q) return true;
    var a = artisanOf(p);
    return (p.name + ' ' + a.name + ' ' + p.sku + ' ' + (p.category || '')).toLowerCase().indexOf(q) !== -1;
  });
}
function applyFilter() {
  viewPieces = filterPieces();
  scroll = 0; target = 0; vel = 0;
  buildCats();
  buildRow();
  layoutRow();
}
function buildSRList() {
  var box = $('sr-list');
  box.innerHTML = allPieces.map(function (p) {
    return '<button type="button" data-sku="' + esc(p.sku) + '">' + esc(p.name) + ', ' + esc(fmtBRL(p.price)) + '</button>';
  }).join('');
  var btns = box.querySelectorAll('button');
  for (var i = 0; i < btns.length; i++) {
    btns[i].addEventListener('click', function () { openPieceBySku(this.getAttribute('data-sku'), null); });
  }
}

/* ---------------- fileira ---------------- */
function photoOf(p) { return p.photo || p.photoUrl || PHOTOS[p.sku] || ''; }
/* recorte sem fundo: só vale quando a peça usa a foto de demonstração —
   foto enviada pelo lojista no admin não tem recorte e continua
   emoldurada. Se o PNG faltar ou falhar ao carregar, volta a foto. */
function cutOf(p) {
  if (!p) return '';
  if (p.photoUrl) return '';
  if (p.photo && p.photo !== PHOTOS[p.sku]) return '';
  return PHOTOS_CUT[p.sku] || '';
}
function displayPhotoOf(p) { return cutOf(p) || photoOf(p); }
/* fallback do recorte (um só ouvinte, em captura, no #row): se o PNG
   recortado faltar ou falhar (ainda não subido para o GitHub, por
   exemplo), a peça volta para a foto original emoldurada, sem quebrar
   a fileira nem a vista aberta. O erro de <img> não borbulha, mas a
   fase de captura o alcança em todas as cópias da fileira — inclusive
   nas recriadas pelos rebuilds, onde o ouvinte por imagem perdia a
   corrida. O marcador data-fb evita trocar duas vezes. */
rowEl.addEventListener('error', function (ev) {
  var imEl = ev.target;
  if (!imEl || imEl.tagName !== 'IMG' || imEl.dataset.fb) return;
  var fr = imEl.closest ? imEl.closest('.frame') : null;
  if (!fr || !fr.classList.contains('cut')) return;
  var pieceEl = imEl.closest ? imEl.closest('.piece') : null;
  var p = null;
  if (pieceEl && pieceEl.dataset.sku) {
    for (var i = 0; i < allPieces.length; i++) { if (allPieces[i].sku === pieceEl.dataset.sku) { p = allPieces[i]; break; } }
  }
  if (!p) return;
  imEl.dataset.fb = '1';
  fr.classList.remove('cut');
  imEl.src = photoOf(p);
  imEl.addEventListener('load', function onOrigLoad() {
    imEl.removeEventListener('load', onOrigLoad);
    if (state === 'row') { measureRow(); layoutRow(); }
    else if (flyNode && flyNode.img === imEl && openPiece) {
      var r = plinthRect(openPiece);
      setNodeRect(flyNode, r);
      positionShadow(r);
      fitTitle();
    }
  });
}, true);
/* lazy loading (v4.2): quando uma imagem fora da tela carrega ao entrar
   na vista, a proporção real pode diferir do 1:1 inicial — remede a
   fileira (só na fileira; nunca com a vista aberta). Um quadro por
   leva de carregamentos, para não redesenhar a cada imagem. */
var remeasureRaf = 0;
rowEl.addEventListener('load', function (ev) {
  var imEl = ev.target;
  if (!imEl || imEl.tagName !== 'IMG') return;
  if (state !== 'row' || remeasureRaf) return;
  remeasureRaf = requestAnimationFrame(function () {
    remeasureRaf = 0;
    if (state === 'row') { measureRow(); layoutRow(); }
  });
}, true);
function pieceAriaLabel(p) {
  var st = stockOf(p);
  return p.name + ', ' + fmtBRL(p.price) + (st.key === 'out' ? ', esgotado' : '');
}
function buildRow() {
  rowEl.innerHTML = '';
  nodes = [];
  centerNode = null; /* a fileira foi remontada: a peça central é recalculada em layoutRow */
  if (!viewPieces.length) {
    var empty = document.createElement('div');
    empty.className = 'row-empty';
    empty.setAttribute('role', 'status');
    empty.textContent = query.trim() ? 'Nenhuma peça encontrada para essa busca.' : 'Nenhuma peça nesta categoria.';
    rowEl.appendChild(empty);
    PERIOD = 1;
    return;
  }
  viewPieces.forEach(function (p) {
    for (var k = -1; k <= copyCount - 2; k++) {
      var el = document.createElement('div');
      el.className = 'piece';
      if (!entered) el.style.opacity = '0'; /* some com o fade de entrada; o layout só limpa depois */
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', pieceAriaLabel(p));
      el.dataset.sku = p.sku;
      var st = stockOf(p);
      if (st.key === 'out') el.classList.add('soldout');
      var src = displayPhotoOf(p), cut = !!cutOf(p);
      el.innerHTML = '<div class="spin"><div class="frame' + (cut ? ' cut' : '') + '">' +
        (src ? '<img src="' + esc(src) + '" alt="' + esc(p.name) + '" draggable="false" loading="lazy" decoding="async">' : '<div class="nofoto">sem foto</div>') +
        '<div class="glow"></div></div></div>' +
        '<span class="soldout-badge" aria-hidden="true">Esgotado</span>' +
        '<div class="cap"><span class="nm">' + esc(p.name) + '</span>' +
        '<span class="pr">' + esc(fmtBRL(p.price)) + '</span>' +
        '<span class="st">' + esc(st.label) + '</span></div>';
      rowEl.appendChild(el);
      nodes.push({ p: p, el: el, spin: el.querySelector('.spin'), img: el.querySelector('img'), cap: el.querySelector('.cap'), w: FH, h: FH, center: 0, copy: k, x: 0, y: 0, sw: 0, sh: 0, fly: false, hid: null, capVis: null });
    }
  });
  measureRow();
}
function measureRow() {
  /* largura de cada peça pela proporção da foto (todas 1:1, mas mede de verdade) */
  var x = 0;
  var seen = {};
  nodes.forEach(function (nd) {
    var aspect = 1;
    if (nd.img && nd.img.naturalWidth) aspect = nd.img.naturalWidth / nd.img.naturalHeight;
    nd.w = FH * aspect;
    nd.h = FH;
    /* tamanho escrito UMA vez (quando muda); o movimento é só transform */
    if (!nd.fly && (nd.sw !== nd.w || nd.sh !== nd.h)) {
      nd.sw = nd.w; nd.sh = nd.h;
      nd.el.style.width = nd.w + 'px';
      nd.el.style.height = nd.h + 'px';
    }
    if (!seen[nd.p.sku]) { seen[nd.p.sku] = true; nd.center = x + nd.w / 2; x += nd.w + GAP; }
  });
  PERIOD = Math.max(x, 1);
  /* cópias das peças na fileira infinita */
  var needed = Math.max(3, Math.min(12, Math.ceil((W + 400) / PERIOD) + 1));
  if (needed !== copyCount) { copyCount = needed; buildRow(); measureRow(); return; }
  /* centros das cópias */
  var base = {};
  nodes.forEach(function (nd) { if (base[nd.p.sku] == null) base[nd.p.sku] = nd.center; nd.center = base[nd.p.sku] + nd.copy * PERIOD; });
}
function layoutRow() {
  var s = mod(scroll, PERIOD);
  var clearOp = !entering && state === 'row';
  nodes.forEach(function (nd) {
    if (nd === flyNode) return;
    var cx = nd.center + s;
    var left = cx - nd.w / 2, top = BASE - nd.h;
    nd.x = left; nd.y = top;
    /* só transform: mover a fileira não recalcula layout (nada de
       left/top/width/height a cada quadro) */
    nd.el.style.transform = 'translate3d(' + left.toFixed(2) + 'px,' + top.toFixed(2) + 'px,0)';
    /* a opacidade da fileira pertence à linha do tempo de abrir/fechar
       (uiOp): ao girar com o produto aberto, o resize chamava layoutRow
       e limpava o estilo embutido, e a fileira inteira reaparecia por
       cima da vista aberta. Só restaura quando está na fileira mesmo. */
    if (clearOp && nd.el.style.opacity !== '') nd.el.style.opacity = '';
    var hid = (cx < -nd.w - 40 || cx > W + nd.w + 40);
    if (hid !== nd.hid) { nd.hid = hid; nd.el.style.visibility = hid ? 'hidden' : 'visible'; }
    /* no celular, a legenda só aparece quando a peça está inteira na tela:
       da próxima peça aparece só um pedaço da foto, nunca o texto cortado */
    if (nd.cap) {
      var cv = mobile ? (left >= -8 && left + nd.w <= W + 8) : null;
      if (cv !== nd.capVis) { nd.capVis = cv; nd.cap.style.visibility = cv === null ? '' : (cv ? 'visible' : 'hidden'); }
    }
  });
  /* peça central (zoom de seleção no celular): a cópia visível mais
     próxima do meio da tela ganha .is-center; a classe só muda quando
     a peça central muda, para não tocar no DOM a cada quadro */
  if (state === 'row') {
    var best = null, bestD = Infinity, i2, d2, nd2;
    for (i2 = 0; i2 < nodes.length; i2++) {
      nd2 = nodes[i2];
      if (nd2 === flyNode || nd2.hid) continue;
      d2 = Math.abs((nd2.center + s) - W / 2);
      if (d2 < bestD) { bestD = d2; best = nd2; }
    }
    if (best !== centerNode) {
      if (centerNode) centerNode.el.classList.remove('is-center');
      centerNode = best;
      if (centerNode) centerNode.el.classList.add('is-center');
    }
  }
}
function nearestCopy(p) {
  var s = mod(scroll, PERIOD);
  var best = null, bestD = Infinity;
  nodes.forEach(function (nd) {
    if (nd.p !== p || nd === flyNode) return;
    var cx = nd.center + s;
    var d = Math.abs(cx - W / 2);
    if (d < bestD) { bestD = d; best = { node: nd, cx: cx }; }
  });
  return best;
}
function visibleCopies(p) {
  var s = mod(scroll, PERIOD);
  var out = [];
  nodes.forEach(function (nd) {
    if (nd.p !== p || nd === flyNode) return;
    var cx = nd.center + s;
    if (cx >= -nd.w && cx <= W + nd.w) out.push({ node: nd, cx: cx });
  });
  return out;
}

/* ---------------- geometria da sala ---------------- */
function roomMap() {
  /* placa 1024×688 mapeada como cover + overscan 1.05; plinto no pixel (627,496) */
  var sc = Math.max(W / 1024, H / 688) * 1.05;
  var fx = mobile ? 0.61 : 0.5;
  var ox = (W - 1024 * sc) * fx;
  var oy = (H - 688 * sc) * 0.5 - (mobile ? H * 0.12 : 0); /* no celular a sala sobe mais, para o vaso maior não colar na folha do card */
  function R(x, y, w, h) { return { x: ox + x * sc, y: oy + y * sc, w: w * sc, h: h * sc }; }
  if (shortH) {
    /* paisagem curta: o plinto fica no centro da área livre à esquerda
       do painel do card, encostado embaixo — a peça se apoia nele e o
       arco é centralizado atrás dela (layoutRoom usa esse ponto) */
    var aL = 16, aR = W - cardW() - 16, aB = H - 16;
    return {
      sc: sc, ox: ox, oy: oy,
      arch: R(282, 0, 240, 575),
      bench: R(0, 360, 345, 328),
      plinth: R(452, 474, 376, 214),
      plinthTop: { x: (aL + aR) / 2, y: aB }
    };
  }
  return {
    sc: sc, ox: ox, oy: oy,
    arch: R(282, 0, 240, 575),
    bench: R(0, 360, 345, 328),
    plinth: R(452, 474, 376, 214),
    plinthTop: { x: ox + 627 * sc, y: oy + 496 * sc }
  };
}
function layoutRoom() {
  var m = roomMap();
  var arch = $('arch'), bench = $('bench'), plinth = $('plinth');
  if (shortH) {
    /* paisagem curta: arco e plinto seguem a peça (não a placa 1024×688,
       que estouraria a altura). O arco fica centralizado atrás da peça,
       com altura cabendo na tela; o plinto é uma base baixa sob ela.
       O banco fica escondido pelo CSS nesse modo. */
    var pr = (openPiece && (state === 'open' || state === 'opening')) ? plinthRect(openPiece) : null;
    var cx = pr ? (pr.x + pr.w / 2) : m.plinthTop.x;
    var pw = pr ? pr.w : 200, ph = pr ? pr.h : 200;
    var pTop = pr ? pr.y : (H - 16 - ph);
    var aw = Math.min(pw + 90, W - cardW() - 32);
    var ah = Math.min(ph + 64, H - 8);
    var aTop = Math.max(0, Math.min(pTop - (ah - ph), H - ah));
    arch.style.left = (cx - aw / 2) + 'px';
    arch.style.top = aTop + 'px';
    arch.style.width = aw + 'px';
    arch.style.height = ah + 'px';
    arch.style.borderRadius = (aw / 2) + 'px ' + (aw / 2) + 'px 0 0';
    var plw = Math.min(pw + 120, W - cardW() - 32);
    plinth.style.left = (cx - plw / 2) + 'px';
    plinth.style.top = (H - 16 - 34) + 'px';
    plinth.style.width = plw + 'px';
    plinth.style.height = '34px';
    bench.style.left = m.bench.x + 'px'; bench.style.top = m.bench.y + 'px';
    bench.style.width = m.bench.w + 'px'; bench.style.height = m.bench.h + 'px';
    return m;
  }
  if (mobile) {
    /* no celular o arco é centralizado atrás do plinto, enquadrando o vaso,
       em vez de vazar pela borda esquerda como uma mancha */
    var vaseH = 213 * m.sc * (FH / 377) * 1.5;
    var aw = Math.min(W * 0.8, 340);
    var ah = vaseH + 130;
    arch.style.left = (m.plinthTop.x - aw / 2) + 'px';
    arch.style.top = (m.plinthTop.y - ah + 46) + 'px';
    arch.style.width = aw + 'px';
    arch.style.height = ah + 'px';
    arch.style.borderRadius = (aw / 2) + 'px ' + (aw / 2) + 'px 0 0';
  } else {
    arch.style.left = m.arch.x + 'px'; arch.style.top = m.arch.y + 'px';
    arch.style.width = m.arch.w + 'px'; arch.style.height = m.arch.h + 'px';
    arch.style.borderRadius = (m.arch.w / 2) + 'px ' + (m.arch.w / 2) + 'px 0 0';
  }
  bench.style.left = m.bench.x + 'px'; bench.style.top = m.bench.y + 'px';
  bench.style.width = m.bench.w + 'px'; bench.style.height = m.bench.h + 'px';
  plinth.style.left = m.plinth.x + 'px'; plinth.style.top = m.plinth.y + 'px';
  plinth.style.width = m.plinth.w + 'px'; plinth.style.height = m.plinth.h + 'px';
  return m;
}
function plinthRect(p) {
  var m = roomMap();
  if (shortH) {
    /* paisagem curta: a altura da peça vem da ÁREA LIVRE (à esquerda do
       painel do card), não da altura da fileira — antes a fórmula usava
       FH (pequeno em paisagem) e a peça ficava minúscula, ou o topo
       cortava acima da tela. A peça fica grande, mas inteira à vista. */
    var cw = cardW();
    var aL = 16, aR = W - cw - 16, aT = 72, aB = H - 16;
    var aspect = 1;
    if (flyNode && flyNode.img && flyNode.img.naturalWidth) aspect = flyNode.img.naturalWidth / flyNode.img.naturalHeight;
    else if (p) { var im = null; nodes.forEach(function (nd) { if (!im && nd.p === p && nd.img) im = nd.img; }); if (im && im.naturalWidth) aspect = im.naturalWidth / im.naturalHeight; }
    var hh = aB - aT, ww = hh * aspect;
    if (ww > aR - aL) { ww = aR - aL; hh = ww / aspect; }
    var vx = aL + (aR - aL - ww) / 2;
    return { x: vx, y: aB - hh, w: ww, h: hh, m: m };
  }
  /* peça maior na vista aberta: ×1,55 no desktop e ×1,25 no celular
     (antes ×1,5 no celular — a peça dominava a tela e o card cobria
     quase tudo; o recorte sem fundo aguenta crescer sem moldura) */
  var h = 213 * m.sc * (FH / 377) * (mobile ? 1.25 : 1.55);
  var aspect = 1;
  if (flyNode && flyNode.img && flyNode.img.naturalWidth) aspect = flyNode.img.naturalWidth / flyNode.img.naturalHeight;
  else if (p) { var im = null; nodes.forEach(function (nd) { if (!im && nd.p === p && nd.img) im = nd.img; }); if (im && im.naturalWidth) aspect = im.naturalWidth / im.naturalHeight; }
  var w = h * aspect;
  /* peças largas (jangada, chapéu, bolsa de couro) não podem vazar da
     tela nem entrar por baixo do card: limita a largura e recalcula a
     altura pela proporção — a peça continua grande, mas inteira à vista */
  var maxW;
  if (mobile) maxW = W * 0.86;
  else {
    var ui = Math.max(0.72, Math.min(W / 1440, 1.1));
    var cardLeft = W - 286 * ui; /* card: right 15 + largura 271 */
    maxW = 2 * Math.min(m.plinthTop.x - 16, cardLeft - 16 - m.plinthTop.x);
  }
  if (w > maxW) { w = maxW; h = w / aspect; }
  /* no celular o centro do plinto fica à direita do centro da tela: só
     limitar a largura não basta — a peça larga ainda vazaria pela
     direita. Desloca o retângulo para dentro da tela (a peça continua
     sobre o plinto, que é largo) em vez de encolher mais */
  var vx = m.plinthTop.x - w / 2;
  if (mobile) vx = Math.max(8, Math.min(vx, W - 8 - w));
  return { x: vx, y: m.plinthTop.y - h, w: w, h: h, m: m };
}

/* ---------------- medidas ---------------- */
function measure() {
  W = window.innerWidth; H = window.innerHeight;
  shortH = H <= 560;
  var wasMobile = mobile;
  mobile = W <= 820 || (H > W);
  if (wasMobile !== mobile) {
    /* a visibilidade do painel de navegação muda de dono: no celular é o
       menu (CSS); no desktop é a linha do tempo/entrada (estilo embutido).
       Sem isso, girar o aparelho deixaria o painel invisível ou preso. */
    if (mobile) { navEl.style.opacity = ''; navEl.style.visibility = ''; navEl.style.transition = ''; }
    else if (state === 'row') { navEl.style.opacity = 1; navEl.style.visibility = ''; }
  }
  S = Math.min(W / 1440, H / 900);
  SI = Math.min(H / 900 * 0.74, W / 520);
  var s = mobile ? SI : S;
  if (mobile) {
    /* no celular a fileira é a protagonista: cartões com ~65% da largura,
       centralizados verticalmente no espaço livre entre o topo e o resumo.
       Em paisagem curta a altura manda: sem o teto, FH (0,65×W) ficava
       maior que a tela (ex.: 481px num viewport de 360px) e as peças
       estouravam a altura. */
    FH = Math.round(Math.min(W * 0.65, Math.max(110, H - 210)));
    GAP = Math.round(W * 0.06);
    var topZone = 120, bottomZone = 76, capH = 66;
    var blockH = FH + capH;
    var availH = H - topZone - bottomZone;
    BASE = topZone + Math.max(0, (availH - blockH) / 2) + FH;
  } else {
    FH = 300 * s;
    GAP = 56 * s;
    BASE = H - 93 * S;
  }
  layoutRoom();
  measureRow();
  layoutRow();
  fitBrand();
  /* girar o aparelho com a vista aberta (ou no meio da animação de
     abrir/fechar) tem que recalcular o destino do voo com as medidas
     novas — antes só o estado 'open' reposicionava, e a peça voava para
     o retângulo do retrato, fora da tela em paisagem */
  if (openPiece && flyNode) {
    if (state === 'open') {
      var r = plinthRect(openPiece);
      flyTo = r;
      setNodeRect(flyNode, r);
      positionShadow(r);
    } else if (state === 'opening') {
      flyTo = plinthRect(openPiece);
    } else if (state === 'closing') {
      var near = nearestCopy(openPiece);
      if (near) { var nd = near.node; flyTo = { x: near.cx - nd.w / 2, y: BASE - nd.h, w: nd.w, h: nd.h }; }
    }
  }
  /* girar o aparelho com a vista aberta troca a geometria do card */
  if (state !== 'row') cardEl.style.transform = cardTransformFor(lastCaF);
  fitTitle();
}
function fitBrand() {
  var sq = brandEl.querySelector('.sq');
  if (!sq) return;
  brandEl.style.fontSize = '';
  var w = sq.offsetWidth * 0.66; /* largura visual (o span é condensado) */
  var max = mobile ? W - 92 : W * 0.96; /* no celular sobra lugar para o botão de menu */
  if (w > max) {
    var cur = parseFloat(getComputedStyle(brandEl).fontSize);
    brandEl.style.fontSize = Math.max(24, cur * max / w) + 'px';
  }
}
/* peça voadora (abrir/fechar): posição por left/top/width/height de UM
   elemento só; a fileira inteira usa transform (ver layoutRow) */
function setNodeRect(nd, r) {
  nd.fly = true;
  nd.el.style.transform = '';
  nd.el.style.left = r.x + 'px';
  nd.el.style.top = r.y + 'px';
  nd.el.style.width = r.w + 'px';
  nd.el.style.height = r.h + 'px';
}
function nodeRect(nd) {
  if (!nd.fly) return { x: nd.x, y: nd.y, w: nd.w, h: nd.h }; /* sem ler o DOM */
  return { x: parseFloat(nd.el.style.left) || 0, y: parseFloat(nd.el.style.top) || 0, w: parseFloat(nd.el.style.width) || nd.w, h: parseFloat(nd.el.style.height) || nd.h };
}
function positionShadow(r) {
  shadowEl.style.left = (r.x + r.w * 0.06) + 'px';
  shadowEl.style.top = (r.y + r.h - r.w * 0.05) + 'px';
  shadowEl.style.width = (r.w * 0.88) + 'px';
  shadowEl.style.height = (r.w * 0.10) + 'px';
}

/* ---------------- interação da fileira ---------------- */
function onPointerDown(e) {
  if (stage.classList.contains('menu-open')) {
    /* com o menu aberto, um toque fora dele só fecha o menu */
    if (!e.target.closest('#nav') && !e.target.closest('#menu-btn')) setMenu(false);
    return;
  }
  if (state !== 'row') return;
  if (e.target.closest('#nav') || e.target.closest('#summary') || e.target.closest('button') || e.target.closest('input') || e.target.closest('a')) return;
  dragging = true; moved = 0;
  downX = e.clientX; downY = e.clientY; lastX = e.clientX; lastT = performance.now(); lastMoveT = lastT;
  downNode = e.target.closest('.piece');
  vel = 0; velSamples = [];
  stage.classList.add('dragging');
  try { stage.setPointerCapture(e.pointerId); } catch (err) {}
}
function onPointerMove(e) {
  if (e.pointerType === 'mouse') { pxT.x = e.clientX - W / 2; pxT.y = e.clientY - H / 2; }
  if (!dragging) return;
  var now = performance.now();
  var dx = e.clientX - lastX;
  var dt = Math.max(1, now - lastT);
  /* velocidade média da janela recente: soma dos deslocamentos dividida
     pela soma dos tempos — um único passo barulhento não dá tranco */
  velSamples.push({ dx: dx, dt: dt, t: now });
  while (velSamples.length && now - velSamples[0].t > VEL_WINDOW_MS) velSamples.shift();
  var sdx = 0, sdt = 0, i;
  for (i = 0; i < velSamples.length; i++) { sdx += velSamples[i].dx; sdt += velSamples[i].dt; }
  if (sdt > 0) vel = clamp(sdx / sdt * 1000, -VEL_MAX, VEL_MAX);
  scroll += dx; target = scroll;
  lastX = e.clientX; lastT = now; lastMoveT = now;
  moved = Math.max(moved, Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY));
  /* o desenho da fileira acontece no próximo quadro (no máximo 1 por
     quadro), não a cada evento do ponteiro */
  rowDirty = true;
  startLoop();
}
function onPointerUp(e) {
  if (!dragging) return;
  dragging = false;
  if (rowDirty) { rowDirty = false; layoutRow(); }
  stage.classList.remove('dragging');
  if (performance.now() - lastMoveT > 80) vel = 0;
  if (moved < 6 && downNode) {
    var sku = downNode.dataset.sku;
    var p = null;
    allPieces.forEach(function (q) { if (q.sku === sku) p = q; });
    if (p) openPieceBySku(sku, downNode);
  }
  downNode = null;
  /* o loop principal só roda durante abrir/fechar: sem ele aqui, o
     arremesso nunca animaria — o loop precisa estar vivo para a
     inércia levar a fileira depois de soltar o dedo */
  if (Math.abs(vel) >= VEL_STOP) startLoop();
}
function onWheel(e) {
  if (state !== 'row') return;
  var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  var lines = e.deltaMode === 1 ? 32 : 1;
  target -= d * lines;
  startLoop();
  e.preventDefault();
}
function onKey(e) {
  if (stage.classList.contains('menu-open')) {
    if (e.key === 'Escape') { setMenu(false); e.preventDefault(); }
    return;
  }
  if (state === 'row') {
    if (e.key === 'ArrowLeft') { target += 380 * SI; startLoop(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { target -= 380 * SI; startLoop(); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('piece') && e.target.dataset.sku) {
      openPieceBySku(e.target.dataset.sku, null);
      e.preventDefault();
    } else if (e.key === 'Enter' && (!e.target || e.target === document.body || e.target === stage)) {
      var best = null, bestD = Infinity;
      var s = mod(scroll, PERIOD);
      nodes.forEach(function (nd) {
        var cx = nd.center + s;
        if (cx < -nd.w || cx > W + nd.w) return;
        var d = Math.abs(cx - W / 2);
        if (d < bestD) { bestD = d; best = nd; }
      });
      if (best) openPieceBySku(best.p.sku, best);
      e.preventDefault();
    }
  } else if ((state === 'open' || state === 'opening') && e.key === 'Escape') {
    closeProduct();
    e.preventDefault();
  }
}

/* ---------------- abrir / fechar ---------------- */
function rowsHTML(rows, st) {
  return rows.map(function (r) {
    return '<div class="r rk-' + r[0] + '"><span class="k">' + esc(r[1]) + '</span><span class="v' + (r[0] === 'estoque' && st.key !== 'ok' ? ' warn' : '') + '">' + esc(r[2]) + '</span></div>';
  }).join('');
}
function cardRowsOf(p) {
  var a = artisanOf(p), st = stockOf(p);
  return [
    ['artesa', 'Artesã', a.name + (a.craft ? ' · ' + a.craft : '')],
    ['tecnica', 'Técnica', p.technique || '—'],
    ['categoria', 'Categoria', p.category || '—'],
    ['setor', 'Setor / vitrine', p.location || '—'],
    ['estoque', 'Estoque', (p.qty || 0) + ' un. — ' + st.label]
  ];
}
function outOfStockHTML() {
  return '<b>Esgotado no momento.</b> Fale com a loja para encomendar uma peça igual — ' + esc(settings.address || '') + '.';
}
/* Atualização viva da vista aberta (estoque mudou em outra aba): troca só
   os textos, SEM fechar o formulário do pedido nem apagar o que o cliente
   digitou, e sem apagar a confirmação de um pedido recém-enviado. */
function refreshOpenCard(p) {
  var a = artisanOf(p), st = stockOf(p);
  $('pdp-sub').textContent = a.name + ' · ' + (a.craft || p.category);
  $('pdp-name').textContent = p.name;
  $('card-copy').textContent = p.description || '';
  $('card-rows').innerHTML = rowsHTML(cardRowsOf(p), st);
  $('card-price').textContent = fmtBRL(p.price);
  var want = $('want'), avail = $('avail'), errEl = $('of-error'), sendBtn = $('of-send');
  if ($('order-form').hidden) {
    if (st.key === 'out') {
      want.disabled = true;
      want.textContent = 'Esgotado no momento';
      avail.innerHTML = outOfStockHTML();
      avail.className = 'show';
      avail.dataset.state = 'out';
    } else {
      want.disabled = false;
      want.textContent = 'Quero esta peça';
      if (avail.dataset.state === 'out') { avail.className = ''; avail.innerHTML = ''; avail.dataset.state = ''; }
    }
  } else if (st.key === 'out') {
    sendBtn.disabled = true;
    errEl.textContent = 'Esta peça acabou de esgotar no estoque.';
    errEl.className = 'of-error show';
    errEl.dataset.state = 'out';
  } else {
    if (sendBtn.textContent !== 'Enviando…') sendBtn.disabled = false;
    if (errEl.dataset.state === 'out') { errEl.className = 'of-error'; errEl.textContent = ''; errEl.dataset.state = ''; }
    updateOrderTotal(); /* ajusta a quantidade se passou do novo máximo */
  }
}
function fillCard(p) {
  var a = artisanOf(p), st = stockOf(p);
  $('pdp-sub').textContent = a.name + ' · ' + (a.craft || p.category);
  $('pdp-name').textContent = p.name;
  $('card-copy').textContent = p.description || '';
  $('card-rows').innerHTML = rowsHTML(cardRowsOf(p), st);
  $('card-price').textContent = fmtBRL(p.price);
  $('card-price-note').textContent = 'repassado 100% para a artesã';
  var want = $('want');
  var avail = $('avail');
  avail.className = '';
  avail.innerHTML = '';
  avail.dataset.state = '';
  hideOrderQR();
  /* o formulário do pedido sempre começa fechado ao trocar de peça */
  $('order-form').hidden = true;
  want.style.display = '';
  $('of-error').className = 'of-error';
  $('of-error').textContent = '';
  $('of-error').dataset.state = '';
  $('of-send').disabled = false;
  if (st.key === 'out') {
    want.disabled = true;
    want.textContent = 'Esgotado no momento';
    avail.innerHTML = outOfStockHTML();
    avail.className = 'show';
    avail.dataset.state = 'out';
  } else {
    want.disabled = false;
    want.textContent = 'Quero esta peça';
  }
}
function openPieceBySku(sku, node) {
  if (state !== 'row') return;
  var p = null;
  allPieces.forEach(function (q) { if (q.sku === sku) p = q; });
  if (!p) return;
  var nd = node;
  if (!nd || nd.p !== p) {
    var near = nearestCopy(p);
    if (!near) return;
    nd = near.node;
  }
  openPiece = p;
  flyNode = nd;
  if (document.activeElement && document.activeElement !== document.body) lastTriggerEl = document.activeElement;
  else lastTriggerEl = nd.el;
  flyNode.el.classList.add('flying');
  homeRect = nodeRect(nd);
  flyFrom = homeRect;
  flyTo = plinthRect(p);
  fillCard(p);
  /* a cópia mais próxima pode estar fora da tela (visibility hidden):
     a peça voadora tem que aparecer */
  flyNode.el.style.visibility = 'visible';
  /* passa da fileira (transform) para o voo (left/top/width/height) sem
     salto: o primeiro quadro já parte do mesmo retângulo */
  setNodeRect(flyNode, homeRect);
  setMenu(false);
  /* a transição do fade-in inicial não pode atrasar a linha do tempo */
  nodes.forEach(function (n2) { n2.el.style.transition = ''; n2.spin.style.transition = ''; });
  brandEl.style.transition = ''; navEl.style.transition = ''; summaryEl.style.transition = '';
  menuBtn.style.transition = ''; adminLink.style.transition = '';
  state = 'opening';
  clockT = 0;
  stage.classList.remove('open');
  stage.classList.add('opening');
  pdpEl.setAttribute('aria-hidden', 'false');
  flyNode.el.style.zIndex = '6';
  fitTitle(); /* uma vez só aqui (antes rodava a cada quadro da linha do tempo) */
  if (reduced || instant) { clockT = 2.6; applyTimeline(2.6); finishOpen(); instant = false; return; }
  if (window.location.hash !== '#/peca/' + p.sku) { try { history.replaceState(null, '', '#/peca/' + p.sku); } catch (e) {} }
  startLoop();
}
function closeProduct() {
  if (state !== 'open' && state !== 'opening') return;
  state = 'closing';
  stage.classList.remove('open');
  stage.classList.add('closing');
  /* volta para a cópia mais próxima do lugar na fileira */
  var near = nearestCopy(openPiece);
  if (near) {
    var nd = near.node;
    flyTo = { x: near.cx - nd.w / 2, y: BASE - nd.h, w: nd.w, h: nd.h };
    homeRect = flyTo;
  }
  flyFrom = nodeRect(flyNode);
  if (reduced || instant) { clockT = 0.8; applyTimeline(0.8); finishClose(); return; }
  try { history.replaceState(null, '', '#'); } catch (e) {}
  startLoop();
}
function applyTimeline(t) {
  var s = mobile ? SI : S;
  /* giro 360° em CSS 3D (não existe vídeo de giro): 0 → 0.8 s */
  var spinF = sineInOut(clamp(t / 0.8, 0, 1));
  if (flyNode) flyNode.spin.style.transform = 'rotateY(' + (360 * spinF) + 'deg)';
  /* ui some: 0.8 → 1.2 */
  var uiF = iosOut(clamp((t - 0.8) / 0.4, 0, 1));
  var uiOp = 1 - uiF;
  brandEl.style.opacity = uiOp;
  summaryEl.style.opacity = uiOp;
  /* no celular o painel de navegação é governado pelo menu (classe
     menu-open + transição CSS): a linha do tempo não toca nele, senão o
     estilo embutido deixaria o menu visível com ele fechado */
  if (!mobile) {
    navEl.style.opacity = uiOp;
    navEl.style.visibility = uiOp < 0.02 ? 'hidden' : 'visible';
  }
  adminLink.style.opacity = 0.45 * uiOp;
  adminLink.style.visibility = uiOp < 0.02 ? 'hidden' : 'visible';
  menuBtn.style.opacity = uiOp;
  menuBtn.style.visibility = uiOp < 0.02 ? 'hidden' : 'visible';
  nodes.forEach(function (nd) {
    if (nd !== flyNode) nd.el.style.opacity = uiOp;
  });
  /* a legenda viaja com a peça voadora: some junto com a fileira */
  if (flyNode && flyNode.cap) flyNode.cap.style.opacity = uiOp;
  /* sala aparece: 1.0 → 1.55 */
  roomOp = sineInOut(clamp((t - 1.0) / 0.55, 0, 1));
  roomEl.style.opacity = roomOp;
  /* voo: x 1.05–1.75, y 1.05–1.8, tamanho 1.09–1.8, arco por cima */
  var fx = cubicInOut(clamp((t - 1.05) / 0.7, 0, 1));
  var fy = cubicInOut(clamp((t - 1.05) / 0.75, 0, 1));
  var fs = cubicInOut(clamp((t - 1.09) / 0.71, 0, 1));
  var f = clamp((t - 1.05) / 0.75, 0, 1);
  var lift = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.8)), 1.4) * 62 * s;
  var r = {
    x: lerp(flyFrom.x, flyTo.x, fx),
    y: lerp(flyFrom.y, flyTo.y, fy) - lift,
    w: lerp(flyFrom.w, flyTo.w, fs),
    h: lerp(flyFrom.h, flyTo.h, fs)
  };
  if (flyNode) {
    setNodeRect(flyNode, r);
    flyNode.el.style.opacity = 1;
  }
  /* sombra de contato: 1.55 → 1.8 */
  var shF = clamp((t - 1.55) / 0.25, 0, 1);
  shadowEl.style.opacity = roomOp * shF * shF;
  positionShadow(r);
  /* título: 1.8 → 2.2 */
  var tiF = iosOut(clamp((t - 1.8) / 0.4, 0, 1));
  pdpTitleEl.style.opacity = tiF;
  pdpTitleEl.style.transform = 'translateY(' + ((1 - tiF) * 18 * s) + 'px)';
  /* card e fechar: 2.05 → 2.6 */
  var caF = iosOut(clamp((t - 2.05) / 0.55, 0, 1));
  lastCaF = caF;
  cardEl.style.opacity = caF;
  cardEl.style.transform = cardTransformFor(caF);
  closeEl.style.opacity = caF;
}
/* entrada suave do card: sobe uns pixels e cresce de 97% a 100%, só com
   transform. No desktop o card é centrado verticalmente (translateY(-50%)
   no CSS); no celular e em paisagem curta o CSS usa transform:none. */
var lastCaF = 0;
function cardTransformFor(caF) {
  var k = 1 - caF;
  if (!mobile && !shortH) return 'translate3d(0,calc(-50% + ' + (k * 16).toFixed(2) + 'px),0) scale(' + (0.97 + 0.03 * caF).toFixed(4) + ')';
  return 'translate3d(0,' + (k * 18).toFixed(2) + 'px,0) scale(' + (0.98 + 0.02 * caF).toFixed(4) + ')';
}
function fitTitle() {
  var nameEl = $('pdp-name');
  var titleEl = pdpTitleEl;
  if (!nameEl || !titleEl || !openPiece || !flyNode) return;
  titleEl.style.fontSize = '';
  /* teto de altura no desktop (D1): nomes curtos como "Bolsa de palha"
     ficavam gigantes em telas baixas (1280×720) e cortavam embaixo.
     Limitar a fonte por fração da altura da tela garante respiro seguro
     para descendentes (p, g, q, ç) sem alterar telas altas nem celular. */
  if (!mobile && !shortH) {
    var baseFs = parseFloat(getComputedStyle(titleEl).fontSize) || 120;
    var maxHFs = Math.max(44, H * 0.175);
    if (baseFs > maxHFs) titleEl.style.fontSize = maxHFs + 'px';
  }
  /* orçamento de largura: no celular, a largura da tela; no desktop, até
     a peça; em paisagem curta, a largura da área livre à esquerda do
     painel do card (o título fica em cima, não ao lado da peça) */
  var end = mobile ? (W - 32) : (((flyTo ? flyTo.x : 0) || 0) - 24 * S);
  if (shortH) end = W - cardW() - 48;
  var budget = Math.max(120, end - 30 * (mobile ? 1 : S));
  /* mede a largura VISUAL (depois do scaleX .66), não o offsetWidth
     estimado: quando a fonte Gloock carrega depois da medição, os
     glifos alargam e o título cortava na borda direita. Repete o
     encolhimento até caber (no máx. 3 vezes) para a conta fechar
     mesmo com a fonte recém-carregada. */
  var i, vw, cur;
  for (i = 0; i < 3; i++) {
    vw = nameEl.getBoundingClientRect().width;
    if (vw <= budget || vw <= 0) break;
    cur = parseFloat(getComputedStyle(titleEl).fontSize);
    titleEl.style.fontSize = Math.max(28, cur * budget / vw) + 'px';
  }
  /* garantia vertical no desktop: o bloco completo do título (incluindo
     subtítulo e margem para descendentes) nunca pode passar do limite inferior */
  if (!mobile && !shortH) {
    var rect = titleEl.getBoundingClientRect();
    var maxBoxH = H * 0.28;
    var safeBottom = H - Math.max(28, H * 0.045);
    if (rect.height > maxBoxH || rect.bottom > safeBottom) {
      cur = parseFloat(getComputedStyle(titleEl).fontSize);
      var ratioH = rect.height > 0 ? Math.min(1, maxBoxH / rect.height) : 1;
      var availB = rect.bottom > safeBottom ? Math.max(0.5, (safeBottom - rect.top) / rect.height) : 1;
      titleEl.style.fontSize = Math.max(28, cur * Math.min(ratioH, availB)) + 'px';
    }
  }
  /* no celular o título fica logo acima do vaso, junto à área do produto;
     em paisagem curta o topo é fixo pelo CSS (top:14px) */
  if (mobile && !shortH) {
    var pr = plinthRect(openPiece);
    var th = titleEl.offsetHeight || 100;
    var top = pr.m.plinthTop.y - pr.h - th - 18;
    document.documentElement.style.setProperty('--m-title-top', Math.max(64, Math.round(top)) + 'px');
  }
}
function finishOpen() {
  state = 'open';
  stage.classList.remove('opening');
  stage.classList.add('open');
  applyTimeline(2.6);
  fitTitle();
  try { closeEl.focus({ preventScroll: true }); } catch (e) { try { closeEl.focus(); } catch (e2) {} }
}
function finishClose() {
  state = 'row';
  stage.classList.remove('closing');
  stage.classList.remove('open');
  if (flyNode) {
    /* volta da peça voadora para a fileira: layoutRow volta a posicionar
       por transform; o tamanho próprio vem de nd.w/nd.h */
    flyNode.fly = false; flyNode.hid = null;
    flyNode.el.style.left = ''; flyNode.el.style.top = '';
    flyNode.el.style.width = flyNode.w + 'px'; flyNode.el.style.height = flyNode.h + 'px';
    flyNode.sw = flyNode.w; flyNode.sh = flyNode.h;
    flyNode.el.style.transform = ''; flyNode.el.style.translate = '';
    shadowEl.style.translate = '';
    flyNode.el.classList.remove('flying');
    flyNode.el.style.zIndex = '';
    flyNode.spin.style.transform = '';
    flyNode.el.style.opacity = '';
    flyNode.el.style.visibility = '';
    if (flyNode.cap) flyNode.cap.style.opacity = '';
  }
  flyNode = null; openPiece = null;
  brandEl.style.opacity = '';
  navEl.style.opacity = '';
  navEl.style.visibility = '';
  adminLink.style.opacity = '';
  adminLink.style.visibility = '';
  menuBtn.style.opacity = '';
  menuBtn.style.visibility = '';
  summaryEl.style.opacity = '';
  roomEl.style.opacity = 0;
  roomOp = 0;
  shadowEl.style.opacity = 0;
  pdpTitleEl.style.opacity = 0;
  pdpTitleEl.style.transform = '';
  cardEl.style.opacity = 0;
  cardEl.style.transform = '';
  lastCaF = 0;
  closeEl.style.opacity = 0;
  pdpEl.setAttribute('aria-hidden', 'true');
  $('avail').className = '';
  $('avail').dataset.state = '';
  /* a lista de peças mudou enquanto a vista estava aberta: refaz agora */
  if (needsRowRebuild) { needsRowRebuild = false; buildRow(); measure(); }
  layoutRow();
  if (lastTriggerEl && document.contains(lastTriggerEl)) {
    try { lastTriggerEl.focus({ preventScroll: true }); } catch (e) {}
  }
  lastTriggerEl = null;
}

/* ---------------- parallax ---------------- */
function applyParallax() {
  if (state !== 'open' && state !== 'opening' && state !== 'closing') return;
  var sh = { x: -0.040 * px.x, y: -0.028 * px.y };
  $('wall').style.transform = 'translate3d(' + (sh.x * 0.575) + 'px,' + (sh.y * 0.575) + 'px,0)';
  $('arch').style.transform = 'translate3d(' + sh.x + 'px,' + sh.y + 'px,0)';
  $('bench').style.transform = 'translate3d(' + (sh.x * 0.125) + 'px,' + (sh.y * 0.125) + 'px,0)';
  $('plinth').style.transform = 'translate3d(' + (sh.x * 0.12) + 'px,' + (sh.y * 0.12) + 'px,0)';
  if (flyNode) {
    var ox = sh.x * 0.12 * roomOp, oy = sh.y * 0.12 * roomOp;
    flyNode.el.style.translate = ox + 'px ' + oy + 'px';
    shadowEl.style.translate = ox + 'px ' + oy + 'px';
  }
}

/* ---------------- loop principal ---------------- */
function startLoop() {
  if (rafId) return;
  lastTs = performance.now();
  var step = function (ts) {
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    /* inércia da fileira: decaimento exponencial de cauda longa */
    if (state === 'row') {
      if (dragging) {
        if (rowDirty) { rowDirty = false; layoutRow(); }
      } else {
        if (Math.abs(vel) >= VEL_STOP) { target += vel * dt; vel *= Math.exp(-dt / FLING_TAU); }
        else vel = 0;
        var k = 1 - Math.exp(-dt / 0.12);
        scroll += (target - scroll) * k;
        if (Math.abs(scroll) > PERIOD * 4) { scroll = mod(scroll, PERIOD); target = mod(target, PERIOD); }
        if (Math.abs(target - scroll) > 0.01 || vel !== 0) layoutRow();
      }
    }
    /* parallax suavizado */
    var pk = 1 - Math.exp(-dt / 0.07);
    px.x += (pxT.x - px.x) * pk;
    px.y += (pxT.y - px.y) * pk;
    if (!reduced) applyParallax();
    /* linha do tempo abrir/fechar */
    if (state === 'opening') {
      clockT += dt;
      if (clockT >= 2.6) { applyTimeline(2.6); finishOpen(); }
      else applyTimeline(clockT);
    } else if (state === 'closing') {
      clockT -= dt * 1.15;
      if (clockT <= 0.8) { applyTimeline(0.8); finishClose(); }
      else applyTimeline(clockT);
    }
    if (state === 'row' && vel === 0 && Math.abs(target - scroll) < 0.01 && !dragging) { rafId = 0; return; }
    rafId = requestAnimationFrame(step);
  };
  rafId = requestAnimationFrame(step);
}

/* ---------------- entrada ---------------- */
function enter() {
  if (entered || state !== 'row') return;
  entered = true;
  entering = true;
  /* o cabeçalho (marca, resumo, busca/categorias, botão de menu e link do
     lojista) já fica visível desde o primeiro quadro no CSS, sem depender
     do preload das imagens; a entrada anima só a subida suave da fileira
     (40·SI px com curva de mola estilo iOS). */
  var ease = 'cubic-bezier(.22,1,.36,1)';
  var rise = 40 * SI;
  /* a subida de entrada anima o .spin (filho); o transform do próprio
     .piece guarda a posição na fileira e não pode ser sobrescrito */
  nodes.forEach(function (nd) {
    nd.el.style.transition = 'none';
    nd.el.style.opacity = '0';
    nd.spin.style.transition = 'none';
    nd.spin.style.transform = 'translateY(' + rise + 'px)';
  });
  void stage.offsetWidth;
  nodes.forEach(function (nd) {
    nd.el.style.transition = 'opacity 1s ' + ease;
    nd.el.style.opacity = '1';
    nd.spin.style.transition = 'transform 1s ' + ease;
    nd.spin.style.transform = '';
  });
  setTimeout(function () {
    entering = false;
    nodes.forEach(function (nd) {
      nd.el.style.transition = '';
      nd.spin.style.transition = '';
      if (nd !== flyNode) nd.spin.style.transform = '';
    });
    if (state === 'row') layoutRow();
  }, 1100);
}
function preloadImages() {
  /* v4.2: só as peças visíveis agora — as demais carregam com lazy
     loading quando entram na tela (o ouvinte de load acima remede a
     fileira com a proporção real). Antes carregava as 12 de uma vez. */
  var srcs = [], seenSrc = {};
  var s0 = mod(scroll, PERIOD);
  nodes.forEach(function (nd) {
    var cx = nd.center + s0;
    if (cx < -nd.w || cx > W + nd.w) return;
    var s = displayPhotoOf(nd.p);
    if (s && !seenSrc[s]) { seenSrc[s] = true; srcs.push(s); }
  });
  var done = 0;
  return new Promise(function (resolve) {
    if (!srcs.length) { resolve(); return; }
    var to = setTimeout(function () { resolve(); }, 6000);
    srcs.forEach(function (s) {
      var im = new Image();
      im.onload = im.onerror = function () { done++; if (done >= srcs.length) { clearTimeout(to); resolve(); } };
      im.src = s;
    });
  });
}
/* ---------------- atualização viva (outra aba mexeu no banco) ---------------- */
var needsRowRebuild = false, syncing = false, syncAgain = false;
function findPieceBySku(sku) {
  for (var i = 0; i < allPieces.length; i++) { if (allPieces[i].sku === sku) return allPieces[i]; }
  return null;
}
function piecesSig() {
  return viewPieces.map(function (p) { return p.sku + '|' + displayPhotoOf(p); }).join(',');
}
/* Atualiza textos e estado de cada cópia da fileira SEM recriá-las: a peça
   voadora (flyNode) e a rolagem ficam exatamente onde estão. */
function updateNodesInPlace() {
  nodes.forEach(function (nd) {
    var up = findPieceBySku(nd.p.sku);
    if (!up) return;
    nd.p = up;
    var st = stockOf(up);
    nd.el.classList.toggle('soldout', st.key === 'out');
    nd.el.setAttribute('aria-label', pieceAriaLabel(up));
    var nm = nd.el.querySelector('.cap .nm'), pr = nd.el.querySelector('.cap .pr'), sl = nd.el.querySelector('.cap .st');
    if (nm) nm.textContent = up.name;
    if (pr) pr.textContent = fmtBRL(up.price);
    if (sl) sl.textContent = st.label;
  });
}
function syncLiveData() {
  if (!entered && !nodes.length) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  loadLiveData().then(function (d) {
    if (!d) return;
    var prevSig = piecesSig();
    applyData(d);
    var nextSig = piecesSig();
    if (state === 'row') {
      if (nextSig === prevSig) updateNodesInPlace();
      else {
        buildRow();
        measure();
        layoutRow();
        /* fotos recém-enviadas pelo admin (data URL) decodificam após buildRow:
           remede a fileira assim que as imagens carregam para respeitar proporção */
        preloadImages().then(function () {
          if (state === 'row') { measureRow(); layoutRow(); }
        });
      }
    } else {
      /* vista aberta (ou abrindo/fechando): nunca recria a fileira aqui —
         destruiria a peça voadora. Só atualiza no lugar. */
      updateNodesInPlace();
      if (openPiece) {
        var up = findPieceBySku(openPiece.sku);
        if (up) { openPiece = up; refreshOpenCard(up); if (state === 'open') fitTitle(); }
        else { needsRowRebuild = true; closeProduct(); }
      }
      if (nextSig !== prevSig) needsRowRebuild = true;
    }
  }).catch(function () {}).then(function () {
    syncing = false;
    if (syncAgain) { syncAgain = false; syncLiveData(); }
  });
}
function onSyncMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.source === LANDING_TAB_ID) return;
  if (msg.id && msg.id === lastSyncMsgId) return; /* BroadcastChannel + storage: mesmo aviso */
  lastSyncMsgId = msg.id || '';
  syncLiveData();
}
function startSync() {
  if (syncStarted) return;
  syncStarted = true;
  try {
    if (typeof BroadcastChannel === 'function') {
      syncChannel = new BroadcastChannel(SYNC_CHANNEL);
      syncChannel.onmessage = function (e) { onSyncMessage(e.data); };
    }
  } catch (e) { syncChannel = null; }
  window.addEventListener('storage', function (e) {
    if (e.key !== SYNC_LS_KEY || !e.newValue) return;
    var msg = null;
    try { msg = JSON.parse(e.newValue); } catch (err) {}
    onSyncMessage(msg);
  });
}
var booted = false;
function boot() {
  if (booted) return;
  booted = true;
  startSync();
  if (window.CloudSync) {
    window.CloudSync.init({
      role: 'landing',
      onRemoteApplied: function () { syncLiveData(); }
    });
  }
  loadLiveData().then(function (data) {
    applyData(data);
    buildRow();
    measure();
    if (window.CloudSync) {
      window.CloudSync.ready().then(function () {
        if (window.CloudSync.isActive() && idbDb) {
          window.CloudSync.mergeBeforeLoad(idbDb).then(function (res) {
            if (res && res.changed) syncLiveData();
          });
        }
      });
    }
    var resizeRaf = 0;
    window.addEventListener('resize', function () {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () { resizeRaf = 0; measure(); });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) syncLiveData();
    });
    if (document.fonts && document.fonts.ready) {
      /* a Gloock carrega depois da medição do título e os glifos
         alargam: sem esse segundo ajuste o título cortava na borda.
         Vale também no meio da abertura, não só com a vista aberta. */
      document.fonts.ready.then(function () { fitBrand(); if (state === 'open' || state === 'opening') fitTitle(); });
    }
    var m = window.location.hash.match(/^#\/peca\/([A-Z0-9-]+)(?:\/(instant))?$/);
    if (m) {
      entered = true;
      instant = !!m[2];
      openPieceBySku(m[1], null);
    } else {
      enter();
    }
    /* o preload das imagens só reajusta medidas/proporções quando elas
       chegam; nunca bloqueia a exibição do cabeçalho nem da vitrine. */
    preloadImages().then(function () {
      measureRow();
      layoutRow();
      if (openPiece && flyNode && state === 'open') {
        var r = plinthRect(openPiece);
        flyTo = r;
        setNodeRect(flyNode, r);
        positionShadow(r);
        fitTitle();
      }
    });
  });
}
stage.addEventListener('pointerdown', onPointerDown);
window.addEventListener('hashchange', function () {
  var m = window.location.hash.match(/^#\/peca\/([A-Z0-9-]+)(?:\/(instant))?$/);
  if (m) {
    if (state === 'row') { instant = !!m[2]; openPieceBySku(m[1], null); }
  } else if ((window.location.hash === '' || window.location.hash === '#') && (state === 'open' || state === 'opening')) {
    closeProduct();
  }
});
stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerup', onPointerUp);
stage.addEventListener('pointercancel', onPointerUp);
stage.addEventListener('wheel', onWheel, { passive: false });
window.addEventListener('keydown', onKey);
window.addEventListener('pointerleave', function () { pxT.x = 0; pxT.y = 0; });
document.addEventListener('pointerleave', function () { pxT.x = 0; pxT.y = 0; });
closeEl.addEventListener('click', closeProduct);
function setMenu(open) {
  stage.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
}
menuBtn.addEventListener('click', function () { setMenu(!stage.classList.contains('menu-open')); });
/* ---------------- pedido (formulário dentro do card) ----------------
   O cliente informa o nome (e o telefone, se quiser) e a quantidade.
   O pedido cai no store `orders` do mesmo IndexedDB do admin, com status
   `pendente`. É uma reserva para retirar e pagar na loja — não há
   pagamento aqui. O estoque não baixa: a baixa é manual, no PDV. */
function orderQtyMax() { return Math.max(1, openPiece ? (openPiece.qty || 0) : 1); }
function orderQty() {
  var q = parseInt($('of-qty').value, 10);
  if (!isFinite(q)) q = 1;
  return Math.min(orderQtyMax(), Math.max(1, q));
}
function updateOrderTotal() {
  if (!openPiece) return;
  var q = orderQty();
  $('of-qty').value = q;
  $('of-total').innerHTML = '<span class="sq">' + esc(fmtBRL(openPiece.price * q)) + '</span><small>' + q + ' un. × ' + esc(fmtBRL(openPiece.price)) + ' · pagamento na retirada</small>';
}
function showOrderForm(show) {
  var form = $('order-form');
  form.hidden = !show;
  $('want').style.display = show ? 'none' : '';
  if (show) {
    $('of-step-1').checked = true;
    $('of-error').className = 'of-error';
    $('of-error').textContent = '';
    $('of-name').removeAttribute('aria-invalid');
    $('of-name').removeAttribute('aria-describedby');
    $('of-qty').value = 1;
    updateOrderTotal();
    setTimeout(function () { $('of-name').focus(); }, 60);
  }
}
$('want').addEventListener('click', function () {
  if (!openPiece) return;
  var st = stockOf(openPiece);
  if (st.key === 'out') return;
  showOrderForm(true);
});
$('of-cancel').addEventListener('click', function () { showOrderForm(false); });
$('of-minus').addEventListener('click', function () { $('of-qty').value = orderQty() - 1; updateOrderTotal(); });
$('of-plus').addEventListener('click', function () { $('of-qty').value = orderQty() + 1; updateOrderTotal(); });
$('of-qty').addEventListener('input', updateOrderTotal);
/* Dados do pedido em formato curto para o QR (lido na loja pelo admin).
   Só vão nome, peça e quantidade — o telefone fica só neste aparelho e
   não entra no código. Preço, artesã e total o admin completa pela peça. */
function orderPayloadJSON(order) {
  return JSON.stringify({
    v: 1, id: order.id, n: order.customerName, s: order.sku, q: order.qty
  });
}
/* Desenha o QR no canvas com a biblioteca vendada (qrcode-generator). */
function drawOrderQR(canvas, text) {
  try {
    if (typeof qrcode !== 'function') return false;
    var qr = qrcode(0, 'M');
    qr.addData(String(text || ''));
    qr.make();
    var n = qr.getModuleCount();
    var quiet = 4;
    var total = n + quiet * 2;
    var cell = Math.max(1, Math.floor(canvas.width / total));
    var size = cell * total;
    var offset = Math.max(0, Math.floor((canvas.width - size) / 2));
    var ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (qr.isDark(y, x)) ctx.fillRect(offset + (x + quiet) * cell, offset + (y + quiet) * cell, cell, cell);
    }
    return true;
  } catch (e) { return false; }
}
function showOrderQR(order) {
  var box = $('order-qr');
  if (!box) return;
  $('order-qr-code').textContent = '#' + String(order.id).slice(-6).toUpperCase();
  drawOrderQR($('order-qr-canvas'), orderPayloadJSON(order));
  box.hidden = false;
  box.classList.add('show');
  var copyBtn = $('order-qr-copy');
  copyBtn.onclick = function () {
    var text = orderPayloadJSON(order);
    function done() { copyBtn.textContent = 'Copiado!'; setTimeout(function () { copyBtn.textContent = 'Copiar dados do pedido'; }, 2000); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { copyBtn.textContent = 'Não consegui copiar'; });
    } else {
      copyBtn.textContent = 'Não consegui copiar';
    }
  };
}
function hideOrderQR() {
  var box = $('order-qr');
  if (box) { box.hidden = true; box.classList.remove('show'); }
}
$('order-form').addEventListener('submit', function (ev) {
  ev.preventDefault();
  if (!openPiece) return;
  var errEl = $('of-error');
  function fail(msg) { errEl.textContent = msg; errEl.className = 'of-error show'; }
  var nameInput = $('of-name');
  nameInput.removeAttribute('aria-invalid');
  nameInput.removeAttribute('aria-describedby');
  var name = nameInput.value.trim();
  if (name.length < 2) {
    fail('Digite seu nome para fazer o pedido.');
    nameInput.setAttribute('aria-invalid', 'true');
    nameInput.setAttribute('aria-describedby', 'of-error');
    nameInput.focus();
    return;
  }
  var qty = orderQty();
  var st = stockOf(openPiece);
  if (st.key === 'out' || qty > (openPiece.qty || 0)) { fail('Essa peça não tem essa quantidade em estoque no momento.'); return; }
  var a = artisanOf(openPiece);
  var order = {
    id: 'ord-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    createdAt: new Date().toISOString(),
    customerName: name,
    phone: $('of-phone').value.trim(),
    sku: openPiece.sku,
    pieceName: openPiece.name,
    artisanId: openPiece.artisanId,
    artisanName: a.name,
    qty: qty,
    unitPrice: openPiece.price,
    total: openPiece.price * qty,
    status: 'pendente',
    deliveredAt: null,
    source: 'landing'
  };
  var sendBtn = $('of-send');
  sendBtn.disabled = true;
  sendBtn.textContent = 'Enviando…';
  saveOrder(order).then(function () {
    sendBtn.disabled = false;
    sendBtn.textContent = 'Enviar pedido';
    $('of-name').value = '';
    $('of-phone').value = '';
    showOrderForm(false);
    var num = '#' + String(order.id).slice(-6).toUpperCase();
    var avail = $('avail');
    avail.innerHTML = '<b>Pedido enviado! Nº ' + esc(num) + '</b><br>' + qty + ' un. de ' + esc(openPiece.name) + ' — total ' + esc(fmtBRL(order.total)) + '.<br>Retire na loja e pague lá: Centro de Artesanato, Aracati/CE — ' + esc(settings.address || '') + '.';
    avail.className = 'show';
    avail.dataset.state = 'order';
    showOrderQR(order);
  }).catch(function () {
    sendBtn.disabled = false;
    sendBtn.textContent = 'Enviar pedido';
    /* os dados digitados ficam no formulário: nada se perde */
    fail('Não consegui registrar o pedido agora (banco de dados indisponível). Anote o nome da peça e fale com a loja — seus dados continuam aqui.');
  });
});
$('search').addEventListener('input', function () { query = this.value; applyFilter(); });
document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();

/* gancho de teste (somente leitura/ação da própria página) */
window.__landing = {
  get state() { return state; },
  get pieces() { return allPieces; },
  get live() { return liveData; },
  get lastOrder() { return lastOrder; },
  get scroll() { return scroll; },
  get vel() { return vel; },
  open: openPieceBySku,
  close: closeProduct
};
})();
