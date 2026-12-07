/* Espaço Aracati — Adaptador de sincronização na nuvem (v3.2.0)
   Conecta o banco local IndexedDB (espacoAracatiDB v2) ao Firebase
   (Auth + Firestore + Storage) usando o bundle local assets/js/firebase-vendor.js
   (sem CDN). Se assets/js/firebase-config.js não existir ou não tiver
   configuração válida, fica totalmente dormente e o app opera 100% local.

   Regras de negócio:
   - Coleções sincronizadas: pieces, artisans, cycles, orders, sales, saleItems.
   - NUNCA sincroniza: users (logins locais com hash PBKDF2), settings, popsChecklists.
   - Merge seguro:
     * pieces, artisans, cycles: última escrita vence (updatedAt) + tombstone
       { deleted: true, updatedAt } para propagar exclusões sem ressuscitar itens.
     * orders, sales, saleItems: união por id (nunca apaga nada no merge).
   - Fotos: data URL vai para o Firebase Storage (photos/<pieceId>/<unico>) e só
     a URL (photoUrl) vai para o Firestore. A data URL continua no IndexedDB local
     como fallback offline. O documento do Firestore NUNCA contém data URL. */
(function (window) {
'use strict';

var IDB_NAME = 'espacoAracatiDB';
var IDB_VERSION = 2;
var MIGRATED_KEY = 'ea_cloud_migrated_v1';
var TOMBSTONES_KEY = 'ea_cloud_tombstones_v1';
var LAST_SYNC_KEY = 'ea_cloud_last_sync_v1';

var LWW_STORES = ['pieces', 'artisans', 'cycles'];
var UNION_STORES = ['orders', 'sales', 'saleItems'];
var ALL_SYNC_STORES = ['pieces', 'artisans', 'cycles', 'orders', 'sales', 'saleItems'];
var LANDING_STORES = ['pieces', 'artisans', 'orders'];
var FORBIDDEN_STORES = { users: true, settings: true, popsChecklists: true };

var MAX_DOC_BYTES = 950 * 1024; /* margem segura abaixo do limite de 1 MB do Firestore */
var RETRY_DELAYS_MS = [1200, 3000]; /* 3 tentativas ao todo (inicial + 2 novas) */

var role = 'admin';
var callbacks = {
  onRemoteApplied: null,
  onStatusChange: null,
  onToast: null
};
var statusListeners = [];

var configured = false;
var usingEmulator = false;
var fbApp = null;
var fbAuth = null;
var fbFs = null;
var fbStorage = null;
var currentUser = null;

var state = 'disabled'; /* disabled | offline | syncing | connected | error */
var lastError = '';
var lastSyncAt = 0;
try {
  var savedSyncAt = Number(localStorage.getItem(LAST_SYNC_KEY) || '0');
  if (isFinite(savedSyncAt) && savedSyncAt > 0) lastSyncAt = savedSyncAt;
} catch (e) {}

var idbPromise = null;
var idbRef = null;
var configLoadPromise = null;
var authInitPromise = null;
var authInitResolved = false;
var resolveAuthInit = null;

var unsubscribers = [];
var listenersActive = false;
var syncOpQueue = Promise.resolve();
var pushTimer = null;
var pendingPush = false;
var pendingSyncOnOnline = false;
var remoteNotifyTimer = null;
var pendingRemoteInfo = { stores: {}, hasOrderChanges: false };
var lastSyncedFp = {}; /* store -> { id -> canonical JSON string } */
var initialized = false;
var onlineBound = false;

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
function isPlaceholder(str) {
  if (typeof str !== 'string') return true;
  var s = str.trim();
  if (!s) return true;
  return /^(SUA_|SEU_|YOUR_|REPLACE_|EXEMPLO)/i.test(s);
}
function isValidConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return false;
  if (isPlaceholder(cfg.apiKey) || isPlaceholder(cfg.projectId)) return false;
  return true;
}
function shouldUseEmulator() {
  try {
    var h = window.location && window.location.hostname ? window.location.hostname : '';
    if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
    if (window.location && window.location.search) {
      var qs = new URLSearchParams(window.location.search);
      if (qs.get('cloud') === 'emulator') return true;
    }
  } catch (e) {}
  return false;
}
function safeDocId(id) {
  return String(id || '').replace(/\//g, '_');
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
  if (st === 'connected') return 'Conectada';
  if (st === 'syncing') return 'Sincronizando…';
  if (st === 'offline') return 'Offline';
  if (st === 'error') return 'Erro na sincronização';
  return 'Desligada';
}
function getStatusSnapshot() {
  return {
    state: state,
    label: statusLabel(state),
    email: currentUser ? currentUser.email : '',
    lastSyncAt: lastSyncAt,
    configured: configured,
    active: !!(configured && currentUser),
    emulator: usingEmulator,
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

/* ---------------- acesso ao IndexedDB local ---------------- */
function openIDB() {
  if (idbRef) return Promise.resolve(idbRef);
  if (idbPromise) return idbPromise;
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
    if (FORBIDDEN_STORES[store]) { reject(new Error('Store proibido: ' + store)); return; }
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
    if (FORBIDDEN_STORES[store]) { reject(new Error('Store proibido: ' + store)); return; }
    try {
      var tx = dbHandle.transaction(store, 'readwrite');
      tx.objectStore(store).put(rec);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error('put ' + store)); };
    } catch (e) { reject(e); }
  });
}

/* ---------------- sanitização e fotos (Storage) ---------------- */
function stripAnyDataUrls(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripAnyDataUrls);
  }
  var out = {};
  var keys = Object.keys(obj);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var v = obj[k];
    if (typeof v === 'undefined' || typeof v === 'function') continue;
    if (isDataUrl(v)) {
      /* nunca enviar data URL ao Firestore */
      continue;
    }
    out[k] = stripAnyDataUrls(v);
  }
  return out;
}
function sanitizeForFirestore(store, rec) {
  var out = clonePlain(rec);
  out.updatedAt = tsOf(out);
  if (store === 'pieces' && isDataUrl(out.photo)) {
    /* data URL fica só no IndexedDB local; Firestore guarda apenas photoUrl */
    out.photo = '';
  }
  out = stripAnyDataUrls(out);
  /* garantia extra de tamanho < 1 MB */
  try {
    var bytes = JSON.stringify(out).length;
    if (bytes > MAX_DOC_BYTES && out.description && typeof out.description === 'string') {
      out.description = out.description.slice(0, 500);
    }
  } catch (e) {}
  return out;
}
function parseDataUrlMeta(dataUrl) {
  var m = String(dataUrl || '').match(/^data:(image\/[a-z0-9.+-]+);base64,/i);
  var mime = m ? m[1].toLowerCase() : 'image/jpeg';
  var ext = 'jpg';
  if (mime.indexOf('png') !== -1) ext = 'png';
  else if (mime.indexOf('webp') !== -1) ext = 'webp';
  return { mime: mime, ext: ext };
}
function uploadPiecePhotoIfNeeded(dbHandle, piece) {
  if (!piece || !isDataUrl(piece.photo)) return Promise.resolve(piece);
  var photoHash = hashString(piece.photo);
  if (piece.photoUrl && piece.photoHash === photoHash) {
    return Promise.resolve(piece);
  }
  if (!fbStorage || !currentUser || !isOnline()) {
    return Promise.resolve(piece);
  }
  var FV = window.FirebaseVendor;
  var meta = parseDataUrlMeta(piece.photo);
  var pieceSeg = safeDocId(piece.id || piece.sku || 'peca');
  var uniqueName = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.' + meta.ext;
  var path = 'photos/' + pieceSeg + '/' + uniqueName;
  var storageRef = FV.storage.ref(fbStorage, path);
  return FV.storage.uploadString(storageRef, piece.photo, 'data_url', { contentType: meta.mime }).then(function () {
    return FV.storage.getDownloadURL(storageRef);
  }).then(function (url) {
    var updated = clonePlain(piece);
    updated.photoUrl = url;
    updated.photoHash = photoHash;
    /* mantém piece.photo (data URL) no IndexedDB como fallback offline */
    return idbPutRecord(dbHandle, 'pieces', updated).then(function () {
      return updated;
    });
  });
}

/* ---------------- regras de merge ---------------- */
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
    if (rd && rd.id && rd.data) remoteMap[rd.id] = rd.data;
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

    /* resolve lado local (vivo vs tombstone local) */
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
      if (rem.deleted === true) {
        /* já deletado na nuvem; não entra no IndexedDB local */
        return;
      }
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
        /* nuvem mais nova vence */
        if (remDeleted) {
          /* tombstone remoto apaga localmente */
          return;
        }
        var winRem = store === 'pieces'
          ? mergePiecePhotoFallback(loc, rem)
          : clonePlain(rem);
        if (!winRem.id) winRem.id = id;
        winRem.updatedAt = remTs;
        nextLocal.push(winRem);
      } else if (locTs > remTs) {
        /* local mais novo vence */
        if (localState.kind === 'tombstone') {
          nextTombs[id] = localState.rec;
          toPush.push({ id: id, rec: { id: id, deleted: true, updatedAt: locTs }, isTombstone: true });
        } else {
          nextLocal.push(localState.rec);
          toPush.push({ id: id, rec: localState.rec, isTombstone: false });
        }
      } else {
        /* empate de updatedAt */
        if (remDeleted || localState.kind === 'tombstone') {
          if (!remDeleted) {
            nextTombs[id] = localState.rec;
            toPush.push({ id: id, rec: { id: id, deleted: true, updatedAt: locTs }, isTombstone: true });
          }
          return;
        }
        /* ambos vivos com mesmo updatedAt: adota campos remotos úteis (ex.: photoUrl) sem reenviar à toa */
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

function mergeUnion(store, localList, remoteDocs) {
  var localMap = {};
  var order = [];
  for (var i = 0; i < localList.length; i++) {
    var lr = localList[i];
    if (lr && lr.id) {
      if (!(lr.id in localMap)) order.push(lr.id);
      localMap[lr.id] = lr;
    }
  }
  var remoteMap = {};
  for (var j = 0; j < remoteDocs.length; j++) {
    var rd = remoteDocs[j];
    if (rd && rd.id && rd.data && rd.data.deleted !== true) {
      if (!(rd.id in localMap) && !(rd.id in remoteMap)) order.push(rd.id);
      remoteMap[rd.id] = rd.data;
    }
  }

  var nextLocal = [];
  var toPush = [];

  for (var k = 0; k < order.length; k++) {
    var id = order[k];
    var loc = localMap[id] || null;
    var rem = remoteMap[id] || null;

    if (loc && !rem) {
      nextLocal.push(loc);
      toPush.push({ id: id, rec: loc, isTombstone: false });
    } else if (!loc && rem) {
      var added = clonePlain(rem);
      if (!added.id) added.id = id;
      added.updatedAt = tsOf(added);
      nextLocal.push(added);
    } else if (loc && rem) {
      var locTs = tsOf(loc);
      var remTs = tsOf(rem);
      if (remTs > locTs) {
        var winRem = clonePlain(rem);
        if (!winRem.id) winRem.id = id;
        winRem.updatedAt = remTs;
        nextLocal.push(winRem);
      } else if (locTs > remTs) {
        nextLocal.push(loc);
        toPush.push({ id: id, rec: loc, isTombstone: false });
      } else {
        nextLocal.push(loc);
      }
    }
  }
  return { nextLocal: nextLocal, toPush: toPush };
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

/* ---------------- operações Firestore ---------------- */
function ensureFpBucket(store) {
  if (!lastSyncedFp[store]) lastSyncedFp[store] = {};
  return lastSyncedFp[store];
}
function recordRemoteFingerprints(store, remoteDocs) {
  var bucket = ensureFpBucket(store);
  for (var i = 0; i < remoteDocs.length; i++) {
    var d = remoteDocs[i];
    if (d && d.id && d.data) {
      bucket[d.id] = canonicalJSON(sanitizeForFirestore(store, d.data));
    }
  }
}
function pushItemToFirestore(dbHandle, store, item) {
  var FV = window.FirebaseVendor;
  var docId = safeDocId(item.id);
  var prep = (!item.isTombstone && store === 'pieces')
    ? uploadPiecePhotoIfNeeded(dbHandle, item.rec)
    : Promise.resolve(item.rec);

  return prep.then(function (readyRec) {
    var clean = item.isTombstone
      ? { id: String(item.id), deleted: true, updatedAt: tsOf(readyRec) }
      : sanitizeForFirestore(store, readyRec);
    var fp = canonicalJSON(clean);
    var bucket = ensureFpBucket(store);
    if (bucket[item.id] === fp) return false;
    var ref = FV.firestore.doc(fbFs, store, docId);
    return FV.firestore.setDoc(ref, clean).then(function () {
      bucket[item.id] = fp;
      return true;
    });
  });
}
function pullCollection(store) {
  var FV = window.FirebaseVendor;
  return FV.firestore.getDocs(FV.firestore.collection(fbFs, store)).then(function (snap) {
    var docs = [];
    snap.forEach(function (d) {
      docs.push({ id: d.id, data: d.data() });
    });
    return docs;
  });
}

/* Executa pull + merge + push de um conjunto de coleções (serializado) */
function runFullSync(storesList, opts) {
  var pushChanges = !(opts && opts.pullOnly);
  return syncOpQueue = syncOpQueue.catch(function () {}).then(function () {
    if (!configured || !currentUser || !fbFs) return { ok: false, skipped: true };
    if (!isOnline()) {
      pendingPush = true;
      setState('offline', '');
      return { ok: false, offline: true };
    }
    setState('syncing', '');
    var dbHandle = null;
    var anyLocalChanged = false;
    var changedStores = [];
    var hasOrderChanges = false;
    var allTombs = readTombstones();
    var tombsChanged = false;

    return openIDB().then(function (h) {
      dbHandle = h;
      var stores = storesList || (role === 'landing' ? LANDING_STORES : ALL_SYNC_STORES);
      var chain = Promise.resolve();
      stores.forEach(function (store) {
        if (FORBIDDEN_STORES[store]) return;
        chain = chain.then(function () {
          return Promise.all([idbGetAll(dbHandle, store), pullCollection(store)]).then(function (res) {
            var localList = res[0];
            var remoteDocs = res[1];
            recordRemoteFingerprints(store, remoteDocs);
            var merged;
            if (LWW_STORES.indexOf(store) !== -1) {
              merged = mergeLWW(store, localList, remoteDocs, allTombs[store]);
              allTombs[store] = merged.nextTombs;
              tombsChanged = true;
            } else {
              merged = mergeUnion(store, localList, remoteDocs);
            }
            var writeLocal = Promise.resolve();
            if (listsDiffer(localList, merged.nextLocal)) {
              anyLocalChanged = true;
              changedStores.push(store);
              if (store === 'orders') hasOrderChanges = true;
              writeLocal = idbReplaceStore(dbHandle, store, merged.nextLocal);
            }
            return writeLocal.then(function () {
              if (!pushChanges || !merged.toPush.length) return;
              /* na landing só empurramos pedidos; pieces/artisans são só leitura lá */
              if (role === 'landing' && store !== 'orders') return;
              var pChain = Promise.resolve();
              merged.toPush.forEach(function (it) {
                pChain = pChain.then(function () {
                  return pushItemToFirestore(dbHandle, store, it);
                });
              });
              return pChain;
            });
          });
        });
      });
      return chain;
    }).then(function () {
      if (tombsChanged) writeTombstones(allTombs);
      /* marca primeira migração concluída depois da subida completa */
      if (role === 'admin' && pushChanges) {
        try {
          if (!localStorage.getItem(MIGRATED_KEY)) {
            localStorage.setItem(MIGRATED_KEY, new Date().toISOString());
          }
        } catch (e) {}
      }
      pendingPush = false;
      pendingSyncOnOnline = false;
      markSyncSuccess();
      if (anyLocalChanged && !(opts && opts.silentRemote)) {
        for (var i = 0; i < changedStores.length; i++) {
          scheduleRemoteApplied(changedStores[i], changedStores[i] === 'orders' && hasOrderChanges);
        }
      }
      return { ok: true, changed: anyLocalChanged, stores: changedStores };
    });
  });
}

/* Empurra apenas mudanças locais após saveDB / saveOrder */
function runPushOnly(storesList) {
  return syncOpQueue = syncOpQueue.catch(function () {}).then(function () {
    if (!configured || !currentUser || !fbFs) return { ok: false, skipped: true };
    if (!isOnline()) {
      pendingPush = true;
      setState('offline', '');
      return { ok: false, offline: true };
    }
    setState('syncing', '');
    var dbHandle = null;
    var allTombs = readTombstones();
    var stores = storesList || (role === 'landing' ? ['orders'] : ALL_SYNC_STORES);

    return openIDB().then(function (h) {
      dbHandle = h;
      var chain = Promise.resolve();
      stores.forEach(function (store) {
        if (FORBIDDEN_STORES[store]) return;
        chain = chain.then(function () {
          return idbGetAll(dbHandle, store).then(function (localList) {
            var items = [];
            var liveIds = {};
            for (var i = 0; i < localList.length; i++) {
              var rec = localList[i];
              if (!rec || !rec.id) continue;
              liveIds[rec.id] = true;
              items.push({ id: rec.id, rec: rec, isTombstone: false });
            }
            if (LWW_STORES.indexOf(store) !== -1 && allTombs[store]) {
              Object.keys(allTombs[store]).forEach(function (tid) {
                if (!liveIds[tid]) {
                  items.push({ id: tid, rec: allTombs[store][tid], isTombstone: true });
                }
              });
            }
            var pChain = Promise.resolve();
            items.forEach(function (it) {
              pChain = pChain.then(function () {
                return pushItemToFirestore(dbHandle, store, it);
              });
            });
            return pChain;
          });
        });
      });
      return chain;
    }).then(function () {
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
    if (!configured || !currentUser) return Promise.resolve({ ok: false, skipped: true });
    if (!isOnline()) {
      pendingPush = true;
      setState('offline', '');
      return Promise.resolve({ ok: false, offline: true });
    }
    return taskFn().catch(function (err) {
      if (!isOnline() || !currentUser) {
        pendingPush = true;
        if (currentUser) setState('offline', '');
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

/* ---------------- tempo real (onSnapshot) ---------------- */
function stopListeners() {
  for (var i = 0; i < unsubscribers.length; i++) {
    try { unsubscribers[i](); } catch (e) {}
  }
  unsubscribers = [];
  listenersActive = false;
}
function applySnapshotToLocal(store, remoteDocs) {
  return syncOpQueue = syncOpQueue.catch(function () {}).then(function () {
    if (!configured || !currentUser) return;
    recordRemoteFingerprints(store, remoteDocs);
    return openIDB().then(function (dbHandle) {
      return idbGetAll(dbHandle, store).then(function (localList) {
        var merged;
        if (LWW_STORES.indexOf(store) !== -1) {
          var allTombs = readTombstones();
          merged = mergeLWW(store, localList, remoteDocs, allTombs[store]);
          allTombs[store] = merged.nextTombs;
          writeTombstones(allTombs);
        } else {
          merged = mergeUnion(store, localList, remoteDocs);
        }
        if (!listsDiffer(localList, merged.nextLocal)) return;
        return idbReplaceStore(dbHandle, store, merged.nextLocal).then(function () {
          markSyncSuccess();
          scheduleRemoteApplied(store, store === 'orders');
        });
      });
    });
  }).catch(function () {});
}
function startListeners() {
  if (listenersActive || !configured || !currentUser || !fbFs) return;
  var FV = window.FirebaseVendor;
  var stores = role === 'landing' ? LANDING_STORES : ALL_SYNC_STORES;
  listenersActive = true;
  stores.forEach(function (store) {
    if (FORBIDDEN_STORES[store]) return;
    var colRef = FV.firestore.collection(fbFs, store);
    var unsub = FV.firestore.onSnapshot(colRef, function (snap) {
      /* ignora eco local antes de confirmar no servidor */
      if (snap.metadata && snap.metadata.hasPendingWrites) return;
      var docs = [];
      snap.forEach(function (d) { docs.push({ id: d.id, data: d.data() }); });
      applySnapshotToLocal(store, docs);
    }, function () {
      /* erros transitórios ao ficar offline ou ao sair são silenciosos */
      if (!currentUser) return;
      if (!isOnline()) setState('offline', '');
    });
    unsubscribers.push(unsub);
  });
}

/* ---------------- inicialização tolerante de config + Firebase ---------------- */
function loadConfigScript() {
  if (configLoadPromise) return configLoadPromise;
  configLoadPromise = new Promise(function (resolve) {
    if (typeof window.FIREBASE_CONFIG !== 'undefined') {
      resolve(window.FIREBASE_CONFIG);
      return;
    }
    /* carrega assets/js/firebase-config.js de forma tolerante; se não existir, fica dormente */
    try {
      var s = document.createElement('script');
      s.src = 'assets/js/firebase-config.js';
      s.async = true;
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve(window.FIREBASE_CONFIG || null);
      }
      s.onload = finish;
      s.onerror = finish;
      (document.head || document.documentElement).appendChild(s);
      setTimeout(finish, 3000);
    } catch (e) {
      resolve(null);
    }
  });
  return configLoadPromise;
}

function bindNetworkEvents() {
  if (onlineBound) return;
  onlineBound = true;
  window.addEventListener('offline', function () {
    if (configured && currentUser) {
      stopListeners();
      pendingSyncOnOnline = true;
      setState('offline', '');
    }
  });
  window.addEventListener('online', function () {
    if (!configured || !currentUser) return;
    startListeners();
    if (pendingPush || pendingSyncOnOnline || state === 'offline' || state === 'error') {
      withRetry(function () { return runFullSync(null, {}); });
    }
  });
}

function initFirebaseFromConfig(cfg) {
  if (!isValidConfig(cfg) || !window.FirebaseVendor) {
    configured = false;
    setState('disabled', '');
    if (!authInitResolved && resolveAuthInit) {
      authInitResolved = true;
      resolveAuthInit();
    }
    return;
  }
  try {
    var FV = window.FirebaseVendor;
    fbApp = FV.app.getApps().length ? FV.app.getApp() : FV.app.initializeApp(cfg);
    fbAuth = FV.auth.getAuth(fbApp);
    fbFs = FV.firestore.getFirestore(fbApp);
    fbStorage = FV.storage.getStorage(fbApp);

    usingEmulator = shouldUseEmulator();
    if (usingEmulator) {
      FV.auth.connectAuthEmulator(fbAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
      FV.firestore.connectFirestoreEmulator(fbFs, '127.0.0.1', 8080);
      FV.storage.connectStorageEmulator(fbStorage, '127.0.0.1', 9199);
    }
    FV.auth.setPersistence(fbAuth, FV.auth.browserLocalPersistence).catch(function () {});
    configured = true;
    bindNetworkEvents();

    FV.auth.onAuthStateChanged(fbAuth, function (user) {
      if (user) {
        currentUser = { uid: user.uid, email: user.email || '' };
        if (isOnline()) {
          setState('connected', '');
          startListeners();
          /* após restaurar sessão existente, sincroniza mudanças pendentes */
          if (authInitResolved) {
            withRetry(function () { return runFullSync(null, {}); });
          }
        } else {
          pendingSyncOnOnline = true;
          setState('offline', '');
        }
      } else {
        stopListeners();
        currentUser = null;
        lastSyncedFp = {};
        setState('disabled', '');
      }
      if (!authInitResolved && resolveAuthInit) {
        authInitResolved = true;
        resolveAuthInit();
      }
    });
  } catch (e) {
    configured = false;
    setState('disabled', '');
    if (!authInitResolved && resolveAuthInit) {
      authInitResolved = true;
      resolveAuthInit();
    }
  }
}

function startBoot() {
  if (authInitPromise) return authInitPromise;
  authInitPromise = new Promise(function (resolve) {
    resolveAuthInit = resolve;
    loadConfigScript().then(function (cfg) {
      initFirebaseFromConfig(cfg);
    });
    /* nunca trava a abertura do app caso algo demore */
    setTimeout(function () {
      if (!authInitResolved) {
        authInitResolved = true;
        resolve();
      }
    }, 3500);
  });
  return authInitPromise;
}

/* ---------------- autenticação do coletivo ---------------- */
function friendlyAuthError(err) {
  var code = err && err.code ? String(err.code) : '';
  if (code.indexOf('invalid-credential') !== -1 || code.indexOf('wrong-password') !== -1 || code.indexOf('user-not-found') !== -1) {
    return 'E-mail ou senha da conta do coletivo não conferem. Confira e tente de novo.';
  }
  if (code.indexOf('invalid-email') !== -1) {
    return 'Esse e-mail não parece válido. Confira e tente de novo.';
  }
  if (code.indexOf('network-request-failed') !== -1) {
    return 'Sem conexão com a internet para entrar na conta do coletivo.';
  }
  if (code.indexOf('too-many-requests') !== -1) {
    return 'Muitas tentativas seguidas. Espere um pouco e tente de novo.';
  }
  return 'Não consegui entrar na conta do coletivo agora. Tente de novo.';
}

function signIn(email, password) {
  return startBoot().then(function () {
    if (!configured || !fbAuth) {
      return Promise.reject(new Error('Sincronização não configurada neste aparelho.'));
    }
    if (!isOnline()) {
      return Promise.reject(new Error('Sem internet agora. Conecte-se para entrar com a conta do coletivo.'));
    }
    var FV = window.FirebaseVendor;
    return FV.auth.setPersistence(fbAuth, FV.auth.browserLocalPersistence).catch(function () {}).then(function () {
      return FV.auth.signInWithEmailAndPassword(fbAuth, String(email || '').trim(), String(password || ''));
    }).then(function (cred) {
      var u = cred && cred.user ? cred.user : fbAuth.currentUser;
      currentUser = u ? { uid: u.uid, email: u.email || '' } : null;
      startListeners();
      return withRetry(function () { return runFullSync(null, {}); }).then(function () {
        return { ok: true, user: currentUser };
      });
    }, function (err) {
      return Promise.reject(new Error(friendlyAuthError(err)));
    });
  });
}

function signOutCollective() {
  stopListeners();
  if (!configured || !fbAuth) {
    currentUser = null;
    setState('disabled', '');
    return Promise.resolve();
  }
  var FV = window.FirebaseVendor;
  return FV.auth.signOut(fbAuth).catch(function () {}).then(function () {
    currentUser = null;
    lastSyncedFp = {};
    setState('disabled', '');
  });
}

/* ---------------- hooks de integração com app.js e landing.html ---------------- */
function init(opts) {
  if (opts && typeof opts === 'object') {
    if (opts.role) role = opts.role;
    if (typeof opts.onRemoteApplied === 'function') callbacks.onRemoteApplied = opts.onRemoteApplied;
    if (typeof opts.onStatusChange === 'function') callbacks.onStatusChange = opts.onStatusChange;
    if (typeof opts.onToast === 'function') callbacks.onToast = opts.onToast;
  }
  initialized = true;
  return startBoot();
}

function mergeBeforeLoad(dbHandle) {
  if (dbHandle) idbRef = dbHandle;
  return startBoot().then(function () {
    if (!configured || !currentUser) return { ok: false, skipped: true };
    if (!isOnline()) {
      pendingSyncOnOnline = true;
      setState('offline', '');
      return { ok: false, offline: true };
    }
    startListeners();
    return withRetry(function () {
      return runFullSync(null, { silentRemote: true });
    });
  }).catch(function () {
    return { ok: false };
  });
}

function onLocalChange(reason) {
  if (!configured || !currentUser) return;
  if (!isOnline()) {
    pendingPush = true;
    setState('offline', '');
    return;
  }
  pendingPush = true;
  var stores = (role === 'landing' || reason === 'orders' || reason === 'order')
    ? (role === 'landing' ? ['orders'] : ALL_SYNC_STORES)
    : ALL_SYNC_STORES;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(function () {
    pushTimer = null;
    withRetry(function () { return runPushOnly(stores); });
  }, 120);
}

function syncNow() {
  return startBoot().then(function () {
    if (!configured || !currentUser) return { ok: false, skipped: true };
    startListeners();
    return withRetry(function () { return runFullSync(null, {}); });
  });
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

/* inicia detecção da configuração imediatamente ao carregar o script */
startBoot();

window.CloudSync = {
  init: init,
  ready: startBoot,
  isConfigured: function () { return configured; },
  isActive: function () { return !!(configured && currentUser); },
  isUsingEmulator: function () { return usingEmulator; },
  getUser: function () { return currentUser ? { uid: currentUser.uid, email: currentUser.email } : null; },
  getStatus: getStatusSnapshot,
  signIn: signIn,
  signOut: signOutCollective,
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
