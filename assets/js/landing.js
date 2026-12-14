/* Espaço Aracati — vitrine pública (landing.js, v5.1)
   Reescrita total na v4.5: a vitrine agora é uma GRADE (sem carrossel).
   v5.0: sistema Glein (Refero) — categoria sobre a foto, resumo sem ponto.
   v5.1: animações suaves (reveal dos cards ao rolar, PDP, menu) + regra
   nova de estoque: o pedido JÁ baixa o estoque na criação (reserva),
   com a marca stockDeducted ligada; cancelar devolve, entregar e voltar
   para pendente não mexem mais no estoque (ver saveOrderWithStock).
   O motor da fileira saiu por inteiro (layoutRow, nós com spin/img/cap,
   geometria da sala, voo da peça, parallax, física de deslize) — não
   resta código morto da estrutura velha. O que FICA, igual à v4.4:
   - dados VIVOS do mesmo IndexedDB do app (espacoAracatiDB v2, stores
     pieces/artisans/settings, só leitura) + sincronização GitHub
     (github-sync.js), com fallback de seed;
   - pedido por etapas (Quantidade → Nome → Telefone opcional) com QR e
     código, gravado no store `orders`; o pedido nasce com
     stockDeducted:true (o estoque baixa na criação do pedido, v5.1);
   - selo de resumo ("12 peças, 172 em estoque, 6 artesãs");
   - deep-link #/peca/SKU; link "Área do lojista" (index.html).
   A vista da peça (PDP) agora é um painel modal simples, sem animação
   de voo: abre e fecha com classe, sem linha do tempo. */
(function () {
'use strict';

/* Hallmark 62: o estado escondido do reveal dos cards só vale sob
   html.js — sem JS, os cards já nascem visíveis (ver landing.css). */
document.documentElement.classList.add('js');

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
  { sku: 'EA-PAL-100', name: 'Cesto de palha trançada', artisanId: 'art-maria', category: 'Palha', technique: 'Trançado de palha', price: 120, qty: 18, minQty: 5, location: 'Vitrine Principal', description: 'Cesto médio de palha de carnaúba, trançado à mão.', createdAt: '2026-11-20' },
  { sku: 'EA-PAL-101', name: 'Bolsa de palha', artisanId: 'art-maria', category: 'Palha', technique: 'Trançado de palha', price: 180, qty: 14, minQty: 4, location: 'Vitrine', description: 'Bolsa com alça de couro e forro de tecido.', createdAt: '2026-11-20' },
  { sku: 'EA-REN-200', name: 'Toalha de renda', artisanId: 'art-francisca', category: 'Renda', technique: 'Renda de bilro', price: 320, qty: 10, minQty: 3, location: 'Vitrine Principal', description: 'Toalha de mesa em renda de bilro.', createdAt: '2026-11-20' },
  { sku: 'EA-REN-201', name: 'Vestido de renda', artisanId: 'art-francisca', category: 'Renda', technique: 'Renda de bilro', price: 480, qty: 6, minQty: 2, location: 'Vitrine', description: 'Vestido infantil em renda.', createdAt: '2026-11-20' },
  { sku: 'EA-CER-300', name: 'Vaso de cerâmica', artisanId: 'art-jose', category: 'Cerâmica', technique: 'Modelagem em torno', price: 140, qty: 22, minQty: 6, location: 'Salão 1', description: 'Vaso decorativo esmaltado.', createdAt: '2026-11-20' },
  { sku: 'EA-CER-301', name: 'Panela de barro', artisanId: 'art-jose', category: 'Cerâmica', technique: 'Modelagem manual', price: 90, qty: 30, minQty: 8, location: 'Salão 1', description: 'Panela de barro para fogão a lenha.', createdAt: '2026-11-20' },
  { sku: 'EA-COU-400', name: 'Carteira de couro', artisanId: 'art-ana', category: 'Couro', technique: 'Costura de couro', price: 210, qty: 16, minQty: 4, location: 'Vitrine', description: 'Carteira em couro curtido.', createdAt: '2026-11-20' },
  { sku: 'EA-COU-401', name: 'Bolsa de couro', artisanId: 'art-ana', category: 'Couro', technique: 'Costura de couro', price: 420, qty: 9, minQty: 2, location: 'Vitrine Principal', description: 'Bolsa transversal de couro.', createdAt: '2026-11-20' },
  { sku: 'EA-MAD-500', name: 'Escultura em madeira', artisanId: 'art-raimunda', category: 'Madeira', technique: 'Entalhe', price: 650, qty: 5, minQty: 1, location: 'Salão 2', description: 'Escultura de jangada em madeira.', createdAt: '2026-11-20' },
  { sku: 'EA-TEC-600', name: 'Rede de tecido', artisanId: 'art-lucia', category: 'Tecido', technique: 'Tear manual', price: 380, qty: 8, minQty: 2, location: 'Salão 2', description: 'Rede de descanso em algodão.', createdAt: '2026-11-20' },
  { sku: 'EA-FIB-700', name: 'Chapéu de fibra', artisanId: 'art-maria', category: 'Fibras', technique: 'Trançado de fibra', price: 68, qty: 25, minQty: 6, location: 'Salão 1', description: 'Chapéu de fibra de carnaúba.', createdAt: '2026-11-20' },
  { sku: 'EA-OUT-800', name: 'Boneca artesanal', artisanId: 'art-francisca', category: 'Outros', technique: 'Costura e pintura', price: 90, qty: 9, minQty: 3, location: 'Salão 1', description: 'Boneca de pano com traje regional.', createdAt: '2026-11-20' }
];
var PHOTOS = {
  'EA-PAL-100': 'assets/img/ea-pal-100.jpg', 'EA-PAL-101': 'assets/img/ea-pal-101.jpg',
  'EA-REN-200': 'assets/img/ea-ren-200.jpg', 'EA-REN-201': 'assets/img/ea-ren-201.jpg',
  'EA-CER-300': 'assets/img/ea-cer-300.jpg', 'EA-CER-301': 'assets/img/ea-cer-301.jpg',
  'EA-COU-400': 'assets/img/ea-cou-400.jpg', 'EA-COU-401': 'assets/img/ea-cou-401.jpg',
  'EA-MAD-500': 'assets/img/ea-mad-500.jpg', 'EA-TEC-600': 'assets/img/ea-tec-600.jpg',
  'EA-FIB-700': 'assets/img/ea-fib-700.jpg', 'EA-OUT-800': 'assets/img/ea-out-800.jpg'
};
/* recortes sem fundo (remoção de fundo no Canva, WebP com transparência):
   na grade a foto usada é o JPG; o recorte só entra como fallback se o
   JPG falhar ao carregar (foto ainda não subida, por exemplo). Os JPGs
   originais continuam intactos. */
var PHOTOS_CUT = {
  'EA-PAL-100': 'assets/img/ea-pal-100-cut.webp', 'EA-PAL-101': 'assets/img/ea-pal-101-cut.webp',
  'EA-REN-200': 'assets/img/ea-ren-200-cut.webp', 'EA-REN-201': 'assets/img/ea-ren-201-cut.webp',
  'EA-CER-300': 'assets/img/ea-cer-300-cut.webp', 'EA-CER-301': 'assets/img/ea-cer-301-cut.webp',
  'EA-COU-400': 'assets/img/ea-cou-400-cut.webp', 'EA-COU-401': 'assets/img/ea-cou-401-cut.webp',
  'EA-MAD-500': 'assets/img/ea-mad-500-cut.webp', 'EA-TEC-600': 'assets/img/ea-tec-600-cut.webp',
  'EA-FIB-700': 'assets/img/ea-fib-700-cut.webp', 'EA-OUT-800': 'assets/img/ea-out-800-cut.webp'
};
var DEFAULT_SETTINGS = { spaceName: 'Espaço Aracati', city: 'Aracati/CE', address: 'Terminal Rodoviário / Aracati · Ceará' };
/* ordem canônica das categorias na barra de filtros (a especificação da
   v4.5); só aparecem as que existem no catálogo carregado. */
var CATEGORY_ORDER = ['Todas', 'Cerâmica', 'Couro', 'Fibras', 'Madeira', 'Outros', 'Palha', 'Renda', 'Tecido'];

/* ---------------- utilidades ---------------- */
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var BRL = (function () { try { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }); } catch (e) { return null; } })();
function fmtBRL(v) { if (BRL) return BRL.format(v); return 'R$ ' + Number(v).toFixed(2).replace('.', ','); }
function stockOf(p) {
  if (p.qty <= 0) return { key: 'out', label: 'Esgotado' };
  if (p.qty <= (p.minQty || 0)) return { key: 'low', label: 'Últimas unidades' };
  return { key: 'ok', label: 'Em estoque' };
}
/* Selo NEW — regra simples e documentada (v4.5): a peça é novidade quando
   foi criada nos últimos 60 dias E está entre as 3 peças mais recentes
   do catálogo (por createdAt, desempate por SKU). O teto de 3 evita que
   uma coleção inteira recém-cadastrada ganhe o selo de uma vez — o selo
   só vale quando marca poucas peças. Sem createdAt, sem selo. Nenhum
   campo novo foi criado no catálogo: usa só o createdAt que já existe. */
var NEW_MAX_DAYS = 60, NEW_MAX_COUNT = 3;
var newSkus = {};
function computeNewSkus(list) {
  newSkus = {};
  var now = Date.now();
  var dated = list.map(function (p) {
    var t = p.createdAt ? Date.parse(p.createdAt) : NaN;
    return { p: p, t: t };
  }).filter(function (d) { return isFinite(d.t) && (now - d.t) >= 0 && (now - d.t) <= NEW_MAX_DAYS * 86400000; });
  dated.sort(function (a, b) { return (b.t - a.t) || (b.p.sku < a.p.sku ? -1 : (b.p.sku > a.p.sku ? 1 : 0)); });
  dated.slice(0, NEW_MAX_COUNT).forEach(function (d) { newSkus[d.p.sku] = true; });
}
function isNew(p) { return !!newSkus[p.sku]; }

/* ---------------- estado ---------------- */
var gridEl = $('grid'), pdpEl = $('pdp'), cardEl = $('card'), closeEl = $('close');
var menuBtn = $('menu-btn'), searchBtn = $('search-btn');
var lastTriggerEl = null;
var pieces = [], artisansById = {}, settings = DEFAULT_SETTINGS, liveData = false;
var allPieces = [];          /* peças carregadas (todas) */
var viewPieces = [];         /* peças após filtro de categoria/busca */
var catFilter = 'Todas', query = '';
var state = 'grid';          /* grid | pdp */
var openPiece = null;
var lastOrder = null;

/* ---------------- IndexedDB (só leitura, exceto pedidos) ---------------- */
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
/* Grava um pedido no store `orders` (só esse store era escrito pela
   landing até a v5.0; desde a v5.1 a landing também atualiza a peça, para
   baixar o estoque na criação do pedido — ver saveOrderWithStock). */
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
/* Escreve um registro num store (put: cria ou substitui pela chave).
   Uso da v5.1: atualizar a peça quando o pedido baixa o estoque. */
function idbPutOne(store, value) {
  return new Promise(function (resolve, reject) {
    if (!idbDb) { reject(new Error('Banco de dados indisponível')); return; }
    var tx;
    try {
      tx = idbDb.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
    } catch (e) { reject(e); return; }
    tx.oncomplete = function () { resolve(value); };
    tx.onerror = function () { reject(tx.error || new Error('Não consegui gravar')); };
    tx.onabort = function () { reject(tx.error || new Error('Não consegui gravar')); };
  });
}
/* ---------------- pedido com baixa de estoque na criação (v5.1) --------
   O pedido JÁ reserva as peças: baixa o estoque na hora, pela quantidade
   pedida, e liga a marca stockDeducted. A peça é relida do banco (a
   quantidade em tela pode estar velha: outra aba vendeu, outro pedido
   entrou) e a criação é bloqueada quando a quantidade pedida passa do
   estoque disponível. Se o pedido não gravar depois da baixa, a baixa é
   devolvida para não deixar estoque e pedido divergentes. Resolve o
   pedido gravado ou rejeita {reason:'missing'|'insufficient'|'save',
   available}. */
function saveOrderWithStock(order) {
  return idbGetAll('pieces').then(function (list) {
    var piece = null;
    for (var i = 0; i < list.length; i++) { if (list[i].sku === order.sku) { piece = list[i]; break; } }
    if (!piece) throw { reason: 'missing' };
    var avail = piece.qty || 0;
    if (avail < order.qty) throw { reason: 'insufficient', available: avail };
    var before = piece.qty;
    piece.qty = before - order.qty;
    piece.updatedAt = Date.now();
    return idbPutOne('pieces', piece).then(function () {
      order.stockDeducted = true;
      return saveOrder(order).then(function (saved) {
        /* a peça baixada passa a valer em memória sem recarregar: a grade,
           o resumo e a PDP aberta mostram o estoque novo na hora */
        var up = findPieceBySku(order.sku);
        if (up) { up.qty = piece.qty; up.updatedAt = piece.updatedAt; }
        updateSummary();
        return saved;
      }, function (err) {
        piece.qty = before;
        return idbPutOne('pieces', piece).then(function () { throw err; });
      });
    });
  });
}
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
  computeNewSkus(allPieces);
  /* mantém a categoria e a busca que o cliente já escolheu */
  var catOk = catFilter === 'Todas' || allPieces.some(function (p) { return p.category === catFilter; });
  if (!catOk) catFilter = 'Todas';
  viewPieces = filterPieces();
  updateSummary();
  updateHeroSub();
  /* endereço da loja no rodapé: vem das configurações, não do texto fixo */
  var visitAddr = document.getElementById('nav-visit-address');
  if (visitAddr) visitAddr.textContent = settings.address || DEFAULT_SETTINGS.address;
  buildCats();
  renderGrid();
}
function updateSummary() {
  var total = 0, n = allPieces.length, arts = {};
  allPieces.forEach(function (p) { total += (p.qty || 0); arts[p.artisanId] = true; });
  /* a origem dos dados vai em palavras, não só na cor de um ponto: quem
     vê a vitrine precisa saber se está olhando os dados da loja ou a
     demonstração (v4.6). Na v5.0 o ponto saiu por inteiro (Glein: a
     informação vai só em palavras) e o resumo é só texto. */
  $('summary-text').textContent = n + ' peças, ' + total + ' em estoque, ' + Object.keys(arts).length + ' artesãs, ' + (liveData ? 'dados da loja' : 'dados de demonstração');
}
function updateHeroSub() {
  /* o número de peças já está na linha de resumo logo abaixo; o subtítulo
     fica só com a frase (v4.6: antes repetia "12 peças" duas vezes). */
  $('hero-sub').textContent = 'Feitas à mão com intenção';
}
function artisanOf(p) { return artisansById[p.artisanId] || { name: 'Artesã do coletivo', craft: '' }; }

/* ---------------- categorias e busca ---------------- */
function buildCats() {
  var present = {};
  allPieces.forEach(function (p) { if (p.category) present[p.category] = true; });
  var cats = CATEGORY_ORDER.filter(function (c) { return c === 'Todas' || present[c]; });
  /* categoria fora da ordem canônica (cadastrada no admin) entra no fim */
  allPieces.forEach(function (p) { if (p.category && cats.indexOf(p.category) === -1) cats.push(p.category); });
  var box = $('cats');
  /* v5.2 (receita 16): guarda onde o indicador estava antes de redesenhar
     as pílulas, para ele deslizar da categoria antiga até a nova. */
  var prevPill = box.querySelector('.t-tabs-pill');
  var prevPos = prevPill && prevPill.dataset.placed ? {
    x: parseFloat(prevPill.dataset.x) || 0, y: parseFloat(prevPill.dataset.y) || 0,
    w: parseFloat(prevPill.dataset.w) || 0, h: parseFloat(prevPill.dataset.h) || 0
  } : null;
  box.innerHTML = '<span class="t-tabs-pill" aria-hidden="true"></span>' + cats.map(function (c) {
    return '<button type="button" class="pill' + (c === catFilter ? ' on' : '') + '" data-cat="' + esc(c) + '" aria-pressed="' + (c === catFilter) + '">' + esc(c) + '</button>';
  }).join('');
  var btns = box.querySelectorAll('button');
  for (var i = 0; i < btns.length; i++) {
    btns[i].addEventListener('click', function () {
      catFilter = this.getAttribute('data-cat');
      applyFilter();
    });
  }
  placeCatsPill(prevPos);
}
/* v5.2 (receita 16): posiciona o fundo deslizante sobre a pílula ativa.
   Com posição anterior, nasce nela sem transição, força reflow e desliza;
   sem anterior (primeira pintura) só encaixa, sem animar da origem. */
function placeCatsPill(prevPos) {
  var box = $('cats');
  if (!box) return;
  var pill = box.querySelector('.t-tabs-pill');
  var active = box.querySelector('.pill.on');
  if (!pill || !active) return;
  function writePos(x, y, w, h) {
    pill.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    pill.style.width = w + 'px';
    pill.style.height = h + 'px';
    pill.dataset.x = x; pill.dataset.y = y; pill.dataset.w = w; pill.dataset.h = h;
    pill.dataset.placed = '1';
  }
  var x = active.offsetLeft, y = active.offsetTop, w = active.offsetWidth, h = active.offsetHeight;
  if (prevPos && (prevPos.x !== x || prevPos.y !== y || prevPos.w !== w)) {
    pill.style.transition = 'none';
    writePos(prevPos.x, prevPos.y, prevPos.w, prevPos.h);
    void pill.offsetWidth;
    pill.style.transition = '';
    writePos(x, y, w, h);
  } else {
    pill.style.transition = 'none';
    writePos(x, y, w, h);
    void pill.offsetWidth;
    pill.style.transition = '';
  }
}
window.addEventListener('resize', function () { placeCatsPill(null); });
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
  buildCats();
  renderGrid();
}

/* ---------------- grade ---------------- */
function photoOf(p) { return p.photo || p.photoUrl || PHOTOS[p.sku] || ''; }
/* recorte sem fundo: só vale quando a peça usa a foto de demonstração —
   foto enviada pelo lojista no admin não tem recorte e continua sendo o
   JPG. Se o JPG faltar ou falhar ao carregar, volta o recorte. */
function cutOf(p) {
  if (!p) return '';
  if (p.photoUrl) return '';
  if (p.photo && p.photo !== PHOTOS[p.sku]) return '';
  return PHOTOS_CUT[p.sku] || '';
}
function pieceAriaLabel(p) {
  var st = stockOf(p);
  return p.name + ', ' + fmtBRL(p.price) + (st.key === 'out' ? ', esgotado' : '');
}
function cardHTML(p) {
  var a = artisanOf(p), st = stockOf(p), src = photoOf(p);
  var media = src
    ? '<img src="' + esc(src) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" data-cut="' + esc(cutOf(p)) + '">'
    : '<div class="nofoto">sem foto</div>';
  return '<article class="card' + (st.key === 'out' ? ' soldout' : '') + '" data-sku="' + esc(p.sku) + '" tabindex="0" role="button" aria-label="' + esc(pieceAriaLabel(p)) + '">' +
    '<div class="card-media">' + media +
    (isNew(p) ? '<span class="badge-new">New</span>' : '') +
    (st.key === 'out' ? '<span class="badge-out">Esgotado</span>' : '') +
    /* categoria branca centralizada sobre a foto (Glein, v5.0): o rótulo
       sai de baixo da foto e vira a voz da imagem. pointer-events:none
       no CSS deixa o clique cair no cartão. */
    '<p class="card-cat">' + esc(p.category || '') + '</p>' +
    /* a barra é um span, não um botão: o cartão já é o controle (role
       button, tabindex 0, Enter/Espaço) e um botão dentro dele seria
       interativo aninhado — dois tab stops para a mesma ação e anúncio
       confuso no leitor de tela (v4.6). O clique continua caindo aqui
       pela delegação na grade; o esgotado é barrado pela classe soldout
       do cartão, não mais por disabled. Na v5.0 o CTA é só texto branco
       em mono com sublinhado sobre a foto (o "mehr anzeigen" do Glein),
       sem barra de fundo. */
    '<span class="card-cta" aria-hidden="true">' + (st.key === 'out' ? 'Esgotado' : 'Quero esta peça') + '</span>' +
    '</div>' +
    '<div class="card-info">' +
    '<div class="card-row"><h3 class="card-name">' + esc(p.name) + '</h3>' +
    '<p class="card-price">' + esc(fmtBRL(p.price)) + '</p></div>' +
    '<p class="card-artisan">' + esc(a.name) + '</p>' +
    (st.key === 'low' ? '<p class="card-stock">Últimas unidades</p>' : '') +
    '</div></article>';
}
function renderGrid() {
  gridEl.innerHTML = viewPieces.map(cardHTML).join('');
  observeCards();
  var empty = $('grid-empty');
  empty.hidden = viewPieces.length > 0;
  empty.textContent = query.trim() ? 'Nenhuma peça encontrada para essa busca.' : 'Nenhuma peça nesta categoria.';
  var rc = $('result-count');
  if (query.trim() || catFilter !== 'Todas') {
    rc.textContent = viewPieces.length + (viewPieces.length === 1 ? ' peça encontrada' : ' peças encontradas');
  } else {
    rc.textContent = '';
  }
}
/* Surgimento suave dos cards ao rolar (v5.1): o card nasce invisível
   (CSS: opacity 0 + 10px abaixo) e ganha .in quando entra na tela, com
   transição de 350ms. Sem IntersectionObserver, todos aparecem de uma
   vez. Com prefers-reduced-motion o CSS desliga a transição e o .in
   aplica o estado final na hora — o card nunca fica invisível. */
var cardObserver = null;
function observeCards() {
  var cards = gridEl.querySelectorAll('.card');
  if (!cards.length) return;
  if (!('IntersectionObserver' in window)) {
    for (var i = 0; i < cards.length; i++) cards[i].classList.add('in');
    return;
  }
  if (!cardObserver) {
    cardObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); cardObserver.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px 40px 0px', threshold: 0.01 });
  }
  for (var j = 0; j < cards.length; j++) {
    if (!cards[j].classList.contains('in')) cardObserver.observe(cards[j]);
  }
}
/* fallback da foto (um só ouvinte, em captura, na grade): se o JPG
   faltar ou falhar, a peça volta para o recorte WebP, sem quebrar a
   grade. O erro de <img> não borbulha, mas a fase de captura o alcança.
   O marcador data-fb evita trocar duas vezes. */
gridEl.addEventListener('error', function (ev) {
  var imEl = ev.target;
  if (!imEl || imEl.tagName !== 'IMG' || imEl.dataset.fb) return;
  var cut = imEl.getAttribute('data-cut');
  if (!cut) return;
  imEl.dataset.fb = '1';
  imEl.src = cut;
}, true);
function findPieceBySku(sku) {
  for (var i = 0; i < allPieces.length; i++) { if (allPieces[i].sku === sku) return allPieces[i]; }
  return null;
}
/* Atualiza a grade SEM recriá-la quando só preço/estoque mudaram em outra
   aba: troca os textos no lugar e preserva a rolagem da página. Se a
   lista de peças mudou (entrou/saiu peça, foto nova), recria a grade. */
function piecesSig() {
  return viewPieces.map(function (p) { return p.sku + '|' + photoOf(p) + '|' + p.price + '|' + (p.qty || 0); }).join(',');
}
function updateCardsInPlace() {
  var cards = gridEl.querySelectorAll('.card');
  for (var i = 0; i < cards.length; i++) {
    var up = findPieceBySku(cards[i].getAttribute('data-sku'));
    if (!up) continue;
    var st = stockOf(up);
    cards[i].classList.toggle('soldout', st.key === 'out');
    cards[i].setAttribute('aria-label', pieceAriaLabel(up));
    var pr = cards[i].querySelector('.card-price');
    if (pr) pr.textContent = fmtBRL(up.price);
    var nm = cards[i].querySelector('.card-name');
    if (nm) nm.textContent = up.name;
    var cta = cards[i].querySelector('.card-cta');
    if (cta) { cta.disabled = st.key === 'out'; cta.textContent = st.key === 'out' ? 'Esgotado' : 'Quero esta peça'; }
    var badge = cards[i].querySelector('.badge-out');
    if (st.key === 'out' && !badge) {
      var media = cards[i].querySelector('.card-media');
      var b = document.createElement('span');
      b.className = 'badge-out';
      b.textContent = 'Esgotado';
      media.insertBefore(b, media.querySelector('.card-cta'));
    } else if (st.key !== 'out' && badge) {
      badge.remove();
    }
  }
}
gridEl.addEventListener('click', function (ev) {
  var cta = ev.target.closest ? ev.target.closest('.card-cta') : null;
  var card = ev.target.closest ? ev.target.closest('.card') : null;
  if (!card) return;
  var sku = card.getAttribute('data-sku');
  if (cta) {
    if (card.classList.contains('soldout')) return;
    openPieceBySku(sku, { order: true });
  } else {
    openPieceBySku(sku, null);
  }
});
gridEl.addEventListener('keydown', function (ev) {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  var card = ev.target.closest ? ev.target.closest('.card') : null;
  if (!card || ev.target.closest('.card-cta')) return;
  ev.preventDefault();
  openPieceBySku(card.getAttribute('data-sku'), null);
});

/* ---------------- vista da peça (PDP) ---------------- */
function rowsHTML(rows, st) {
  return rows.map(function (r) {
    return '<div class="r rk-' + r[0] + '"><span class="k">' + esc(r[1]) + '</span><span class="v' + (r[0] === 'estoque' && st.key !== 'ok' ? ' warn' : '') + '">' + esc(r[2]) + '</span></div>';
  }).join('');
}
function cardRowsOf(p) {
  var a = artisanOf(p), st = stockOf(p);
  return [
    ['artesa', 'Artesã', a.name],
    ['tecnica', 'Técnica', p.technique || '—'],
    ['categoria', 'Categoria', p.category || '—'],
    ['setor', 'Setor / vitrine', p.location || '—'],
    ['estoque', 'Estoque', (p.qty || 0) + ' un. (' + st.label + ')']
  ];
}
function outOfStockHTML() {
  return '<b>Esgotado no momento.</b> Fale com a loja para encomendar uma peça igual. ' + esc(settings.address || '') + '.';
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
  var photo = $('pdp-photo');
  delete photo.dataset.fb;
  photo.src = photoOf(p);
  photo.alt = p.name;
  photo.setAttribute('data-cut', cutOf(p));
  $('pdp-badge-new').hidden = !isNew(p);
  $('pdp-badge-out').hidden = st.key !== 'out';
  var want = $('want'), avail = $('avail'), errEl = $('of-error'), sendBtn = $('of-send');
  /* confirmação de pedido recém-enviado (state 'order'): atualiza os
     números da peça, mas nunca apaga a confirmação nem o QR — nem quando
     o pedido zerou o estoque (v5.1: a baixa na criação pode esgotar). */
  if ($('order-form').hidden) {
    if (avail.dataset.state === 'order') {
      /* nada a fazer: a confirmação fica como está */
    } else if (st.key === 'out') {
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
  var photo = $('pdp-photo');
  delete photo.dataset.fb;
  photo.src = photoOf(p);
  photo.alt = p.name;
  photo.setAttribute('data-cut', cutOf(p));
  $('pdp-badge-new').hidden = !isNew(p);
  $('pdp-badge-out').hidden = st.key !== 'out';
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
/* fallback da foto da PDP: mesmo esquema da grade. */
$('pdp-photo').addEventListener('error', function () {
  var imEl = this;
  if (imEl.dataset.fb) return;
  var cut = imEl.getAttribute('data-cut');
  if (!cut) return;
  imEl.dataset.fb = '1';
  imEl.src = cut;
});
function openPieceBySku(sku, opts) {
  if (state !== 'grid') return;
  var p = findPieceBySku(sku);
  if (!p) return;
  openPiece = p;
  lastTriggerEl = document.activeElement && document.activeElement !== document.body
    ? document.activeElement
    : (gridEl.querySelector('.card[data-sku="' + sku + '"]') || null);
  fillCard(p);
  state = 'pdp';
  /* v5.2 (receita 06): cancela um fechamento ainda animando, mostra a
     folha, força reflow e só então liga .is-open para a transição rodar. */
  if (pdpCloseTimer) { clearTimeout(pdpCloseTimer); pdpCloseTimer = null; }
  pdpEl.classList.remove('is-closing');
  pdpEl.hidden = false;
  pdpEl.setAttribute('aria-hidden', 'false');
  void pdpEl.offsetWidth;
  requestAnimationFrame(function () { if (state === 'pdp') pdpEl.classList.add('is-open'); });
  document.body.classList.add('no-scroll');
  setMenu(false);
  if (window.location.hash !== '#/peca/' + p.sku) { try { history.replaceState(null, '', '#/peca/' + p.sku); } catch (e) {} }
  if (opts && opts.order) {
    var st = stockOf(p);
    if (st.key !== 'out') showOrderForm(true);
  }
  try { closeEl.focus({ preventScroll: true }); } catch (e) { try { closeEl.focus(); } catch (e2) {} }
}
var pdpCloseTimer = null;
function closeProduct() {
  if (state !== 'pdp') return;
  state = 'grid';
  openPiece = null;
  /* v5.2 (receita 06): fecha animando (.is-closing, mais rápido que a
     abertura) e só esconde de verdade depois de --modal-close-dur,
     lido do CSS para os dois ficarem em sincronia. O foco volta já. */
  pdpEl.classList.remove('is-open');
  pdpEl.classList.add('is-closing');
  pdpEl.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
  var closeMs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--modal-close-dur')) || 150;
  if (pdpCloseTimer) clearTimeout(pdpCloseTimer);
  pdpCloseTimer = setTimeout(function () {
    pdpCloseTimer = null;
    if (state === 'pdp') return; /* reabriu no meio do fechamento */
    pdpEl.hidden = true;
    pdpEl.classList.remove('is-closing');
    $('avail').className = '';
    $('avail').dataset.state = '';
  }, closeMs);
  try { history.replaceState(null, '', '#'); } catch (e) {}
  if (lastTriggerEl && document.contains(lastTriggerEl)) {
    try { lastTriggerEl.focus({ preventScroll: true }); } catch (e) {}
  }
  lastTriggerEl = null;
  /* a lista de peças mudou enquanto a vista estava aberta: refaz agora */
  if (needsGridRebuild) { needsGridRebuild = false; applyFilter(); }
}
closeEl.addEventListener('click', closeProduct);
pdpEl.querySelector('.pdp-backdrop').addEventListener('click', closeProduct);
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (document.body.classList.contains('menu-open')) { setMenu(false); e.preventDefault(); return; }
    if (state === 'pdp') { closeProduct(); e.preventDefault(); }
  }
});

/* ---------------- cabeçalho e menu ---------------- */
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  $('mobile-nav').hidden = !open;
}
menuBtn.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
document.querySelectorAll('#mobile-nav a').forEach(function (a) {
  a.addEventListener('click', function () { setMenu(false); });
});
/* o cabeçalho some ao rolar para baixo (comportamento da referência) e
   volta ao rolar para cima; no topo ele sempre aparece. */
var lastScrollY = 0;
window.addEventListener('scroll', function () {
  var y = window.scrollY || 0;
  var header = $('site-header');
  if (y > 140 && y > lastScrollY && state === 'grid') header.classList.add('site-header--hidden');
  else header.classList.remove('site-header--hidden');
  lastScrollY = y;
}, { passive: true });
/* ícone de busca do cabeçalho: rola até os filtros e foca o campo. */
searchBtn.addEventListener('click', function () {
  var input = $('search');
  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
  input.focus({ preventScroll: true });
});
/* links do rodapé que filtram por categoria. */
document.querySelectorAll('[data-footer-cat]').forEach(function (a) {
  a.addEventListener('click', function () {
    catFilter = a.getAttribute('data-footer-cat');
    applyFilter();
  });
});

/* ---------------- atualização viva (outra aba mexeu no banco) ---------------- */
var needsGridRebuild = false, syncing = false, syncAgain = false;
function syncLiveData() {
  if (!allPieces.length) return;
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  loadLiveData().then(function (d) {
    if (!d) return;
    var prevSig = piecesSig();
    applyData(d);
    var nextSig = piecesSig();
    if (state === 'grid') {
      if (nextSig === prevSig) updateCardsInPlace();
    } else {
      /* vista aberta: nunca recria a grade aqui — só atualiza no lugar. */
      updateCardsInPlace();
      if (openPiece) {
        var up = findPieceBySku(openPiece.sku);
        if (up) { openPiece = up; refreshOpenCard(up); }
        else { needsGridRebuild = true; closeProduct(); }
      }
      if (nextSig !== prevSig) needsGridRebuild = true;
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
    if (window.CloudSync) {
      window.CloudSync.ready().then(function () {
        if (window.CloudSync.isActive() && idbDb) {
          window.CloudSync.mergeBeforeLoad(idbDb).then(function (res) {
            if (res && res.changed) syncLiveData();
          });
        }
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) syncLiveData();
    });
    var m = window.location.hash.match(/^#\/peca\/([A-Z0-9-]+)$/);
    if (m) openPieceBySku(m[1], null);
  });
}
window.addEventListener('hashchange', function () {
  var m = window.location.hash.match(/^#\/peca\/([A-Z0-9-]+)$/);
  if (m) {
    if (state === 'grid') openPieceBySku(m[1], null);
  } else if ((window.location.hash === '' || window.location.hash === '#') && state === 'pdp') {
    closeProduct();
  }
});

/* ---------------- pedido (formulário dentro da PDP) ----------------
   O cliente informa o nome (e o telefone, se quiser) e a quantidade.
   O pedido cai no store `orders` do mesmo IndexedDB do admin, com status
   `pendente`. É uma reserva para retirar e pagar na loja — não há
   pagamento aqui. Desde a v5.1 o pedido JÁ baixa o estoque na criação
   (reserva as peças) e nasce com stockDeducted:true; cancelar devolve,
   entregar e voltar para pendente não mexem no estoque. A criação é
   bloqueada quando a quantidade pedida passa do estoque disponível. */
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
  $('of-total').innerHTML = '<span>' + esc(fmtBRL(openPiece.price * q)) + '</span><small>' + q + ' un. × ' + esc(fmtBRL(openPiece.price)) + ', pagamento na retirada</small>';
}
function showOrderForm(show) {
  var form = $('order-form');
  form.hidden = !show;
  $('want').style.display = show ? 'none' : '';
  if (show) {
    lastOfStep = 1;
    form.dataset.dir = 'forward';
    $('of-step-1').checked = true;
    $('of-error').className = 'of-error';
    $('of-error').textContent = '';
    $('of-name').removeAttribute('aria-invalid');
    $('of-name').removeAttribute('aria-describedby');
    $('of-qty').value = 1;
    updateOrderTotal();
    requestAnimationFrame(function () {
      var panel = cardEl, f = $('order-form');
      if (panel && f && panel.scrollHeight > panel.clientHeight) {
        panel.scrollTop = Math.max(0, f.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 8);
      }
    });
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
/* Stepper (ABC of UI): o número dá um pulinho a cada toque no + ou -. */
function bumpQty() { var q = $('of-qty'); if (!q) return; q.classList.remove('bump'); void q.offsetWidth; q.classList.add('bump'); }
$('of-minus').addEventListener('click', function () { $('of-qty').value = orderQty() - 1; updateOrderTotal(); bumpQty(); });
$('of-plus').addEventListener('click', function () { $('of-qty').value = orderQty() + 1; updateOrderTotal(); bumpQty(); });
$('of-qty').addEventListener('input', function () { updateOrderTotal(); bumpQty(); });
/* Progress Bar (ABC of UI): a barra das etapas enche com scaleX. */
function updateStepsFill() {
  var fill = $('of-steps-fill');
  if (!fill) return;
  var n = 1;
  if ($('of-step-3').checked) n = 3; else if ($('of-step-2').checked) n = 2;
  fill.style.transform = 'scaleX(' + (n / 3) + ')';
}
['of-step-1', 'of-step-2', 'of-step-3'].forEach(function (id) { $(id).addEventListener('change', updateStepsFill); });
updateStepsFill();
/* v5.2 (receita 08): marca a direção da troca de etapa no formulário —
   avançar entra da direita, voltar entra da esquerda (CSS lê data-dir). */
var lastOfStep = 1;
['of-step-1', 'of-step-2', 'of-step-3'].forEach(function (id, idx) {
  $(id).addEventListener('change', function () {
    var n = idx + 1;
    $('order-form').dataset.dir = n >= lastOfStep ? 'forward' : 'back';
    lastOfStep = n;
  });
});
/* v5.2 (receita 12): nome vazio treme o campo e acende a borda de erro,
   que reverte sozinha depois de --revert-hold; a mensagem fica. Digitar
   cancela a reversão e limpa o erro na hora. */
var nameErrorTimer = null;
function shakeNameField() {
  var input = $('of-name');
  var cs = getComputedStyle(document.documentElement);
  var ms = function (name, fb) { var v = parseFloat(cs.getPropertyValue(name)); return isFinite(v) ? v : fb; };
  input.classList.add('is-error');
  input.classList.remove('is-shaking');
  void input.offsetWidth; /* reflow: o shake repete a cada tentativa */
  input.classList.add('is-shaking');
  var shakeMs = ms('--shake-dur-a', 80) * 2 + ms('--shake-dur-b', 60) * 2;
  setTimeout(function () { input.classList.remove('is-shaking'); }, shakeMs + 20);
  if (nameErrorTimer) clearTimeout(nameErrorTimer);
  nameErrorTimer = setTimeout(function () {
    nameErrorTimer = null;
    input.classList.remove('is-error');
  }, shakeMs + ms('--revert-hold', 3000));
}
$('of-name').addEventListener('input', function () {
  if (nameErrorTimer) { clearTimeout(nameErrorTimer); nameErrorTimer = null; }
  this.classList.remove('is-error');
});
/* avançar da etapa do nome com o nome vazio: fica na etapa, treme e avisa
   (antes só o envio validava, com o campo já escondido na etapa 3). */
document.querySelectorAll('#order-form .of-next[for="of-step-3"]').forEach(function (label) {
  label.addEventListener('click', function (ev) {
    if ($('of-name').value.trim().length >= 2) return;
    ev.preventDefault();
    var errEl = $('of-error');
    errEl.textContent = 'Digite seu nome para fazer o pedido.';
    errEl.className = 'of-error show';
    $('of-name').setAttribute('aria-invalid', 'true');
    $('of-name').setAttribute('aria-describedby', 'of-error');
    shakeNameField();
    $('of-name').focus();
  });
});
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
    function done() {
      copyBtn.textContent = 'Copiado!';
      copyBtn.classList.add('copied');
      setTimeout(function () { copyBtn.textContent = 'Copiar dados do pedido'; copyBtn.classList.remove('copied'); }, 2000);
    }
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
    /* v5.2 (receita 12): se o campo está escondido (etapa 3), volta para
       a etapa do nome antes de tremer, senão ninguém vê o erro. */
    if (!$('of-step-2').checked) { $('of-step-2').checked = true; updateStepsFill(); }
    shakeNameField();
    nameInput.focus();
    return;
  }
  var qty = orderQty();
  var st = stockOf(openPiece);
  /* a quantidade em tela pode estar velha (outra aba vendeu no meio do
     pedido): a checagem que vale é a da criação, que relê o banco
     (saveOrderWithStock). Aqui só barra o caso óbvio, sem esperar. */
  if (st.key === 'out') { fail('Essa peça esgotou no estoque. Fale com a loja para encomendar uma igual.'); return; }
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
    cancelledAt: null,
    /* v5.1: a marca começa desligada e é ligada pela baixa na criação
       (saveOrderWithStock, que só grava o pedido depois de baixar). */
    stockDeducted: false,
    source: 'landing'
  };
  var sendBtn = $('of-send');
  sendBtn.disabled = true;
  sendBtn.textContent = 'Enviando…';
  /* Send Button (ABC of UI): spinner durante o envio. */
  sendBtn.classList.add('sending');
  saveOrderWithStock(order).then(function () {
    sendBtn.disabled = false;
    sendBtn.classList.remove('sending');
    sendBtn.textContent = 'Enviar pedido';
    $('of-name').value = '';
    $('of-phone').value = '';
    showOrderForm(false);
    var num = '#' + String(order.id).slice(-6).toUpperCase();
    var avail = $('avail');
    /* v5.2 (receita 10): check desenhado no lugar do ✓ estático. */
    avail.innerHTML = '<span class="t-success-check" data-state="out" aria-hidden="true"><svg viewBox="0 0 52 52" width="52" height="52"><path d="M14 27 L22 35 L38 17"/></svg></span><b>Pedido enviado! Nº ' + esc(num) + '</b><br>' + qty + ' un. de ' + esc(openPiece.name) + ', total ' + esc(fmtBRL(order.total)) + '.<br>Seu pedido já separou as peças no estoque. Retire na loja e pague lá. Centro de Artesanato, Aracati/CE, ' + esc(settings.address || '') + '.';
    avail.className = 'show';
    avail.dataset.state = 'order';
    var checkEl = avail.querySelector('.t-success-check');
    if (checkEl) {
      var checkPath = checkEl.querySelector('path');
      if (checkPath && checkPath.getTotalLength) {
        var len = Math.ceil(checkPath.getTotalLength()) + 1;
        checkPath.style.strokeDasharray = String(len);
        checkPath.style.strokeDashoffset = String(len);
      }
      void checkEl.offsetWidth; /* reflow: a animação começa do zero */
      checkEl.setAttribute('data-state', 'in');
    }
    showOrderQR(order);
    /* a grade e a PDP aberta passam a mostrar o estoque novo */
    if (openPiece) refreshOpenCard(openPiece);
    updateCardsInPlace(); /* selo de esgotado/últimas unidades na grade */
  }).catch(function (err) {
    sendBtn.disabled = false;
    sendBtn.classList.remove('sending');
    sendBtn.textContent = 'Enviar pedido';
    /* os dados digitados ficam no formulário: nada se perde */
    if (err && err.reason === 'missing') fail('Essa peça não está mais no estoque. Fale com a loja para encomendar uma igual.');
    else if (err && err.reason === 'insufficient') fail('Só restam ' + (err.available || 0) + ' un. desta peça em estoque. Diminua a quantidade e tente de novo.');
    else fail('Não consegui registrar o pedido agora (banco de dados indisponível). Anote o nome da peça e fale com a loja. Seus dados continuam aqui.');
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
  open: openPieceBySku,
  close: closeProduct
};
})();

/* v6.0 refinada · figura Hairline do hero (skill hairline, regras
   escritas aplicadas em vanilla, sem os scripts do pacote):
   01 o cursor é testado contra faixas paradas da pose de repouso,
   nunca contra a geometria em movimento; 02 cada parte responde
   com atraso pela distância até a parte escolhida; 03 inclinação
   e subida presas num limite; 04 um lugar brilha por vez, a marca
   de repouso (vela) entrega o brilho à escolha; 07 o laço para
   quando assenta e dorme fora da tela; 08 onde o cursor está é
   mola (k 100, c 18, m 1), qual parte brilha é troca de 700ms no
   CSS. Sem movimento reduzido, fica a pose de repouso desenhada. */
(function () {
  var hero = document.querySelector('.hero');
  var fig = document.querySelector('.hero-lineart');
  if (!hero || !fig || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var parts = Array.prototype.slice.call(fig.querySelectorAll('.hl-part'));
  var REST = 0; /* vela carrega a marca de repouso */
  var chosen = REST, visible = true, raf = 0, last = 0;
  var springs = parts.map(function () {
    return { lean: 0, leanV: 0, lift: 0, liftV: 0, tLean: 0, tLift: 0, at: 0 };
  });
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function wake() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    var dt = Math.min((now - last) / 1000, 0.05); last = now;
    var moving = false;
    springs.forEach(function (s, i) {
      var tLean = now >= s.at ? s.tLean : 0;
      var tLift = now >= s.at ? s.tLift : 0;
      [['lean', 'leanV', tLean], ['lift', 'liftV', tLift]].forEach(function (k) {
        var a = 100 * (k[2] - s[k[0]]) - 18 * s[k[1]];
        s[k[1]] += a * dt; s[k[0]] += s[k[1]] * dt;
        if (Math.abs(k[2] - s[k[0]]) > 0.01 || Math.abs(s[k[1]]) > 0.01) moving = true;
        else { s[k[0]] = k[2]; s[k[1]] = 0; }
      });
      parts[i].style.transform =
        'translateY(' + (-s.lift).toFixed(2) + 'px) rotate(' + s.lean.toFixed(2) + 'deg)';
    });
    if (moving) raf = requestAnimationFrame(tick);
  }
  function choose(i, nx, ny) {
    if (i !== chosen) {
      parts[chosen].classList.remove('is-hi');
      parts[i].classList.add('is-hi');
      chosen = i;
    }
    var now = performance.now();
    springs.forEach(function (s, j) {
      var d = Math.abs(j - i);
      s.at = now + d * 45; /* regra 02: espalha a partir do toque */
      s.tLean = clamp(nx * 2.2, -2.2, 2.2) * (1 - d * 0.25);
      s.tLift = clamp((0.5 - ny) * 10, 0, 6) * (j === i ? 1 : 0.35);
    });
    wake();
  }
  hero.addEventListener('pointermove', function (ev) {
    var r = hero.getBoundingClientRect(); /* pose de repouso: regra 01 */
    var nx = clamp(((ev.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
    var ny = clamp((ev.clientY - r.top) / r.height, 0, 1);
    var band = ny < 0.45 ? 0 : ny < 0.75 ? 1 : 2; /* vela, casco, ondas */
    choose(band, nx, ny);
  });
  hero.addEventListener('pointerleave', function () {
    parts[chosen].classList.remove('is-hi');
    parts[REST].classList.add('is-hi');
    chosen = REST;
    springs.forEach(function (s) { s.tLean = 0; s.tLift = 0; s.at = 0; });
    wake();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) wake();
    }).observe(fig);
  }
})();
