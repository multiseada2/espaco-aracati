/* Espaço Aracati — Sincronização entre aparelhos pelo próprio repositório GitHub (v4.3)
   Nada de servidor, nenhuma conta nova paga.
   O repositório público do coletivo no GitHub Pages vira o banco compartilhado.
   Sem senha: o arquivo compartilhado é público e leva só os dados que a
   vitrine já mostra — peças, artesãs, rodízios e dados da loja.

   Como funciona:
   - Catálogo compartilhado (`data/catalog.json` no repositório): peças,
     artesãs, rodízios e dados da loja, em texto aberto. Qualquer aparelho
     LÊ esse arquivo pelo site publicado quando tem internet, sem login
     nenhum, e junta com o banco local (IndexedDB), que continua sendo o
     cache offline.
   - Escrita: só o aparelho do admin, com um token do GitHub que o lojista
     cola uma única vez nas Configurações. O token fica guardado só nesse
     aparelho (localStorage) e NUNCA vai para o código publicado nem para
     as cópias de segurança.
   - Fotos novas: sobem para `assets/img/` pela mesma API do GitHub e o
     catálogo guarda só a URL pública; a foto local continua guardada para
     mostrar offline.
   - Pedidos ficam só no aparelho onde foram feitos (não sincronizam).
     Pedido feito na vitrine de outro aparelho chega ao admin pelo QR do
     pedido, lido na tela de Pedidos. O telefone do cliente nunca sai do
     aparelho dele.
   - Vendas e repasses ficam no aparelho onde foram feitos; o estoque
     (quantidade de cada peça) sincroniza pelo catálogo.

   Regras de merge (iguais às da v3.2.0):
   - pieces, artisans, cycles: última escrita vence (updatedAt) + tombstone
     { deleted: true, updatedAt } para propagar exclusões sem ressuscitar itens.
   - NUNCA sincroniza: users (logins locais com hash PBKDF2), settings
     completas (só espaço/cidade/endereço viajam no catálogo), popsChecklists,
     sales, saleItems e orders (pedidos ficam no aparelho onde foram feitos). */
(function (window) {
'use strict';

var OWNER = 'multiseada2';
var REPO = 'espaco-aracati';
var BRANCH = 'main';
var CATALOG_PATH = 'data/catalog.json';
var PAGES_BASE = 'https://multiseada2.github.io/espaco-aracati/';
var GH_API = 'https://api.github.com';

var IDB_NAME = 'espacoAracatiDB';
var IDB_VERSION = 2;
var TOKEN_KEY = 'ea_gh_token_v1';
var ENABLED_KEY = 'ea_gh_sync_enabled_v1';
var TOMBSTONES_KEY = 'ea_gh_tombstones_v1';
var LAST_SYNC_KEY = 'ea_gh_last_sync_v1';
var LAST_PUSHED_KEY = 'ea_gh_last_pushed_v1';
var CATALOG_APPLIED_KEY = 'ea_gh_catalog_applied_v1';

var LWW_STORES = ['pieces', 'artisans', 'cycles'];
var FORBIDDEN_STORES = { users: true, sales: true, saleItems: true, popsChecklists: true };
var CATALOG_STORES = ['pieces', 'artisans', 'cycles'];

var MAX_CATALOG_BYTES = 900 * 1024; /* folga: o catálogo inteiro fica num só arquivo */
var RETRY_DELAYS_MS = [1200, 3000]; /* 3 tentativas ao todo (inicial + 2 novas) */
var PULL_INTERVAL_MS = 60000; /* puxa o catálogo a cada 1 min quando online */

var role = 'admin';
var callbacks = {
  onRemoteApplied: null,
  onStatusChange: null,
  onToast: null
};
var statusListeners = [];

var enabled = true;
try { enabled = localStorage.getItem(ENABLED_KEY) !== '0'; } catch (e) {}
var token = '';
try { token = localStorage.getItem(TOKEN_KEY) || ''; } catch (e) {}

var state = enabled ? 'connected' : 'disabled'; /* disabled | offline | syncing | connected | error */
var lastError = '';
var lastSyncAt = 0;
try {
  var savedSyncAt = Number(localStorage.getItem(LAST_SYNC_KEY) || '0');
  if (isFinite(savedSyncAt) && savedSyncAt > 0) lastSyncAt = savedSyncAt;
} catch (e) {}
var catalogUpdatedAt = 0;

var idbPromise = null;
var idbRef = null;

var syncOpQueue = Promise.resolve();
var pushTimer = null;
var pendingPush = false;
var pendingSyncOnOnline = false;
var remoteNotifyTimer = null;
var pendingRemoteInfo = { stores: {}, hasOrderChanges: false };
var onlineBound = false;
var pullTimer = null;

/* ---------------- utilidades ---------------- */
function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}
function tsOf(rec) {
  return (rec && typeof rec.updatedAt === 'number' && isFinite(rec.updatedAt) && rec.updatedAt >= 0) ? rec.updatedAt : 0;
}
function isDataUrl(val) {
  return typeof val === 'string' && /^data:/i.test(val.trim());
}
function b64encodeUtf8(str) {
  return btoa(unescape(encodeURIComponent(str)));
}
function hashString(str) {
  /* FNV-1a 32-bit + comprimento: rápido para detectar troca de foto */
  var h = 2166136261;
  var s = String(str || '');
  var step = s.length > 4096 ? Math.floor(s.length / 1024) : 1;
  for (var i = 0; i < s.length; i += step) {
    h ^= s.charCodeAt(i);
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return s.length.toString(36) + '-' + h.toString(36);
}
function canonicalJSON(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalJSON).join(',') + ']';
  }
  var keys = Object.keys(obj).sort();
  var parts = [];
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (typeof obj[k] === 'undefined') continue;
    parts.push(JSON.stringify(k) + ':' + canonicalJSON(obj[k]));
  }
  return '{' + parts.join(',') + '}';
}
function clonePlain(val) {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    var arr = [];
    for (var i = 0; i < val.length; i++) {
      if (typeof val[i] !== 'undefined') arr.push(clonePlain(val[i]));
    }
    return arr;
  }
  var out = {};
  var keys = Object.keys(val);
  for (var j = 0; j < keys.length; j++) {
    var k = keys[j];
    var v = val[k];
    if (typeof v === 'undefined' || typeof v === 'function') continue;
    out[k] = clonePlain(v);
  }
  return out;
}
function statusLabel(st) {
  if (st === 'connected') return 'Ligada';
  if (st === 'syncing') return 'Sincronizando…';
  if (st === 'offline') return 'Offline';
  if (st === 'error') return 'Erro na sincronização';
  return 'Desligada';
}
function getStatusSnapshot() {
  return {
    state: state,
    label: statusLabel(state),
    lastSyncAt: lastSyncAt,
    configured: enabled,
    active: enabled && isOnline(),
    hasToken: !!token,
    catalogUpdatedAt: catalogUpdatedAt,
    error: lastError
  };
}
function emitStatus() {
  var snap = getStatusSnapshot();
  if (typeof callbacks.onStatusChange === 'function') {
    try { callbacks.onStatusChange(snap); } catch (e) {}
  }
  for (var i = 0; i < statusListeners.length; i++) {
    try { statusListeners[i](snap); } catch (e) {}
  }
}
function setState(nextState, errMsg) {
  var changed = (state !== nextState) || (errMsg !== undefined && lastError !== errMsg);
  state = nextState;
  if (errMsg !== undefined) lastError = errMsg;
  if (changed) emitStatus();
}
function markSyncSuccess() {
  lastSyncAt = Date.now();
  try { localStorage.setItem(LAST_SYNC_KEY, String(lastSyncAt)); } catch (e) {}
  lastError = '';
  state = isOnline() ? 'connected' : 'offline';
  emitStatus();
}
function showErrorToast(msg) {
  if (typeof callbacks.onToast === 'function') {
    try { callbacks.onToast(msg, 6500); } catch (e) {}
  }
}
/* Base da API do GitHub. Em produção é sempre api.github.com; em testes
   locais (localhost) aceita ?ghapi=http://127.0.0.1:PORTA para apontar
   para um servidor de teste. Nunca aceita outro endereço. */
function ghApiBase() {
  try {
    var h = window.location && window.location.hostname ? window.location.hostname : '';
    if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') {
      var q = new URLSearchParams(window.location.search).get('ghapi');
      if (q && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(q)) return q.replace(/\/$/, '');
    }
  } catch (e) {}
  return GH_API;
}
function fetchWithTimeout(url, opts, timeoutMs) {
  var controller = null;
  var timer = null;
  var fetchOpts = opts || {};
  try {
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      fetchOpts.signal = controller.signal;
      timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, timeoutMs || 15000);
    }
  } catch (e) {}
  return fetch(url, fetchOpts).then(function (res) {
    if (timer) clearTimeout(timer);
    return res;
  }, function (err) {
    if (timer) clearTimeout(timer);
    throw err;
  });
}

/* ---------------- tombstones locais (exclusões LWW) ---------------- */
function readTombstones() {
  var empty = { pieces: {}, artisans: {}, cycles: {} };
  try {
    var raw = localStorage.getItem(TOMBSTONES_KEY);
    if (!raw) return empty;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return empty;
    for (var i = 0; i < LWW_STORES.length; i++) {
      var st = LWW_STORES[i];
      if (parsed[st] && typeof parsed[st] === 'object') empty[st] = parsed[st];
    }
  } catch (e) {}
  return empty;
}
function writeTombstones(map) {
  try { localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(map)); } catch (e) {}
}
function recordDeletion(store, id, ts) {
  if (LWW_STORES.indexOf(store) === -1 || !id) return;
  var map = readTombstones();
  var now = (typeof ts === 'number' && isFinite(ts) && ts > 0) ? ts : Date.now();
  map[store][id] = { id: String(id), deleted: true, updatedAt: now };
  writeTombstones(map);
}
function clearTombstone(store, id) {
  if (LWW_STORES.indexOf(store) === -1 || !id) return;
  var map = readTombstones();
  if (map[store] && map[store][id]) {
    delete map[store][id];
    writeTombstones(map);
  }
}

/* ---------------- acesso ao IndexedDB local ----------------
   Quando o app (app.js) já abriu o banco, reutiliza a conexão dele em
   vez de abrir uma segunda: o esquema (stores e índices) passa a ter
   uma só fonte em execução. Na vitrine (sem app.js) abre a própria
   conexão, com o mesmo esquema. */
function openIDB() {
  if (idbRef) return Promise.resolve(idbRef);
  if (idbPromise) return idbPromise;
  try {
    var appHandle = (window.__espacoAracati && typeof window.__espacoAracati.idbHandle === 'function')
      ? window.__espacoAracati.idbHandle()
      : null;
    if (appHandle) { idbRef = appHandle; return Promise.resolve(idbRef); }
  } catch (e) {}
  idbPromise = new Promise(function (resolve, reject) {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB indisponível')); return; }
    var req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = function () {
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
    };
    req.onsuccess = function () {
      idbRef = req.result;
      idbRef.onversionchange = function () {
        try { idbRef.close(); } catch (e) {}
        idbRef = null;
        idbPromise = null;
      };
      resolve(idbRef);
    };
    req.onerror = function () {
      idbPromise = null;
      reject(req.error || new Error('Falha ao abrir IndexedDB'));
    };
  });
  return idbPromise;
}
function idbGetAll(dbHandle, store) {
  return new Promise(function (resolve, reject) {
    /* o adaptador só lê peças, artesãs, rodízios, configurações e pedidos;
       nunca lê logins, vendas, itens de venda nem checklists de POPs */
    if (FORBIDDEN_STORES[store]) { resolve([]); return; }
    try {
      var tx = dbHandle.transaction(store, 'readonly');
      var req = tx.objectStore(store).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error || new Error('getAll ' + store)); };
    } catch (e) { reject(e); }
  });
}
function idbReplaceStore(dbHandle, store, records) {
  return new Promise(function (resolve, reject) {
    /* só os stores do catálogo são substituídos pelo merge */
    if (CATALOG_STORES.indexOf(store) === -1) { reject(new Error('Store fora do catálogo: ' + store)); return; }
    try {
      var tx = dbHandle.transaction(store, 'readwrite');
      var os = tx.objectStore(store);
      os.clear();
      for (var i = 0; i < records.length; i++) {
        os.put(records[i]);
      }
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error('replace ' + store)); };
      tx.onabort = function () { reject(tx.error || new Error('replace abort ' + store)); };
    } catch (e) { reject(e); }
  });
}
function idbPutRecord(dbHandle, store, rec) {
  return new Promise(function (resolve, reject) {
    /* só peças (foto enviada) são gravadas pelo adaptador */
    if (store !== 'pieces') { reject(new Error('Store proibido: ' + store)); return; }
    try {
      var tx = dbHandle.transaction(store, 'readwrite');
      tx.objectStore(store).put(rec);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error('put ' + store)); };
    } catch (e) { reject(e); }
  });
}
function idbPutSettings(dbHandle, settingsValue) {
  return new Promise(function (resolve, reject) {
    try {
      var tx = dbHandle.transaction('settings', 'readwrite');
      tx.objectStore('settings').put({ key: 'main', value: settingsValue });
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error('put settings')); };
    } catch (e) { reject(e); }
  });
}

/* ---------------- regras de merge (iguais às da v3.2.0) ---------------- */
function dedupePiecesBySku(list) {
  var bySku = {};
  var order = [];
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    if (!p || !p.id) continue;
    var skuKey = String(p.sku || p.id).trim().toUpperCase();
    if (!(skuKey in bySku)) {
      bySku[skuKey] = p;
      order.push(skuKey);
    } else {
      var prev = bySku[skuKey];
      var pTs = tsOf(p), prevTs = tsOf(prev);
      if (pTs > prevTs || (pTs === prevTs && String(p.id) < String(prev.id))) {
        bySku[skuKey] = p;
      }
    }
  }
  return order.map(function (k) { return bySku[k]; });
}
function mergePiecePhotoFallback(localRec, remoteRec) {
  var merged = clonePlain(remoteRec);
  /* preserva a foto data URL local como fallback offline quando refere-se à mesma imagem */
  if (localRec && isDataUrl(localRec.photo)) {
    var sameByUrl = merged.photoUrl && localRec.photoUrl && merged.photoUrl === localRec.photoUrl;
    var sameByHash = merged.photoHash && localRec.photoHash && merged.photoHash === localRec.photoHash;
    var noRemotePhotoChange = !merged.photoUrl && !merged.photo;
    if (sameByUrl || sameByHash || noRemotePhotoChange) {
      merged.photo = localRec.photo;
      if (!merged.photoHash && localRec.photoHash) merged.photoHash = localRec.photoHash;
    }
  }
  return merged;
}
function mergeLWW(store, localList, remoteDocs, localTombsMap) {
  var localMap = {};
  for (var i = 0; i < localList.length; i++) {
    var lr = localList[i];
    if (lr && lr.id) localMap[lr.id] = lr;
  }
  var remoteMap = {};
  for (var j = 0; j < remoteDocs.length; j++) {
    var rd = remoteDocs[j];
    if (rd && rd.id) remoteMap[rd.id] = rd;
  }
  var tombs = localTombsMap || {};
  var allIds = {};
  Object.keys(localMap).forEach(function (k) { allIds[k] = true; });
  Object.keys(remoteMap).forEach(function (k) { allIds[k] = true; });
  Object.keys(tombs).forEach(function (k) { allIds[k] = true; });

  var nextLocal = [];
  var toPush = [];
  var nextTombs = {};

  Object.keys(allIds).forEach(function (id) {
    var loc = localMap[id] || null;
    var lTomb = tombs[id] || null;
    var rem = remoteMap[id] || null;

    var localState = null;
    if (loc && lTomb) {
      if (tsOf(lTomb) >= tsOf(loc)) {
        localState = { kind: 'tombstone', rec: lTomb, ts: tsOf(lTomb) };
      } else {
        localState = { kind: 'live', rec: loc, ts: tsOf(loc) };
      }
    } else if (loc) {
      localState = { kind: 'live', rec: loc, ts: tsOf(loc) };
    } else if (lTomb) {
      localState = { kind: 'tombstone', rec: lTomb, ts: tsOf(lTomb) };
    }

    if (localState && !rem) {
      if (localState.kind === 'live') {
        nextLocal.push(localState.rec);
        toPush.push({ id: id, rec: localState.rec, isTombstone: false });
      } else {
        nextTombs[id] = localState.rec;
        toPush.push({ id: id, rec: { id: id, deleted: true, updatedAt: localState.ts }, isTombstone: true });
      }
      return;
    }

    if (!localState && rem) {
      if (rem.deleted === true) return;
      var added = clonePlain(rem);
      if (!added.id) added.id = id;
      added.updatedAt = tsOf(added);
      nextLocal.push(added);
      return;
    }

    if (localState && rem) {
      var locTs = localState.ts;
      var remTs = tsOf(rem);
      var remDeleted = rem.deleted === true;

      if (remTs > locTs) {
        if (remDeleted) return;
        var winRem = store === 'pieces'
          ? mergePiecePhotoFallback(loc, rem)
          : clonePlain(rem);
        if (!winRem.id) winRem.id = id;
        winRem.updatedAt = remTs;
        nextLocal.push(winRem);
      } else if (locTs > remTs) {
        if (localState.kind === 'tombstone') {
          nextTombs[id] = localState.rec;
          toPush.push({ id: id, rec: { id: id, deleted: true, updatedAt: locTs }, isTombstone: true });
        } else {
          nextLocal.push(localState.rec);
          toPush.push({ id: id, rec: localState.rec, isTombstone: false });
        }
      } else {
        if (remDeleted || localState.kind === 'tombstone') {
          if (!remDeleted) {
            nextTombs[id] = localState.rec;
            toPush.push({ id: id, rec: { id: id, deleted: true, updatedAt: locTs }, isTombstone: true });
          }
          return;
        }
        var chosen = store === 'pieces'
          ? mergePiecePhotoFallback(loc, rem)
          : clonePlain(rem);
        if (!chosen.id) chosen.id = id;
        chosen.updatedAt = remTs;
        nextLocal.push(chosen);
      }
    }
  });

  if (store === 'pieces') {
    nextLocal = dedupePiecesBySku(nextLocal);
  }
  return { nextLocal: nextLocal, toPush: toPush, nextTombs: nextTombs };
}
function listsDiffer(a, b) {
  if (a.length !== b.length) return true;
  var mapA = {};
  for (var i = 0; i < a.length; i++) {
    if (a[i] && a[i].id) mapA[a[i].id] = canonicalJSON(a[i]);
  }
  for (var j = 0; j < b.length; j++) {
    var rec = b[j];
    if (!rec || !rec.id) return true;
    if (mapA[rec.id] !== canonicalJSON(rec)) return true;
  }
  return false;
}

/* ---------------- notificação ao app (mesmo caminho do BroadcastChannel) ---------------- */
function scheduleRemoteApplied(store, isOrderChange) {
  pendingRemoteInfo.stores[store] = true;
  if (isOrderChange) pendingRemoteInfo.hasOrderChanges = true;
  if (remoteNotifyTimer) clearTimeout(remoteNotifyTimer);
  remoteNotifyTimer = setTimeout(function () {
    remoteNotifyTimer = null;
    var info = {
      stores: Object.keys(pendingRemoteInfo.stores),
      hasOrderChanges: pendingRemoteInfo.hasOrderChanges
    };
    pendingRemoteInfo = { stores: {}, hasOrderChanges: false };
    if (typeof callbacks.onRemoteApplied === 'function') {
      try { callbacks.onRemoteApplied(info); } catch (e) {}
    }
  }, 60);
}

/* ---------------- catálogo compartilhado (data/catalog.json) ---------------- */
function isValidCatalog(cat) {
  if (!cat || typeof cat !== 'object' || Array.isArray(cat)) return false;
  if (!Array.isArray(cat.pieces) || !Array.isArray(cat.artisans) || !Array.isArray(cat.cycles)) return false;
  return true;
}
function emptyCatalog() {
  return { version: 1, updatedAt: 0, pieces: [], artisans: [], cycles: [], settings: {} };
}
/* ---------------- validação do catálogo remoto ----------------
   O catálogo vem de um arquivo público na internet: nada dele é
   confiável até passar por aqui. Cada registro é reconstruído só com
   os campos conhecidos, com o tipo certo e dentro dos limites — igual
   à validação de backup do app. Sem isso, um registro malformado (ou
   malicioso, com updatedAt no futuro, foto javascript:, id "__proto__"
   ou campo desconhecido) entraria no IndexedDB pelo merge e de lá para
   todas as telas. Registros sem id válido ou com SKU inválido são
   descartados; ids duplicados ficam com o de maior updatedAt. */
var REMOTE_CATEGORIES = ['Palha', 'Renda', 'Cerâmica', 'Couro', 'Madeira', 'Tecido', 'Fibras', 'Outros'];
var REMOTE_NATURES = ['Artesanato Tradicional Manual', 'Semi-industrial', 'Alimentício', 'Outros'];
var REMOTE_LOCATIONS = ['Vitrine Principal', 'Vitrine', 'Salão 1', 'Salão 2', 'Estoque / Reserva'];
var REMOTE_PHOTO_ASSET_RE = /^assets\/img\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
var REMOTE_PHOTO_URL_RE = /^https:\/\/multiseada2\.github\.io\/espaco-aracati\/assets\/img\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
var MAX_CLOCK_SKEW_MS = 5 * 60 * 1000; /* relógio remoto até 5 min no futuro */
function isSafeId(v) {
  return typeof v === 'string' && v.length >= 1 && v.length <= 60 &&
    v !== '__proto__' && v !== 'constructor' && v !== 'prototype';
}
function cleanRemoteStr(v, max) {
  return (typeof v === 'string') ? v.slice(0, max || 200) : '';
}
function cleanRemoteNum(v, min, max, def) {
  var n = Number(v);
  if (!isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}
function cleanRemoteDate(v) {
  return (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : '';
}
/* updatedAt do futuro (relógio errado ou registro forjado) venceria o
   merge para sempre: nenhuma edição local passaria dele. Trava no
   presente (com 5 min de folga para relógio adiantado). */
function clampRemoteTs(v) {
  var t = tsOf({ updatedAt: v });
  var now = Date.now();
  if (t > now + MAX_CLOCK_SKEW_MS) return now;
  return t;
}
function sanitizeRemoteRecord(store, rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
  if (!isSafeId(rec.id)) return null;
  var out = { id: String(rec.id), updatedAt: clampRemoteTs(rec.updatedAt) };
  if (rec.deleted === true) { out.deleted = true; return out; }
  if (store === 'pieces') {
    if (typeof rec.sku !== 'string') return null;
    var sku = rec.sku.trim().toUpperCase();
    if (!/^[A-Z0-9-]{1,30}$/.test(sku)) return null;
    out.sku = sku;
    out.name = cleanRemoteStr(rec.name, 120);
    out.artisanId = cleanRemoteStr(rec.artisanId, 60);
    out.category = REMOTE_CATEGORIES.indexOf(rec.category) !== -1 ? rec.category : 'Outros';
    out.technique = cleanRemoteStr(rec.technique, 80);
    out.nature = REMOTE_NATURES.indexOf(rec.nature) !== -1 ? rec.nature : REMOTE_NATURES[0];
    out.price = cleanRemoteNum(rec.price, 0, 1000000, 0);
    out.qty = cleanRemoteNum(rec.qty, 0, 100000, 0);
    out.minQty = cleanRemoteNum(rec.minQty, 0, 100000, 0);
    out.location = REMOTE_LOCATIONS.indexOf(rec.location) !== -1 ? rec.location : 'Estoque / Reserva';
    out.abc = (rec.abc === 'A' || rec.abc === 'B' || rec.abc === 'C') ? rec.abc : 'B';
    out.labelStatus = ['Pendente', 'Impressa', 'Colada'].indexOf(rec.labelStatus) !== -1 ? rec.labelStatus : 'Pendente';
    out.description = cleanRemoteStr(rec.description, 500);
    out.photo = (typeof rec.photo === 'string' && REMOTE_PHOTO_ASSET_RE.test(rec.photo.trim())) ? rec.photo.trim() : '';
    out.photoUrl = (typeof rec.photoUrl === 'string' && REMOTE_PHOTO_URL_RE.test(rec.photoUrl.trim())) ? rec.photoUrl.trim() : '';
    out.photoHash = cleanRemoteStr(rec.photoHash, 100);
    out.createdAt = cleanRemoteDate(rec.createdAt);
    out.sold = cleanRemoteNum(rec.sold, 0, 100000, 0);
  } else if (store === 'artisans') {
    if (typeof rec.name !== 'string' || !rec.name.trim()) return null;
    out.name = cleanRemoteStr(rec.name.trim(), 120);
    out.craft = cleanRemoteStr(rec.craft, 80);
    out.phone = cleanRemoteStr(rec.phone, 40);
    out.since = /^\d{4}$/.test(rec.since || '') ? rec.since : '';
  } else if (store === 'cycles') {
    out.start = cleanRemoteDate(rec.start);
    out.end = cleanRemoteDate(rec.end);
    out.slots = cleanRemoteNum(rec.slots, 1, 10, 2);
    out.status = rec.status === 'encerrado' ? 'encerrado' : 'ativo';
    out.allocations = [];
    if (Array.isArray(rec.allocations)) {
      rec.allocations.forEach(function (a) {
        if (!a || typeof a !== 'object') return;
        out.allocations.push({
          artisanId: cleanRemoteStr(a.artisanId, 60),
          skus: Array.isArray(a.skus) ? a.skus.filter(function (s) { return typeof s === 'string'; }).map(function (s) { return s.slice(0, 30); }) : []
        });
      });
    }
  } else {
    return null;
  }
  return out;
}
function sanitizeRemoteList(store, list) {
  var byId = {};
  var order = [];
  (Array.isArray(list) ? list : []).forEach(function (rec) {
    var clean = sanitizeRemoteRecord(store, rec);
    if (!clean) return;
    if (!(clean.id in byId)) order.push(clean.id);
    else if (clean.updatedAt <= byId[clean.id].updatedAt) return;
    byId[clean.id] = clean;
  });
  return order.map(function (id) { return byId[id]; });
}
function sanitizeRemoteCatalog(cat) {
  if (!isValidCatalog(cat)) return null;
  var rs = (cat.settings && typeof cat.settings === 'object' && !Array.isArray(cat.settings)) ? cat.settings : {};
  return {
    version: 1,
    updatedAt: clampRemoteTs(cat.updatedAt),
    pieces: sanitizeRemoteList('pieces', cat.pieces),
    artisans: sanitizeRemoteList('artisans', cat.artisans),
    cycles: sanitizeRemoteList('cycles', cat.cycles),
    settings: {
      spaceName: cleanRemoteStr(rs.spaceName, 120),
      city: cleanRemoteStr(rs.city, 60),
      address: cleanRemoteStr(rs.address, 200)
    }
  };
}
function sanitizeCatalogRecord(store, rec) {
  var out = clonePlain(rec);
  out.updatedAt = clampRemoteTs(out.updatedAt);
  if (store === 'pieces') {
    /* o catálogo NUNCA guarda data URL: foto enviada vira URL pública antes */
    if (isDataUrl(out.photo)) out.photo = '';
    if (typeof out.photo === 'string' && out.photo && !REMOTE_PHOTO_ASSET_RE.test(out.photo.trim())) out.photo = '';
    /* só a URL pública do próprio site vale como foto: qualquer outro
       endereço (outro domínio, javascript:) é descartado aqui, antes
       mesmo da conferência na hora de mostrar a foto */
    if (typeof out.photoUrl === 'string' && out.photoUrl && !REMOTE_PHOTO_URL_RE.test(out.photoUrl.trim())) out.photoUrl = '';
    if (out.photoUrl && typeof out.photoUrl !== 'string') out.photoUrl = '';
  }
  return out;
}
function buildCatalogFromLocal(dbHandle, remoteCat) {
  return Promise.all([
    idbGetAll(dbHandle, 'pieces'),
    idbGetAll(dbHandle, 'artisans'),
    idbGetAll(dbHandle, 'cycles'),
    idbGetAll(dbHandle, 'settings')
  ]).then(function (res) {
    var localPieces = res[0], localArtisans = res[1], localCycles = res[2], settingsRows = res[3];
    var localSettings = null;
    settingsRows.forEach(function (s) { if (s && s.key === 'main') localSettings = s.value; });
    var remote = remoteCat || emptyCatalog();
    var allTombs = readTombstones();
    var merged = { version: 1, updatedAt: Date.now(), pieces: [], artisans: [], cycles: [], settings: {} };
    var stores = { pieces: localPieces, artisans: localArtisans, cycles: localCycles };
    var remoteLists = { pieces: remote.pieces || [], artisans: remote.artisans || [], cycles: remote.cycles || [] };
    CATALOG_STORES.forEach(function (store) {
      var m = mergeLWW(store, stores[store], remoteLists[store], allTombs[store] || {});
      merged[store] = m.nextLocal
        .filter(function (r) { return r && !r.deleted; })
        .map(function (r) { return sanitizeCatalogRecord(store, r); });
    });
    /* dados da loja: o catálogo leva só espaço, cidade e endereço
       (nada de senhas, tema ou configuração de pedidos). */
    var rs = (remote.settings && typeof remote.settings === 'object') ? remote.settings : {};
    var ls = (localSettings && typeof localSettings === 'object') ? localSettings : {};
    merged.settings = {
      spaceName: ls.spaceName || rs.spaceName || 'Espaço Aracati',
      city: ls.city || rs.city || 'Aracati/CE',
      address: ls.address || rs.address || ''
    };
    return merged;
  });
}
function fetchCatalogRaw() {
  return fetchWithTimeout(CATALOG_PATH + '?v=' + Date.now(), { cache: 'no-store' }, 15000).then(function (res) {
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Falha ao ler o catálogo (' + res.status + ')');
    return res.text();
  });
}
function fetchCatalog() {
  return fetchCatalogRaw().then(function (raw) {
    if (raw === null) return { catalog: null, notFound: true };
    var parsed = null;
    try { parsed = JSON.parse(raw); } catch (e) { throw new Error('Catálogo inválido'); }
    /* o arquivo é público: valida cada registro antes do merge */
    var clean = sanitizeRemoteCatalog(parsed);
    if (!clean) throw new Error('Catálogo inválido');
    catalogUpdatedAt = tsOf(clean);
    return { catalog: clean, notFound: false };
  });
}
function applyCatalogSettings(dbHandle, cat) {
  var appliedAt = 0;
  try { appliedAt = Number(localStorage.getItem(CATALOG_APPLIED_KEY) || '0'); } catch (e) {}
  var catTs = tsOf(cat);
  if (!cat.settings || typeof cat.settings !== 'object') return Promise.resolve(false);
  if (!(catTs > appliedAt)) return Promise.resolve(false);
  return idbGetAll(dbHandle, 'settings').then(function (rows) {
    var localSettings = null;
    rows.forEach(function (s) { if (s && s.key === 'main') localSettings = s.value; });
    if (!localSettings) return false;
    var changed = false;
    var next = clonePlain(localSettings);
    if (cat.settings.spaceName && next.spaceName !== cat.settings.spaceName) { next.spaceName = cat.settings.spaceName; changed = true; }
    if (cat.settings.city && next.city !== cat.settings.city) { next.city = cat.settings.city; changed = true; }
    if (cat.settings.address !== undefined && next.address !== cat.settings.address) { next.address = cat.settings.address; changed = true; }
    try { localStorage.setItem(CATALOG_APPLIED_KEY, String(catTs)); } catch (e) {}
    if (!changed) return false;
    return idbPutSettings(dbHandle, next).then(function () { return true; });
  }).catch(function () { return false; });
}

/* ---------------- API de conteúdo do GitHub (escrita do admin) ---------------- */
function ghHeaders(withAuth) {
  var h = { 'Accept': 'application/vnd.github+json' };
  if (withAuth && token) h.Authorization = 'Bearer ' + token;
  return h;
}
function ghContentsUrl(path) {
  return ghApiBase() + '/repos/' + OWNER + '/' + REPO + '/contents/' + path;
}
function ghGetFileSha(path) {
  return fetchWithTimeout(ghContentsUrl(path), { headers: ghHeaders(false) }, 15000).then(function (res) {
    if (res.status === 404) return { sha: null };
    if (!res.ok) throw new Error('GitHub respondeu ' + res.status);
    return res.json().then(function (j) {
      return { sha: (j && j.sha) || null };
    });
  });
}
function ghPutFile(path, textContent, message, sha) {
  var body = {
    message: message,
    content: b64encodeUtf8(textContent),
    branch: BRANCH
  };
  if (sha) body.sha = sha;
  return fetchWithTimeout(ghContentsUrl(path), {
    method: 'PUT',
    headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders(true)),
    body: JSON.stringify(body)
  }, 20000).then(function (res) {
    if (res.status === 409) {
      var err = new Error('Conflito: o catálogo mudou no servidor');
      err.code = 409;
      throw err;
    }
    if (res.status === 401 || res.status === 403) {
      throw new Error('Token do GitHub inválido ou sem permissão. Confira o token nas Configurações.');
    }
    if (!res.ok) throw new Error('GitHub respondeu ' + res.status);
    return res.json();
  });
}
function parseDataUrlMeta(dataUrl) {
  var m = String(dataUrl || '').match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
  var mime = m ? m[1].toLowerCase() : 'image/jpeg';
  var ext = 'jpg';
  if (mime.indexOf('png') !== -1) ext = 'png';
  else if (mime.indexOf('webp') !== -1) ext = 'webp';
  return { mime: mime, ext: ext };
}
var MAX_PHOTO_UPLOAD_BYTES = 2 * 1024 * 1024; /* foto maior que isso fica só local */
function uploadPiecePhotoIfNeeded(dbHandle, piece) {
  if (!piece || !isDataUrl(piece.photo)) return Promise.resolve(piece);
  var photoHash = hashString(piece.photo);
  if (piece.photoUrl && piece.photoHash === photoHash) {
    return Promise.resolve(piece);
  }
  if (!token || !isOnline()) {
    return Promise.resolve(piece);
  }
  /* foto grande demais (ex.: restaurada de backup sem compressão):
     não entope o repositório — fica só neste aparelho */
  var b64part = String(piece.photo).split('base64,')[1] || '';
  if (b64part.length * 3 / 4 > MAX_PHOTO_UPLOAD_BYTES) {
    try { console.warn('[Espaço Aracati] Foto grande demais para enviar; fica só neste aparelho.'); } catch (e) {}
    return Promise.resolve(piece);
  }
  var meta = parseDataUrlMeta(piece.photo);
  var pieceSeg = String(piece.id || piece.sku || 'peca').toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 40) || 'peca';
  var uniqueName = pieceSeg + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.' + meta.ext;
  var b64 = b64part;
  var body = {
    message: 'foto: ' + pieceSeg + ' (' + uniqueName + ')',
    content: b64,
    branch: BRANCH
  };
  return fetchWithTimeout(ghContentsUrl('assets/img/' + uniqueName), {
    method: 'PUT',
    headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders(true)),
    body: JSON.stringify(body)
  }, 30000).then(function (res) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('Token do GitHub inválido ou sem permissão. Confira o token nas Configurações.');
    }
    if (!res.ok) throw new Error('GitHub respondeu ' + res.status + ' ao enviar a foto');
    var updated = clonePlain(piece);
    updated.photoUrl = PAGES_BASE + 'assets/img/' + uniqueName;
    updated.photoHash = photoHash;
    /* mantém piece.photo (data URL) no IndexedDB como fallback offline */
    return idbPutRecord(dbHandle, 'pieces', updated).then(function () {
      return updated;
    });
  });
}

/* ---------------- push + pull do catálogo ---------------- */
function lastPushedJson() {
  try { return localStorage.getItem(LAST_PUSHED_KEY) || ''; } catch (e) { return ''; }
}
function saveLastPushedJson(json) {
  try { localStorage.setItem(LAST_PUSHED_KEY, json); } catch (e) {}
}
function pushCatalog(dbHandle, remoteCat, remoteSha) {
  if (!token) return Promise.resolve({ ok: false, skipped: true, noToken: true });
  if (!isOnline()) return Promise.resolve({ ok: false, offline: true });
  /* envia as fotos novas do banco LOCAL antes de montar o catálogo, para
     a URL pública já entrar no arquivo — as peças do catálogo não guardam
     data URL (sanitizeCatalogRecord tira), então o upload precisa da peça
     do IndexedDB, não da peça já limpa do catálogo */
  return idbGetAll(dbHandle, 'pieces').then(function (localPieces) {
    var chain = Promise.resolve();
    (localPieces || []).forEach(function (p) {
      chain = chain.then(function () { return uploadPiecePhotoIfNeeded(dbHandle, p); });
    });
    return chain;
  }).then(function () {
    return buildCatalogFromLocal(dbHandle, remoteCat);
  }).then(function (merged) {
    var json = JSON.stringify(merged, null, 2) + '\n';
    if (json.length > MAX_CATALOG_BYTES) {
      throw new Error('Catálogo grande demais para um só arquivo.');
    }
    /* o arquivo é público e leva só os dados que a vitrine já mostra */
    var outJson = json;
    if (outJson === lastPushedJson()) return { ok: true, unchanged: true };
    return ghPutFile(CATALOG_PATH, outJson, 'sync: atualizar catálogo do Espaço Aracati', remoteSha).then(function () {
      saveLastPushedJson(outJson);
      catalogUpdatedAt = tsOf(merged);
      return { ok: true };
    });
  });
}
function runFullSync(opts) {
  var pullOnly = !!(opts && opts.pullOnly);
  return syncOpQueue = syncOpQueue.catch(function () {}).then(function () {
    if (!enabled) return { ok: false, skipped: true };
    if (!isOnline()) {
      pendingPush = true;
      pendingSyncOnOnline = true;
      setState('offline', '');
      return { ok: false, offline: true };
    }
    setState('syncing', '');
    var dbHandle = null;
    var anyLocalChanged = false;
    var changedStores = [];
    var remoteCat = null;
    var remoteSha = null;

    return openIDB().then(function (h) {
      dbHandle = h;
      return fetchCatalog();
    }).then(function (res) {
      remoteCat = res.catalog;
      if (res.notFound) remoteCat = emptyCatalog();
      /* o SHA do arquivo é necessário para atualizar; lê pela API (sem login) */
      return ghGetFileSha(CATALOG_PATH).catch(function () { return { sha: null }; });
    }).then(function (shaRes) {
      remoteSha = shaRes.sha;
      var allTombs = readTombstones();
      var tombsChanged = false;
      var chain = Promise.resolve();
      CATALOG_STORES.forEach(function (store) {
        chain = chain.then(function () {
          return Promise.all([
            idbGetAll(dbHandle, store),
            Promise.resolve((remoteCat && remoteCat[store]) || [])
          ]).then(function (res) {
            var localList = res[0];
            var remoteDocs = res[1];
            var merged = mergeLWW(store, localList, remoteDocs, allTombs[store]);
            allTombs[store] = merged.nextTombs;
            tombsChanged = true;
            if (listsDiffer(localList, merged.nextLocal)) {
              anyLocalChanged = true;
              changedStores.push(store);
              return idbReplaceStore(dbHandle, store, merged.nextLocal);
            }
            return null;
          });
        });
      });
      return chain.then(function () {
        if (tombsChanged) writeTombstones(allTombs);
        return applyCatalogSettings(dbHandle, remoteCat);
      }).then(function () {
        if (pullOnly || !token) return { pushed: false };
        return pushCatalog(dbHandle, remoteCat, remoteSha).then(function (r) {
          return { pushed: !!(r && r.ok) };
        });
      });
    }).then(function () {
      pendingPush = false;
      pendingSyncOnOnline = false;
      markSyncSuccess();
      if (anyLocalChanged && !(opts && opts.silentRemote)) {
        for (var i = 0; i < changedStores.length; i++) {
          scheduleRemoteApplied(changedStores[i], false);
        }
      }
      return { ok: true, changed: anyLocalChanged, stores: changedStores };
    });
  });
}

/* Empurra apenas mudanças locais após saveDB (admin com token) */
function runPushOnly() {
  return syncOpQueue = syncOpQueue.catch(function () {}).then(function () {
    if (!enabled || !token) return { ok: false, skipped: true };
    if (!isOnline()) {
      pendingPush = true;
      setState('offline', '');
      return { ok: false, offline: true };
    }
    setState('syncing', '');
    return openIDB().then(function (dbHandle) {
      return fetchCatalog().then(function (res) {
        var remoteCat = res.catalog || emptyCatalog();
        return ghGetFileSha(CATALOG_PATH).catch(function () { return { sha: null }; }).then(function (shaRes) {
          return pushCatalog(dbHandle, remoteCat, shaRes.sha);
        });
      });
    }).then(function (res) {
      pendingPush = false;
      markSyncSuccess();
      return { ok: true };
    });
  });
}

/* Retentativas espaçadas (máx. 3 tentativas); toast só se falhar de verdade online */
function withRetry(taskFn) {
  var attempt = 0;
  function run() {
    if (!enabled) return Promise.resolve({ ok: false, skipped: true });
    if (!isOnline()) {
      pendingPush = true;
      pendingSyncOnOnline = true;
      setState('offline', '');
      return Promise.resolve({ ok: false, offline: true });
    }
    return taskFn().catch(function (err) {
      if (err && err.code === 409 && attempt === 0) {
        /* catálogo mudou no servidor entre a leitura e a escrita: lê de
           novo e tenta mais uma vez com o SHA novo */
        attempt++;
        return run();
      }
      if (!isOnline()) {
        pendingPush = true;
        if (enabled) setState('offline', '');
        return { ok: false, offline: true };
      }
      if (attempt < RETRY_DELAYS_MS.length) {
        var wait = RETRY_DELAYS_MS[attempt++];
        return new Promise(function (r) { setTimeout(r, wait); }).then(run);
      }
      var msg = 'Não consegui sincronizar agora. Seus dados continuam salvos neste aparelho.';
      setState('error', (err && err.message) ? err.message : msg);
      showErrorToast(msg);
      return { ok: false, error: err };
    });
  }
  return run();
}

/* ---------------- token do GitHub (só neste aparelho) ----------------
   A mesma validação vale para o token colado nas Configurações e para o
   token que chega pelo link de um toque: só aceita token do GitHub
   (github_pat_... ou ghp_...). Qualquer outro valor é recusado antes
   de ser guardado — antes, o campo aceitava qualquer texto com 20+
   caracteres e o erro só aparecia na hora de sincronizar. */
function isValidGhToken(v) {
  return /^(github_pat_|ghp_)[A-Za-z0-9_]{20,200}$/.test(String(v || '').trim());
}
function saveToken(t) {
  var v = String(t || '').trim();
  if (!isValidGhToken(v)) {
    return Promise.reject(new Error('Esse token não parece um token do GitHub (começa com ghp_ ou github_pat_). Cole o token inteiro, sem espaços.'));
  }
  token = v;
  try { localStorage.setItem(TOKEN_KEY, v); } catch (e) {}
  emitStatus();
  return Promise.resolve({ ok: true });
}
function clearToken() {
  token = '';
  try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  try { localStorage.removeItem(LAST_PUSHED_KEY); } catch (e) {}
  emitStatus();
  return Promise.resolve({ ok: true });
}
/* Apaga todo o estado local da sincronização (LGPD: apagar meus dados).
   A lista de chaves vive aqui, num só lugar — o app chama este método
   em vez de repetir os nomes das chaves. */
function eraseLocalState() {
  [TOKEN_KEY, ENABLED_KEY, TOMBSTONES_KEY, LAST_SYNC_KEY, LAST_PUSHED_KEY, CATALOG_APPLIED_KEY].forEach(function (k) {
    try { localStorage.removeItem(k); } catch (e) {}
  });
  token = '';
  return Promise.resolve({ ok: true });
}

/* ---------------- importar o token por link de um toque ----------------
   O lojista não precisa digitar nem colar nada: basta tocar no link que o
   Muse manda no chat, no formato
     https://multiseada2.github.io/espaco-aracati/#gh-token=<token>
   O token vem no fragmento (#...): ele nunca é enviado ao servidor, nunca
   aparece em logs, é apagado da barra de endereço assim que é lido e fica
   guardado só neste aparelho, como quando colado nas Configurações.
   Só aceita token do GitHub (github_pat_... ou ghp_...). Qualquer outro
   valor é ignorado sem tocar no token já guardado. Outros hashes (#/,
   #tab=...) são do roteamento do app e nunca são apagados. */
var fragmentListenerBound = false;
function parseTokenFromHash(hash) {
  var h = String(hash || '');
  if (h.indexOf('#gh-token=') !== 0) return '';
  var raw = h.slice('#gh-token='.length);
  var v = raw;
  try { v = decodeURIComponent(raw); } catch (e) { v = raw; }
  v = String(v || '').trim();
  if (!isValidGhToken(v)) return '';
  return v;
}
function importTokenFromFragment() {
  var v = parseTokenFromHash(window.location && window.location.hash);
  if (!v) return;
  /* apaga o token da barra de endereço antes de guardar */
  try {
    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  } catch (e) {}
  saveToken(v).then(function () {
    if (typeof callbacks.onToast === 'function') {
      try { callbacks.onToast('Chave salva. Sincronização ligada.', 6500); } catch (e) {}
    }
    syncNow();
  }, function () {
    if (typeof callbacks.onToast === 'function') {
      try { callbacks.onToast('Não consegui salvar a chave do link. Cole o token nas Configurações.', 6500); } catch (e) {}
    }
  });
}
function setSyncEnabled(on) {
  enabled = !!on;
  try { localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0'); } catch (e) {}
  if (!enabled) {
    stopPolling();
    setState('disabled', '');
  } else {
    setState(isOnline() ? 'connected' : 'offline', '');
    startPolling();
    withRetry(function () { return runFullSync({}); });
  }
  emitStatus();
}

/* ---------------- status, rede e inicialização ---------------- */
function bindNetworkEvents() {
  if (onlineBound) return;
  onlineBound = true;
  window.addEventListener('offline', function () {
    if (enabled) {
      pendingSyncOnOnline = true;
      setState('offline', '');
    }
  });
  window.addEventListener('online', function () {
    if (!enabled) return;
    if (pendingPush || pendingSyncOnOnline || state === 'offline' || state === 'error') {
      withRetry(function () { return runFullSync({}); });
    }
  });
}
function startPolling() {
  stopPolling();
  if (!enabled) return;
  pullTimer = setInterval(function () {
    if (!isOnline()) return;
    withRetry(function () { return runFullSync({}); });
  }, PULL_INTERVAL_MS);
}
function stopPolling() {
  if (pullTimer) { clearInterval(pullTimer); pullTimer = null; }
}
function startBoot() {
  importTokenFromFragment();
  if (!fragmentListenerBound && typeof window.addEventListener === 'function') {
    fragmentListenerBound = true;
    window.addEventListener('hashchange', importTokenFromFragment);
  }
  if (!enabled) setState('disabled', '');
  else setState(isOnline() ? 'connected' : 'offline', '');
  bindNetworkEvents();
  startPolling();
  return Promise.resolve();
}

/* ---------------- hooks de integração com app.js e landing.html ---------------- */
function init(opts) {
  if (opts && typeof opts === 'object') {
    if (opts.role) role = opts.role;
    if (typeof opts.onRemoteApplied === 'function') callbacks.onRemoteApplied = opts.onRemoteApplied;
    if (typeof opts.onStatusChange === 'function') callbacks.onStatusChange = opts.onStatusChange;
    if (typeof opts.onToast === 'function') callbacks.onToast = opts.onToast;
  }
  /* o boot automático roda com o papel padrão (admin); aqui o papel real
     já é conhecido, então reinicia os intervalos com o papel certo */
  stopPolling();
  startPolling();
  return startBoot();
}
function mergeBeforeLoad(dbHandle) {
  if (dbHandle) idbRef = dbHandle;
  if (!enabled) return Promise.resolve({ ok: false, skipped: true });
  if (!isOnline()) {
    pendingSyncOnOnline = true;
    setState('offline', '');
    return Promise.resolve({ ok: false, offline: true });
  }
  return withRetry(function () {
    return runFullSync({ silentRemote: true });
  }).catch(function () {
    return { ok: false };
  });
}
function onLocalChange(reason) {
  if (!enabled) return;
  /* a landing não envia nada: pedidos ficam só no aparelho onde foram
     feitos e chegam ao admin pelo QR do pedido */
  if (role === 'landing') return;
  /* admin: mudança local (peça, venda, configuração) empurra o catálogo */
  if (!token) return;
  if (!isOnline()) {
    pendingPush = true;
    setState('offline', '');
    return;
  }
  pendingPush = true;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(function () {
    pushTimer = null;
    withRetry(function () { return runPushOnly(); });
  }, 120);
}
function syncNow() {
  if (!enabled) return Promise.resolve({ ok: false, skipped: true });
  return withRetry(function () { return runFullSync({}); });
}
function subscribe(fn) {
  if (typeof fn === 'function' && statusListeners.indexOf(fn) === -1) {
    statusListeners.push(fn);
  }
}
function unsubscribe(fn) {
  var idx = statusListeners.indexOf(fn);
  if (idx !== -1) statusListeners.splice(idx, 1);
}

/* inicia imediatamente ao carregar o script */
startBoot();

window.CloudSync = {
  init: init,
  ready: function () { return Promise.resolve(); },
  isConfigured: function () { return enabled; },
  isActive: function () { return enabled && isOnline(); },
  hasToken: function () { return !!token; },
  getStatus: getStatusSnapshot,
  saveToken: saveToken,
  clearToken: clearToken,
  eraseLocalState: eraseLocalState,
  setSyncEnabled: setSyncEnabled,
  recordDeletion: recordDeletion,
  clearTombstone: clearTombstone,
  mergeBeforeLoad: mergeBeforeLoad,
  onLocalChange: onLocalChange,
  syncNow: syncNow,
  subscribe: subscribe,
  unsubscribe: unsubscribe,
  /* auxiliar para testes aguardarem a fila de sync terminar */
  flush: function () {
    return new Promise(function (resolve) {
      setTimeout(function () {
        syncOpQueue.then(resolve, resolve);
      }, pushTimer ? 180 : 0);
    });
  }
};
})(window);
