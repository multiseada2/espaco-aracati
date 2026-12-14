/* Espaço Aracati — v4.4
   SPA offline, sem backend. Banco principal em IndexedDB (espacoAracatiDB);
   localStorage só como fallback/migração. Login local com senha protegida
   por PBKDF2 (migração transparente do SHA-256 simples da v1).
   Fotos nas peças (v3): foto enviada é comprimida no navegador; peças de
   demonstração usam fotos em assets/img/.
   Sincronização entre aparelhos (v4.0+): pelo próprio repositório GitHub,
   só produtos e estoque; pedidos nunca saem do aparelho (ver github-sync.js).
   Nenhum dado sai do aparelho. Sem dependências externas em runtime. */
'use strict';

var DB_KEY = 'ea_db_v1';
var SESSION_KEY = 'ea_session_v1';
var CONSENT_KEY = 'ea_consent_v1';
var LOCK_KEY = 'ea_lock_v1';
var THEME_KEY = 'ea_theme_v1';
var SOUND_MUTE_KEY = 'ea_sound_muted_v1';
var MAX_ATTEMPTS = 5;
var LOCK_MINUTES = 5;
var SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000; /* sessão expira em 12 horas */

var CATEGORIES = ['Palha', 'Renda', 'Cerâmica', 'Couro', 'Madeira', 'Tecido', 'Fibras', 'Outros'];
var NATUREZAS = ['Artesanato Tradicional Manual', 'Semi-industrial', 'Alimentício', 'Outros'];
var LOCATIONS = ['Vitrine Principal', 'Vitrine', 'Salão 1', 'Salão 2', 'Estoque / Reserva'];
var ABC_CLASSES = ['A', 'B', 'C'];
var LABEL_STATUS = ['Pendente', 'Impressa', 'Colada'];
var PAYMENTS = ['Dinheiro', 'Pix', 'Cartão', 'Outro'];
var SKU_PREFIX = { 'Palha': 'PAL', 'Renda': 'REN', 'Cerâmica': 'CER', 'Couro': 'COU', 'Madeira': 'MAD', 'Tecido': 'TEC', 'Fibras': 'FIB', 'Outros': 'OUT' };

/* ---------------- utilidades ---------------- */
function $(sel, root) { return (root || document).querySelector(sel); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
/* Ícones SVG inline — um só estilo de traço (stroke 1.8, cantos redondos).
   Nada de emoji: o mesmo desenho em todo o app, herdando a cor do texto. */
var ICONS = {
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  bag: '<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M4 12h16"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  box: '<path d="M3 8l9-4 9 4v8l-9 4-9-4V8Z"/><path d="M3 8l9 4 9-4M12 12v8"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.5"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 3v5h-5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
  checklist: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3Z"/><path d="M9 12l2 2 4-4"/>',
  moon: '<path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  download: '<path d="M12 3v12M6 11l6 6 6-6M4 21h16"/>',
  print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 13h10v8H7z"/>',
  alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17.5v.5"/>',
  chevLeft: '<path d="M15 6l-6 6 6 6"/>',
  chevRight: '<path d="M9 6l6 6-6 6"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5a3.5 3.5 0 0 1 0 6.5M17.5 14.5a6.5 6.5 0 0 1 4 5.5"/>',
  clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><rect x="9" y="2.5" width="6" height="4" rx="1"/><path d="M9 11h6M9 15h4"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  volumeOff: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M22 9l-6 6M16 9l6 6"/>'
};
function icon(name) {
  if (!ICONS[name]) return '';
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
}
/* ---------------- fotos das peças (v3.1.1) ----------------
   A foto fica no campo `photo` da peça: ou uma foto enviada (data URL
   JPEG/PNG/WebP em base64, comprimida no navegador) ou uma foto de
   demonstração que já vem com o app (`assets/img/...`). Qualquer outro
   valor (como SVG ou javascript:) é ignorado e vira o marcador "sem foto".
   O endereço da foto nunca vai para o HTML sem passar por `esc()`. */
var PHOTO_PLACEHOLDER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h16l-1.5 10a2 2 0 0 1-2 1.8h-9A2 2 0 0 1 5.5 19L4 9Z"/><path d="M8.5 9V7a4 4 0 0 1 7 0v2"/><path d="M4 13.5h16M8.5 9l1 11M15.5 9l-1 11"/></svg>';
var PHOTO_DATA_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
var PHOTO_ASSET_RE = /^assets\/img\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
var PHOTO_URL_RE = /^https:\/\/multiseada2\.github\.io\/espaco-aracati\/assets\/img\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i;
function photoSrc(piece) {
  var v = piece && typeof piece.photo === 'string' ? piece.photo.trim() : '';
  if (PHOTO_DATA_RE.test(v)) return v;
  if (PHOTO_ASSET_RE.test(v)) return v;
  var u = piece && typeof piece.photoUrl === 'string' ? piece.photoUrl.trim() : '';
  if (PHOTO_URL_RE.test(u)) return u;
  return '';
}
function photoPlaceholderHTML(cls) {
  return '<span class="' + esc(cls || '') + ' piece-photo-empty" role="img" aria-label="Sem foto">' + PHOTO_PLACEHOLDER_SVG + '</span>';
}
function photoHTML(piece, cls) {
  var src = photoSrc(piece);
  var c = 'piece-photo' + (cls ? ' ' + cls : '');
  if (!src) return photoPlaceholderHTML(c);
  var img = '<img class="' + esc(c) + '" src="' + esc(src) + '" alt="Foto de ' + esc(piece && piece.name ? piece.name : 'peça') + '" loading="lazy" decoding="async">';
  return cls === 'photo-thumb' ? '<span class="photo-frame">' + img + '</span>' : img;
}
/* Se uma foto não carregar, troca pela marca "sem foto" sem quebrar a tela. */
document.addEventListener('error', function (e) {
  var t = e.target;
  if (t && t.tagName === 'IMG' && t.classList && t.classList.contains('piece-photo')) {
    var span = document.createElement('span');
    span.className = t.className + ' piece-photo-empty';
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', 'Sem foto');
    span.innerHTML = PHOTO_PLACEHOLDER_SVG;
    t.replaceWith(span);
  }
}, true);
/* Reduz a foto para no máximo 800 px no lado maior e salva como JPEG
   (qualidade 0,8), para a foto não pesar no banco de dados. Se o arquivo
   não for uma imagem legível, chama onError em vez de salvar dado quebrado. */
function compressPhotoDataURL(dataUrl, done, onError) {
  try {
    var img = new Image();
    img.onload = function () {
      try {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) { if (onError) onError(); return; }
        var scale = Math.min(1, 800 / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw; canvas.height = ch;
        var ctx = canvas.getContext('2d');
        if (!ctx) { done(dataUrl, { width: w, height: h }); return; }
        ctx.drawImage(img, 0, 0, cw, ch);
        var out = canvas.toDataURL('image/jpeg', 0.8);
        done(PHOTO_DATA_RE.test(out) ? out : dataUrl, { width: cw, height: ch });
      } catch (e) { if (onError) onError(); else done(dataUrl, null); }
    };
    img.onerror = function () { if (onError) onError(); };
    img.src = dataUrl;
  } catch (e) { if (onError) onError(); }
}
function approxDataUrlKB(dataUrl) {
  if (!dataUrl || dataUrl.indexOf('base64,') === -1) return 0;
  var b64 = dataUrl.split('base64,')[1] || '';
  return Math.max(1, Math.round((b64.length * 3 / 4) / 1024));
}
function brl(n) {
  return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
function todayISO() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fmtDate(iso) {
  if (!iso) return '—';
  var p = iso.split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
}
/* Data + hora de um ISO completo (ex.: 06/12/2026 15:04). */
function fmtDateTime(iso) {
  if (!iso) return '—';
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' +
      d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return iso; }
}
/* Número curto do pedido para o recibo (últimos 6 caracteres do id). */
function orderNum(o) { return String(o.id || '').slice(-6).toUpperCase() || '—'; }
function uid(prefix) {
  var suffix = '';
  try {
    var rnd = new Uint8Array(3);
    crypto.getRandomValues(rnd);
    suffix = hexFromBuffer(rnd);
  } catch (e) { suffix = Math.random().toString(36).slice(2, 8); }
  return prefix + '-' + Date.now().toString(36) + suffix;
}
function clampNum(v, min, max, def) {
  var n = Number(v);
  if (!isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}
/* Data local no formato AAAA-MM-DD a partir de um Date. */
function isoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function toast(msg, durationMs) {
  var root = $('#toast-root');
  if (!root) return;
  var el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = msg;
  root.appendChild(el);
  /* v5.2 (receita 22): entra subindo com fade+blur (.is-open no frame
     seguinte) e sai mais rápido do que entrou; a remoção espera o
     --toast-close lido do CSS. */
  requestAnimationFrame(function () { el.classList.add('is-open'); });
  setTimeout(function () {
    el.classList.remove('is-open');
    el.classList.add('leaving');
    var closeMs = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toast-close')) || 250;
    setTimeout(function () { el.remove(); }, closeMs + 20);
  }, durationMs || 4000);
}
function download(filename, text, mime) {
  var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function csvEscape(v) {
  var s = String(v == null ? '' : v);
  /* Injeção de fórmula em planilha: célula que começa com = + - @ (mesmo com
     espaço antes) ou com tab/quebra de linha pode virar fórmula no Excel/Sheets. */
  if (/^[\s]*[=+\-@]|^[\t\r]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function timingSafeEqual(a, b) {
  var s1 = String(a || ''), s2 = String(b || '');
  if (s1.length !== s2.length) return false;
  var diff = 0;
  for (var i = 0; i < s1.length; i++) diff |= s1.charCodeAt(i) ^ s2.charCodeAt(i);
  return diff === 0;
}
function passFieldHTML(id, labelText, attrs) {
  return '<label for="' + id + '">' + labelText + '</label><div class="pass-wrap">' +
    '<input id="' + id + '" type="password" ' + (attrs || '') + '>' +
    '<button type="button" class="btn btn-ghost pass-toggle" data-toggle-pass="' + id + '" aria-label="Mostrar senha" aria-pressed="false">Mostrar</button></div>';
}
function clearFieldErrors(form) {
  if (!form) return;
  form.querySelectorAll('[aria-invalid]').forEach(function (el) {
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  });
}
function markFieldError(input, errEl, msg) {
  if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    if (errEl && errEl.id) input.setAttribute('aria-describedby', errEl.id);
    input.focus();
  }
}
/* Rateia o desconto da venda proporcionalmente entre os itens para que
   os repasses das artesãs somem sempre 100% do valor efetivamente pago. */
function saleArtisanTotals(sale) {
  var out = {};
  var items = (sale && sale.items) || [];
  var sub = items.reduce(function (t, i) { return t + i.price * i.qty; }, 0);
  var factor = (sub > 0 && sale.total >= 0) ? (sale.total / sub) : 1;
  items.forEach(function (i) {
    if (!out[i.artisanId]) out[i.artisanId] = { pieces: 0, total: 0 };
    out[i.artisanId].pieces += i.qty;
    out[i.artisanId].total += i.price * i.qty * factor;
  });
  return out;
}

/* ---------------- hash de senha (WebCrypto) ----------------
   Padrão atual: PBKDF2 com SHA-256, 100.000 rodadas e salt único de 16
   bytes — lento de propósito, para dificultar tentativa de adivinhar a
   senha. A v1 usava SHA-256 simples com salt; senhas antigas ainda são
   aceitas uma vez e migradas para o novo formato no login. */
var PBKDF2_ITERATIONS = 100000;
function hexFromBuffer(buf) {
  return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}
function sha256Hex(str) {
  var data = new TextEncoder().encode(str);
  return crypto.subtle.digest('SHA-256', data).then(function (buf) { return hexFromBuffer(buf); });
}
function hashPassword(pass, saltHex) {
  var salt = new Uint8Array(saltHex.match(/../g).map(function (h) { return parseInt(h, 16); }));
  return crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']).then(function (key) {
    return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, key, 256);
  }).then(function (bits) { return hexFromBuffer(bits); });
}
function makeSalt() {
  var arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return hexFromBuffer(arr);
}
/* Confere a senha; se o usuário ainda tem o hash antigo (v1), confere com
   ele e já grava o hash novo, sem pedir nada a mais. Retorna Promise<bool>. */
function verifyPassword(user, pass) {
  if (!user || !user.hash) return Promise.resolve(false);
  if (user.hashAlgo === 'pbkdf2') {
    return hashPassword(pass, user.salt).then(function (h) { return timingSafeEqual(h, user.hash); });
  }
  return sha256Hex(user.salt + ':' + pass).then(function (h) {
    if (!timingSafeEqual(h, user.hash)) return false;
    var salt = makeSalt();
    return hashPassword(pass, salt).then(function (h2) {
      user.salt = salt; user.hash = h2; user.hashAlgo = 'pbkdf2';
      saveDB();
      return true;
    });
  });
}

/* ---------------- troca de senha (fluxo único) ----------------
   As quatro telas que trocam senha (troca obrigatória, Configurações,
   criar usuário e reset pelo admin) usavam o mesmo código copiado:
   validar, gerar salt, hash PBKDF2 e gravar. Centralizado aqui, para
   uma mudança na regra valer nos quatro lugares. */
function passwordChangeError(cur, nw, cf) {
  if (nw.length < 8) return { field: 'new', msg: 'A senha precisa ter 8 letras ou números, no mínimo.' };
  if (nw !== cf) return { field: 'confirm', msg: 'As duas senhas novas não são iguais. Digite de novo.' };
  if (cur != null && nw === cur) return { field: 'new', msg: 'A nova senha precisa ser diferente da atual.' };
  return null;
}
function applyNewPassword(user, newPass, mustChange) {
  var salt = makeSalt();
  return hashPassword(newPass, salt).then(function (h) {
    user.salt = salt; user.hash = h; user.hashAlgo = 'pbkdf2'; user.mustChange = !!mustChange;
    saveDB();
  });
}

/* ---------------- dados (seed de demonstração) ---------------- */
function seedDB() {
  var artisans = [
    { id: 'art-maria', name: 'Maria do Carmo', craft: 'Palha', phone: '', since: '2021', updatedAt: 0 },
    { id: 'art-francisca', name: 'Francisca Ribeiro', craft: 'Renda', phone: '', since: '2019', updatedAt: 0 },
    { id: 'art-jose', name: 'José Alves', craft: 'Cerâmica', phone: '', since: '2020', updatedAt: 0 },
    { id: 'art-ana', name: 'Ana Beatriz', craft: 'Couro', phone: '', since: '2022', updatedAt: 0 },
    { id: 'art-raimunda', name: 'Raimunda Sousa', craft: 'Madeira', phone: '', since: '2018', updatedAt: 0 },
    { id: 'art-lucia', name: 'Lúcia Ferreira', craft: 'Tecido', phone: '', since: '2023', updatedAt: 0 }
  ];
  function piece(sku, name, artisan, category, technique, nature, price, qty, min, loc, abc, label, desc) {
    return { id: 'pc-' + sku.toLowerCase(), sku: sku, name: name, artisanId: artisan, category: category, technique: technique, nature: nature, price: price, qty: qty, minQty: min, location: loc, abc: abc, labelStatus: label, description: desc || '', photo: '', createdAt: '2026-11-20', sold: 0, updatedAt: 0 };
  }
  var pieces = [
    piece('EA-PAL-100', 'Cesto de palha trançada', 'art-maria', 'Palha', 'Trançado de palha', 'Artesanato Tradicional Manual', 120, 18, 5, 'Vitrine Principal', 'A', 'Colada', 'Cesto médio de palha de carnaúba, trançado à mão.'),
    piece('EA-PAL-101', 'Bolsa de palha', 'art-maria', 'Palha', 'Trançado de palha', 'Artesanato Tradicional Manual', 180, 14, 4, 'Vitrine', 'A', 'Impressa', 'Bolsa com alça de couro e forro de tecido.'),
    piece('EA-REN-200', 'Toalha de renda', 'art-francisca', 'Renda', 'Renda de bilro', 'Artesanato Tradicional Manual', 320, 10, 3, 'Vitrine Principal', 'A', 'Colada', 'Toalha de mesa em renda de bilro.'),
    piece('EA-REN-201', 'Vestido de renda', 'art-francisca', 'Renda', 'Renda de bilro', 'Artesanato Tradicional Manual', 480, 6, 2, 'Vitrine', 'B', 'Impressa', 'Vestido infantil em renda.'),
    piece('EA-CER-300', 'Vaso de cerâmica', 'art-jose', 'Cerâmica', 'Modelagem em torno', 'Artesanato Tradicional Manual', 140, 22, 6, 'Salão 1', 'A', 'Colada', 'Vaso decorativo esmaltado.'),
    piece('EA-CER-301', 'Panela de barro', 'art-jose', 'Cerâmica', 'Modelagem manual', 'Artesanato Tradicional Manual', 90, 30, 8, 'Salão 1', 'A', 'Impressa', 'Panela de barro para fogão a lenha.'),
    piece('EA-COU-400', 'Carteira de couro', 'art-ana', 'Couro', 'Costura de couro', 'Artesanato Tradicional Manual', 210, 16, 4, 'Vitrine', 'B', 'Colada', 'Carteira em couro curtido.'),
    piece('EA-COU-401', 'Bolsa de couro', 'art-ana', 'Couro', 'Costura de couro', 'Artesanato Tradicional Manual', 420, 9, 2, 'Vitrine Principal', 'A', 'Impressa', 'Bolsa transversal de couro.'),
    piece('EA-MAD-500', 'Escultura em madeira', 'art-raimunda', 'Madeira', 'Entalhe', 'Artesanato Tradicional Manual', 650, 5, 1, 'Salão 2', 'C', 'Impressa', 'Escultura de jangada em madeira.'),
    piece('EA-TEC-600', 'Rede de tecido', 'art-lucia', 'Tecido', 'Tear manual', 'Artesanato Tradicional Manual', 380, 8, 2, 'Salão 2', 'B', 'Pendente', 'Rede de descanso em algodão.'),
    piece('EA-FIB-700', 'Chapéu de fibra', 'art-maria', 'Fibras', 'Trançado de fibra', 'Artesanato Tradicional Manual', 68, 25, 6, 'Salão 1', 'B', 'Colada', 'Chapéu de fibra de carnaúba.'),
    piece('EA-OUT-800', 'Boneca artesanal', 'art-francisca', 'Outros', 'Costura e pintura', 'Artesanato Tradicional Manual', 90, 9, 3, 'Salão 1', 'C', 'Impressa', 'Boneca de pano com traje regional.')
  ];
  /* Fotos de demonstração (v3): uma foto para cada peça, em assets/img/.
     Se algum arquivo ainda não existir, a peça mostra o marcador "sem
     foto" — nada quebra. */
  var demoPhotos = {
    'EA-PAL-100': 'assets/img/ea-pal-100.jpg', 'EA-PAL-101': 'assets/img/ea-pal-101.jpg',
    'EA-REN-200': 'assets/img/ea-ren-200.jpg', 'EA-REN-201': 'assets/img/ea-ren-201.jpg',
    'EA-CER-300': 'assets/img/ea-cer-300.jpg', 'EA-CER-301': 'assets/img/ea-cer-301.jpg',
    'EA-COU-400': 'assets/img/ea-cou-400.jpg', 'EA-COU-401': 'assets/img/ea-cou-401.jpg',
    'EA-MAD-500': 'assets/img/ea-mad-500.jpg', 'EA-TEC-600': 'assets/img/ea-tec-600.jpg',
    'EA-FIB-700': 'assets/img/ea-fib-700.jpg', 'EA-OUT-800': 'assets/img/ea-out-800.jpg'
  };
  pieces.forEach(function (p) { if (demoPhotos[p.sku]) p.photo = demoPhotos[p.sku]; });
  var sales = [
    { id: 'sl-demo-1', date: '2026-12-02', time: '10:24', operator: 'admin', payment: 'Dinheiro', discount: 0, items: [{ sku: 'EA-TEC-600', name: 'Rede de tecido', artisanId: 'art-lucia', price: 380, qty: 1 }], total: 380, updatedAt: 0 },
    { id: 'sl-demo-2', date: '2026-12-04', time: '15:40', operator: 'admin', payment: 'Pix', discount: 0, items: [{ sku: 'EA-COU-401', name: 'Bolsa de couro', artisanId: 'art-ana', price: 420, qty: 1 }], total: 420, updatedAt: 0 },
    { id: 'sl-demo-3', date: '2026-12-06', time: '09:12', operator: 'admin', payment: 'Cartão', discount: 0, items: [{ sku: 'EA-REN-200', name: 'Toalha de renda', artisanId: 'art-francisca', price: 320, qty: 1 }, { sku: 'EA-PAL-100', name: 'Cesto de palha trançada', artisanId: 'art-maria', price: 120, qty: 1 }], total: 440, updatedAt: 0 }
  ];
  var pops = [
    { id: 'pop-receber', title: 'Receber e conferir', desc: 'Receber as peças das artesãs, conferir quantidade, qualidade e preço.', steps: ['Conferir peças recebidas', 'Verificar defeitos e acabamento', 'Registrar entrada no estoque'] },
    { id: 'pop-precificar', title: 'Precificar e etiquetar', desc: 'Definir o preço com a artesã, fazer a etiqueta com o código e colar na peça.', steps: ['Confirmar preço com a artesã', 'Fazer a etiqueta com o código', 'Colar etiqueta na peça'] },
    { id: 'pop-organizar', title: 'Organizar a vitrine', desc: 'Distribuir as peças por setor respeitando o rodízio imparcial.', steps: ['Revisar rodízio da semana', 'Ajustar peças por setor', 'Fotografar vitrine para registro'] },
    { id: 'pop-fechar', title: 'Fechar o caixa', desc: 'Conferir vendas do dia, separar repasses e fechar o caixa sem erro.', steps: ['Conferir vendas do dia', 'Separar repasses por artesã', 'Fechar o caixa e registrar'] }
  ];
  return {
    version: 1,
    artisans: artisans,
    pieces: pieces,
    sales: sales,
    orders: [],
    cycles: [],
    pops: pops,
    popDone: {},
    users: [
      { username: 'admin', role: 'admin', salt: '', hash: '', mustChange: true, active: true },
      { username: 'operador', role: 'operador', salt: '', hash: '', mustChange: true, active: true }
    ],
    settings: { spaceName: 'Espaço Aracati', city: 'Aracati/CE', address: 'Terminal Rodoviário / Aracati · Ceará', theme: 'auto', soundMuted: false, lastBackupAt: '' },
    createdAt: todayISO()
  };
}

/* Contas iniciais (admin/operador). O hash da senha é gerado pelo
   initAuth() na primeira abertura, nunca fica salvo em claro. */
function seedUsers() {
  return [
    { username: 'admin', role: 'admin', salt: '', hash: '', mustChange: true, active: true },
    { username: 'operador', role: 'operador', salt: '', hash: '', mustChange: true, active: true }
  ];
}

/* ---------------- IndexedDB (banco principal: espacoAracatiDB) ----------------
   Object stores: pieces, artisans, sales, saleItems, users, cycles,
   popsChecklists, settings, orders. O localStorage fica só como fallback/migração
   dos dados da v1 inicial (chave ea_db_v1). */
var IDB_NAME = 'espacoAracatiDB';
var IDB_VERSION = 2;
var MIGRATED_KEY = 'ea_migrated_v1';
var idbDb = null;
var idbAvailable = false;

function idbOpen() {
  return new Promise(function (resolve, reject) {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB indisponível')); return; }
    var req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = function () {
      var d = req.result;
      var os;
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
      /* v2: pedidos feitos na landing (vitrine pública). O store só é criado
         se ainda não existir — nada do que já estava guardado é apagado. */
      if (!d.objectStoreNames.contains('orders')) {
        os = d.createObjectStore('orders', { keyPath: 'id' });
        os.createIndex('status', 'status', { unique: false });
        os.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error || new Error('Falha ao abrir IndexedDB')); };
  });
}
function idbGetAll(store) {
  return new Promise(function (resolve, reject) {
    var tx = idbDb.transaction(store, 'readonly');
    var req = tx.objectStore(store).getAll();
    req.onsuccess = function () { resolve(req.result || []); };
    req.onerror = function () { reject(req.error || new Error('getAll falhou: ' + store)); };
  });
}
function idbClear(store) {
  return new Promise(function (resolve, reject) {
    var tx = idbDb.transaction(store, 'readwrite');
    tx.objectStore(store).clear();
    tx.oncomplete = function () { resolve(); };
    tx.onerror = function () { reject(tx.error || new Error('clear falhou: ' + store)); };
  });
}
function idbClearAll() {
  var stores = ['pieces', 'artisans', 'sales', 'saleItems', 'users', 'cycles', 'popsChecklists', 'settings', 'orders'];
  return Promise.all(stores.map(idbClear));
}
/* Substitui o conteúdo de um store numa ÚNICA transação (limpa e grava
   juntas): se a página recarregar no meio — ex.: o service worker assume
   o controle e recarrega na primeira abertura — a transação é abortada e
   o conteúdo antigo continua intacto, nunca fica um store vazio pela
   metade. Antes eram duas transações (clear e depois put) e um reload
   entre elas apagava o store (as 3 vendas de demonstração sumiam). */
function idbReplace(store, records) {
  return new Promise(function (resolve, reject) {
    var tx = idbDb.transaction(store, 'readwrite');
    var os = tx.objectStore(store);
    os.clear();
    records.forEach(function (r) { os.put(r); });
    tx.oncomplete = function () { resolve(); };
    tx.onerror = function () { reject(tx.error || new Error('replace falhou: ' + store)); };
    tx.onabort = function () { reject(tx.error || new Error('replace abortado: ' + store)); };
  });
}
/* União atômica: lê o que já está no store, junta com a cópia em memória
   (a memória vence nos ids que ela conhece; o que só existe no banco —
   ex.: pedido novo feito na landing — é preservado) e regrava tudo na
   MESMA transação. Transações readwrite no mesmo store são serializadas
   pelo IndexedDB, então não corre contra o saveOrder() da landing.
   Resolve com a lista final (união). */
function idbMergeReplace(store, memRecords, keyField) {
  return new Promise(function (resolve, reject) {
    var tx = idbDb.transaction(store, 'readwrite');
    var os = tx.objectStore(store);
    var merged = [];
    var req = os.getAll();
    req.onsuccess = function () {
      var map = {}, order = [];
      (req.result || []).forEach(function (r) {
        var k = r[keyField];
        if (!(k in map)) order.push(k);
        map[k] = r;
      });
      (memRecords || []).forEach(function (r) {
        var k = r[keyField];
        if (!(k in map)) order.push(k);
        map[k] = r;
      });
      merged = order.map(function (k) { return map[k]; });
      os.clear();
      merged.forEach(function (r) { os.put(r); });
    };
    req.onerror = function () { reject(req.error || new Error('getAll falhou: ' + store)); };
    tx.oncomplete = function () { resolve(merged); };
    tx.onerror = function () { reject(tx.error || new Error('merge falhou: ' + store)); };
    tx.onabort = function () { reject(tx.error || new Error('merge abortado: ' + store)); };
  });
}
/* União de vendas + itens (vendas nunca são excluídas na interface).
   Vendas que só existem no banco (feitas em outra aba) são preservadas,
   junto com seus itens. Resolve com as vendas extras já no formato da
   memória (items embutidos), para o chamador incorporar a db.sales. */
function idbMergeSales(saleRows, itemRows) {
  return new Promise(function (resolve, reject) {
    var tx = idbDb.transaction(['sales', 'saleItems'], 'readwrite');
    var sOs = tx.objectStore('sales'), iOs = tx.objectStore('saleItems');
    var extras = [];
    var dbSales = null, dbItems = null;
    function step() {
      if (!dbSales || !dbItems) return;
      var memIds = {};
      saleRows.forEach(function (s) { memIds[s.id] = true; });
      var extraRows = dbSales.filter(function (s) { return !memIds[s.id]; });
      var extraIds = {};
      extraRows.forEach(function (s) { extraIds[s.id] = true; });
      var extraItemRows = dbItems.filter(function (it) { return extraIds[it.saleId]; });
      extraItemRows.sort(function (a, b) {
        return (parseInt(String(a.id).split(':').pop(), 10) || 0) - (parseInt(String(b.id).split(':').pop(), 10) || 0);
      });
      extras = extraRows.map(function (s) {
        return {
          id: s.id, date: s.date, time: s.time, operator: s.operator, payment: s.payment, discount: s.discount || 0, total: s.total,
          updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0,
          items: extraItemRows.filter(function (it) { return it.saleId === s.id; }).map(function (it) {
            return { sku: it.sku, name: it.name, artisanId: it.artisanId, price: it.price, qty: it.qty };
          })
        };
      });
      sOs.clear(); iOs.clear();
      saleRows.concat(extraRows).forEach(function (r) { sOs.put(r); });
      itemRows.concat(extraItemRows).forEach(function (r) { iOs.put(r); });
    }
    var r1 = sOs.getAll(), r2 = iOs.getAll();
    r1.onsuccess = function () { dbSales = r1.result || []; step(); };
    r2.onsuccess = function () { dbItems = r2.result || []; step(); };
    r1.onerror = r2.onerror = function () { reject(new Error('getAll falhou: sales/saleItems')); };
    tx.oncomplete = function () { resolve(extras); };
    tx.onerror = function () { reject(tx.error || new Error('merge de vendas falhou')); };
    tx.onabort = function () { reject(tx.error || new Error('merge de vendas abortado')); };
  });
}
/* Grava ou atualiza UM registro só (sem apagar os outros do store).
   Usado para pedidos: a landing pode gravar um pedido enquanto o admin
   está aberto, e um saveDB() completo não pode apagar esse pedido novo. */
function idbPutOne(store, record) {
  return new Promise(function (resolve, reject) {
    if (!idbAvailable || !idbDb) { reject(new Error('IndexedDB indisponível')); return; }
    var tx = idbDb.transaction(store, 'readwrite');
    tx.objectStore(store).put(record);
    tx.oncomplete = function () { resolve(); };
    tx.onerror = function () { reject(tx.error || new Error('put falhou: ' + store)); };
  });
}

var db = null;
var saveQueue = Promise.resolve();

/* Lê o formato antigo do localStorage (v1 inicial), só para migração. */
function readLegacyLocal() {
  try {
    var raw = localStorage.getItem(DB_KEY);
    if (!raw) return null;
    var data = JSON.parse(raw);
    if (!data || !Array.isArray(data.pieces) || !Array.isArray(data.artisans)) return null;
    return data;
  } catch (e) { return null; }
}
function writeLegacyLocal() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); return true; } catch (e) {
    console.error('[Espaço Aracati] Fallback localStorage falhou:', e);
    return false;
  }
}

/* Remonta o estado em memória a partir dos stores (vendas + itens reunidos). */
function assembleFromIDB(pieces, artisans, sales, items, users, cycles, pops, settings, orders) {
  var bySale = {};
  items.forEach(function (it) {
    (bySale[it.saleId] = bySale[it.saleId] || []).push({ sku: it.sku, name: it.name, artisanId: it.artisanId, price: it.price, qty: it.qty });
  });
  var popDone = {};
  pops.forEach(function (r) { popDone[r.date] = r.done || {}; });
  var st = null;
  settings.forEach(function (s) { if (s.key === 'main') st = s.value; });
  var seed = seedDB();
  return {
    version: 1,
    artisans: artisans.length ? artisans : seed.artisans,
    pieces: pieces,
    sales: sales.map(function (s) {
      return { id: s.id, date: s.date, time: s.time, operator: s.operator, payment: s.payment, discount: s.discount || 0, items: bySale[s.id] || [], total: s.total, updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0 };
    }),
    orders: orders || [],
    cycles: cycles,
    pops: seed.pops,
    popDone: popDone,
    users: users.length ? users : seed.users,
    settings: st || seed.settings,
    createdAt: todayISO()
  };
}

/* Rastreia o último estado conhecido de cada registro sincronizável para
   gravar updatedAt = Date.now() apenas no que foi criado ou alterado e
   registrar tombstone ao excluir peça, artesã ou rodízio. */
var lastKnownSyncState = { pieces: {}, artisans: {}, cycles: {}, sales: {}, orders: {} };
function recordSyncFingerprint(rec) {
  if (!rec || typeof rec !== 'object') return '';
  var copy = {};
  Object.keys(rec).sort().forEach(function (k) {
    if (k === 'updatedAt' || k === 'photoUrl' || k === 'photoHash') return;
    copy[k] = rec[k];
  });
  return JSON.stringify(copy);
}
function captureSyncSnapshot(data) {
  if (!data) return;
  ['pieces', 'artisans', 'cycles', 'sales', 'orders'].forEach(function (store) {
    var map = {};
    (data[store] || []).forEach(function (r) {
      if (r && r.id) map[r.id] = recordSyncFingerprint(r);
    });
    lastKnownSyncState[store] = map;
  });
}
function stampSyncChanges(data, opts) {
  if (!data) return;
  var isSeed = !!(opts && opts.isSeed);
  var now = Date.now();
  ['pieces', 'artisans', 'cycles', 'sales', 'orders'].forEach(function (store) {
    var prevMap = lastKnownSyncState[store] || {};
    var nextMap = {};
    var isLWW = store === 'pieces' || store === 'artisans' || store === 'cycles';
    (data[store] || []).forEach(function (r) {
      if (!r || !r.id) return;
      var fp = recordSyncFingerprint(r);
      nextMap[r.id] = fp;
      if (isSeed) {
        if (typeof r.updatedAt !== 'number') r.updatedAt = 0;
      } else if (!(r.id in prevMap) || prevMap[r.id] !== fp) {
        r.updatedAt = now;
        if (isLWW && window.CloudSync) window.CloudSync.clearTombstone(store, r.id);
      } else if (typeof r.updatedAt !== 'number') {
        r.updatedAt = 0;
      }
    });
    if (!isSeed && isLWW && window.CloudSync) {
      Object.keys(prevMap).forEach(function (oldId) {
        if (!(oldId in nextMap)) {
          window.CloudSync.recordDeletion(store, oldId, now);
        }
      });
    }
    lastKnownSyncState[store] = nextMap;
  });
}

/* Carrega do IndexedDB; migra do localStorage se o IDB estiver vazio;
   semeia dados de demonstração se não houver nada. Retorna uma Promise. */
function loadDB() {
  return idbOpen().then(function (handle) {
    idbDb = handle;
    idbAvailable = true;
    var cloudMerge = (window.CloudSync && typeof window.CloudSync.mergeBeforeLoad === 'function')
      ? window.CloudSync.mergeBeforeLoad(handle).catch(function () {})
      : Promise.resolve();
    return cloudMerge.then(function () {
      return Promise.all([
        idbGetAll('pieces'), idbGetAll('artisans'), idbGetAll('sales'),
        idbGetAll('saleItems'), idbGetAll('users'), idbGetAll('cycles'),
        idbGetAll('popsChecklists'), idbGetAll('settings'), idbGetAll('orders')
      ]);
    });
  }).then(function (res) {
    var pieces = res[0], artisans = res[1], sales = res[2], items = res[3];
    var users = res[4], cycles = res[5], pops = res[6], settings = res[7], orders = res[8];
    if (pieces.length || artisans.length || sales.length || users.length) {
      db = assembleFromIDB(pieces, artisans, sales, items, users, cycles, pops, settings, orders);
      if (!db.users.length) {
        /* Aparelho novo que puxou o catálogo compartilhado antes de
           semear: sem usuários ninguém consegue entrar. Recria só as
           contas iniciais (o hash é gerado pelo initAuth logo depois). */
        db.users = seedUsers();
        return saveDB().then(function () { captureSyncSnapshot(db); });
      }
      captureSyncSnapshot(db);
      return;
    }
    var legacy = readLegacyLocal();
    if (legacy) {
      db = legacy;
      /* pedidos feitos na landing antes da primeira abertura do admin
         não podem se perder na migração/semeadura: o saveDB() abaixo
         substitui o store `orders` inteiro pelo db.orders. */
      db.orders = orders || [];
      try { localStorage.removeItem(DB_KEY); } catch (e) {}
      try { localStorage.setItem(MIGRATED_KEY, todayISO()); } catch (e) {}
      return saveDB();
    }
    db = seedDB();
    /* mesmo motivo: semear os dados de demonstração não pode apagar um
       pedido que a landing já gravou neste aparelho. */
    db.orders = orders || [];
    return saveDB({ isSeed: true });
  }).catch(function () {
    /* IndexedDB indisponível: fallback para localStorage. */
    idbAvailable = false;
    idbDb = null;
    var legacy = readLegacyLocal();
    db = legacy || seedDB();
    captureSyncSnapshot(db);
    writeLegacyLocal();
  });
}

/* Persiste o estado inteiro no IndexedDB (vendas normalizadas: sales +
   saleItems). Chamadas enfileiradas para não perder escrita concorrente.
   Retorna uma Promise que resolve quando a escrita termina. */
function writeAllToIDB(opts) {
  var replaceAll = !!(opts && opts.replaceAll);
  stampSyncChanges(db, opts);
  if (!idbAvailable || !idbDb) { return Promise.resolve(writeLegacyLocal()); }
  var saleRows = db.sales.map(function (s) {
    return { id: s.id, date: s.date, time: s.time, operator: s.operator, payment: s.payment, discount: s.discount || 0, total: s.total, updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0 };
  });
  var itemRows = [];
  db.sales.forEach(function (s) {
    var sUpd = typeof s.updatedAt === 'number' ? s.updatedAt : 0;
    (s.items || []).forEach(function (it, idx) {
      itemRows.push({ id: s.id + ':' + idx, saleId: s.id, sku: it.sku, name: it.name, artisanId: it.artisanId, price: it.price, qty: it.qty, updatedAt: sUpd });
    });
  });
  var popRows = Object.keys(db.popDone).map(function (d) { return { date: d, done: db.popDone[d] }; });
  /* `pieces` NÃO usa união: peças podem ser apagadas, e a união as
     traria de volta. A consistência entre abas vem da sincronização. */
  var ordersJob = replaceAll
    ? idbReplace('orders', db.orders || [])
    : idbMergeReplace('orders', db.orders || [], 'id').then(function (merged) {
        if (db) db.orders = merged;
      });
  var salesJob = replaceAll
    ? Promise.all([idbReplace('sales', saleRows), idbReplace('saleItems', itemRows)])
    : idbMergeSales(saleRows, itemRows).then(function (extras) {
        if (db && extras.length) db.sales = db.sales.concat(extras);
      });
  return Promise.all([
    idbReplace('pieces', db.pieces),
    idbReplace('artisans', db.artisans),
    salesJob,
    idbReplace('users', db.users),
    idbReplace('cycles', db.cycles),
    idbReplace('popsChecklists', popRows),
    idbReplace('settings', [{ key: 'main', value: db.settings }]),
    ordersJob
  ]).then(function () { return true; });
}
var SAVE_ERROR_MSG = 'Não consegui gravar agora. Feche e abra o app de novo; se continuar, faça uma cópia de segurança.';
var lastSaveErrToastAt = 0;
function reportSaveError() {
  var now = Date.now();
  if (now - lastSaveErrToastAt < 5000) return;
  lastSaveErrToastAt = now;
  toast(SAVE_ERROR_MSG, 6500);
}
/* Grava no banco. Nunca falha em silêncio: erro vai para o console, tenta
   de novo 1 vez após ~1 s e, se ainda falhar, grava no localStorage (reserva)
   e avisa na tela. A fila nunca fica rejeitada. Resolve true/false. */
function saveDB(opts) {
  saveQueue = saveQueue.then(function () {
    if (!idbAvailable || !idbDb) {
      if (writeLegacyLocal()) { notifyDBChange('save'); return true; }
      reportSaveError();
      return false;
    }
    return writeAllToIDB(opts).catch(function (err1) {
      console.error('[Espaço Aracati] Erro ao gravar no IndexedDB (tentativa 1/2):', err1);
      return new Promise(function (r) { setTimeout(r, 1000); }).then(function () {
        return writeAllToIDB(opts);
      });
    }).then(function () {
      notifyDBChange('save');
      if (window.CloudSync && !(opts && opts.isSeed)) window.CloudSync.onLocalChange('save');
      return true;
    }, function (err2) {
      console.error('[Espaço Aracati] Erro ao gravar no IndexedDB após nova tentativa:', err2);
      writeLegacyLocal();
      reportSaveError();
      return false;
    });
  }).catch(function (err) {
    console.error('[Espaço Aracati] Erro inesperado em saveDB:', err);
    return false;
  });
  return saveQueue;
}
/* Aguarda todas as escritas pendentes — usado por testes e antes de recarregar. */
function flushDB() { return saveQueue; }

/* ---------------- sincronização entre abas ----------------
   Quando uma aba grava (saveDB com sucesso), avisa as outras por
   BroadcastChannel e, como reserva, pelo evento `storage` (localStorage).
   Quem recebe recarrega o `db` do IndexedDB (SÓ LEITURA — nunca chama
   saveDB, senão duas abas se avisariam para sempre) e redesenha a tela,
   adiando o redesenho se houver modal aberto ou campo em edição.
   Tudo local ao navegador: nenhuma rede. */
var SYNC_CHANNEL = 'espaco-aracati-db';
var SYNC_LS_KEY = 'ea_db_sync_v1';
var TAB_ID = 'adm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
var syncSeq = 0, syncChannel = null, lastSyncMsgId = '';
var syncReloading = false, syncReloadAgain = false, pendingSyncRender = false;
function notifyDBChange(reason) {
  var payload = { id: TAB_ID + ':' + (++syncSeq), source: TAB_ID, ts: Date.now(), reason: reason || 'save' };
  try { if (syncChannel) syncChannel.postMessage(payload); } catch (e) {}
  /* o evento `storage` só dispara nas OUTRAS abas */
  try { localStorage.setItem(SYNC_LS_KEY, JSON.stringify(payload)); } catch (e) {}
}
/* Atualiza a lista antiga com os dados novos MANTENDO os mesmos objetos
   (uma janela de edição aberta guarda referência à peça/artesã). */
function reconcileList(oldArr, newArr, key) {
  var map = {};
  (oldArr || []).forEach(function (o) { map[o[key]] = o; });
  return (newArr || []).map(function (n) {
    var o = map[n[key]];
    if (!o) return n;
    Object.keys(o).forEach(function (k) { if (!(k in n)) delete o[k]; });
    Object.assign(o, n);
    return o;
  });
}
function adoptFreshDB(fresh) {
  fresh.pieces = reconcileList(db.pieces, fresh.pieces, 'id');
  fresh.artisans = reconcileList(db.artisans, fresh.artisans, 'id');
  fresh.orders = reconcileList(db.orders, fresh.orders, 'id');
  fresh.users = reconcileList(db.users, fresh.users, 'username');
  Object.assign(db, fresh);
}
/* Somente leitura. Espera a fila de gravação desta aba terminar antes de ler. */
function reloadDBFromIDB() {
  return saveQueue.then(function () {
    if (!db) return false;
    if (idbAvailable && idbDb) {
      return Promise.all([
        idbGetAll('pieces'), idbGetAll('artisans'), idbGetAll('sales'),
        idbGetAll('saleItems'), idbGetAll('users'), idbGetAll('cycles'),
        idbGetAll('popsChecklists'), idbGetAll('settings'), idbGetAll('orders')
      ]).then(function (r) {
        if (!(r[0].length || r[1].length || r[2].length || r[4].length)) return false;
        adoptFreshDB(assembleFromIDB(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]));
        captureSyncSnapshot(db);
        return true;
      });
    }
    var legacy = readLegacyLocal();
    if (legacy) { legacy.orders = legacy.orders || []; adoptFreshDB(legacy); return true; }
    return false;
  }).then(function (ok) {
    if (ok) { applyTheme(); applySoundUI(); }
    return ok;
  }).catch(function (err) {
    console.error('[Espaço Aracati] Falha ao recarregar dados de outra aba:', err);
    return false;
  });
}
/* Há algo que um redesenho da tela estragaria? */
function isUserBusyEditing() {
  var mr = $('#modal-root');
  if (mr && mr.innerHTML.trim()) return true;
  if (document.body.classList.contains('printing-labels') || document.body.classList.contains('printing-receipt')) return true;
  if ($('#scan-video')) return true;
  var view = $('#view'), ae = document.activeElement;
  if (view && ae && view.contains(ae) && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
  if (currentRoute() === '/sales' && cart.length > 0) return true;
  return false;
}
function applySyncedRender() {
  var appView = $('#app-view');
  if (!appView || appView.hidden) return; /* tela de login: só mantém db atualizado */
  if (!currentUser()) { showLogin('Sua sessão foi encerrada. Entre de novo para continuar.'); return; }
  if (isUserBusyEditing()) {
    pendingSyncRender = true;
    renderNav(); /* só o contador de pedidos do menu */
    return;
  }
  render({ silent: true });
}
var syncCheckOrderSound = false;
function runSyncReload(checkOrderSound) {
  if (checkOrderSound) syncCheckOrderSound = true;
  syncReloading = true;
  reloadDBFromIDB().then(function (ok) {
    var shouldAlert = syncCheckOrderSound;
    syncCheckOrderSound = false;
    if (!ok) return;
    var hasNewPending = detectNewPendingOrders();
    applySyncedRender();
    var av = $('#app-view');
    if (shouldAlert && hasNewPending && av && !av.hidden && currentUser()) {
      renderNav();
      playOrderAlertSound();
    }
  }).catch(function () { syncCheckOrderSound = false; }).then(function () {
    syncReloading = false;
    if (syncReloadAgain) { syncReloadAgain = false; runSyncReload(false); }
  });
}
function onSyncMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.source === TAB_ID) return;
  if (msg.id && msg.id === lastSyncMsgId) return; /* BroadcastChannel + storage: mesmo aviso */
  lastSyncMsgId = msg.id || '';
  if (!db) return;
  var isOrder = msg.reason === 'order';
  if (syncReloading) {
    if (isOrder) syncCheckOrderSound = true;
    syncReloadAgain = true;
    return;
  }
  runSyncReload(isOrder);
}
function initCrossTabSync() {
  if (syncChannel || initCrossTabSync.done) return;
  initCrossTabSync.done = true;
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
/* Apaga tudo (IndexedDB + localStorage) — LGPD: apagar meus dados. */
function eraseAllData() {
  var done = (idbAvailable && idbDb) ? idbClearAll().catch(function () {}) : Promise.resolve();
  return Promise.all([done]).then(function () {
    try {
      localStorage.removeItem(DB_KEY); localStorage.removeItem(MIGRATED_KEY);
      localStorage.removeItem(CONSENT_KEY); localStorage.removeItem(THEME_KEY);
      localStorage.removeItem(SOUND_MUTE_KEY); localStorage.removeItem(LOCK_KEY);
      localStorage.removeItem(SYNC_LS_KEY);
      /* estado da sincronização: a lista de chaves vive no adaptador
         (CloudSync.eraseLocalState); aqui ficam só as chaves legadas de
         versões antigas, que podem existir em aparelhos antigos */
      if (window.CloudSync && typeof window.CloudSync.eraseLocalState === 'function') {
        try { window.CloudSync.eraseLocalState(); } catch (e) {}
      } else {
        localStorage.removeItem('ea_gh_token_v1');
        localStorage.removeItem('ea_gh_sync_enabled_v1');
        localStorage.removeItem('ea_gh_tombstones_v1');
        localStorage.removeItem('ea_gh_last_sync_v1');
        localStorage.removeItem('ea_gh_last_pushed_v1');
        localStorage.removeItem('ea_gh_catalog_applied_v1');
      }
      localStorage.removeItem('ea_gh_pending_orders_v1');
      localStorage.removeItem('ea_gh_orders_form_v1');
      localStorage.removeItem('ea_gh_sent_orders_v1');
    } catch (e) {}
    clearSession();
    location.reload();
  });
}
function artisanName(id) {
  var a = db.artisans.find(function (x) { return x.id === id; });
  return a ? a.name : '—';
}
function pieceBySKU(sku) {
  var s = String(sku || '').trim().toUpperCase();
  return db.pieces.find(function (p) { return p.sku.toUpperCase() === s; }) || null;
}
function stockValue() { return db.pieces.reduce(function (t, p) { return t + p.price * p.qty; }, 0); }
function monthRevenue(ym) {
  return db.sales.filter(function (s) { return s.date.slice(0, 7) === ym; }).reduce(function (t, s) { return t + s.total; }, 0);
}
function salesOn(dateISO) { return db.sales.filter(function (s) { return s.date === dateISO; }); }

/* ---------------- autenticação ----------------
   A sessão expira em 12 horas: passado esse tempo é preciso entrar de novo.
   A sessão vive só nesta aba (sessionStorage) e some ao fechar o navegador. */
function currentUser() {
  try {
    var s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    if (!s || !s.username) return null;
    if (!s.at || Date.now() - s.at > SESSION_MAX_AGE_MS) { clearSession(); return null; }
    var u = db.users.find(function (x) { return x.username === s.username; });
    if (!u || u.active === false) { clearSession(); return null; }
    return u ? { username: u.username, role: u.role, mustChange: !!u.mustChange } : null;
  } catch (e) { return null; }
}
function setSession(username) { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ username: username, at: Date.now() })); }
function clearSession() { sessionStorage.removeItem(SESSION_KEY); }
/* Bloqueio por tentativas, UM POR USUÁRIO: antes o bloqueio era global —
   5 erros com qualquer nome travavam o login de todo mundo por 5 min.
   O formato antigo (um só contador para todos) é ignorado ao ler. */
function lockInfo(username) {
  try {
    var raw = JSON.parse(localStorage.getItem(LOCK_KEY) || 'null');
    if (!raw || !raw.users) return { attempts: 0, until: 0 };
    var entry = raw.users[String(username || '').toLowerCase()];
    return entry || { attempts: 0, until: 0 };
  } catch (e) { return { attempts: 0, until: 0 }; }
}
function setLock(username, info) {
  try {
    var raw = JSON.parse(localStorage.getItem(LOCK_KEY) || 'null');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
    if (!raw.users || typeof raw.users !== 'object') raw.users = {};
    raw.users[String(username || '').toLowerCase()] = info;
    localStorage.setItem(LOCK_KEY, JSON.stringify(raw));
  } catch (e) {}
}
function isAdmin() { var u = currentUser(); return u && u.role === 'admin'; }

function initAuth() {
  // Gera o hash das senhas iniciais na primeira execução (nunca armazena senha em claro).
  // Conta inicial com hash mas sem salt (gravação interrompida na primeira
  // abertura, ex.: recarga do service worker no meio da inicialização)
  // não consegue mais entrar: volta para a senha inicial e gera o hash
  // de novo. Só vale para as contas iniciais (admin/operador, que ainda
  // precisam trocar a senha); contas criadas pelo coletivo nunca são
  // tocadas aqui.
  var pending = db.users.filter(function (u) {
    if (!u.hash || !u.salt) {
      if (!u.hash && !u.salt) return true;
      return (u.username === 'admin' || u.username === 'operador') && !!u.mustChange;
    }
    return false;
  });
  if (!pending.length) return Promise.resolve();
  var jobs = pending.map(function (u) {
    var salt = makeSalt();
    u.salt = salt;
    u.hashAlgo = 'pbkdf2';
    var initial = u.username === 'admin' ? 'admin123' : 'operador123';
    return hashPassword(initial, salt).then(function (h) { u.hash = h; });
  });
  /* aguarda a gravação: a tela de login só aparece depois que as
     credenciais estão persistidas, senão a recarga do service worker
     pode interromper a gravação e deixar a conta sem salt */
  return Promise.all(jobs).then(function () { return saveDB(); });
}

/* ---------------- tema claro / escuro ----------------
   Escolha salva nas configurações (IndexedDB) e, como reserva, no
   localStorage. Na primeira visita segue o aparelho (prefers-color-scheme).
   Valores: 'claro', 'escuro' ou 'auto' (seguir o aparelho). */
function getStoredTheme() {
  try { return localStorage.getItem(THEME_KEY) || ''; } catch (e) { return ''; }
}
function currentThemeSetting() {
  if (db && db.settings && db.settings.theme) return db.settings.theme;
  return getStoredTheme() || 'auto';
}
function resolveTheme() {
  var setting = currentThemeSetting();
  if (setting === 'claro') return 'light';
  if (setting === 'escuro') return 'dark';
  return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
}
function applyTheme() {
  var theme = resolveTheme();
  document.documentElement.setAttribute('data-theme', theme);
  var isDark = theme === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.setAttribute('aria-label', isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro');
    var svg = btn.querySelector('svg');
    if (svg) svg.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    var label = btn.querySelector('span');
    if (label) label.textContent = isDark ? 'Modo claro' : 'Modo escuro';
  });
  var sel = document.getElementById('theme-select');
  if (sel) sel.value = currentThemeSetting();
}
function setTheme(setting) {
  if (['claro', 'escuro', 'auto'].indexOf(setting) === -1) setting = 'auto';
  if (db && db.settings) { db.settings.theme = setting; saveDB(); }
  try { localStorage.setItem(THEME_KEY, setting); } catch (e) {}
  applyTheme();
}
function bindThemeButtons() {
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = resolveTheme() === 'dark' ? 'claro' : 'escuro';
      setTheme(next);
    });
  });
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
      if (currentThemeSetting() === 'auto') applyTheme();
    });
  }
}

/* ---------------- aviso sonoro de pedidos (Web Audio API) ----------------
   Sem arquivo externo: sintetiza um toque curto de dois tons quando chega um
   pedido novo pela vitrine (BroadcastChannel). Respeita autoplay desbloqueando
   o AudioContext na primeira interação do usuário; preferência salva em
   db.settings.soundMuted (com reserva no localStorage). */
var orderAudioCtx = null;
var orderAudioPlayedCount = 0;
var knownPendingOrderIds = {};
function snapshotPendingOrders() {
  knownPendingOrderIds = {};
  if (!db || !Array.isArray(db.orders)) return;
  db.orders.forEach(function (o) { if (o && o.status === 'pendente' && o.id) knownPendingOrderIds[o.id] = true; });
}
function detectNewPendingOrders() {
  var foundNew = false;
  var nextMap = {};
  if (db && Array.isArray(db.orders)) {
    db.orders.forEach(function (o) {
      if (o && o.status === 'pendente' && o.id) {
        nextMap[o.id] = true;
        if (!knownPendingOrderIds[o.id]) foundNew = true;
      }
    });
  }
  knownPendingOrderIds = nextMap;
  return foundNew;
}
function isSoundMuted() {
  if (db && db.settings && typeof db.settings.soundMuted === 'boolean') return db.settings.soundMuted;
  try { return localStorage.getItem(SOUND_MUTE_KEY) === '1'; } catch (e) { return false; }
}
function applySoundUI() {
  var muted = isSoundMuted();
  document.querySelectorAll('[data-sound-toggle]').forEach(function (btn) {
    btn.classList.toggle('is-muted', muted);
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btn.setAttribute('aria-label', muted ? 'Ativar aviso sonoro de pedidos' : 'Silenciar aviso sonoro de pedidos');
    btn.setAttribute('title', muted ? 'Som de pedidos: mudo' : 'Som de pedidos: ligado');
    var svg = btn.querySelector('svg');
    if (svg) svg.innerHTML = muted ? ICONS.volumeOff : ICONS.volume;
  });
  var sel = document.getElementById('sound-select');
  if (sel) sel.value = muted ? 'off' : 'on';
}
function setSoundMuted(muted) {
  var val = !!muted;
  if (db && db.settings) { db.settings.soundMuted = val; saveDB(); }
  try { localStorage.setItem(SOUND_MUTE_KEY, val ? '1' : '0'); } catch (e) {}
  applySoundUI();
}
function ensureAudioCtx() {
  if (orderAudioCtx) return orderAudioCtx;
  var Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try { orderAudioCtx = new Ctx(); } catch (e) { orderAudioCtx = null; }
  return orderAudioCtx;
}
function unlockOrderAudio() {
  var ctx = ensureAudioCtx();
  if (ctx && ctx.state === 'suspended') {
    try { ctx.resume().catch(function () {}); } catch (e) {}
  }
}
function playOrderAlertSound() {
  if (isSoundMuted()) return false;
  var ctx = ensureAudioCtx();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      try { ctx.resume().catch(function () {}); } catch (e) {}
    }
    var now = ctx.currentTime;
    var notes = [
      { freq: 659.25, start: 0, dur: 0.16 },
      { freq: 880.0, start: 0.14, dur: 0.24 }
    ];
    notes.forEach(function (n) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
    orderAudioPlayedCount++;
    return true;
  } catch (e) {
    return false;
  }
}
function bindSoundButtons() {
  document.querySelectorAll('[data-sound-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var next = !isSoundMuted();
      setSoundMuted(next);
      if (!next) unlockOrderAudio();
    });
  });
  function onFirstGesture() {
    unlockOrderAudio();
    if (orderAudioCtx && orderAudioCtx.state === 'running') {
      document.removeEventListener('pointerdown', onFirstGesture, true);
      document.removeEventListener('keydown', onFirstGesture, true);
    }
  }
  document.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
  document.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
}

/* ---------------- navegação ---------------- */
var NAV = [
  { group: 'Visão geral', items: [{ hash: '#/', label: 'Painel Geral', icon: 'grid' }] },
  { group: 'Balcão', items: [
    { hash: '#/verificar', label: 'Verificar código da peça', icon: 'scan' },
    { hash: '#/repasses-do-dia', label: 'Vendas e Repasses do Dia', icon: 'calendar' },
    { hash: '#/sales', label: 'Vender', icon: 'bag' },
    { hash: '#/pedidos', label: 'Pedidos', icon: 'clipboard', badge: 'orders' }
  ]},
  { group: 'Estoque', items: [
    { hash: '#/inventory', label: 'Catálogo e Estoque', icon: 'box' },
    { hash: '#/artesaos', label: 'Artesãs e artesãos', icon: 'users' },
    { hash: '#/labels', label: 'Central de Etiquetas', icon: 'tag' }
  ]},
  { group: 'Vitrine', items: [
    { hash: '#/layout', label: 'Mapa da Loja', icon: 'map' },
    { hash: '#/rotation', label: 'Rodízio da Vitrine', icon: 'refresh' }
  ]},
  { group: 'Financeiro', items: [{ hash: '#/payouts', label: 'Repasses por Artesão', icon: 'wallet' }] },
  { group: 'Qualidade', items: [{ hash: '#/pops', label: 'Rotinas e Qualidade', icon: 'checklist' }] },
  { group: 'Sistema', items: [
    { hash: '#/configuracoes', label: 'Configurações', icon: 'settings' },
    { hash: '#/privacidade', label: 'Privacidade e LGPD', icon: 'shield' }
  ]}
];
var ROUTES = {
  '/': renderDashboard,
  '/verificar': renderVerificar,
  '/repasses-do-dia': renderRepassesDia,
  '/sales': renderSales,
  '/pedidos': renderOrders,
  '/inventory': renderInventory,
  '/artesaos': renderArtisans,
  '/labels': renderLabels,
  '/layout': renderLayout,
  '/rotation': renderRotation,
  '/payouts': renderPayouts,
  '/pops': renderPops,
  '/configuracoes': renderSettings,
  '/privacidade': renderPrivacy
};
function currentRoute() {
  var h = location.hash || '#/';
  var path = h.slice(1).split('?')[0] || '/';
  return ROUTES[path] ? path : '/';
}
function go(hash) { location.hash = hash; }

/* Ajuda curta em cada tela ("O que fazer aqui"), em linguagem simples. */
var HELP = {
  '/': 'Aqui você vê como está a loja hoje: quanto tem em estoque, quanto vendeu no mês e o que precisa de atenção.',
  '/verificar': 'Passo 1: digite o código que está na etiqueta da peça (exemplo: EA-PAL-100) ou toque em “Ler com a câmera” e aponte para o quadradinho da etiqueta. Passo 2: toque em “Verificar peça”.',
  '/repasses-do-dia': 'Aqui você confere tudo que foi vendido no dia e quanto cada artesã vai receber.',
  '/sales': 'Passo 1: escolha as peças. Passo 2: confira o carrinho. Passo 3: escolha como o cliente vai pagar e toque em “Finalizar venda”.',
  '/pedidos': 'Aqui chegam os pedidos feitos na vitrine (landing). O pedido já baixa o estoque quando é feito, então a peça fica reservada. Toque em “Marcar entregue” quando o cliente retirar a peça: entregar só confirma a retirada e não mexe no estoque. Cancelar devolve o estoque. Voltar para pendente não mexe no estoque. Toque em “Recibo” para imprimir o comprovante.',
  '/inventory': 'Aqui ficam todas as peças. Toque em “+ Cadastrar peça” para colocar uma peça nova, ou em “Editar” para mudar preço e quantidade.',
  '/artesaos': 'Aqui ficam as pessoas que fazem as peças. Toque em “Cadastrar artesã(o)” para incluir alguém novo. Para apagar uma pessoa, primeiro ela não pode ter nenhuma peça cadastrada.',
  '/labels': 'Aqui ficam as etiquetas com o código de cada peça. O quadradinho da etiqueta é um QR de verdade: qualquer leitor de QR lê o código. Toque em “Imprimir” para imprimir em etiqueta térmica e depois em “Já imprimi” ou “Já colei”.',
  '/layout': 'Aqui você vê onde cada peça está na loja: vitrine, salões ou reserva.',
  '/rotation': 'A vitrine principal é de todo mundo. Toque em “Sortear próximo rodízio” e cada artesã ocupa o mesmo número de lugares por 7 dias.',
  '/payouts': 'Aqui você vê quanto cada artesã vai receber no período escolhido. Não tem desconto: a artesã recebe o valor todo da venda.',
  '/pops': 'Marque o que já foi feito hoje. Quando tudo estiver marcado, a rotina do dia está completa.',
  '/configuracoes': 'Aqui você troca sua senha e faz uma cópia de segurança dos dados.',
  '/privacidade': 'Aqui explicamos como seus dados são guardados e como apagar tudo, se você quiser.'
};
function helpBox(text) {
  return '<div class="help-box" role="note"><strong>O que fazer aqui:</strong> ' + esc(text) + '</div>';
}
/* Nas telas pequenas as tabelas viram cartões: cada célula ganha o nome da
   coluna (data-label) e a tabela ganha rolagem segura no computador. */
function enhanceTables(root) {
  root.querySelectorAll('table').forEach(function (table) {
    table.querySelectorAll('thead th').forEach(function (th) { th.setAttribute('scope', 'col'); });
    var headers = Array.from(table.querySelectorAll('thead th')).map(function (th) { return th.textContent.trim(); });
    table.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.from(tr.children).forEach(function (td, i) {
        if (!td.hasAttribute('data-label')) td.setAttribute('data-label', headers[i] || '');
        if (td.querySelector('button')) td.classList.add('cell-actions');
      });
    });
    if (!table.parentElement.classList.contains('table-wrap')) {
      var wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    }
  });
}

var sidebarBackdropTimer = 0;
function setSidebarOpen(open) {
  var sb = $('#sidebar');
  var bd = $('#sidebar-backdrop');
  if (!sb) return;
  sb.classList.toggle('open', !!open);
  if (bd) {
    /* fade: ao abrir tira o hidden e acende a classe no quadro seguinte;
       ao fechar apaga a classe (pointer-events:none na hora) e só esconde
       depois do fade. O timer é cancelado se reabrir rápido. */
    clearTimeout(sidebarBackdropTimer);
    if (open) {
      bd.hidden = false;
      void bd.offsetWidth;
      bd.classList.add('open');
    } else if (!bd.hidden) {
      bd.classList.remove('open');
      sidebarBackdropTimer = setTimeout(function () { bd.hidden = true; }, 360);
    }
  }
  ['#btn-menu', '#btn-bottom-menu'].forEach(function (sel) {
    var b = $(sel);
    if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

/* Notification (ABC of UI): última contagem de pendentes vista pelo
   selo do menu — o pulinho só dispara quando a contagem cresce.
   O selo é recriado a cada renderNav() e quase todo caminho chama
   renderNav() duas vezes seguidas (direto + via render()); sem o
   "armado", o segundo redesenho apagaria o .bump no mesmo instante e o
   pulinho nunca seria visto. Por isso o armado sobrevive ~2 s e cada
   redesenho nesse intervalo recoloca a classe no selo novo. */
var lastPendingBadgeCount = 0;
var badgeBumpArmed = false, badgeBumpTimer = null;
function renderNav() {
  var nav = $('#main-nav');
  var route = currentRoute();
  var pendingOrders = (db && db.orders ? db.orders : []).filter(function (o) { return o.status === 'pendente'; }).length;
  nav.innerHTML = NAV.map(function (g) {
    return '<div class="nav-group">' + esc(g.group) + '</div>' + g.items.map(function (it) {
      var active = ('#' + route) === it.hash ? ' active' : '';
      var badge = '';
      if (it.badge === 'orders' && pendingOrders > 0) badge = ' <span class="nav-badge" aria-label="' + pendingOrders + ' pedidos pendentes">' + pendingOrders + '</span>';
      return '<a class="nav-link' + active + '" href="' + it.hash + '"' + (active ? ' aria-current="page"' : '') + '>' + icon(it.icon) + esc(it.label) + badge + '</a>';
    }).join('');
  }).join('');
  /* Notification (ABC of UI): o selo de pendentes dá um pulinho quando
     a contagem cresce (chegou pedido novo). */
  var badgeEl = nav.querySelector('.nav-badge');
  if (badgeEl && pendingOrders > lastPendingBadgeCount) badgeBumpArmed = true;
  if (badgeEl && badgeBumpArmed) {
    badgeEl.classList.add('bump');
    if (!badgeBumpTimer) {
      badgeBumpTimer = setTimeout(function () { badgeBumpArmed = false; badgeBumpTimer = null; }, 2000);
    }
  }
  lastPendingBadgeCount = pendingOrders;
  document.querySelectorAll('#bottom-nav .bottom-link[data-route]').forEach(function (a) {
    var isActive = a.dataset.route === route;
    a.classList.toggle('active', isActive);
    if (isActive) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function showApp() {
  var user = currentUser();
  if (!user) { showLogin(); return; }
  /* Unlock (ABC of UI): o cartão de login sai com fade antes de o
     painel aparecer; se o login já estava escondido, troca na hora. */
  var loginView = $('#login-view');
  var appView = $('#app-view');
  if (!loginView.hidden) {
    var card = loginView.querySelector('.login-card');
    if (card) card.classList.add('leaving');
    setTimeout(function () { loginView.hidden = true; appView.hidden = false; }, 240);
  } else {
    loginView.hidden = true;
    appView.hidden = false;
  }
  $('#user-chip').innerHTML = '<span class="user-name">' + esc(user.username) + '</span><span class="user-role"> · ' + esc(user.role) + '</span>';
  $('#user-chip').title = user.username + ' · ' + user.role;
  snapshotPendingOrders();
  applySoundUI();
  var d = new Date();
  $('#date-chip').textContent = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  renderNav();
  render();
  if (user.mustChange) showMustChangeModal();
}
function showLogin(msg) {
  clearSession();
  closeModal();
  setSidebarOpen(false);
  $('#app-view').hidden = true;
  $('#login-view').hidden = false;
  var card = document.querySelector('#login-view .login-card');
  if (card) card.classList.remove('leaving');
  var errEl = $('#login-error');
  if (msg) { errEl.textContent = msg; errEl.hidden = false; } else { errEl.hidden = true; }
}
/* render({ silent: true }) = redesenho vindo de sincronização entre abas:
   mantém a rolagem, não repete a animação de entrada, não fecha o menu e
   devolve o que estava digitado nos filtros da tela. */
function render(opts) {
  var silent = !!(opts && opts.silent);
  pendingSyncRender = false;
  var user = currentUser();
  if (!user) { showLogin('Sua sessão expirou depois de 12 horas. Entre de novo para continuar.'); return; }
  renderNav();
  var view = $('#view');
  var fn = ROUTES[currentRoute()] || renderDashboard;
  var sy = window.scrollY, filters = null;
  if (silent) {
    filters = [];
    view.querySelectorAll('.toolbar input[id], .toolbar select[id]').forEach(function (el) { filters.push([el.id, el.value]); });
  }
  view.innerHTML = '';
  fn(view);
  var help = HELP[currentRoute()];
  if (help) view.insertAdjacentHTML('afterbegin', helpBox(help));
  enhanceTables(view);
  if (silent) {
    filters.forEach(function (f) {
      var el = document.getElementById(f[0]);
      if (!el || !view.contains(el) || el.value === f[1]) return;
      el.value = f[1];
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    window.scrollTo(0, sy);
  } else {
    setSidebarOpen(false);
    window.scrollTo(0, 0);
    /* Animação de entrada da tela (respeita quem prefere sem animação). */
    view.classList.remove('view-enter');
    void view.offsetWidth;
    view.classList.add('view-enter');
  }
  if (user.mustChange && !$('#mc-form')) showMustChangeModal();
}

/* ---------------- tela de conclusão (Regra do Pico-Fim) ----------------
   Depois que a tarefa principal termina, mostra o que a pessoa acabou de
   fazer — check animado, resumo e as próximas ações — em vez de um toast
   seco seguido de troca de tela. O markup segue o comentário do
   .done-screen em assets/css/app.css. Uso: finishSale (venda registrada),
   confirmação de entrega de pedido e leitura de pedido por QR.
   opts: { title, summary, rows: [[rótulo, valor], ...],
           actions: [{ label, primary, onClick }, ...] } */
function showDoneScreen(opts) {
  var view = $('#view');
  if (!view) return;
  var rows = (opts.rows || []).map(function (r) {
    return '<div class="r"><span class="k">' + esc(r[0]) + '</span><span class="v">' + esc(r[1]) + '</span></div>';
  }).join('');
  var actions = (opts.actions || []).map(function (a, i) {
    return '<button type="button" class="btn' + (a.primary ? ' btn-primary' : '') + '" id="done-act-' + i + '">' + esc(a.label) + '</button>';
  }).join('');
  view.innerHTML =
    '<div class="done-screen">' +
      '<div class="done-check" aria-hidden="true">' + icon('check') + '</div>' +
      '<h1>' + esc(opts.title) + '</h1>' +
      (opts.summary ? '<p class="muted">' + esc(opts.summary) + '</p>' : '') +
      (rows ? '<div class="done-summary">' + rows + '</div>' : '') +
      '<div class="done-actions">' + actions + '</div>' +
    '</div>';
  (opts.actions || []).forEach(function (a, i) {
    var btn = document.getElementById('done-act-' + i);
    if (btn) btn.addEventListener('click', a.onClick);
  });
  window.scrollTo(0, 0);
}

/* ---------------- modal genérico (foco preso e restaurado, WCAG) ---------------- */
var modalLastFocused = null;
function modalFocusables(modal) {
  return Array.from(modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(function (el) {
    return !el.hidden && !el.closest('[hidden]') && el.offsetParent !== null;
  });
}
function openModal(html, opts) {
  var root = $('#modal-root');
  if (!root.innerHTML && document.activeElement && document.activeElement !== document.body) {
    modalLastFocused = document.activeElement;
  }
  root.innerHTML = '<div class="modal-backdrop" id="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div></div>';
  var dismissable = !opts || opts.dismissable !== false;
  root.dataset.dismissable = dismissable ? '1' : '0';
  document.body.classList.add('modal-open');
  if (dismissable) {
    $('#modal-backdrop').addEventListener('click', function (ev) { if (ev.target.id === 'modal-backdrop') closeModal(); });
  }
  var modal = root.querySelector('.modal');
  var title = modal.querySelector('h2');
  if (title) {
    if (!title.id) title.id = 'modal-title';
    modal.setAttribute('aria-labelledby', title.id);
  }
  var items = modalFocusables(modal);
  if (items.length) items[0].focus();
  else modal.focus();
  return root;
}
document.addEventListener('keydown', function (e) {
  var root = $('#modal-root');
  if (root && root.innerHTML) {
    if (e.key === 'Escape' && root.dataset.dismissable === '1') {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key === 'Tab') {
      var modal = root.querySelector('.modal');
      if (!modal) return;
      var items = modalFocusables(modal);
      if (!items.length) { e.preventDefault(); modal.focus(); return; }
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
    return;
  }
  if (e.key === 'Escape' && $('#sidebar') && $('#sidebar').classList.contains('open')) {
    setSidebarOpen(false);
    var mBtn = $('#btn-menu');
    if (mBtn && mBtn.offsetParent !== null) mBtn.focus();
  }
});
function closeModal() {
  var root = $('#modal-root');
  if (root) root.innerHTML = '';
  document.body.classList.remove('modal-open');
  if (modalLastFocused && document.contains(modalLastFocused)) {
    try { modalLastFocused.focus(); } catch (e) {}
  }
  modalLastFocused = null;
  /* Se chegou uma atualização de outra aba enquanto a janela estava aberta,
     redesenha agora. O setTimeout deixa quem chamou closeModal() já ter
     chamado render() (que limpa pendingSyncRender) — evita redesenho duplo. */
  if (pendingSyncRender) {
    setTimeout(function () {
      var av = $('#app-view');
      if (pendingSyncRender && av && !av.hidden && !isUserBusyEditing() && currentUser()) render({ silent: true });
    }, 0);
  }
}

/* Troca obrigatória da senha de exemplo ou temporária: enquanto mustChange
   estiver ativo, o app só libera o uso depois da troca (ou de sair). */
function showMustChangeModal() {
  if ($('#mc-form')) return;
  var user = currentUser();
  if (!user) return;
  var isDemo = user.username === 'admin' || user.username === 'operador';
  var intro = isDemo
    ? 'Você entrou com uma senha de exemplo ou temporária. Crie agora uma senha só sua (no mínimo 8 letras ou números) para proteger este aparelho.'
    : 'A administração criou uma senha temporária para <strong>' + esc(user.username) + '</strong>. Crie agora uma senha só sua para continuar.';
  openModal('<h2>Crie sua nova senha</h2>' +
    '<p>' + intro + '</p>' +
    '<form id="mc-form">' +
    passFieldHTML('mc-current', 'Senha atual', 'required maxlength="128" autocomplete="current-password"') +
    passFieldHTML('mc-new', 'Nova senha (mín. 8 caracteres)', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    passFieldHTML('mc-confirm', 'Repita a nova senha', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    '<p id="mc-error" class="error" role="alert" hidden></p>' +
    '<div class="modal-actions"><button type="button" class="btn" id="mc-exit">Sair</button><button type="submit" class="btn btn-primary">Trocar senha e continuar</button></div></form>', { dismissable: false });
  $('#mc-exit').addEventListener('click', function () { closeModal(); clearSession(); showLogin(); });
  $('#mc-form').addEventListener('submit', function (e) {
    e.preventDefault();
    unlockOrderAudio();
    var form = e.target;
    clearFieldErrors(form);
    var curEl = $('#mc-current'), nwEl = $('#mc-new'), cfEl = $('#mc-confirm');
    var cur = curEl.value, nw = nwEl.value, cf = cfEl.value;
    var errEl = $('#mc-error');
    errEl.hidden = true;
    var prob = passwordChangeError(cur, nw, cf);
    if (prob) { markFieldError(prob.field === 'new' ? nwEl : cfEl, errEl, prob.msg); return; }
    var u = db.users.find(function (x) { return x.username === user.username; });
    verifyPassword(u, cur).then(function (ok) {
      if (!ok) { markFieldError(curEl, errEl, 'A senha atual não confere. Digite de novo com calma.'); return; }
      return applyNewPassword(u, nw, false).then(function () {
        closeModal(); toast('Senha trocada. Guarde a nova senha em um lugar seguro.');
      });
    });
  });
}
function confirmModal(title, text, onYes) {
  openModal('<h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="modal-actions"><button type="button" class="btn" id="cf-no">Cancelar</button><button type="button" class="btn btn-danger" id="cf-yes">Confirmar</button></div>');
  $('#cf-no').addEventListener('click', closeModal);
  $('#cf-yes').addEventListener('click', function () { closeModal(); onYes(); });
}

/* ---------------- cópia de segurança: lembrete ----------------
   Guarda a data da última cópia em db.settings.lastBackupAt. Se faz mais
   de 7 dias (ou nunca foi feita), o Painel mostra um cartão pedindo a
   cópia — sem janela que trave a tela. "Lembrar depois" some com o aviso
   só nesta sessão. */
var BACKUP_REMINDER_DAYS = 7;
var BACKUP_REMINDER_KEY = 'ea_backup_reminder_dismissed';
function lastBackupDate() { return (db && db.settings && db.settings.lastBackupAt) || ''; }
function daysSinceBackup() {
  var last = lastBackupDate();
  if (!last) return 999;
  var d = new Date(last + 'T00:00:00');
  if (isNaN(d.getTime())) return 999;
  return Math.floor((new Date(todayISO() + 'T00:00:00') - d) / (24 * 60 * 60 * 1000));
}
function backupOverdue() { return daysSinceBackup() > BACKUP_REMINDER_DAYS; }
function backupReminderDismissed() {
  try { return sessionStorage.getItem(BACKUP_REMINDER_KEY) === '1'; } catch (e) { return false; }
}
function recordBackupNow() {
  if (db && db.settings) { db.settings.lastBackupAt = todayISO(); saveDB(); }
}
/* Baixa o banco inteiro como JSON: o mesmo arquivo na cópia de
   segurança, em "Baixar meus dados" (Configurações) e em Privacidade. */
function downloadDbJson(filename) {
  download(filename, JSON.stringify({ app: 'espaco-aracati', version: 1, exportedAt: new Date().toISOString(), data: db }, null, 2), 'application/json');
}
function downloadBackup() {
  downloadDbJson('backup-espaco-aracati-' + todayISO() + '.json');
  recordBackupNow();
  toast('Cópia de segurança baixada. Guarde o arquivo em lugar seguro.');
}
function backupReminderHTML() {
  if (!backupOverdue() || backupReminderDismissed()) return '';
  var last = lastBackupDate();
  var txt = last ? 'Última cópia em ' + fmtDate(last) + ' (há ' + daysSinceBackup() + ' dias).' : 'Você ainda não fez uma cópia de segurança dos dados.';
  return '<section class="card backup-reminder" id="backup-reminder" aria-label="Lembrete de cópia de segurança">' +
    '<div class="backup-body"><h2>Faça uma cópia de segurança</h2><p>' + esc(txt) + ' Se este aparelho quebrar, a cópia recupera peças, vendas e repasses.</p></div>' +
    '<div class="backup-actions"><button type="button" class="btn btn-primary" id="btn-backup-now">' + icon('download') + ' Fazer cópia agora</button> <button type="button" class="btn" id="btn-backup-later">Lembrar depois</button></div></section>';
}
function bindBackupReminder() {
  var now = $('#btn-backup-now');
  if (now) now.addEventListener('click', function () { downloadBackup(); render(); });
  var later = $('#btn-backup-later');
  if (later) later.addEventListener('click', function () { try { sessionStorage.setItem(BACKUP_REMINDER_KEY, '1'); } catch (e) {} var el = $('#backup-reminder'); if (el) el.remove(); });
}

/* ---------------- 1. Painel Geral ---------------- */
function renderDashboard(view) {
  var today = todayISO();
  var ym = today.slice(0, 7);
  var todays = salesOn(today);
  var dayTotal = todays.reduce(function (t, s) { return t + s.total; }, 0);
  var noPrice = db.pieces.filter(function (p) { return !p.price || p.price <= 0; }).length;
  var noLabel = db.pieces.filter(function (p) { return p.labelStatus === 'Pendente'; }).length;
  var vitrine = db.pieces.filter(function (p) { return p.location === 'Vitrine' || p.location === 'Vitrine Principal'; }).length;
  var principal = db.pieces.filter(function (p) { return p.location === 'Vitrine Principal'; }).length;
  var reserva = db.pieces.filter(function (p) { return p.location === 'Estoque / Reserva'; }).length;
  var low = db.pieces.filter(function (p) { return p.qty <= p.minQty; });
  var activeCycle = db.cycles.find(function (c) { return c.status === 'ativo'; });
  var monthSales = db.sales.filter(function (s) { return s.date.slice(0, 7) === ym; });
  var monthTotal = monthSales.reduce(function (t, s) { return t + s.total; }, 0);
  var totalUnits = db.pieces.reduce(function (t, p) { return t + p.qty; }, 0);

  view.innerHTML =
    '<header class="hero"><div><p class="page-kicker">Centro de Artesanato, Aracati/CE</p>' +
    '<h1>Painel Geral</h1>' +
    '<p class="hero-actions"><a class="btn btn-primary" href="#/sales">' + icon('bag') + ' Vender</a> <a class="btn" href="#/inventory">' + icon('plus') + ' Cadastrar peça</a> <a class="btn" href="#/verificar">' + icon('scan') + ' Verificar código</a></p></div>' +
    '<aside class="hero-stamp" aria-label="Resumo do coletivo"><div class="hero-stamp-label">Repasse coletivo</div><div class="hero-stamp-num">100% artesanal</div><p class="hero-stamp-sub">' + db.artisans.length + ' artesãs(os), ' + totalUnits + ' un. em estoque</p></aside></header>' +
    '<div class="kpi-grid">' +
    kpi('Valor em estoque', brl(stockValue()), db.pieces.length + (db.pieces.length === 1 ? ' tipo de peça cadastrado' : ' tipos de peça cadastrados')) +
    kpi('Vendas do mês', brl(monthTotal), monthSales.length + (monthSales.length === 1 ? ' venda no mês' : ' vendas no mês')) +
    kpi('Repasses do mês', brl(monthTotal), '100% para as artesãs') +
    kpi('Repasses do dia', brl(dayTotal), todays.length + (todays.length === 1 ? ' venda hoje' : ' vendas hoje')) +
    '</div>' +
    backupReminderHTML() +
    '<div class="card-grid">' +
    '<section class="card"><h2>Como está a loja hoje</h2>' +
      '<p><strong>Caixa hoje:</strong> ' + todays.length + ' vendas, ' + brl(dayTotal) + '</p>' +
      '<p><strong>Catálogo:</strong> ' + db.pieces.length + ' peças à venda, ' + noPrice + ' sem preço, ' + noLabel + ' sem etiqueta</p>' +
      '<p><strong>Vitrine:</strong> ' + vitrine + ' peças na vitrine, ' + principal + ' na vitrine principal, ' + reserva + ' na reserva</p>' +
      '<p><a class="btn btn-sm" href="#/labels">Verificar etiquetas</a></p></section>' +
    '<section class="card"><h2>A vitrine desta semana</h2>' +
      (activeCycle
        ? '<p>Rodízio ativo de ' + fmtDate(activeCycle.start) + ' a ' + fmtDate(activeCycle.end) + ', ' + activeCycle.slots + ' lugares por artesã.</p>'
        : '<p>Nenhum rodízio ativo nesta semana.</p>') +
      '<p><a class="btn btn-sm" href="#/rotation">Ver detalhes</a></p></section>' +
    '<section class="card"><h2>O que precisa de atenção</h2>' +
      (low.length
        ? '<p><span class="badge badge-red">' + low.length + ' acabando</span></p><p>' + low.map(function (p) { return esc(p.sku) + ': ' + esc(p.name) + ' (' + p.qty + ' un.)'; }).join('<br>') + '</p>'
        : '<p>Tudo certo por aqui: nenhuma peça acabando.</p>') +
      '<p><a class="btn btn-sm btn-primary" href="#/inventory">Cadastrar peça</a> <a class="btn btn-sm" href="#/verificar">Verificar código da peça</a></p></section>' +
    '<section class="card"><h2>Repasses de hoje (' + fmtDate(today) + ')</h2>' +
      (todays.length ? '<p>' + todays.length + ' vendas, ' + brl(dayTotal) + ' para as artesãs.</p><p><a class="btn btn-sm" href="#/repasses-do-dia">Ver repasses do dia</a></p>'
        : '<p>Nenhuma venda registrada hoje.</p><p><a class="btn btn-sm btn-primary" href="#/sales">Registrar primeira venda</a></p>') + '</section>' +
    '</div>' +
    '<div class="card"><h2>Peças de cada artesã</h2>' + artisanStockTable() + '<p><a class="btn btn-sm" href="#/artesaos">Ver artesãs e artesãos</a></p></div>' +
    '<div class="card-grid">' +
    '<section class="card"><h2>Peças por tipo</h2>' + categoryList() + '</section>' +
    '<section class="card"><h2>O que vende mais e menos</h2>' + abcList() + '</section>' +
    '</div>' +
    '<div class="card"><h2>Regra do coletivo</h2><p>Nenhuma peça chega ao salão de vendas sem preço, artesã(o) e etiqueta impressa.</p></div>';
  bindBackupReminder();
}
function kpi(label, value, sub) {
  var l = String(label || '').toLowerCase();
  var ic = '';
  if (l.indexOf('estoque') !== -1 || l.indexOf('peças') !== -1) ic = 'box';
  else if (l.indexOf('vendas') !== -1) ic = 'bag';
  else if (l.indexOf('repasse') !== -1 || l.indexOf('total') !== -1 || l.indexOf('média') !== -1 || l.indexOf('valor') !== -1) ic = 'wallet';
  else if (l.indexOf('dia') !== -1) ic = 'calendar';
  else if (l.indexOf('etiqueta') !== -1 || l.indexOf('falta') !== -1) ic = 'tag';
  else if (l.indexOf('impressa') !== -1 || l.indexOf('colada') !== -1) ic = 'check';
  else if (l.indexOf('esgotado') !== -1 || l.indexOf('acabando') !== -1) ic = 'alert';
  else if (l.indexOf('setor') !== -1 || l.indexOf('vitrine') !== -1 || l.indexOf('reserva') !== -1 || l.indexOf('alocada') !== -1) ic = 'map';
  else if (l.indexOf('artesã') !== -1) ic = 'users';
  else if (l.indexOf('vendida') !== -1) ic = 'check';
  return '<div class="kpi"><div class="kpi-label">' + (ic ? icon(ic) : '') + esc(label) + '</div><div class="kpi-value">' + esc(value) + '</div><div class="kpi-sub">' + esc(sub || '') + '</div></div>';
}
function artisanStockTable() {
  var rows = db.artisans.map(function (a) {
    var ps = db.pieces.filter(function (p) { return p.artisanId === a.id; });
    var units = ps.reduce(function (t, p) { return t + p.qty; }, 0);
    var value = ps.reduce(function (t, p) { return t + p.price * p.qty; }, 0);
    return '<tr><td>' + esc(a.name) + '</td><td>' + esc(a.craft) + '</td><td>' + ps.length + ' tipos de peça</td><td>' + units + ' un.</td><td>' + brl(value) + '</td></tr>';
  }).join('');
  return '<table><thead><tr><th>Artesã(o)</th><th>Técnica</th><th>Peças</th><th>Unidades</th><th>Valor</th></tr></thead><tbody>' + rows + '</tbody></table>';
}
function categoryList() {
  return CATEGORIES.map(function (c) {
    var units = db.pieces.filter(function (p) { return p.category === c; }).reduce(function (t, p) { return t + p.qty; }, 0);
    return '<p>' + esc(c) + ': <strong>' + units + '</strong> unidades</p>';
  }).join('');
}
function abcList() {
  return ['A', 'B', 'C'].map(function (cls) {
    var ps = db.pieces.filter(function (p) { return p.abc === cls; });
    var units = ps.reduce(function (t, p) { return t + p.qty; }, 0);
    var value = ps.reduce(function (t, p) { return t + p.price * p.qty; }, 0);
    var label = cls === 'A' ? 'Alto giro' : cls === 'B' ? 'Médio giro' : 'Baixo giro';
    return '<p><strong>Classe ' + cls + ': ' + label + '</strong><br>' + ps.length + ' tipos, ' + units + ' unidades, ' + brl(value) + '</p>';
  }).join('');
}

/* ---------------- leitura de QR pela câmera ----------------
   O mesmo fluxo na verificação de peça e na leitura de pedido por QR:
   abre a câmera traseira, procura um QR com BarcodeDetector e entrega
   o texto lido em onCode. O botão "Parar câmera" funciona desde o
   primeiro instante, mesmo antes de a câmera abrir. */
function startCameraScan(area, opts) {
  area.innerHTML = '<p>' + esc(opts.hint) + '</p><video id="' + opts.videoId + '" autoplay playsinline></video><p><button class="btn" id="' + opts.stopId + '">Parar câmera</button></p>';
  var video = document.getElementById(opts.videoId);
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    area.innerHTML = '<p class="error">' + esc(opts.noCameraMsg) + '</p>';
    return function () {};
  }
  var stopped = false, timer = null, streamRef = null;
  function stop() {
    stopped = true;
    if (timer) clearInterval(timer);
    if (streamRef) streamRef.getTracks().forEach(function (t) { t.stop(); });
    if (opts.onStop) opts.onStop(area);
  }
  document.getElementById(opts.stopId).addEventListener('click', stop);
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
    if (stopped) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    streamRef = stream;
    video.srcObject = stream;
    var detector = ('BarcodeDetector' in window) ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    if (!detector) { if (opts.onNoDetector) opts.onNoDetector(); return; }
    timer = setInterval(function () {
      detector.detect(video).then(function (codes) {
        if (codes && codes.length) { var code = codes[0].rawValue; stop(); opts.onCode(code); }
      }).catch(function () {});
    }, 500);
  }).catch(function () {
    area.innerHTML = '<p class="error">' + esc(opts.noCameraMsg) + '</p>';
  });
  return stop;
}

/* ---------------- 2. Verificar código da peça ---------------- */
function renderVerificar(view) {
  view.innerHTML =
    '<h1>Verificar código da peça</h1><p class="muted">Confira a peça antes de vender.</p>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="sku-input">Código da peça</label><input id="sku-input" placeholder="Digite ou cole o código (ex.: EA-PAL-100)" maxlength="30" autocomplete="off"></div>' +
      '<div class="actions"><button type="button" class="btn btn-primary" id="btn-verify">Verificar peça</button>' +
      '<button type="button" class="btn" id="btn-scan">' + icon('scan') + ' Ler com a câmera</button>' +
      '<button type="button" class="btn" id="btn-paste">Colar código copiado</button></div>' +
    '</div>' +
    '<p class="muted">Exemplos: ' + ['EA-PAL-100', 'EA-REN-200', 'EA-CER-300', 'EA-COU-400'].map(function (s) { return '<button type="button" class="btn btn-sm sku-example" data-sku="' + s + '">' + s + '</button>'; }).join(' ') + '</p>' +
    '<div id="scan-area"></div><div id="verify-result" aria-live="polite"></div></div>';

  function doVerify(code) {
    var p = pieceBySKU(code);
    var res = $('#verify-result');
    if (!p) { res.innerHTML = '<p class="error">Não achei peça com esse código “' + esc(code) + '”. Confira o código na etiqueta e tente de novo.</p>'; return; }
    res.innerHTML = '<div class="card"><h2>Peça verificada</h2>' +
      photoHTML(p, 'photo-detail') +
      '<p><strong>' + esc(p.name) + '</strong>, ' + esc(p.sku) + '</p>' +
      '<p>Artesã(o): ' + esc(artisanName(p.artisanId)) + ', Categoria: ' + esc(p.category) + ', Técnica: ' + esc(p.technique) + '</p>' +
      '<p>Preço: <strong>' + brl(p.price) + '</strong>, Estoque: ' + p.qty + ' un., Localização: ' + esc(p.location) + ', Etiqueta: ' + esc(p.labelStatus) + '</p>' +
      '<p><span class="badge ' + (p.qty > 0 ? 'badge-green' : 'badge-red') + '">' + (p.qty > 0 ? 'Disponível para venda' : 'Esgotado') + '</span></p>' +
      '<p><button class="btn btn-primary" id="btn-sell" ' + (p.qty > 0 ? '' : 'disabled') + '>Vender esta peça</button></p></div>';
    var btn = $('#btn-sell');
    if (btn) btn.addEventListener('click', function () { sessionStorage.setItem('ea_prefill_sku', p.sku); go('#/sales'); });
  }
  $('#btn-verify').addEventListener('click', function () { doVerify($('#sku-input').value); });
  $('#sku-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') doVerify(e.target.value); });
  view.querySelectorAll('.sku-example').forEach(function (b) {
    b.addEventListener('click', function () { $('#sku-input').value = b.dataset.sku; doVerify(b.dataset.sku); });
  });
  $('#btn-paste').addEventListener('click', function () {
    if (!navigator.clipboard || !navigator.clipboard.readText) { toast('Colar não funciona aqui. Digite o código.'); return; }
    navigator.clipboard.readText().then(function (t) { $('#sku-input').value = t.trim(); doVerify(t.trim()); }).catch(function () { toast('Não consegui ler o código copiado. Digite com o teclado.'); });
  });
  $('#btn-scan').addEventListener('click', function () {
    startCameraScan($('#scan-area'), {
      videoId: 'scan-video',
      stopId: 'btn-stop-scan',
      hint: 'Aponte a câmera para o quadradinho da etiqueta.',
      noCameraMsg: 'Não consegui abrir a câmera. Veja se você permitiu o uso da câmera e, se não der, digite o código com o teclado.',
      onStop: function (area) { area.innerHTML = ''; },
      onNoDetector: function () { toast('A leitura pela câmera não funciona aqui. Digite o código com o teclado.'); },
      onCode: function (code) { $('#sku-input').value = code; doVerify(code); }
    });
  });
}

/* ---------------- 3. Vendas e Repasses do Dia ---------------- */
function exportPayoutsCSV(byArtisan, filename) {
  var header = ['Artesã(o)', 'Peças vendidas', 'Repasse (100%)'];
  var lines = [header.map(csvEscape).join(';')];
  Object.keys(byArtisan).forEach(function (id) {
    lines.push([artisanName(id), byArtisan[id].pieces, byArtisan[id].total.toFixed(2).replace('.', ',')].map(csvEscape).join(';'));
  });
  download(filename, '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
}
function renderRepassesDia(view) {
  var date = (location.hash.split('date=')[1] || todayISO()).slice(0, 10);
  var todays = salesOn(date);
  var gross = todays.reduce(function (t, s) { return t + s.total; }, 0);
  view.innerHTML =
    '<h1>Vendas e Repasses do Dia</h1><p class="muted">Feche o caixa sem erro: veja o que foi vendido e quanto vai para cada artesã(o).</p>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="day-date">Dia</label><input id="day-date" type="date" value="' + esc(date) + '"></div>' +
      '<div class="field"><label for="day-artisan">Vendas por artesã(o)</label><select id="day-artisan"><option value="">Todas as artesãs</option>' + db.artisans.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="day-pay">Pagamento</label><select id="day-pay"><option value="">Todas as formas</option>' + PAYMENTS.map(function (p) { return '<option>' + p + '</option>'; }).join('') + '</select></div>' +
      '<div class="actions"><button type="button" class="btn" id="day-clear">Limpar filtros</button><button type="button" class="btn" id="day-csv">' + icon('download') + ' Baixar planilha</button></div>' +
    '</div>' +
    '<div class="kpi-grid">' +
    kpi('Vendas', String(todays.length), 'neste dia') +
    kpi('Vendas brutas', brl(gross), '') +
    kpi('Repasses', brl(gross), '100% para as artesãs') +
    kpi('Do espaço', brl(0), 'sem comissão') +
    '</div>' +
    '<div id="day-body"></div></div>';

  var lastByArtisan = {};
  function draw() {
    var art = $('#day-artisan').value, pay = $('#day-pay').value;
    var list = todays.filter(function (s) {
      if (pay && s.payment !== pay) return false;
      if (art && !s.items.some(function (i) { return i.artisanId === art; })) return false;
      return true;
    });
    var byPay = {};
    PAYMENTS.forEach(function (p) { byPay[p] = { n: 0, total: 0 }; });
    list.forEach(function (s) {
      if (!byPay[s.payment]) byPay[s.payment] = { n: 0, total: 0 };
      byPay[s.payment].n += 1; byPay[s.payment].total += s.total;
    });
    var byArtisan = {};
    list.forEach(function (s) {
      var perArt = saleArtisanTotals(s);
      Object.keys(perArt).forEach(function (id) {
        if (art && id !== art) return;
        if (!byArtisan[id]) byArtisan[id] = { pieces: 0, total: 0 };
        byArtisan[id].pieces += perArt[id].pieces;
        byArtisan[id].total += perArt[id].total;
      });
    });
    lastByArtisan = byArtisan;
    var body = $('#day-body');
    body.innerHTML =
      '<h2>Como pagaram</h2><table><thead><tr><th>Forma</th><th>Vendas</th><th>Total</th></tr></thead><tbody>' +
      PAYMENTS.map(function (p) { return '<tr><td>' + p + '</td><td>' + byPay[p].n + '</td><td>' + brl(byPay[p].total) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<h2>Quanto cada artesã recebe</h2>' +
      (Object.keys(byArtisan).length ? '<table><thead><tr><th>Artesã(o)</th><th>Peças</th><th>Repasse (100%)</th></tr></thead><tbody>' + Object.keys(byArtisan).map(function (id) { return '<tr><td>' + esc(artisanName(id)) + '</td><td>' + byArtisan[id].pieces + '</td><td><strong>' + brl(byArtisan[id].total) + '</strong></td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">Nenhum repasse neste dia.</p>') +
      '<h2>Vendas do dia</h2>' +
      (list.length ? '<table><thead><tr><th>Hora</th><th>Itens</th><th>Pagamento</th><th>Operador</th><th>Total</th></tr></thead><tbody>' + list.map(function (s) {
        return '<tr><td>' + esc(s.time) + '</td><td>' + s.items.map(function (i) { return esc(i.qty) + '× ' + esc(i.name) + ' (' + esc(i.sku) + ')'; }).join('<br>') + '</td><td>' + esc(s.payment) + '</td><td>' + esc(s.operator) + '</td><td>' + brl(s.total) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="empty-state"><p>' + (todays.length ? 'Nenhuma venda com estes filtros.' : 'Nenhuma venda registrada neste dia.') + '</p>' + (todays.length ? '<button type="button" class="btn" id="day-empty-clear">Limpar filtros</button>' : '<a class="btn btn-primary" href="#/sales">Registrar primeira venda</a>') + '</div>');
    enhanceTables(body);
    var ec = $('#day-empty-clear');
    if (ec) ec.addEventListener('click', function () { $('#day-artisan').value = ''; $('#day-pay').value = ''; draw(); });
  }
  $('#day-date').addEventListener('change', function (e) { go('#/repasses-do-dia?date=' + e.target.value); });
  $('#day-artisan').addEventListener('change', draw);
  $('#day-pay').addEventListener('change', draw);
  $('#day-clear').addEventListener('click', function () { $('#day-artisan').value = ''; $('#day-pay').value = ''; draw(); });
  $('#day-csv').addEventListener('click', function () {
    if (!Object.keys(lastByArtisan).length) { toast('Nenhum repasse neste filtro para baixar.'); return; }
    exportPayoutsCSV(lastByArtisan, 'repasses-dia-' + date + '.csv');
  });
  draw();
}

/* ---------------- 4. Vender ---------------- */
var cart = [];
var cartPayment = 'Pix';
var cartDiscount = 0;
function renderSales(view) {
  view.innerHTML =
    '<h1>Vender</h1><p class="muted">Escolha as peças e finalize a venda.</p>' +
    '<ol class="steps" id="pdv-steps"><li data-s="1" class="active" aria-current="step">1. Escolha as peças</li><li data-s="2">2. Confira o carrinho</li><li data-s="3">3. Pagamento e finalizar</li></ol>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="pdv-search">Buscar por código, nome ou artesã</label><input id="pdv-search" placeholder="Buscar…" autocomplete="off"></div>' +
      '<div class="field"><label for="pdv-cat">Categoria</label><select id="pdv-cat"><option value="">Todas as categorias</option>' + CATEGORIES.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="pdv-art">Artesã(o)</label><select id="pdv-art"><option value="">Todas as artesãs</option>' + db.artisans.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + '</option>'; }).join('') + '</select></div>' +
    '</div>' +
    '<div class="tabs" role="tablist" aria-label="Etapas da venda"><button type="button" class="tab active" role="tab" aria-selected="true" id="tab-ready">Prontas para venda</button><button type="button" class="tab" role="tab" aria-selected="false" id="tab-cart">Carrinho (<span id="cart-count">0</span>)</button></div>' +
    '<div id="pdv-cart-bar"></div>' +
    '<div id="pdv-list"></div>' +
    '<div id="pdv-cart" hidden></div></div>';

  var prefill = sessionStorage.getItem('ea_prefill_sku');
  if (prefill) { sessionStorage.removeItem('ea_prefill_sku'); addToCart(prefill, 1); }

  function available() {
    var q = ($('#pdv-search').value || '').toLowerCase();
    var cat = $('#pdv-cat').value, art = $('#pdv-art').value;
    return db.pieces.filter(function (p) {
      if (p.qty <= 0) return false;
      if (cat && p.category !== cat) return false;
      if (art && p.artisanId !== art) return false;
      if (q && (p.sku + ' ' + p.name + ' ' + artisanName(p.artisanId)).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }
  function openCartTab() {
    $('#pdv-list').hidden = true; $('#pdv-cart').hidden = false;
    $('#tab-cart').classList.add('active'); $('#tab-cart').setAttribute('aria-selected', 'true');
    $('#tab-ready').classList.remove('active'); $('#tab-ready').setAttribute('aria-selected', 'false');
    drawCart(); updatePdvSteps();
  }
  function openReadyTab() {
    $('#pdv-list').hidden = false; $('#pdv-cart').hidden = true;
    $('#tab-ready').classList.add('active'); $('#tab-ready').setAttribute('aria-selected', 'true');
    $('#tab-cart').classList.remove('active'); $('#tab-cart').setAttribute('aria-selected', 'false');
    drawCartBar(); updatePdvSteps();
  }
  function updatePdvSteps() {
    var steps = document.querySelectorAll('#pdv-steps li');
    if (!steps.length) return;
    var cartVisible = !$('#pdv-cart').hidden;
    var active = cart.length === 0 ? 1 : (cartVisible ? 3 : 2);
    steps.forEach(function (li) {
      var s = Number(li.dataset.s);
      li.classList.toggle('active', s === active);
      li.classList.toggle('done', s < active);
      if (s === active) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
  }
  function drawCartBar() {
    var bar = $('#pdv-cart-bar');
    if (!bar) return;
    var count = cart.reduce(function (t, i) { return t + i.qty; }, 0);
    if (!count || !$('#pdv-cart').hidden) { bar.innerHTML = ''; return; }
    bar.innerHTML = '<div class="cart-bar" role="status"><span><strong>' + count + ' ' + (count === 1 ? 'peça' : 'peças') + ' no carrinho</strong>, Subtotal: ' + brl(cartTotal()) + '</span>' +
      '<button type="button" class="btn btn-primary btn-sm" id="btn-go-cart">Ir para o carrinho ' + icon('chevRight') + '</button></div>';
    var g = $('#btn-go-cart');
    if (g) g.addEventListener('click', openCartTab);
  }
  function drawList() {
    var list = available();
    var hasFilter = !!($('#pdv-search').value || $('#pdv-cat').value || $('#pdv-art').value);
    var box = $('#pdv-list');
    box.innerHTML = list.length
      ? '<table><thead><tr><th>Foto</th><th>Peça</th><th>Artesã(o)</th><th>Preço</th><th>Estoque</th><th>Ações</th></tr></thead><tbody>' + list.map(function (p) {
          return '<tr><td>' + photoHTML(p, 'photo-thumb') + '</td><td><strong>' + esc(p.name) + '</strong><br><span class="muted">' + esc(p.sku) + '</span></td><td>' + esc(artisanName(p.artisanId)) + '</td><td>' + brl(p.price) + '</td><td>' + p.qty + ' un.</td><td><button type="button" class="btn btn-sm btn-primary" data-add="' + esc(p.sku) + '">' + icon('plus') + ' Colocar no carrinho</button></td></tr>';
        }).join('') + '</tbody></table>'
      : '<div class="empty-state"><p>' + (hasFilter ? 'Nenhuma peça encontrada com estes filtros.' : 'Nenhuma peça com estoque disponível para venda.') + '</p>' +
        (hasFilter ? '<button type="button" class="btn" id="pdv-empty-clear">Limpar filtros</button>' : '<a class="btn btn-primary" href="#/inventory">Ir para o catálogo</a>') + '</div>';
    enhanceTables(box);
    box.querySelectorAll('[data-add]').forEach(function (b) { b.addEventListener('click', function () { addToCart(b.dataset.add, 1); }); });
    var ec = $('#pdv-empty-clear');
    if (ec) ec.addEventListener('click', function () { $('#pdv-search').value = ''; $('#pdv-cat').value = ''; $('#pdv-art').value = ''; drawList(); });
    drawCartBar();
    updatePdvSteps();
  }
  function cartTotal() { return cart.reduce(function (t, i) { return t + i.price * i.qty; }, 0); }
  function drawCart() {
    $('#cart-count').textContent = cart.reduce(function (t, i) { return t + i.qty; }, 0);
    var sub = cartTotal();
    if (cartDiscount > sub) cartDiscount = sub;
    var total = Math.max(0, sub - cartDiscount);
    var user = currentUser();
    var box = $('#pdv-cart');
    box.innerHTML =
      (cart.length ? '<table><thead><tr><th>Item</th><th>Preço</th><th>Quantidade</th><th>Subtotal</th><th>Ações</th></tr></thead><tbody>' + cart.map(function (i, idx) {
        var piece = pieceBySKU(i.sku);
        var maxQty = piece ? piece.qty : i.qty;
        return '<tr><td>' + photoHTML(piece || { photo: '' }, 'photo-thumb') + '<div><strong>' + esc(i.name) + '</strong><br><span class="muted">' + esc(i.sku) + '</span></div></td><td>' + brl(i.price) + '</td>' +
          '<td><div class="qty-stepper"><button type="button" class="btn btn-qty" data-dec="' + idx + '" aria-label="Diminuir quantidade de ' + esc(i.name) + '">−</button><span class="qty-num">' + i.qty + '</span><button type="button" class="btn btn-qty" data-inc="' + idx + '" aria-label="Aumentar quantidade de ' + esc(i.name) + '"' + (i.qty >= maxQty ? ' disabled' : '') + '>+</button></div></td>' +
          '<td><strong>' + brl(i.price * i.qty) + '</strong></td><td><button type="button" class="btn btn-sm btn-danger" data-del="' + idx + '">Tirar</button></td></tr>';
      }).join('') + '</tbody></table>' : '<div class="empty-state"><p>Carrinho vazio. Escolha as peças na aba "Prontas para venda".</p><button type="button" class="btn btn-primary" id="pdv-back-list">Escolher peças</button></div>') +
      '<h2>Forma de pagamento</h2><div class="pay-grid" role="group" aria-label="Forma de pagamento">' + PAYMENTS.map(function (p) {
        var sel = cartPayment === p;
        return '<button type="button" class="pay-card' + (sel ? ' selected' : '') + '" data-pay="' + p + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' + p + '</button>';
      }).join('') + '</div>' +
      '<div class="card card-spaced"><h2>Resumo da venda</h2>' +
      '<p>Subtotal: <strong>' + brl(sub) + '</strong></p>' +
      '<p><label for="pdv-discount">Desconto (R$)</label><input id="pdv-discount" type="number" min="0" max="' + sub + '" step="0.01" value="' + cartDiscount + '"></p>' +
      '<p><strong>Total a pagar: ' + brl(total) + '</strong></p>' +
      '<p class="muted">Data: ' + fmtDate(todayISO()) + ', Quem vendeu: ' + esc(user ? user.username : '—') + ', 100% repassado às artesãs</p>' +
      '<p><button type="button" class="btn" id="pdv-clear"' + (cart.length ? '' : ' disabled') + '>Limpar carrinho</button> <button type="button" class="btn btn-primary" id="pdv-finish" ' + (cart.length ? '' : 'disabled') + '>' + icon('check') + ' Finalizar venda</button></p></div>';
    enhanceTables(box);
    var backBtn = $('#pdv-back-list');
    if (backBtn) backBtn.addEventListener('click', openReadyTab);
    box.querySelectorAll('[data-dec]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = Number(b.dataset.dec);
        if (cart[idx].qty > 1) cart[idx].qty -= 1; else cart.splice(idx, 1);
        drawCart(); drawList();
      });
    });
    box.querySelectorAll('[data-inc]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = Number(b.dataset.inc);
        var p = pieceBySKU(cart[idx].sku);
        if (p && cart[idx].qty < p.qty) { cart[idx].qty += 1; drawCart(); drawList(); }
        else toast('Não tem mais unidades dessa peça no estoque.');
      });
    });
    box.querySelectorAll('[data-del]').forEach(function (b) { b.addEventListener('click', function () { cart.splice(Number(b.dataset.del), 1); drawCart(); drawList(); }); });
    box.querySelectorAll('[data-pay]').forEach(function (b) { b.addEventListener('click', function () { cartPayment = b.dataset.pay; drawCart(); }); });
    $('#pdv-discount').addEventListener('change', function (e) { cartDiscount = clampNum(e.target.value, 0, sub, 0); drawCart(); });
    $('#pdv-clear').addEventListener('click', function () { cart = []; cartDiscount = 0; drawCart(); drawList(); });
    $('#pdv-finish').addEventListener('click', finishSale);
    drawCartBar();
    updatePdvSteps();
  }
  function addToCart(sku, qty) {
    var p = pieceBySKU(sku);
    if (!p || p.qty <= 0) { toast('Essa peça não está disponível.'); return; }
    var inCart = cart.find(function (i) { return i.sku === p.sku; });
    var already = inCart ? inCart.qty : 0;
    if (already + qty > p.qty) { toast('Não tem essa quantidade no estoque. Só tem ' + p.qty + '.'); return; }
    if (inCart) inCart.qty += qty; else cart.push({ sku: p.sku, name: p.name, artisanId: p.artisanId, price: p.price, qty: qty });
    drawCart(); drawList();
  }
  function finishSale() {
    if (!cart.length) return;
    var sub = cartTotal();
    cartDiscount = clampNum(cartDiscount, 0, sub, 0);
    var total = Math.max(0, sub - cartDiscount);
    var user = currentUser();
    var now = new Date();
    var sale = {
      id: uid('sl'), date: todayISO(),
      time: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'),
      operator: user ? user.username : '—', payment: cartPayment, discount: cartDiscount,
      items: cart.map(function (i) { return { sku: i.sku, name: i.name, artisanId: i.artisanId, price: i.price, qty: i.qty }; }),
      total: total
    };
    cart.forEach(function (i) {
      var p = pieceBySKU(i.sku);
      if (p) { p.qty = Math.max(0, p.qty - i.qty); p.sold = (p.sold || 0) + i.qty; }
    });
    db.sales.push(sale);
    saveDB();
    cart = []; cartDiscount = 0;
    toast('Venda registrada: ' + brl(total) + ' (' + sale.payment + '). Repasse de 100% para as artesãs.');
    showDoneScreen({
      title: 'Venda registrada',
      summary: 'Venda de ' + brl(total) + ' registrada. Repasse de 100% para as artesãs.',
      rows: [
        ['Total', brl(total)],
        ['Pagamento', sale.payment],
        ['Itens', String(sale.items.reduce(function (t, i) { return t + i.qty; }, 0)) + ' un.'],
        ['Operador', sale.operator]
      ],
      actions: [
        { label: 'Nova venda', primary: true, onClick: function () { go('#/sales'); } },
        { label: 'Ver repasses do dia', onClick: function () { go('#/repasses-do-dia'); } }
      ]
    });
  }
  $('#tab-ready').addEventListener('click', openReadyTab);
  $('#tab-cart').addEventListener('click', openCartTab);
  ['pdv-search', 'pdv-cat', 'pdv-art'].forEach(function (id) { $('#' + id).addEventListener('input', drawList); });
  drawList(); drawCart();
}

/* ---------------- 4b. Pedidos da vitrine ----------------
   Pedidos feitos pelos clientes na landing (landing.html) caem no store
   `orders` do mesmo IndexedDB. A landing grava direto no store; o admin
   lê aqui. Desde a v5.1 o estoque é baixado NA CRIAÇÃO do pedido (o
   pedido já reserva as peças, com a marca `stockDeducted` ligada):
   "Cancelar pedido" devolve o que baixou; "Marcar entregue" só confirma
   a retirada e "Voltar para pendente" não mexem no estoque (ver
   adjustOrderStock, com a marca para nunca baixar nem devolver duas
   vezes). Pedidos antigos PENDENTES, feitos antes da v5.1, nunca baixaram:
   cancelar não devolve nada; entregar baixa na hora (só nesse caso, e
   só se a marca estiver desligada). Não há registro de venda automático
   na entrega — só o estoque. */
function refreshOrders() {
  if (!idbAvailable || !idbDb) return Promise.resolve(db.orders || []);
  return idbGetAll('orders').then(function (rows) {
    db.orders = rows || [];
    return db.orders;
  }).catch(function () { return db.orders || []; });
}
/* ---------------- Pedidos de outros aparelhos (QR da vitrine) ----------------
   O cliente mostra o código do pedido na tela dele (ou copia os dados) e
   o lojista lê aqui: o pedido entra na lista sem precisar de internet.
   O código traz só nome, peça, quantidade e valores — nunca o telefone. */
function importOrderPayload(text) {
  var data = null;
  try { data = JSON.parse(String(text || '').trim()); } catch (e) {}
  if (!data || data.v !== 1 || !data.id || typeof data.id !== 'string' || data.id.indexOf('ord-') !== 0) {
    toast('Esse código não é um pedido válido. Confira e tente de novo.');
    return Promise.resolve(false);
  }
  var existing = (db.orders || []).find(function (x) { return x.id === data.id; });
  if (existing) {
    toast('Esse pedido já está na lista.');
    return Promise.resolve(false);
  }
  var piece = data.s ? pieceBySKU(data.s) : null;
  /* O QR vem da câmera (qualquer pessoa pode mostrar um QR): valida e
     limita cada campo como no backup, antes de gravar. */
  var qty = clampNum(parseInt(data.q, 10), 1, 100000, 1);
  var unitPrice = clampNum(Number(data.u), 0, 1000000, piece ? piece.price : 0);
  var total = clampNum(Number(data.t), 0, 10000000, 0);
  var order = {
    id: cleanStr(data.id, 60),
    createdAt: cleanDateTimeISO(data.c, new Date().toISOString()),
    customerName: cleanStr(data.n || '', 120),
    phone: '',
    sku: cleanStr(data.s || '', 30).toUpperCase(),
    pieceName: cleanStr(data.p || '', 120) || (piece ? piece.name : ''),
    artisanId: cleanStr(data.a || '', 60) || (piece ? piece.artisanId : ''),
    artisanName: '',
    qty: qty,
    unitPrice: unitPrice,
    total: total || unitPrice * qty,
    status: 'pendente',
    deliveredAt: null,
    cancelledAt: null,
    /* v5.1: a marca de estoque começa desligada e é ligada pela baixa na
       importação (ver abaixo): o pedido por QR segue a regra nova e já
       reserva as peças neste aparelho. */
    stockDeducted: false,
    source: 'qr',
    updatedAt: Date.now()
  };
  /* v5.1: a baixa acontece AQUI, na importação. A landing baixou o
     estoque no aparelho do cliente, mas este aparelho tem a sua própria
     cópia do estoque, que ainda não baixou — importar sem baixar deixaria
     este aparelho vendendo peça já reservada. Se não der para baixar
     aqui (peça sumiu ou o estoque não alcança), o pedido entra mesmo
     assim, sem a marca, e o cancelamento não devolve nada neste aparelho
     (nunca devolve o que nunca baixou). */
  return adjustOrderStock(order, 'deduct').then(function (res) {
    var stockRow;
    if (res.changed) stockRow = 'Reservado: baixou de ' + res.before + ' para ' + res.after + ' un.';
    else if (res.reason === 'missing') stockRow = 'Peça não encontrada neste aparelho: sem reserva de estoque.';
    else if (res.reason === 'insufficient') stockRow = 'Sem reserva neste aparelho: só há ' + (res.before || 0) + ' un. em estoque.';
    else stockRow = 'Sem mudança no estoque';
    return idbPutOne('orders', order).then(function () {
    db.orders = (db.orders || []).concat([order]);
    lastKnownSyncState.orders[order.id] = recordSyncFingerprint(order);
    notifyDBChange('orders');
    renderNav();
    render();
    showDoneScreen({
      title: 'Pedido lido',
      summary: 'Pedido #' + orderNum(order) + ' de ' + (order.customerName || '—') + ' entrou na lista de pedidos.',
      rows: [
        ['Pedido', '#' + orderNum(order)],
        ['Cliente', order.customerName || '—'],
        ['Peça', (order.pieceName || '—') + ' (' + (order.qty || 0) + ' un.)'],
        ['Total', brl(order.total || 0)],
        ['Estoque', stockRow]
      ],
      actions: [
        { label: 'Ver pedidos', primary: true, onClick: function () { render(); } },
        { label: 'Ler outro pedido', onClick: function () { openOrderScanModal(); } }
      ]
    });
    toast('Pedido #' + orderNum(order) + ' lido e adicionado à lista.');
    if (!res.ok) toast('Atenção: não consegui reservar o estoque deste pedido neste aparelho.');
    try { playOrderAlertSound(); } catch (e) {}
    return true;
  }).catch(function () {
    /* o estoque baixou e o pedido não gravou: devolve a baixa */
    if (res.changed) adjustOrderStock(order, 'return').catch(function () {});
    toast('Não consegui salvar o pedido. Tente de novo.');
    return false;
  });
  });
}
function openOrderScanModal() {
  openModal('<h2>Ler pedido por QR</h2><p>Aponte a câmera para o código na tela do cliente. Sem câmera, cole os dados do pedido no campo abaixo.</p>' +
    '<div id="ordscan-area"><p><button type="button" class="btn btn-primary" id="ordscan-start">Abrir câmera</button></p></div>' +
    '<p><label for="ordscan-paste">Ou cole os dados do pedido</label><textarea id="ordscan-paste" rows="3" placeholder="Cole aqui o texto copiado do pedido"></textarea></p>' +
    '<p id="ordscan-error" class="error" role="alert" hidden></p>' +
    '<div class="modal-actions"><button type="button" class="btn btn-primary" id="ordscan-import">Importar pedido</button><button type="button" class="btn" id="ordscan-close">Fechar</button></div>');
  var closed = false;
  function close() { if (!closed) { closed = true; closeModal(); } }
  $('#ordscan-close').addEventListener('click', close);
  $('#ordscan-import').addEventListener('click', function () {
    var text = $('#ordscan-paste').value;
    var errEl = $('#ordscan-error');
    importOrderPayload(text).then(function (ok) {
      if (ok) close();
      else if (errEl) {
        errEl.textContent = 'Não consegui ler esses dados. Confira o texto copiado e tente de novo.';
        errEl.hidden = false;
      }
    });
  });
  $('#ordscan-start').addEventListener('click', function () {
    startCameraScan($('#ordscan-area'), {
      videoId: 'ordscan-video',
      stopId: 'ordscan-stop',
      hint: 'Aponte a câmera para o código na tela do cliente.',
      noCameraMsg: 'Não consegui abrir a câmera. Veja se você permitiu o uso da câmera e, se não der, cole os dados do pedido no campo abaixo.',
      onStop: function (area) { if (!closed) area.innerHTML = '<p>Câmera parada.</p>'; },
      onNoDetector: function () { toast('A leitura pela câmera não funciona aqui. Cole os dados do pedido no campo abaixo.'); },
      onCode: function (code) { importOrderPayload(code).then(function (ok) { if (ok) close(); }); }
    });
  });
}
/* Filtro da tela de Pedidos, guardado fora da função para sobreviver ao
   redesenho da tela (ao marcar um pedido como entregue, o filtro muda
   para "todos" para a pessoa ver o pedido com o status novo). */
var ordersFilterState = 'pendente', ordersQueryState = '';
/* Trava contra duplo clique/confirmar duas vezes: a trava é ligada de
   forma síncrona dentro do "Confirmar" (antes de qualquer await) e
   solta em todos os fins do fluxo — o "Cancelar" do modal nunca liga
   a trava, então não há como ela ficar presa. */
var orderStockBusy = {};
function orderStockDeducted(o) { return !!(o && o.stockDeducted); }
/* ---------------- estoque dinâmico no fluxo do pedido (v5.1) ----------------
   Baixa ou devolve o estoque de UM pedido, de forma idempotente, pela
   marca `stockDeducted` no pedido (a marca significa "o estoque deste
   pedido já foi baixado"):
   - 'deduct': só baixa se a marca estiver desligada; se já estiver ligada
     (duplo clique, recarga no meio, reabertura repetida), não faz nada.
     Quem baixa: a CRIAÇÃO do pedido na landing (saveOrderWithStock), a
     importação por QR e a entrega de pedido ANTIGO pendente (feito antes
     da v5.1, que nunca baixou — ver o botão de entrega).
   - 'return': só devolve se a marca estiver ligada; se estiver desligada
     (pedido antigo pendente, ou entregue ANTES da v4.4, quando a entrega
     não baixava estoque), não faz nada — nunca devolve o que nunca baixou.
     Quem devolve: o CANCELAMENTO (pendente ou entregue).
   Resolve {ok:true, changed, piece, before, after} ou {ok:false,
   reason:'missing'|'insufficient', piece, before}. A peça é gravada no
   IndexedDB com updatedAt novo e a impressão digital do sync é atualizada,
   para a baixa subir no catálogo do GitHub pelo onLocalChange existente
   (o push lê as peças direto do IndexedDB — ver buildCatalogFromLocal).
   O objeto da peça em memória é o mesmo de db.pieces, então KPIs, Estoque
   e vitrine passam a ver o número novo sem recarregar. */
function adjustOrderStock(o, mode) {
  var qty = o.qty || 0;
  if (mode === 'deduct' && orderStockDeducted(o)) return Promise.resolve({ ok: true, changed: false });
  if (mode === 'return' && !orderStockDeducted(o)) return Promise.resolve({ ok: true, changed: false });
  var piece = o.sku ? pieceBySKU(o.sku) : null;
  if (!piece) {
    if (mode === 'return') {
      /* a peça sumiu do catálogo depois da entrega: não há estoque para
         devolver; desliga a marca para não tentar de novo para sempre */
      o.stockDeducted = false;
      return Promise.resolve({ ok: true, changed: false, missing: true });
    }
    return Promise.resolve({ ok: false, reason: 'missing' });
  }
  var before = piece.qty || 0, after;
  if (mode === 'deduct') {
    if (before < qty) return Promise.resolve({ ok: false, reason: 'insufficient', piece: piece, before: before });
    after = before - qty;
  } else {
    after = before + qty;
  }
  piece.qty = after;
  piece.updatedAt = Date.now();
  lastKnownSyncState.pieces[piece.id] = recordSyncFingerprint(piece);
  return idbPutOne('pieces', piece).then(function () {
    o.stockDeducted = (mode === 'deduct');
    return { ok: true, changed: true, piece: piece, before: before, after: after };
  });
}
function renderOrders(view) {
  view.innerHTML =
    '<h1>Pedidos</h1>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="ord-status">Status</label><select id="ord-status"><option value="todos"' + (ordersFilterState === 'todos' ? ' selected' : '') + '>Todos</option><option value="pendente"' + (ordersFilterState === 'pendente' ? ' selected' : '') + '>Pendentes</option><option value="entregue"' + (ordersFilterState === 'entregue' ? ' selected' : '') + '>Entregues</option><option value="cancelado"' + (ordersFilterState === 'cancelado' ? ' selected' : '') + '>Cancelados</option></select></div>' +
      '<div class="field"><label for="ord-search">Buscar</label><input id="ord-search" type="search" placeholder="Cliente ou peça" autocomplete="off" value="' + esc(ordersQueryState) + '"></div>' +
      '<div class="actions"><button type="button" class="btn" id="btn-scan-order">Ler pedido por QR</button></div>' +
    '</div><p class="muted">O cliente mostra o código na tela dele ou cola os dados do pedido, e ele entra aqui na lista.</p><div id="ord-body"><p class="empty">Carregando pedidos…</p></div></div>';
  var filterStatus = ordersFilterState, query = ordersQueryState;
  function draw() {
    var list = (db.orders || []).slice().sort(function (a, b) {
      /* pendentes primeiro, depois entregues, cancelados por último; dentro
         de cada grupo, o mais recente primeiro */
      var rank = { pendente: 0, entregue: 1, cancelado: 2 };
      var ra = rank[a.status] == null ? 3 : rank[a.status];
      var rb = rank[b.status] == null ? 3 : rank[b.status];
      if (ra !== rb) return ra - rb;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    }).filter(function (o) {
      if (filterStatus !== 'todos' && o.status !== filterStatus) return false;
      if (!query) return true;
      var q = query.toLowerCase();
      return ((o.customerName || '') + ' ' + (o.pieceName || '') + ' ' + (o.sku || '')).toLowerCase().indexOf(q) !== -1;
    });
    var pend = (db.orders || []).filter(function (o) { return o.status === 'pendente'; });
    var pendTotal = pend.reduce(function (t, o) { return t + (o.total || 0); }, 0);
    var done = (db.orders || []).filter(function (o) { return o.status === 'entregue'; });
    var cancelled = (db.orders || []).filter(function (o) { return o.status === 'cancelado'; });
    /* a leitura do banco é assíncrona: se a tela já foi trocada (ex.: a
       tela de conclusão "Pedido lido" substituiu #view antes desta
       leitura voltar), #ord-body não existe mais — sem a guarda, o
       desenho quebra com TypeError não tratado (achado no teste v4.3). */
    var ordBody = $('#ord-body');
    if (!ordBody) return;
    ordBody.innerHTML =
      '<div class="kpi-grid">' + kpi('Pendentes', String(pend.length), brl(pendTotal) + ' a receber na retirada') + kpi('Entregues', String(done.length), '') + kpi('Cancelados', String(cancelled.length), '') + kpi('Todos os pedidos', String((db.orders || []).length), '') + '</div>' +
      (list.length ? '<table><thead><tr><th>Pedido</th><th>Cliente</th><th>Peça</th><th>Artesã(o)</th><th>Qtd.</th><th>Total</th><th>Status</th><th>Ações</th></tr></thead><tbody>' + list.map(function (o) {
        var badge = o.status === 'entregue' ? '<span class="badge badge-green">Entregue</span>' : o.status === 'cancelado' ? '<span class="badge">Cancelado</span>' : '<span class="badge badge-orange">Pendente</span>';
        var actions = '<button class="btn btn-sm" data-receipt="' + esc(o.id) + '">Recibo</button> ';
        if (o.status === 'pendente') actions += '<button class="btn btn-sm btn-primary" data-deliver="' + esc(o.id) + '">Marcar entregue</button> <button class="btn btn-sm btn-danger" data-cancel="' + esc(o.id) + '">Cancelar pedido</button>';
        else if (o.status === 'entregue') actions += '<button class="btn btn-sm" data-reopen="' + esc(o.id) + '">Voltar para pendente</button> <button class="btn btn-sm btn-danger" data-cancel="' + esc(o.id) + '">Cancelar pedido</button>';
        return '<tr><td><strong>#' + esc(orderNum(o)) + '</strong><br><span class="muted">' + esc(fmtDateTime(o.createdAt)) + '</span>' +
          (o.deliveredAt ? '<br><span class="muted">Entregue: ' + esc(fmtDateTime(o.deliveredAt)) + '</span>' : '') +
          (o.cancelledAt ? '<br><span class="muted">Cancelado: ' + esc(fmtDateTime(o.cancelledAt)) + '</span>' : '') + '</td>' +
          '<td>' + esc(o.customerName || '—') + (o.phone ? '<br><span class="muted">' + esc(o.phone) + '</span>' : '') + '</td>' +
          '<td>' + esc(o.pieceName || '—') + '<br><span class="muted">' + esc(o.sku || '') + '</span></td>' +
          '<td>' + esc(o.artisanName || artisanName(o.artisanId)) + '</td>' +
          '<td>' + (o.qty || 0) + '</td><td><strong>' + brl(o.total || 0) + '</strong></td>' +
          '<td>' + badge + '</td><td>' + actions + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="empty">Nenhum pedido ' + (filterStatus === 'todos' ? '' : filterStatus + ' ') + 'por aqui.</p>');
    view.querySelectorAll('[data-deliver]').forEach(function (b) {
      b.addEventListener('click', function () {
        var o = (db.orders || []).find(function (x) { return x.id === b.dataset.deliver; });
        if (!o || o.status !== 'pendente') return;
        /* v5.1: entregar NÃO mexe no estoque quando o pedido já baixou na
           criação (marca stockDeducted ligada — o caso normal). Só o
           pedido ANTIGO pendente, feito antes da v5.1 e sem a marca, baixa
           na entrega — e só ele é validado ANTES da confirmação. */
        var deducted = orderStockDeducted(o);
        var piece = o.sku ? pieceBySKU(o.sku) : null;
        var stockMsg;
        if (deducted) {
          stockMsg = ' O estoque já baixou quando o pedido foi feito, então entregar não muda o estoque.';
        } else {
          if (!piece) { toast('A peça "' + (o.pieceName || o.sku) + '" não existe mais no estoque. O pedido continua pendente.'); return; }
          if ((piece.qty || 0) < (o.qty || 0)) { toast('Não há estoque suficiente: "' + (o.pieceName || o.sku) + '" tem ' + (piece.qty || 0) + ' un. e o pedido precisa de ' + (o.qty || 0) + '. O pedido continua pendente.'); return; }
          stockMsg = ' O estoque da peça vai baixar de ' + (piece.qty || 0) + ' para ' + Math.max(0, (piece.qty || 0) - (o.qty || 0)) + ' un.';
        }
        confirmModal('Marcar como entregue?', 'Pedido #' + orderNum(o) + ': ' + o.customerName + ', ' + o.pieceName + ' (' + o.qty + ' un., ' + brl(o.total) + '). Confirme só depois que o cliente retirar a peça.' + stockMsg, function () {
          if (orderStockBusy[o.id]) { toast('Esse pedido já está sendo atualizado.'); return; }
          orderStockBusy[o.id] = true;
          /* revalida no momento do confirmar: o estoque pode ter mudado
             (venda no PDV, outra aba) entre abrir a confirmação e confirmar */
          var fresh = (db.orders || []).find(function (x) { return x.id === o.id; }) || o;
          if (fresh.status !== 'pendente') { orderStockBusy[o.id] = false; toast('Esse pedido já foi atualizado.'); return; }
          var wasDeducted = orderStockDeducted(fresh);
          var deductPromise = wasDeducted
            ? Promise.resolve({ ok: true, changed: false })
            : adjustOrderStock(fresh, 'deduct');
          deductPromise.then(function (res) {
            if (!res.ok) {
              orderStockBusy[o.id] = false;
              if (res.reason === 'missing') toast('A peça "' + (fresh.pieceName || fresh.sku) + '" não existe mais no estoque. O pedido continua pendente.');
              else toast('Não há estoque suficiente: "' + (fresh.pieceName || fresh.sku) + '" tem ' + (res.before || 0) + ' un. e o pedido precisa de ' + (fresh.qty || 0) + '. O pedido continua pendente.');
              return;
            }
            fresh.status = 'entregue';
            fresh.deliveredAt = new Date().toISOString();
            fresh.updatedAt = Date.now();
            /* Grava primeiro e só depois redesenha: assim o refreshOrders()
               lê o estado novo do banco (e o saveDB() geral não é chamado
               aqui — ele reescreveria todos os stores e poderia reverter
               este pedido com dados desatualizados da memória). */
            idbPutOne('orders', fresh).then(function () {
              orderStockBusy[o.id] = false;
              lastKnownSyncState.orders[fresh.id] = recordSyncFingerprint(fresh);
              notifyDBChange('orders');
              if (window.CloudSync) window.CloudSync.onLocalChange('orders');
              ordersFilterState = 'todos';
              renderNav();
              showDoneScreen({
                title: 'Pedido entregue',
                summary: 'Pedido #' + orderNum(fresh) + ' de ' + (fresh.customerName || '—') + ' marcado como entregue.',
                rows: [
                  ['Pedido', '#' + orderNum(fresh)],
                  ['Cliente', fresh.customerName || '—'],
                  ['Peça', (fresh.pieceName || '—') + ' (' + (fresh.qty || 0) + ' un.)'],
                  ['Total', brl(fresh.total || 0)],
                  ['Entregue em', fmtDateTime(fresh.deliveredAt)],
                  ['Estoque', res.changed ? ('Baixou de ' + res.before + ' para ' + res.after + ' un.') : (wasDeducted ? 'Já baixado na criação do pedido' : 'Sem mudança no estoque')]
                ],
                actions: [
                  { label: 'Ver pedidos', primary: true, onClick: function () { render(); } },
                  { label: 'Recibo', onClick: function () { printReceipt(fresh); } }
                ]
              });
              toast('Pedido #' + orderNum(fresh) + ' marcado como entregue.');
            }).catch(function () {
              /* o estoque já baixou e o pedido não gravou: desfaz a baixa
                 para não deixar o estoque e o pedido divergentes */
              fresh.status = 'pendente'; fresh.deliveredAt = null;
              if (res.changed) adjustOrderStock(fresh, 'return').catch(function () {});
              orderStockBusy[o.id] = false;
              toast('Não consegui salvar. Tente de novo.');
            });
          }).catch(function () {
            orderStockBusy[o.id] = false;
            toast('Não consegui salvar. Tente de novo.');
          });
        });
      });
    });
    view.querySelectorAll('[data-reopen]').forEach(function (b) {
      b.addEventListener('click', function () {
        var o = (db.orders || []).find(function (x) { return x.id === b.dataset.reopen; });
        if (!o || o.status !== 'entregue') return;
        /* v5.1: voltar para pendente NÃO mexe no estoque — o pedido novo
           continua baixado (a reserva vale até cancelar ou entregar).
           O pedido entregue ANTES da v4.4 nunca baixou nada (marca
           desligada) e voltar também não devolve nada. */
        var stockMsg = orderStockDeducted(o)
          ? ' O estoque continua baixado: a reserva vale até cancelar ou entregar.'
          : ' Este pedido não baixou estoque quando foi feito, então voltar para pendente não devolve nada.';
        confirmModal('Voltar para pendente?', 'Pedido #' + orderNum(o) + ': ' + o.customerName + ', ' + o.pieceName + '. Ele volta para a lista de pendentes.' + stockMsg, function () {
          if (orderStockBusy[o.id]) { toast('Esse pedido já está sendo atualizado.'); return; }
          orderStockBusy[o.id] = true;
          var fresh = (db.orders || []).find(function (x) { return x.id === o.id; }) || o;
          if (fresh.status !== 'entregue') { orderStockBusy[o.id] = false; toast('Esse pedido já foi atualizado.'); return; }
          /* v5.1: voltar para pendente NÃO mexe no estoque (a reserva
             continua baixada) — não há baixa nem devolução para desfazer. */
          var prevDeliveredAt = fresh.deliveredAt;
          fresh.status = 'pendente';
          fresh.deliveredAt = null;
          fresh.updatedAt = Date.now();
          idbPutOne('orders', fresh).then(function () {
            orderStockBusy[o.id] = false;
            lastKnownSyncState.orders[fresh.id] = recordSyncFingerprint(fresh);
            notifyDBChange('orders');
            if (window.CloudSync) window.CloudSync.onLocalChange('orders');
            ordersFilterState = 'todos';
            render(); renderNav();
            toast('Pedido voltou para pendente. O estoque continua baixado.');
          }).catch(function () {
            fresh.status = 'entregue'; fresh.deliveredAt = prevDeliveredAt;
            orderStockBusy[o.id] = false;
            toast('Não consegui salvar. Tente de novo.');
          });
        });
      });
    });
    view.querySelectorAll('[data-cancel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var o = (db.orders || []).find(function (x) { return x.id === b.dataset.cancel; });
        if (!o || o.status === 'cancelado') return;
        /* v5.1: cancelar devolve o estoque se o pedido baixou (marca
           ligada — pedido novo, ou antigo entregue, que baixou na
           entrega pela regra velha). Pedido antigo PENDENTE nunca
           baixou, então cancelar não devolve nada. */
        var piece = o.sku ? pieceBySKU(o.sku) : null;
        var stockMsg;
        if (orderStockDeducted(o) && piece) stockMsg = ' O estoque volta de ' + (piece.qty || 0) + ' para ' + ((piece.qty || 0) + (o.qty || 0)) + ' un.';
        else if (orderStockDeducted(o)) stockMsg = ' A peça não existe mais no estoque, então não há o que devolver.';
        else if (o.status === 'entregue') stockMsg = ' Este pedido não baixou estoque quando foi feito, então cancelar não devolve nada.';
        else stockMsg = ' O estoque não muda: este pedido não baixou estoque quando foi feito.';
        confirmModal('Cancelar pedido?', 'Pedido #' + orderNum(o) + ': ' + o.customerName + ', ' + o.pieceName + ' (' + o.qty + ' un., ' + brl(o.total) + ').' + stockMsg + ' O pedido continua na lista, como cancelado.', function () {
          if (orderStockBusy[o.id]) { toast('Esse pedido já está sendo atualizado.'); return; }
          orderStockBusy[o.id] = true;
          var fresh = (db.orders || []).find(function (x) { return x.id === o.id; }) || o;
          if (fresh.status === 'cancelado') { orderStockBusy[o.id] = false; toast('Esse pedido já foi cancelado.'); return; }
          adjustOrderStock(fresh, 'return').then(function (res) {
            var prevStatus = fresh.status, prevDeliveredAt = fresh.deliveredAt;
            fresh.status = 'cancelado';
            fresh.cancelledAt = new Date().toISOString();
            fresh.updatedAt = Date.now();
            idbPutOne('orders', fresh).then(function () {
              orderStockBusy[o.id] = false;
              lastKnownSyncState.orders[fresh.id] = recordSyncFingerprint(fresh);
              notifyDBChange('orders');
              if (window.CloudSync) window.CloudSync.onLocalChange('orders');
              ordersFilterState = 'todos';
              renderNav();
              showDoneScreen({
                title: 'Pedido cancelado',
                summary: 'Pedido #' + orderNum(fresh) + ' de ' + (fresh.customerName || '—') + ' cancelado.',
                rows: [
                  ['Pedido', '#' + orderNum(fresh)],
                  ['Cliente', fresh.customerName || '—'],
                  ['Peça', (fresh.pieceName || '—') + ' (' + (fresh.qty || 0) + ' un.)'],
                  ['Total', brl(fresh.total || 0)],
                  ['Estoque', res.changed ? ('Devolvido: voltou para ' + res.after + ' un.') : 'Sem mudança no estoque']
                ],
                actions: [
                  { label: 'Ver pedidos', primary: true, onClick: function () { render(); } }
                ]
              });
              toast('Pedido #' + orderNum(fresh) + ' cancelado.');
            }).catch(function () {
              fresh.status = prevStatus; fresh.deliveredAt = prevDeliveredAt; fresh.cancelledAt = null;
              if (res.changed) adjustOrderStock(fresh, 'deduct').catch(function () {});
              orderStockBusy[o.id] = false;
              toast('Não consegui salvar. Tente de novo.');
            });
          }).catch(function () {
            orderStockBusy[o.id] = false;
            toast('Não consegui salvar. Tente de novo.');
          });
        });
      });
    });
    view.querySelectorAll('[data-receipt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var o = (db.orders || []).find(function (x) { return x.id === b.dataset.receipt; });
        if (o) printReceipt(o);
      });
    });
  }
  $('#ord-status').addEventListener('change', function (e) { filterStatus = e.target.value; ordersFilterState = filterStatus; draw(); });
  $('#ord-search').addEventListener('input', function (e) { query = e.target.value.trim(); ordersQueryState = query; draw(); });
  var scanBtn = $('#btn-scan-order');
  if (scanBtn) scanBtn.addEventListener('click', openOrderScanModal);
  refreshOrders().then(function () { renderNav(); draw(); });
}

/* ---------------- impressão em folha só (#print-sheet) ----------------
   Mostra só a folha, imprime e limpa depois. Mesmo fluxo no recibo do
   pedido e nas etiquetas térmicas. */
function printSheet(sheet, bodyClass) {
  document.body.classList.add(bodyClass);
  function cleanup() {
    document.body.classList.remove(bodyClass);
    sheet.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  }
  window.addEventListener('afterprint', cleanup);
  window.print();
  /* Reserva: se o navegador não disparar afterprint, limpa depois. */
  setTimeout(function () { if (!document.body.classList.contains(bodyClass)) return; cleanup(); }, 30000);
}

/* ---------------- recibo do pedido (térmica 72 mm) ----------------
   Monta o recibo na folha de impressão (#print-sheet) e imprime.
   Mesmo padrão das etiquetas: só a folha aparece na impressão. */
function printReceiptHTML(o) {
  var s = db.settings || {};
  function row(k, v) { return '<p class="print-r"><span>' + esc(k) + '</span><span><strong>' + esc(v) + '</strong></span></p>'; }
  return '<div class="print-receipt">' +
    '<p class="print-shop">ESPAÇO ARACATI</p>' +
    '<p class="print-sub">Centro de Artesanato · Aracati/CE</p>' +
    '<p class="print-sub">' + esc(s.address || '') + '</p>' +
    '<p class="print-sep">— — — — — — — — — —</p>' +
    '<p class="print-title">RECIBO Nº ' + esc(orderNum(o)) + '</p>' +
    '<p class="print-meta">Pedido: ' + esc(fmtDateTime(o.createdAt)) + '</p>' +
    (o.deliveredAt ? '<p class="print-meta">Entregue: ' + esc(fmtDateTime(o.deliveredAt)) + '</p>' : '') +
    (o.cancelledAt ? '<p class="print-meta">Cancelado: ' + esc(fmtDateTime(o.cancelledAt)) + '</p>' : '') +
    '<p class="print-sep">— — — — — — — — — —</p>' +
    row('Cliente', o.customerName || '—') +
    (o.phone ? row('Telefone', o.phone) : '') +
    row('Peça', (o.pieceName || '—') + ' (' + (o.sku || '') + ')') +
    row('Artesã(o)', o.artisanName || artisanName(o.artisanId)) +
    row('Quantidade', String(o.qty || 0) + ' un.') +
    row('Preço unitário', brl(o.unitPrice || 0)) +
    '<p class="print-sep">— — — — — — — — — —</p>' +
    '<p class="print-total">TOTAL ' + esc(brl(o.total || 0)) + '</p>' +
    '<p class="print-sep">— — — — — — — — — —</p>' +
    '<p class="print-meta">Pagamento na retirada na loja.</p>' +
    '<p class="print-meta">Repasse 100% para a artesã.</p>' +
    '<p class="print-meta">Status: ' + (o.status === 'cancelado' ? 'Cancelado' : o.status === 'entregue' ? 'Entregue' : 'Pendente') + '</p>' +
    '<p class="print-sep">— — — — — — — — — —</p>' +
    '<p class="print-thanks">Obrigado pela preferência!</p>' +
    '<p class="print-sub">Espaço Aracati · feito à mão no Ceará</p>' +
    '</div>';
}
function printReceipt(order) {
  if (!order) { toast('Pedido não encontrado para o recibo.'); return; }
  var sheet = document.getElementById('print-sheet');
  sheet.innerHTML = printReceiptHTML(order);
  printSheet(sheet, 'printing-receipt');
}

/* ---------------- 5. Catálogo e Estoque ---------------- */
function renderInventory(view) {
  var tab = (location.hash.split('tab=')[1] || 'catalog').split('&')[0];
  view.innerHTML =
    '<h1>Catálogo e Estoque</h1><p class="muted">Cadastre peças, coloque preço e etiqueta e acompanhe o que vende.</p>' +
    '<div class="kpi-grid">' +
    kpi('Peças', String(db.pieces.length), '') +
    kpi('Em estoque', String(db.pieces.reduce(function (t, p) { return t + p.qty; }, 0)) + ' un.', '') +
    kpi('Vendidas', String(db.pieces.reduce(function (t, p) { return t + (p.sold || 0); }, 0)), '') +
    kpi('Valor em estoque', brl(stockValue()), '') +
    kpi('Sem etiqueta', String(db.pieces.filter(function (p) { return p.labelStatus === 'Pendente'; }).length), '') +
    '</div>' +
    '<div class="tabs" role="tablist" aria-label="Visualização do estoque"><button type="button" class="tab' + (tab === 'catalog' ? ' active' : '') + '" role="tab" aria-selected="' + (tab === 'catalog' ? 'true' : 'false') + '" id="tab-cat">Catálogo</button><button type="button" class="tab' + (tab === 'alerts' ? ' active' : '') + '" role="tab" aria-selected="' + (tab === 'alerts' ? 'true' : 'false') + '" id="tab-alerts">Peças acabando (' + db.pieces.filter(function (p) { return p.qty <= p.minQty; }).length + ')</button></div>' +
    '<div id="inv-body"></div>';

  $('#tab-cat').addEventListener('click', function () { go('#/inventory'); });
  $('#tab-alerts').addEventListener('click', function () { go('#/inventory?tab=alerts'); });

  if (tab === 'alerts') { renderAlerts($('#inv-body')); return; }

  $('#inv-body').innerHTML =
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="inv-search">Buscar por código, nome, artesã ou técnica</label><input id="inv-search" placeholder="Buscar…" autocomplete="off"></div>' +
      '<div class="field"><label for="inv-art">Artesã(o)</label><select id="inv-art"><option value="">Todas as artesãs</option>' + db.artisans.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="inv-cat">Categoria</label><select id="inv-cat"><option value="">Todas as categorias</option>' + CATEGORIES.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="inv-status">Status</label><select id="inv-status"><option value="">Todos os status</option><option value="ok">Tudo certo</option><option value="low">Acabando</option><option value="out">Esgotado</option></select></div>' +
      '<div class="actions"><button type="button" class="btn" id="inv-clear">Limpar filtros</button><button type="button" class="btn" id="inv-csv">' + icon('download') + ' Baixar planilha</button><button type="button" class="btn btn-primary" id="inv-new">' + icon('plus') + ' Cadastrar peça</button></div>' +
    '</div><div id="inv-table"></div></div>';

  function draw() {
    var q = ($('#inv-search').value || '').toLowerCase();
    var art = $('#inv-art').value, cat = $('#inv-cat').value, st = $('#inv-status').value;
    var hasFilter = !!(q || art || cat || st);
    var list = db.pieces.filter(function (p) {
      if (art && p.artisanId !== art) return false;
      if (cat && p.category !== cat) return false;
      if (st === 'ok' && p.qty <= p.minQty) return false;
      if (st === 'low' && !(p.qty > 0 && p.qty <= p.minQty)) return false;
      if (st === 'out' && p.qty > 0) return false;
      if (q && (p.sku + ' ' + p.name + ' ' + artisanName(p.artisanId) + ' ' + p.technique).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var tbl = $('#inv-table');
    tbl.innerHTML = list.length
      ? '<table><thead><tr><th>Foto</th><th>Peça</th><th>Tipo / Técnica</th><th>Estoque</th><th>Preço</th><th>Ritmo</th><th>Localização</th><th>Etiqueta</th><th>Status</th><th>Ações</th></tr></thead><tbody>' + list.map(function (p) {
          var status = p.qty === 0 ? '<span class="badge badge-red">Esgotado</span>' : p.qty <= p.minQty ? '<span class="badge badge-orange">Acabando</span>' : '<span class="badge badge-green">OK</span>';
          return '<tr><td>' + photoHTML(p, 'photo-thumb') + '</td><td><strong>' + esc(p.name) + '</strong><br><span class="muted">' + esc(p.sku) + ' · ' + esc(artisanName(p.artisanId)) + '</span></td><td>' + esc(p.category) + '<br><span class="muted">' + esc(p.technique) + '</span></td><td>' + p.qty + ' un.<br><span class="muted">mín. ' + p.minQty + '</span></td><td>' + brl(p.price) + '</td><td>' + esc(p.abc) + '</td><td>' + esc(p.location) + '</td><td>' + esc(p.labelStatus) + '</td><td>' + status + '</td><td><button type="button" class="btn btn-sm" data-edit="' + esc(p.sku) + '">Editar</button> <button type="button" class="btn btn-sm" data-dup="' + esc(p.sku) + '">Copiar peça</button> <button type="button" class="btn btn-sm btn-danger" data-del="' + esc(p.sku) + '">Excluir</button></td></tr>';
        }).join('') + '</tbody></table>'
      : '<div class="empty-state"><p>' + (hasFilter ? 'Nenhuma peça encontrada com estes filtros.' : 'Nenhuma peça cadastrada ainda.') + '</p>' +
        (hasFilter ? '<button type="button" class="btn" id="inv-empty-clear">Limpar filtros</button>' : '<button type="button" class="btn btn-primary" id="inv-empty-new">' + icon('plus') + ' Cadastrar primeira peça</button>') + '</div>';
    enhanceTables(tbl);
    var ec = $('#inv-empty-clear');
    if (ec) ec.addEventListener('click', function () { $('#inv-search').value = ''; $('#inv-art').value = ''; $('#inv-cat').value = ''; $('#inv-status').value = ''; draw(); });
    var en = $('#inv-empty-new');
    if (en) en.addEventListener('click', function () { openPieceForm(null); });
    tbl.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { openPieceForm(pieceBySKU(b.dataset.edit)); }); });
    tbl.querySelectorAll('[data-dup]').forEach(function (b) { b.addEventListener('click', function () { duplicatePiece(b.dataset.dup); }); });
    tbl.querySelectorAll('[data-del]').forEach(function (b) { b.addEventListener('click', function () {
      var p = pieceBySKU(b.dataset.del);
      if (!isAdmin()) { toast('Somente o administrador pode excluir peças.'); return; }
      confirmModal('Apagar peça', 'Apagar "' + p.name + '" (' + p.sku + ')? Depois não dá para voltar atrás.', function () {
        db.pieces = db.pieces.filter(function (x) { return x.sku !== p.sku; });
        saveDB(); render();
      });
    }); });
  }
  function duplicatePiece(sku) {
    var p = pieceBySKU(sku);
    if (!p) return;
    var copy = JSON.parse(JSON.stringify(p));
    copy.id = uid('pc');
    copy.sku = nextSKU(p.category);
    copy.name = p.name + ' (cópia)';
    copy.qty = 0;
    db.pieces.push(copy);
    saveDB(); render();
  }
  $('#inv-search').addEventListener('input', draw);
  $('#inv-art').addEventListener('change', draw);
  $('#inv-cat').addEventListener('change', draw);
  $('#inv-status').addEventListener('change', draw);
  $('#inv-clear').addEventListener('click', function () { $('#inv-search').value = ''; $('#inv-art').value = ''; $('#inv-cat').value = ''; $('#inv-status').value = ''; draw(); });
  $('#inv-csv').addEventListener('click', exportPiecesCSV);
  $('#inv-new').addEventListener('click', function () { openPieceForm(null); });
  draw();
}
function renderAlerts(root) {
  var low = db.pieces.filter(function (p) { return p.qty <= p.minQty; });
  var out = low.filter(function (p) { return p.qty === 0; });
  root.innerHTML = '<div class="card"><div class="kpi-grid">' +
    kpi('Esgotado', String(out.length), '') + kpi('Acabando', String(low.length - out.length), '') + kpi('Peças acabando', String(low.length), '') +
    '</div>' + (low.length
      ? '<table><thead><tr><th>Foto</th><th>Peça</th><th>Artesã(o)</th><th>Estoque</th><th>Mínimo</th><th>Preço</th><th>Ações</th></tr></thead><tbody>' + low.map(function (p) {
          return '<tr><td>' + photoHTML(p, 'photo-thumb') + '</td><td><strong>' + esc(p.name) + '</strong><br><span class="muted">' + esc(p.sku) + '</span></td><td>' + esc(artisanName(p.artisanId)) + '</td><td>' + p.qty + '</td><td>' + p.minQty + '</td><td>' + brl(p.price) + '</td><td><button type="button" class="btn btn-sm" data-edit="' + esc(p.sku) + '">Editar</button></td></tr>';
        }).join('') + '</tbody></table>'
      : '<p class="empty">Nenhuma peça acabando. Tudo acima do mínimo.</p>') + '</div>';
  enhanceTables(root);
  root.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { openPieceForm(pieceBySKU(b.dataset.edit)); }); });
}
function nextSKU(category) {
  var prefix = 'EA-' + (SKU_PREFIX[category] || 'OUT') + '-';
  var max = 0;
  db.pieces.forEach(function (p) {
    if (p.sku.indexOf(prefix) === 0) { var n = parseInt(p.sku.slice(prefix.length), 10); if (isFinite(n) && n > max) max = n; }
  });
  return prefix + (max + 100 > 999 ? max + 1 : Math.max(max + 1, 100));
}
function exportPiecesCSV() {
  var header = ['Código', 'Nome', 'Artesã(o)', 'Categoria', 'Técnica', 'Natureza', 'Preço', 'Estoque', 'Estoque mínimo', 'Localização', 'Classe ABC', 'Etiqueta'];
  var lines = [header.map(csvEscape).join(';')];
  db.pieces.forEach(function (p) {
    lines.push([p.sku, p.name, artisanName(p.artisanId), p.category, p.technique, p.nature, p.price.toFixed(2).replace('.', ','), p.qty, p.minQty, p.location, p.abc, p.labelStatus].map(csvEscape).join(';'));
  });
  download('catalogo-espaco-aracati.csv', '\uFEFF' + lines.join('\n'), 'text/csv;charset=utf-8');
}
function openPieceForm(existing) {
  var p = existing || { sku: '', name: '', artisanId: '', technique: '', category: 'Palha', nature: NATUREZAS[0], price: 0, qty: 0, minQty: 0, location: 'Vitrine', abc: 'B', labelStatus: 'Pendente', description: '' };
  var isNew = !existing;
  var step = 1;
  var photoBusy = false;
  var existingPhoto = existing ? (existing.photo || '') : '';
  var currentPhoto = existingPhoto;
  var currentPhotoUrl = existing ? (existing.photoUrl || '') : '';
  var photoRemoved = false;
  var currentPhotoMeta = '';
  openModal('<h2>' + (isNew ? 'Nova peça' : 'Editar peça') + '</h2>' +
    '<p class="step-indicator" id="step-indicator">Passo 1 de 3: A peça</p>' +
    '<ol class="steps" id="piece-steps"><li data-s="1" class="active" aria-current="step">1. A peça</li><li data-s="2">2. Preço e quantidade</li><li data-s="3">3. Etiqueta e foto</li></ol>' +
    '<form id="piece-form" novalidate>' +
    '<div class="form-step" data-step="1"><div class="form-grid">' +
    '<div class="full"><label for="f-name">Nome da peça *</label><input id="f-name" required maxlength="120" placeholder="Ex.: Cesto de palha" value="' + esc(p.name) + '"></div>' +
    '<div><label for="f-art">Quem fez? *</label><select id="f-art" required><option value="">Escolha quem fez…</option>' + db.artisans.map(function (a) { return '<option value="' + a.id + '"' + (p.artisanId === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></div>' +
    '<div><label for="f-tech">Técnica *</label><input id="f-tech" required maxlength="80" placeholder="Ex.: Trançado de palha" value="' + esc(p.technique) + '"></div>' +
    '<div><label for="f-cat">Tipo</label><select id="f-cat">' + CATEGORIES.map(function (c) { return '<option' + (p.category === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
    '<div><label for="f-nat">Natureza</label><select id="f-nat">' + NATUREZAS.map(function (n) { return '<option' + (p.nature === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></div>' +
    '</div></div>' +
    '<div class="form-step" data-step="2" hidden><div class="form-grid">' +
    '<div><label for="f-price">Preço de venda (R$) *</label><input id="f-price" type="number" min="0" step="0.01" required value="' + p.price + '"></div>' +
    '<div><label for="f-qty">Quantas tem no estoque</label><input id="f-qty" type="number" min="0" step="1" value="' + p.qty + '"></div>' +
    '<div><label for="f-min">Avisar quando chegar em</label><input id="f-min" type="number" min="0" step="1" value="' + p.minQty + '"></div>' +
    '<div><label for="f-loc">Onde fica na loja</label><select id="f-loc">' + LOCATIONS.map(function (l) { return '<option' + (p.location === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>' +
    '<div><label for="f-abc">Ritmo de venda</label><select id="f-abc">' + ABC_CLASSES.map(function (c) { return '<option value="' + c + '"' + (p.abc === c ? ' selected' : '') + '>' + (c === 'A' ? 'Vende muito (A)' : c === 'B' ? 'Vende médio (B)' : 'Vende pouco (C)') + '</option>'; }).join('') + '</select></div>' +
    '</div></div>' +
    '<div class="form-step" data-step="3" hidden><div class="form-grid">' +
    '<div><label for="f-label">Etiqueta</label><select id="f-label">' + LABEL_STATUS.map(function (l) { var t = l === 'Pendente' ? 'Falta fazer' : l === 'Impressa' ? 'Já imprimi' : 'Já colei'; return '<option value="' + l + '"' + (p.labelStatus === l ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
    '<div><label for="f-sku">Código</label><input id="f-sku" disabled value="' + esc(isNew ? 'criado sozinho ao salvar' : p.sku) + '"></div>' +
    '<div class="full"><label for="f-desc">Descrição (opcional)</label><textarea id="f-desc" rows="3" maxlength="500">' + esc(p.description) + '</textarea></div>' +
    '<div class="full photo-box"><span class="photo-label">Foto da peça (opcional, até 5 MB)</span>' +
    '<div id="photo-preview"></div>' +
    '<p id="photo-status" class="photo-status" role="status" aria-live="polite" hidden></p>' +
    '<p class="muted">Uma foto ajuda a reconhecer a peça na hora de vender. Pode ser JPG, PNG ou WebP (reduzida automaticamente para caber leve no aparelho).</p>' +
    '<div class="photo-actions" id="photo-actions"><button type="button" class="btn" id="f-photo-add">Adicionar foto</button>' +
    '<button type="button" class="btn" id="f-photo-change" hidden>Trocar foto</button>' +
    '<button type="button" class="btn btn-danger" id="f-photo-remove" hidden>Remover foto</button></div>' +
    '<div id="photo-confirm" hidden><p><strong>Tem certeza? A foto será apagada desta peça.</strong></p>' +
    '<p><button type="button" class="btn btn-danger" id="f-photo-confirm-yes">Sim, remover foto</button> <button type="button" class="btn" id="f-photo-confirm-no">Cancelar</button></p></div>' +
    '<input id="f-photo" type="file" accept="image/jpeg,image/png,image/webp" hidden>' +
    '<p id="photo-error" class="error" role="alert" hidden></p></div>' +
    '</div></div>' +
    '<p id="piece-error" class="error" role="alert" hidden></p>' +
    '<div class="wizard-actions"><button type="button" class="btn" id="f-cancel">Cancelar</button><button type="button" class="btn" id="f-back" hidden>' + icon('chevLeft') + ' Voltar</button><button type="button" class="btn btn-primary" id="f-next">Continuar ' + icon('chevRight') + '</button><button type="submit" class="btn btn-primary" id="f-save" hidden>' + icon('check') + ' Salvar peça</button></div></form>');
  $('#f-cancel').addEventListener('click', closeModal);
  function showStep(n) {
    step = n;
    var err = $('#piece-error');
    if (err) err.hidden = true;
    clearFieldErrors($('#piece-form'));
    document.querySelectorAll('#piece-form .form-step').forEach(function (el) { el.hidden = Number(el.dataset.step) !== n; });
    document.querySelectorAll('#piece-steps li').forEach(function (li) {
      var s = Number(li.dataset.s);
      li.classList.toggle('active', s === n);
      li.classList.toggle('done', s < n);
      if (s === n) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    var names = { 1: 'Passo 1 de 3: A peça', 2: 'Passo 2 de 3: Preço e quantidade', 3: 'Passo 3 de 3: Etiqueta e foto' };
    $('#step-indicator').textContent = names[n];
    $('#f-back').hidden = n === 1;
    $('#f-next').hidden = n === 3;
    $('#f-save').hidden = n !== 3;
    if (n === 3) refreshPhotoUI();
  }
  function validStep(n) {
    var form = $('#piece-form');
    var err = $('#piece-error');
    clearFieldErrors(form);
    err.hidden = true;
    if (n === 1) {
      if (!$('#f-name').value.trim()) { markFieldError($('#f-name'), err, 'Escreva o nome da peça para continuar.'); return false; }
      if (!$('#f-art').value) { markFieldError($('#f-art'), err, 'Escolha quem fez a peça para continuar.'); return false; }
      if (!$('#f-tech').value.trim()) { markFieldError($('#f-tech'), err, 'Escreva a técnica para continuar. Exemplo: trançado de palha.'); return false; }
    }
    if (n === 2) {
      var price = Number($('#f-price').value);
      if (!isFinite(price) || price <= 0) { markFieldError($('#f-price'), err, 'Coloque o preço de venda para continuar. Tem que ser maior que zero.'); return false; }
    }
    return true;
  }
  $('#f-next').addEventListener('click', function () { if (validStep(step)) showStep(step + 1); });
  $('#f-back').addEventListener('click', function () { showStep(step - 1); });
  /* --- foto da peça: miniatura, otimização, adicionar/trocar/remover --- */
  function setPhotoBusy(busy) {
    photoBusy = busy;
    var saveBtn = $('#f-save');
    if (saveBtn) {
      saveBtn.disabled = busy;
      saveBtn.innerHTML = busy ? 'Otimizando foto…' : (icon('check') + ' Salvar peça');
    }
    var st = $('#photo-status');
    if (st) {
      if (busy) { st.textContent = 'Otimizando foto para caber leve no aparelho…'; st.hidden = false; }
      else if (currentPhotoMeta) { st.textContent = currentPhotoMeta; st.hidden = false; }
      else { st.hidden = true; }
    }
  }
  function refreshPhotoUI() {
    var preview = $('#photo-preview');
    var previewPiece = { name: ($('#f-name').value || 'peça'), photo: currentPhoto, photoUrl: currentPhotoUrl };
    var has = !!photoSrc(previewPiece);
    if (preview) preview.innerHTML = has ? photoHTML(previewPiece, 'photo-preview-img') : '';
    $('#f-photo-add').hidden = has;
    $('#f-photo-change').hidden = !has;
    $('#f-photo-remove').hidden = !has;
    $('#photo-confirm').hidden = true;
    $('#photo-actions').hidden = false;
    setPhotoBusy(photoBusy);
  }
  function showPhotoError(msg) {
    var el = $('#photo-error');
    el.textContent = msg;
    el.hidden = false;
  }
  function handlePhotoFile(file) {
    var errEl = $('#photo-error');
    errEl.hidden = true;
    if (!file) return;
    var allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    var ext = (file.name || '').split('.').pop().toLowerCase();
    var extOk = ['jpg', 'jpeg', 'png', 'webp'].indexOf(ext) !== -1;
    if ((file.type && allowedTypes.indexOf(file.type) === -1) || (!file.type && !extOk)) {
      showPhotoError('Essa foto não é JPG, PNG nem WebP. Escolha outro arquivo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showPhotoError('A foto é grande demais. Escolha uma foto de até 5 MB.');
      return;
    }
    setPhotoBusy(true);
    var reader = new FileReader();
    reader.onload = function () {
      compressPhotoDataURL(reader.result, function (dataUrl, dims) {
        currentPhoto = dataUrl;
        currentPhotoUrl = '';
        photoRemoved = false;
        var kb = approxDataUrlKB(dataUrl);
        currentPhotoMeta = 'Foto otimizada' + (kb ? ' (' + kb + ' KB' + (dims ? ' · ' + dims.width + '×' + dims.height : '') + ')' : '') + '.';
        photoBusy = false;
        refreshPhotoUI();
      }, function () {
        photoBusy = false;
        setPhotoBusy(false);
        showPhotoError('Esse arquivo não pôde ser aberto como imagem. Escolha outra foto JPG, PNG ou WebP.');
      });
    };
    reader.onerror = function () {
      photoBusy = false;
      setPhotoBusy(false);
      showPhotoError('Não consegui ler essa foto. Tente outra foto.');
    };
    reader.readAsDataURL(file);
  }
  $('#f-photo-add').addEventListener('click', function () { $('#f-photo').click(); });
  $('#f-photo-change').addEventListener('click', function () { $('#f-photo').click(); });
  $('#f-photo').addEventListener('change', function (e) {
    handlePhotoFile(e.target.files[0]);
    e.target.value = '';
  });
  $('#f-photo-remove').addEventListener('click', function () {
    $('#photo-actions').hidden = true;
    $('#photo-confirm').hidden = false;
    $('#f-photo-confirm-yes').focus();
  });
  $('#f-photo-confirm-no').addEventListener('click', function () {
    $('#photo-confirm').hidden = true;
    $('#photo-actions').hidden = false;
    $('#f-photo-remove').focus();
  });
  $('#f-photo-confirm-yes').addEventListener('click', function () {
    currentPhoto = '';
    currentPhotoUrl = '';
    photoRemoved = true;
    currentPhotoMeta = '';
    refreshPhotoUI();
    $('#f-photo-add').focus();
    toast('Foto removida. Salve a peça para confirmar.');
  });
  refreshPhotoUI();
  showStep(1);
  $('#piece-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (photoBusy) { toast('Espere um instante: a foto ainda está sendo otimizada.'); return; }
    if (!validStep(1)) { showStep(1); validStep(1); return; }
    if (!validStep(2)) { showStep(2); validStep(2); return; }
    var name = $('#f-name').value.trim();
    var artisanId = $('#f-art').value;
    var technique = $('#f-tech').value.trim();
    var price = clampNum($('#f-price').value, 0, 1000000, 0);
    var data = {
      name: name, artisanId: artisanId, technique: technique,
      category: $('#f-cat').value, nature: $('#f-nat').value, price: price,
      qty: clampNum($('#f-qty').value, 0, 100000, 0), minQty: clampNum($('#f-min').value, 0, 100000, 0),
      location: $('#f-loc').value, abc: $('#f-abc').value, labelStatus: $('#f-label').value,
      description: $('#f-desc').value.trim()
    };
    function finish(photoData) {
      if (isNew) {
        var np = Object.assign({ id: uid('pc'), sku: nextSKU(data.category), photo: photoData || '', createdAt: todayISO(), sold: 0 }, data);
        db.pieces.push(np);
      } else {
        Object.assign(p, data);
        p.photo = photoData || '';
        if (photoRemoved || (photoData && photoData !== existingPhoto)) {
          p.photoUrl = '';
          p.photoHash = '';
        }
      }
      saveDB(); closeModal(); render();
    }
    finish(currentPhoto);
  });
}

/* ---------------- Artesãs e artesãos (v3.1.1) ----------------
   Gestão completa: listar com busca e filtro, cadastrar, editar e excluir.
   Cadastrar e editar são para quem está logado (admin ou operador); excluir
   é só para admin, e só quando a pessoa não tem peça nem venda registrada. */
function renderArtisans(view) {
  var totalUnits = db.pieces.reduce(function (t, p) { return t + p.qty; }, 0);
  view.innerHTML =
    '<h1>Artesãs e artesãos</h1><p class="muted">Quem faz as peças do coletivo. Cada venda é 100% repassada para quem produziu.</p>' +
    '<div class="kpi-grid">' +
    kpi('Artesãs(os)', String(db.artisans.length), 'no coletivo') +
    kpi('Peças cadastradas', String(db.pieces.length), totalUnits + ' unidades') +
    kpi('Valor em estoque', brl(stockValue()), '100% do coletivo') +
    '</div>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="art-search">Buscar por nome ou técnica</label><input id="art-search" placeholder="Buscar…" autocomplete="off"></div>' +
      '<div class="field"><label for="art-craft">Técnica principal</label><select id="art-craft"><option value="">Todas as técnicas</option>' + CATEGORIES.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="actions"><button type="button" class="btn" id="art-clear">Limpar filtros</button><button type="button" class="btn btn-primary" id="btn-new-artisan">' + icon('plus') + ' Cadastrar artesã(o)</button></div>' +
    '</div><div id="art-list"></div></div>';
  function draw() {
    var q = ($('#art-search').value || '').toLowerCase();
    var craft = $('#art-craft').value;
    var hasFilter = !!(q || craft);
    var list = db.artisans.filter(function (a) {
      if (craft && a.craft !== craft) return false;
      if (q && (a.name + ' ' + (a.craft || '') + ' ' + (a.since || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var rows = list.map(function (a) {
      var ps = db.pieces.filter(function (p) { return p.artisanId === a.id; });
      var units = ps.reduce(function (t, p) { return t + p.qty; }, 0);
      var value = ps.reduce(function (t, p) { return t + p.price * p.qty; }, 0);
      return '<tr><td><strong>' + esc(a.name) + '</strong></td><td>' + esc(a.craft || '—') + '</td><td>' + esc(a.phone || '—') + '</td><td>' + esc(a.since || '—') + '</td><td>' + ps.length + ' tipos · ' + units + ' un.</td><td>' + brl(value) + '</td><td><button type="button" class="btn btn-sm" data-art-edit="' + esc(a.id) + '">Editar</button> <button type="button" class="btn btn-sm btn-danger" data-art-del="' + esc(a.id) + '">Excluir</button></td></tr>';
    }).join('');
    var box = $('#art-list');
    box.innerHTML = list.length
      ? '<table><thead><tr><th>Nome</th><th>Técnica</th><th>Telefone</th><th>Desde</th><th>Peças</th><th>Valor em estoque</th><th>Ações</th></tr></thead><tbody>' + rows + '</tbody></table>'
      : '<div class="empty-state"><p>' + (hasFilter ? 'Nenhuma artesã(o) encontrada(o) com estes filtros.' : 'Nenhuma artesã(o) cadastrada(o) ainda.') + '</p>' +
        (hasFilter ? '<button type="button" class="btn" id="art-empty-clear">Limpar filtros</button>' : '<button type="button" class="btn btn-primary" id="art-empty-new">' + icon('plus') + ' Cadastrar primeira artesã(o)</button>') + '</div>';
    enhanceTables(box);
    var ec = $('#art-empty-clear');
    if (ec) ec.addEventListener('click', function () { $('#art-search').value = ''; $('#art-craft').value = ''; draw(); });
    var en = $('#art-empty-new');
    if (en) en.addEventListener('click', function () { openArtisanForm(null); });
    box.querySelectorAll('[data-art-edit]').forEach(function (b) { b.addEventListener('click', function () { openArtisanForm(db.artisans.find(function (x) { return x.id === b.dataset.artEdit; })); }); });
    box.querySelectorAll('[data-art-del]').forEach(function (b) { b.addEventListener('click', function () {
      var a = db.artisans.find(function (x) { return x.id === b.dataset.artDel; });
      if (!a) return;
      if (!isAdmin()) { toast('Somente o administrador pode excluir artesãs.'); return; }
      var pieceCount = db.pieces.filter(function (p) { return p.artisanId === a.id; }).length;
      var saleCount = db.sales.filter(function (s) { return s.items.some(function (i) { return i.artisanId === a.id; }); }).length;
      if (pieceCount || saleCount) {
        var parts = [];
        if (pieceCount) parts.push(pieceCount + ' peça(s) no catálogo');
        if (saleCount) parts.push(saleCount + ' venda(s) registrada(s)');
        toast('Não dá para excluir ' + a.name + ': ela(e) ainda tem ' + parts.join(' e ') + '.');
        return;
      }
      confirmModal('Excluir artesã(o)', 'Excluir "' + a.name + '"? Depois não dá para voltar atrás.', function () {
        db.artisans = db.artisans.filter(function (x) { return x.id !== a.id; });
        saveDB(); render();
      });
    }); });
  }
  $('#art-search').addEventListener('input', draw);
  $('#art-craft').addEventListener('change', draw);
  $('#art-clear').addEventListener('click', function () { $('#art-search').value = ''; $('#art-craft').value = ''; draw(); });
  $('#btn-new-artisan').addEventListener('click', function () { openArtisanForm(null); });
  draw();
}
function openArtisanForm(existing) {
  var a = existing || { name: '', craft: 'Palha', phone: '', since: '' };
  var isNew = !existing;
  openModal('<h2>' + (isNew ? 'Cadastrar artesã(o)' : 'Editar artesã(o)') + '</h2>' +
    '<form id="art-form" novalidate><label for="a-name">Nome *</label><input id="a-name" required maxlength="120" placeholder="Ex.: Maria do Carmo" value="' + esc(a.name) + '">' +
    '<label for="a-craft">Técnica principal</label><select id="a-craft">' + CATEGORIES.map(function (c) { return '<option' + (a.craft === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
    '<label for="a-phone">Telefone (opcional)</label><input id="a-phone" type="tel" maxlength="40" placeholder="Ex.: (88) 99999-9999" value="' + esc(a.phone || '') + '">' +
    '<label for="a-since">Faz artesanato desde (ano, opcional)</label><input id="a-since" inputmode="numeric" maxlength="4" placeholder="Ex.: 2021" value="' + esc(a.since || '') + '">' +
    '<p class="muted">O telefone e o ano são opcionais. Não cadastre CPF, endereço ou outro dado sensível aqui.</p>' +
    '<p id="art-error" class="error" role="alert" hidden></p>' +
    '<div class="modal-actions"><button type="button" class="btn" id="a-cancel">Cancelar</button><button type="submit" class="btn btn-primary">' + (isNew ? 'Cadastrar' : 'Salvar') + '</button></div></form>');
  $('#a-cancel').addEventListener('click', closeModal);
  $('#art-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target, err = $('#art-error');
    clearFieldErrors(form); err.hidden = true;
    var name = $('#a-name').value.trim();
    if (!name) { markFieldError($('#a-name'), err, 'Escreva o nome para continuar.'); return; }
    var since = $('#a-since').value.trim();
    if (since && !/^\d{4}$/.test(since)) { markFieldError($('#a-since'), err, 'O ano precisa ter 4 números. Exemplo: 2021. Ou deixe em branco.'); return; }
    var data = { name: name, craft: $('#a-craft').value, phone: $('#a-phone').value.trim().slice(0, 40), since: since };
    if (isNew) db.artisans.push(Object.assign({ id: uid('art') }, data));
    else Object.assign(a, data);
    saveDB(); closeModal(); render();
  });
}

/* ---------------- 6. Central de Etiquetas ---------------- */
/* QR de verdade (v3.1.1): biblioteca qrcode-generator (MIT, Kazuhiko Arase),
   vendada em assets/js/qrcode-generator.js — nada externo, funciona offline.
   Desenhado no canvas centralizado com margem de silêncio (quiet zone >= 4
   módulos) e correção de erro nível M, legível por qualquer leitor de QR. */
function drawQR(canvas, text) {
  try {
    if (typeof qrcode === 'function') {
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
    }
  } catch (e) { /* cai para o desenho antigo abaixo */ }
  drawPseudoQR(canvas, text);
  return false;
}
function drawPseudoQR(canvas, text) {
  // Matriz determinística estilo QR (não é QR válido de mercado) — só reserva.
  var size = 25, cell = Math.floor(canvas.width / size);
  var ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  var seed = 0;
  for (var i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) >>> 0;
  function rnd() { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; }
  function finder(x, y) {
    ctx.fillRect(x * cell, y * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#fff'; ctx.fillRect((x + 1) * cell, (y + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#000'; ctx.fillRect((x + 2) * cell, (y + 2) * cell, 3 * cell, 3 * cell);
  }
  for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
    var inFinder = (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
    if (!inFinder && rnd() > 0.52) ctx.fillRect(x * cell, y * cell, cell, cell);
  }
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
}
function renderLabels(view) {
  var generated = db.pieces.length;
  var printed = db.pieces.filter(function (p) { return p.labelStatus === 'Impressa' || p.labelStatus === 'Colada'; }).length;
  var glued = db.pieces.filter(function (p) { return p.labelStatus === 'Colada'; }).length;
  var pending = db.pieces.filter(function (p) { return p.labelStatus === 'Pendente'; }).length;
  var filteredSkus = [];
  view.innerHTML =
    '<h1>Central de Etiquetas</h1><p class="muted">Imprima as etiquetas e acompanhe cada peça pelo código.</p>' +
    '<div class="kpi-grid">' + kpi('Etiquetas prontas', String(generated), '') + kpi('Impressas', String(printed), '') + kpi('Coladas', String(glued), '') + kpi('Falta fazer', String(pending), '') + '</div>' +
    '<p class="muted">O quadradinho de cada etiqueta é um QR de verdade: aponte a câmera de qualquer celular e ele lê o código da peça. A impressão sai no formato de etiqueta térmica (72 mm, preto e branco, sem menu).</p>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="lb-search">Buscar por código, nome ou artesã</label><input id="lb-search" placeholder="Buscar…" autocomplete="off"></div>' +
      '<div class="field"><label for="lb-art">Artesã(o)</label><select id="lb-art"><option value="">Todas as artesãs</option>' + db.artisans.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="lb-status">Status</label><select id="lb-status"><option value="">Todos os status</option>' + LABEL_STATUS.map(function (s) { return '<option value="' + s + '">' + (s === 'Pendente' ? 'Pendente (falta fazer)' : s) + '</option>'; }).join('') + '</select></div>' +
      '<div class="actions"><button type="button" class="btn" id="lb-clear">Limpar filtros</button><button type="button" class="btn btn-primary" id="lb-print-all">' + icon('print') + ' Imprimir todas</button></div>' +
    '</div><div id="lb-list"></div></div>';
  function labelBadge(st) {
    var cls = st === 'Colada' ? 'badge-green' : st === 'Pendente' ? 'badge-orange' : '';
    return '<span class="badge ' + cls + '">' + esc(st) + '</span>';
  }
  function draw() {
    var q = ($('#lb-search').value || '').toLowerCase();
    var art = $('#lb-art').value, st = $('#lb-status').value;
    var hasFilter = !!(q || art || st);
    var list = db.pieces.filter(function (p) {
      if (art && p.artisanId !== art) return false;
      if (st && p.labelStatus !== st) return false;
      if (q && (p.sku + ' ' + p.name + ' ' + artisanName(p.artisanId)).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    filteredSkus = list.map(function (p) { return p.sku; });
    var printAllBtn = $('#lb-print-all');
    if (printAllBtn) {
      printAllBtn.disabled = !list.length;
      printAllBtn.innerHTML = icon('print') + (hasFilter ? ' Imprimir filtradas (' + list.length + ')' : ' Imprimir todas (' + list.length + ')');
    }
    $('#lb-list').innerHTML = list.length ? list.map(function (p) {
      return '<div class="label-print">' + photoHTML(p, 'photo-thumb') + '<canvas class="qr-canvas" width="100" height="100" role="img" aria-label="QR Code do código ' + esc(p.sku) + '" data-qr="' + esc(p.sku) + '"></canvas>' +
        '<div><strong>' + esc(p.name) + '</strong><br><span class="muted">' + esc(p.sku) + ' · ' + esc(artisanName(p.artisanId)) + '</span><br>' + esc(p.location) + ' · ' + brl(p.price) + ' · ' + labelBadge(p.labelStatus) + '</div>' +
        '<div class="label-actions"><button type="button" class="btn btn-sm btn-primary" data-print="' + esc(p.sku) + '">' + icon('print') + ' Imprimir</button>' +
        '<button type="button" class="btn btn-sm" data-mark-printed="' + esc(p.sku) + '">Já imprimi</button>' +
        '<button type="button" class="btn btn-sm" data-mark-glued="' + esc(p.sku) + '">Já colei</button></div></div>';
    }).join('') : '<div class="empty-state"><p>' + (hasFilter ? 'Nenhuma etiqueta encontrada com estes filtros.' : 'Nenhuma etiqueta ainda. Cadastre uma peça para criar a primeira.') + '</p>' +
      (hasFilter ? '<button type="button" class="btn" id="lb-empty-clear">Limpar filtros</button>' : '<a class="btn btn-primary" href="#/inventory">Cadastrar primeira peça</a>') + '</div>';
    view.querySelectorAll('[data-qr]').forEach(function (c) { drawQR(c, c.dataset.qr); });
    view.querySelectorAll('[data-mark-printed]').forEach(function (b) { b.addEventListener('click', function () { var p = pieceBySKU(b.dataset.markPrinted); p.labelStatus = 'Impressa'; saveDB(); render(); }); });
    view.querySelectorAll('[data-mark-glued]').forEach(function (b) { b.addEventListener('click', function () { var p = pieceBySKU(b.dataset.markGlued); p.labelStatus = 'Colada'; saveDB(); render(); }); });
    view.querySelectorAll('[data-print]').forEach(function (b) { b.addEventListener('click', function () { printLabels([b.dataset.print]); }); });
    var ec = $('#lb-empty-clear');
    if (ec) ec.addEventListener('click', function () { $('#lb-search').value = ''; $('#lb-art').value = ''; $('#lb-status').value = ''; draw(); });
  }
  $('#lb-search').addEventListener('input', draw);
  $('#lb-art').addEventListener('change', draw);
  $('#lb-status').addEventListener('change', draw);
  $('#lb-clear').addEventListener('click', function () { $('#lb-search').value = ''; $('#lb-art').value = ''; $('#lb-status').value = ''; draw(); });
  $('#lb-print-all').addEventListener('click', function () { printLabels(filteredSkus); });
  draw();
}

/* ---------------- impressão térmica de etiquetas ----------------
   Monta só as etiquetas pedidas numa folha de impressão (#print-sheet),
   em preto e branco, largura de etiqueta térmica (72 mm), e imprime.
   O CSS de @media print esconde o resto do app e mostra só essa folha.
   Depois de imprimir, a folha é limpa. */
function printLabelHTML(p) {
  return '<div class="print-label"><canvas class="qr-canvas print-qr" width="220" height="220" role="img" aria-label="QR Code ' + esc(p.sku) + '" data-qr="' + esc(p.sku) + '"></canvas>' +
    '<p class="print-name">' + esc(p.name) + '</p>' +
    '<p class="print-sku">' + esc(p.sku) + '</p>' +
    '<p class="print-meta">' + esc(artisanName(p.artisanId)) + ' · ' + brl(p.price) + '</p>' +
    '<p class="print-meta">' + esc(p.location) + '</p></div>';
}
function printLabels(skus) {
  var list = (skus || []).map(function (s) { return pieceBySKU(s); }).filter(function (p) { return !!p; });
  if (!list.length) { toast('Nenhuma etiqueta para imprimir.'); return; }
  var sheet = document.getElementById('print-sheet');
  sheet.innerHTML = list.map(printLabelHTML).join('');
  sheet.querySelectorAll('[data-qr]').forEach(function (c) { drawQR(c, c.dataset.qr); });
  printSheet(sheet, 'printing-labels');
}

/* ---------------- 7. Mapa da Loja ---------------- */
function renderLayout(view) {
  var byLoc = {};
  LOCATIONS.forEach(function (l) { byLoc[l] = db.pieces.filter(function (p) { return p.location === l; }); });
  var allocated = db.pieces.reduce(function (t, p) { return t + p.qty; }, 0);
  view.innerHTML =
    '<h1>Mapa da Loja</h1><p class="muted">Veja onde cada peça está na loja.</p>' +
    '<p><strong>' + esc(db.settings.address) + '</strong></p>' +
    '<div class="kpi-grid">' + kpi('Setores', '4', '1 vitrine, 2 salões e 1 estoque de apoio') + kpi('Peças alocadas', String(allocated) + ' un.', '') + kpi('Vitrine principal', String(byLoc['Vitrine Principal'].reduce(function (t, p) { return t + p.qty; }, 0)) + ' un.', '') + kpi('Reserva', String(byLoc['Estoque / Reserva'].reduce(function (t, p) { return t + p.qty; }, 0)) + ' un.', '') + '</div>' +
    LOCATIONS.map(function (l) {
      var ps = byLoc[l];
      var units = ps.reduce(function (t, p) { return t + p.qty; }, 0);
      return '<section class="sector"><h2>' + esc(l) + ': ' + units + ' peças</h2>' +
        (ps.length ? '<table><thead><tr><th>Peça</th><th>Artesã(o)</th><th>Estoque</th><th>Preço</th></tr></thead><tbody>' + ps.map(function (p) { return '<tr><td>' + photoHTML(p, 'photo-thumb') + esc(p.name) + '<br><span class="muted">' + esc(p.sku) + '</span></td><td>' + esc(artisanName(p.artisanId)) + '</td><td>' + p.qty + '</td><td>' + brl(p.price) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">Nenhuma peça alocada ainda.</p>') +
        '<p><a class="btn btn-sm" href="#/inventory">Ver no catálogo</a></p></section>';
    }).join('') +
    '<div class="card-grid">' +
    '<section class="card"><h2>Como funciona o rodízio</h2><p>A vitrine principal é de todo mundo: cada ciclo dura 7 dias e cada artesã(o) ocupa o mesmo número de vagas. <a href="#/rotation">Ver rodízio</a>.</p></section>' +
    '<section class="card"><h2>Peças de cada artesã</h2>' + artisanStockTable() + '</section>' +
    '<section class="card"><h2>Próximos passos</h2><p>' + ['Cadastrar peças', 'Dizer onde fica cada peça', 'Fazer as etiquetas', 'Organizar o rodízio'].map(function (s, i) { return (i + 1) + '. ' + s; }).join('<br>') + '</p></section>' +
    '<section class="card"><h2>Peças por tipo</h2>' + categoryList() + '</section>' +
    '</div>';
}

/* ---------------- 8. Rodízio da Vitrine ---------------- */
function renderRotation(view) {
  var active = db.cycles.find(function (c) { return c.status === 'ativo'; });
  var history = db.cycles.filter(function (c) { return c.status === 'encerrado'; });
  view.innerHTML =
    '<h1>Rodízio da Vitrine</h1><p class="muted">A melhor prateleira é de todo mundo.</p>' +
    '<div class="card">' +
    (active
      ? '<p><span class="badge badge-green">Rodízio ativo</span> ' + fmtDate(active.start) + ' a ' + fmtDate(active.end) + ', ' + active.slots + ' lugares por artesã.</p>' +
        '<table><thead><tr><th>Artesã(o)</th><th>Peças na vitrine principal</th></tr></thead><tbody>' + active.allocations.map(function (a) { return '<tr><td>' + esc(artisanName(a.artisanId)) + '</td><td>' + a.skus.map(esc).join(', ') + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<p><button class="btn btn-danger" id="btn-close-cycle">Encerrar rodízio</button></p><p class="muted">Um ciclo encerrado nunca é editado. Ele fica no histórico como prova de que a vitrine foi de todo mundo.</p>'
      : '<p>Nenhum rodízio ativo. Sorteie o próximo para ocupar a vitrine principal.</p>' +
        '<div class="toolbar"><div class="field"><label for="rot-slots">Vagas por artesã(o)</label><select id="rot-slots"><option value="1">1 vaga</option><option value="2" selected>2 vagas</option><option value="3">3 vagas</option></select></div>' +
        '<div class="actions"><button class="btn btn-primary" id="btn-gen-cycle">Sortear próximo rodízio</button></div></div>') +
    '</div>' +
    '<div class="card"><h2>Rodízios anteriores</h2><p>' + history.length + ' encerrados</p>' +
    (history.length ? '<table><thead><tr><th>Período</th><th>Vagas</th><th>Artesãs</th></tr></thead><tbody>' + history.map(function (c) { return '<tr><td>' + fmtDate(c.start) + ' a ' + fmtDate(c.end) + '</td><td>' + c.slots + '</td><td>' + c.allocations.length + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">Nenhum rodízio encerrado ainda.</p>') + '</div>';

  var gen = $('#btn-gen-cycle');
  if (gen) gen.addEventListener('click', function () {
    var slots = Number($('#rot-slots').value);
    var withStock = db.artisans.filter(function (a) { return db.pieces.some(function (p) { return p.artisanId === a.id && p.qty > 0; }); });
    if (!withStock.length) { toast('Cadastre peças com estoque antes de gerar o rodízio.'); return; }
    // Rodízio imparcial: cada artesã com estoque recebe as mesmas vagas, por ordem de menor
    // participação nos ciclos anteriores (e, em empate, por ordem alfabética).
    var counts = {};
    db.cycles.forEach(function (c) { c.allocations.forEach(function (a) { counts[a.artisanId] = (counts[a.artisanId] || 0) + 1; }); });
    var ordered = withStock.slice().sort(function (a, b) { return (counts[a.id] || 0) - (counts[b.id] || 0) || a.name.localeCompare(b.name, 'pt-BR'); });
    var allocations = ordered.map(function (a) {
      var ps = db.pieces.filter(function (p) { return p.artisanId === a.id && p.qty > 0; }).slice(0, slots);
      return { artisanId: a.id, skus: ps.map(function (p) { return p.sku; }) };
    });
    var start = new Date();
    var end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    db.cycles.push({ id: uid('cy'), start: isoDate(start), end: isoDate(end), slots: slots, status: 'ativo', allocations: allocations });
    saveDB(); render();
  });
  var closeBtn = $('#btn-close-cycle');
  if (closeBtn) closeBtn.addEventListener('click', function () {
    confirmModal('Encerrar rodízio', 'Encerrar o rodízio? Ele fica guardado no histórico e não dá para mudar depois.', function () {
      active.status = 'encerrado';
      saveDB(); render();
    });
  });
}

/* ---------------- 9. Repasses por Artesão ---------------- */
function renderPayouts(view) {
  var today = todayISO();
  var endDefault = today;
  var startDefault = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
  var startISO = isoDate(startDefault);
  view.innerHTML =
    '<h1>Repasses por Artesão</h1><p class="muted">Quanto cada artesã(o) recebe pelas vendas do período. Sem desconto de comissão: a artesã recebe 100% do valor da venda.</p>' +
    '<div class="card"><div class="toolbar">' +
      '<div class="field"><label for="pay-period">Período</label><select id="pay-period"><option value="7">Últimos 7 dias</option><option value="30" selected>Últimos 30 dias</option><option value="month">Este mês</option></select></div>' +
      '<div class="field"><label for="pay-from">De</label><input id="pay-from" type="date" value="' + startISO + '"></div>' +
      '<div class="field"><label for="pay-to">Até</label><input id="pay-to" type="date" value="' + endDefault + '"></div>' +
      '<div class="actions"><button type="button" class="btn" id="pay-csv">' + icon('download') + ' Baixar planilha</button></div>' +
    '</div><div id="pay-body"></div></div>';
  var lastByArtisan = {};
  function draw() {
    var from = $('#pay-from').value, to = $('#pay-to').value;
    var list = db.sales.filter(function (s) { return s.date >= from && s.date <= to; });
    var gross = list.reduce(function (t, s) { return t + s.total; }, 0);
    var pieces = list.reduce(function (t, s) { return t + s.items.reduce(function (a, i) { return a + i.qty; }, 0); }, 0);
    var byArtisan = {};
    list.forEach(function (s) {
      var perArt = saleArtisanTotals(s);
      Object.keys(perArt).forEach(function (id) {
        if (!byArtisan[id]) byArtisan[id] = { pieces: 0, total: 0 };
        byArtisan[id].pieces += perArt[id].pieces;
        byArtisan[id].total += perArt[id].total;
      });
    });
    lastByArtisan = byArtisan;
    var withSales = Object.keys(byArtisan).length;
    var body = $('#pay-body');
    body.innerHTML =
      '<div class="kpi-grid">' + kpi('Peças vendidas', String(pieces), '') + kpi('Total das vendas', brl(gross), '') + kpi('Artesãs com vendas', String(withSales), '') + kpi('Venda média', brl(list.length ? gross / list.length : 0), list.length + ' vendas') + '</div>' +
      '<h2>Quanto cada artesã vai receber</h2>' +
      (withSales ? '<table><thead><tr><th>Artesã(o)</th><th>Peças</th><th>Total vendido</th><th>Vai receber (100%)</th></tr></thead><tbody>' + Object.keys(byArtisan).map(function (id) {
        return '<tr><td>' + esc(artisanName(id)) + '</td><td>' + byArtisan[id].pieces + '</td><td>' + brl(byArtisan[id].total) + '</td><td><strong>' + brl(byArtisan[id].total) + '</strong></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="empty">Nenhuma venda no período.</p>');
    enhanceTables(body);
  }
  $('#pay-period').addEventListener('change', function (e) {
    var v = e.target.value;
    var end = new Date();
    var start = new Date();
    if (v === '7') start.setDate(start.getDate() - 6);
    else if (v === '30') start.setDate(start.getDate() - 29);
    else { start.setDate(1); }
    $('#pay-from').value = isoDate(start); $('#pay-to').value = isoDate(end);
    draw();
  });
  $('#pay-from').addEventListener('change', draw);
  $('#pay-to').addEventListener('change', draw);
  $('#pay-csv').addEventListener('click', function () {
    if (!Object.keys(lastByArtisan).length) { toast('Nenhum repasse neste período para baixar.'); return; }
    exportPayoutsCSV(lastByArtisan, 'repasses-' + ($('#pay-from').value || 'inicio') + '-a-' + ($('#pay-to').value || 'fim') + '.csv');
  });
  draw();
}

/* ---------------- 10. POPs e Qualidade ---------------- */
function renderPops(view) {
  var today = todayISO();
  var done = db.popDone[today] || {};
  var totalSteps = db.pops.reduce(function (t, p) { return t + p.steps.length; }, 0);
  var doneSteps = db.pops.reduce(function (t, p) { return t + p.steps.filter(function (s, i) { return done[p.id + ':' + i]; }).length; }, 0);
  var pct = totalSteps ? Math.round(doneSteps / totalSteps * 100) : 0;
  var historyCount = Object.keys(db.popDone).filter(function (d) {
    var dd = db.popDone[d];
    return Object.keys(dd).some(function (k) { return dd[k]; });
  }).length;
  view.innerHTML =
    '<h1>Rotinas e Qualidade</h1><p class="muted">O passo a passo do dia a dia para a loja funcionar bem. São quatro rotinas.</p>' +
    '<div class="card"><h2>Quanto já foi feito hoje: ' + pct + '%</h2>' +
    '<div class="progress" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso das rotinas de hoje"><div class="progress-fill" id="pops-progress"></div></div>' +
    '<p class="muted">' + doneSteps + ' de ' + totalSteps + ' etapas do checklist marcadas hoje (' + fmtDate(today) + ').</p></div>' +
    db.pops.map(function (pop) {
      return '<section class="card"><h2>' + esc(pop.title) + '</h2><p class="muted">' + esc(pop.desc) + '</p>' +
        pop.steps.map(function (s, i) {
          var key = pop.id + ':' + i;
          return '<label class="check-item"><input type="checkbox" data-pop="' + pop.id + '" data-step="' + i + '"' + (done[key] ? ' checked' : '') + '> <span>' + esc(s) + '</span></label>';
        }).join('') + '</section>';
    }).join('') +
    '<div class="card"><h2>Dias anteriores</h2><p>' + historyCount + ' dias com checklist registrado.</p>' +
    (historyCount ? '<table><thead><tr><th>Data</th><th>Etapas concluídas</th></tr></thead><tbody>' + Object.keys(db.popDone).sort().reverse().map(function (d) {
      var n = Object.keys(db.popDone[d]).filter(function (k) { return db.popDone[d][k]; }).length;
      return '<tr><td>' + fmtDate(d) + '</td><td>' + n + ' / ' + totalSteps + '</td></tr>';
    }).join('') + '</tbody></table>' : '<p class="empty">Nenhuma rotina concluída ainda.</p>') + '</div>';

  view.querySelectorAll('[data-pop]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      if (!db.popDone[today]) db.popDone[today] = {};
      db.popDone[today][cb.dataset.pop + ':' + cb.dataset.step] = cb.checked;
      saveDB();
      render();
    });
  });
  var pf = document.getElementById('pops-progress');
  if (pf) pf.style.transform = 'scaleX(' + (pct / 100) + ')';
}

/* ---------------- restauração de backup: validação ----------------
   O arquivo de backup vem de fora do app, então nada dele é confiável
   até passar por aqui: só entram os campos conhecidos, com o tipo certo,
   dentro dos limites. O resto é descartado. Se o formato não fizer
   sentido, a restauração é recusada inteira. */
function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function cleanStr(v, max) {
  if (typeof v !== 'string') return '';
  return v.slice(0, max || 200);
}
function cleanNum(v, min, max, def) {
  /* mesma regra de clampNum, com o nome que a validação de backup usa */
  return clampNum(v, min, max, def);
}
/* ids que quebrariam os mapas internos (objetos comuns indexados por id):
   "__proto__", "constructor" e "prototype" não viram chaves comuns — viram
   protótipo. Dados com esses ids são descartados na validação. */
function isSafeId(v) {
  return typeof v === 'string' && v.length >= 1 && v.length <= 60 &&
    v !== '__proto__' && v !== 'constructor' && v !== 'prototype';
}
/* A foto só pode ser uma foto raster enviada (JPEG/PNG/WebP em base64)
   ou uma foto de demonstração do app (assets/img/...). SVG e javascript:
   são descartados por segurança. */
function cleanPhoto(v) {
  if (typeof v !== 'string') return '';
  var s = v.trim();
  if (PHOTO_DATA_RE.test(s) && s.length <= 7000000) return s;
  if (PHOTO_ASSET_RE.test(s)) return s;
  return '';
}
function cleanDateISO(v, fallback) {
  return (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v : (fallback || '');
}
/* Data/hora ISO completa (ex.: 2026-12-06T19:41:00.000Z), usada nos pedidos. */
function cleanDateTimeISO(v, fallback) {
  return (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) ? cleanStr(v, 40) : (fallback || '');
}
function sanitizeBackup(data) {
  if (!isPlainObject(data)) throw new Error('formato inválido');
  if (!Array.isArray(data.pieces) || !Array.isArray(data.artisans) || !Array.isArray(data.sales)) throw new Error('formato inválido');
  var seenArt = {};
  var artisans = [];
  data.artisans.forEach(function (a) {
    if (!isPlainObject(a) || !isSafeId(a.id.trim()) || typeof a.name !== 'string' || !a.name.trim()) return;
    var id = cleanStr(a.id.trim(), 60);
    if (seenArt[id]) return;
    seenArt[id] = true;
    artisans.push({ id: id, name: cleanStr(a.name.trim(), 120), craft: cleanStr(a.craft || '', 80), phone: cleanStr(a.phone || '', 40), since: /^\d{4}$/.test(a.since || '') ? a.since : '' });
  });
  var seenPieceId = {}, seenPieceSku = {};
  var pieces = [];
  data.pieces.forEach(function (p) {
    if (!isPlainObject(p) || !isSafeId(p.id.trim()) || typeof p.sku !== 'string' || !p.sku.trim()) return;
    var id = cleanStr(p.id.trim(), 60);
    var sku = cleanStr(p.sku.trim(), 30).toUpperCase();
    if (seenPieceId[id] || seenPieceSku[sku]) return;
    seenPieceId[id] = true; seenPieceSku[sku] = true;
    pieces.push({
      id: id, sku: sku, name: cleanStr(p.name, 120),
      artisanId: seenArt[p.artisanId] ? p.artisanId : '', category: CATEGORIES.indexOf(p.category) !== -1 ? p.category : 'Outros',
      technique: cleanStr(p.technique, 80), nature: NATUREZAS.indexOf(p.nature) !== -1 ? p.nature : NATUREZAS[0],
      price: cleanNum(p.price, 0, 1000000, 0), qty: cleanNum(p.qty, 0, 100000, 0), minQty: cleanNum(p.minQty, 0, 100000, 0),
      location: LOCATIONS.indexOf(p.location) !== -1 ? p.location : 'Estoque / Reserva',
      abc: ABC_CLASSES.indexOf(p.abc) !== -1 ? p.abc : 'B',
      labelStatus: LABEL_STATUS.indexOf(p.labelStatus) !== -1 ? p.labelStatus : 'Pendente',
      description: cleanStr(p.description, 500), photo: cleanPhoto(p.photo),
      createdAt: cleanDateISO(p.createdAt, todayISO()), sold: cleanNum(p.sold, 0, 100000, 0)
    });
  });
  var seenSale = {};
  var sales = [];
  data.sales.forEach(function (s) {
    if (!isPlainObject(s) || !isSafeId(s.id.trim()) || !Array.isArray(s.items)) return;
    var id = cleanStr(s.id.trim(), 60);
    if (seenSale[id]) return;
    seenSale[id] = true;
    sales.push({
      id: id, date: cleanDateISO(s.date, todayISO()),
      time: /^\d{2}:\d{2}$/.test(s.time || '') ? s.time : '00:00',
      operator: cleanStr(s.operator, 60), payment: PAYMENTS.indexOf(s.payment) !== -1 ? s.payment : 'Outro',
      discount: cleanNum(s.discount, 0, 1000000, 0), total: cleanNum(s.total, 0, 10000000, 0),
      items: s.items.filter(function (i) { return isPlainObject(i) && typeof i.sku === 'string'; }).map(function (i) {
        return { sku: cleanStr(i.sku, 30).toUpperCase(), name: cleanStr(i.name, 120), artisanId: seenArt[i.artisanId] ? i.artisanId : '', price: cleanNum(i.price, 0, 1000000, 0), qty: cleanNum(i.qty, 0, 100000, 0) };
      })
    });
  });
  var seenUser = {};
  var users = [];
  if (Array.isArray(data.users)) {
    data.users.forEach(function (u) {
      if (!isPlainObject(u) || typeof u.username !== 'string' || !u.username.trim() || typeof u.salt !== 'string' || !u.salt || typeof u.hash !== 'string' || !u.hash) return;
      var uname = cleanStr(u.username.trim(), 60).toLowerCase();
      if (!isSafeId(uname) || !/^[a-z0-9._-]{3,60}$/.test(uname) || seenUser[uname]) return;
      seenUser[uname] = true;
      users.push({ username: uname, role: u.role === 'operador' ? 'operador' : 'admin', salt: cleanStr(u.salt, 64), hash: cleanStr(u.hash, 128), hashAlgo: u.hashAlgo === 'pbkdf2' ? 'pbkdf2' : undefined, mustChange: !!u.mustChange, active: u.active !== false });
    });
  }
  var cycles = Array.isArray(data.cycles) ? data.cycles.filter(function (c) { return isPlainObject(c) && isSafeId(c.id.trim()); }).map(function (c) {
    return {
      id: cleanStr(c.id.trim(), 60), start: cleanDateISO(c.start, ''), end: cleanDateISO(c.end, ''),
      slots: cleanNum(c.slots, 1, 10, 2), status: c.status === 'encerrado' ? 'encerrado' : 'ativo',
      allocations: Array.isArray(c.allocations) ? c.allocations.filter(function (a) { return isPlainObject(a) && seenArt[a.artisanId]; }).map(function (a) {
        return { artisanId: a.artisanId, skus: Array.isArray(a.skus) ? a.skus.filter(function (s) { return typeof s === 'string'; }).map(function (s) { return cleanStr(s, 30); }) : [] };
      }) : []
    };
  }) : [];
  var popDone = {};
  if (isPlainObject(data.popDone)) {
    Object.keys(data.popDone).forEach(function (d) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !isPlainObject(data.popDone[d])) return;
      var cleanDay = {};
      Object.keys(data.popDone[d]).forEach(function (k) {
        if (/^pop-[a-z0-9_-]{1,40}:\d{1,3}$/.test(k) && typeof data.popDone[d][k] === 'boolean') {
          cleanDay[k] = data.popDone[d][k];
        }
      });
      if (Object.keys(cleanDay).length) popDone[d] = cleanDay;
    });
  }
  var settings = isPlainObject(data.settings) ? {
    spaceName: cleanStr(data.settings.spaceName, 120) || 'Espaço Aracati',
    city: cleanStr(data.settings.city, 60) || 'Aracati/CE',
    address: cleanStr(data.settings.address, 200) || '',
    theme: ['claro', 'escuro', 'auto'].indexOf(data.settings.theme) !== -1 ? data.settings.theme : 'auto',
    soundMuted: !!data.settings.soundMuted,
    lastBackupAt: cleanDateISO(data.settings.lastBackupAt, '')
  } : seedDB().settings;
  /* Pedidos da vitrine (landing): sem eles, restaurar uma cópia apagaria todos
     os pedidos. Validação no mesmo estilo dos outros dados: só campos conhecidos,
     id único, artesã existente, status 'pendente', 'entregue' ou 'cancelado'
     (v5.1: o pedido novo já baixa o estoque na criação). A marca stockDeducted é preservada: sem ela, restaurar uma cópia
     faria um pedido entregue voltar a baixar (ou devolver) o estoque. */
  var orders = [];
  if (Array.isArray(data.orders)) {
    var seenOrder = {};
    data.orders.forEach(function (o) {
      if (!isPlainObject(o) || !isSafeId(o.id.trim()) || typeof o.customerName !== 'string' || !o.customerName.trim() || typeof o.sku !== 'string' || !o.sku.trim()) return;
      var oid = cleanStr(o.id.trim(), 60);
      if (seenOrder[oid]) return;
      seenOrder[oid] = true;
      orders.push({
        id: oid, createdAt: cleanDateTimeISO(o.createdAt, ''),
        customerName: cleanStr(o.customerName.trim(), 120), phone: cleanStr(o.phone || '', 40),
        sku: cleanStr(o.sku.trim(), 30).toUpperCase(), pieceName: cleanStr(o.pieceName || '', 120),
        artisanId: seenArt[o.artisanId] ? o.artisanId : '', artisanName: cleanStr(o.artisanName || '', 120),
        qty: cleanNum(o.qty, 1, 100000, 1), unitPrice: cleanNum(o.unitPrice, 0, 1000000, 0),
        total: cleanNum(o.total, 0, 10000000, 0),
        status: o.status === 'entregue' ? 'entregue' : (o.status === 'cancelado' ? 'cancelado' : 'pendente'),
        deliveredAt: o.deliveredAt ? cleanDateTimeISO(o.deliveredAt, '') : null,
        cancelledAt: o.cancelledAt ? cleanDateTimeISO(o.cancelledAt, '') : null,
        stockDeducted: !!o.stockDeducted,
        source: o.source === 'qr' ? 'qr' : 'landing'
      });
    });
  }
  return {
    version: 1, artisans: artisans, pieces: pieces, sales: sales, cycles: cycles,
    pops: seedDB().pops, popDone: popDone, users: users, settings: settings, orders: orders,
    createdAt: todayISO()
  };
}

/* ---------------- gestão de usuários (v3.1.1, só admin) ----------------
   Criar, desativar/ativar, trocar a senha e excluir. Regras de segurança:
   não dá para mexer em si mesmo (desativar ou excluir a própria conta),
   nem deixar o coletivo sem nenhum admin ativo. Senha criada ou trocada
   pelo admin é temporária: o usuário troca no primeiro acesso. */
function activeAdmins() { return db.users.filter(function (u) { return u.role === 'admin' && u.active !== false; }); }
function drawUsersList(view) {
  if (!isAdmin()) return;
  var root = view.querySelector('#users-list');
  if (!root) return;
  var me = currentUser();
  root.innerHTML = '<table><thead><tr><th>Usuário</th><th>Papel</th><th>Situação</th><th>Ações</th></tr></thead><tbody>' + db.users.map(function (u) {
    var active = u.active !== false;
    var tempBadge = u.mustChange ? ' <span class="badge badge-orange">Senha temporária</span>' : '';
    return '<tr><td><strong>' + esc(u.username) + '</strong>' + (me && u.username === me.username ? ' (você)' : '') + '</td><td>' + esc(u.role === 'admin' ? 'Administrador' : 'Operador') + '</td><td>' + (active ? '<span class="badge badge-green">Ativo</span>' : '<span class="badge badge-red">Desativado</span>') + tempBadge + '</td><td>' +
      '<button type="button" class="btn btn-sm" data-user-reset="' + esc(u.username) + '">Trocar senha</button> ' +
      '<button type="button" class="btn btn-sm" data-user-toggle="' + esc(u.username) + '">' + (active ? 'Desativar' : 'Ativar') + '</button> ' +
      '<button type="button" class="btn btn-sm btn-danger" data-user-del="' + esc(u.username) + '">Excluir</button></td></tr>';
  }).join('') + '</tbody></table>';
  enhanceTables(root);
  root.querySelectorAll('[data-user-reset]').forEach(function (b) { b.addEventListener('click', function () { openResetPasswordForm(b.dataset.userReset); }); });
  root.querySelectorAll('[data-user-toggle]').forEach(function (b) { b.addEventListener('click', function () {
    if (!isAdmin()) { toast('Somente o administrador pode alterar usuários.'); return; }
    var u = db.users.find(function (x) { return x.username === b.dataset.userToggle; });
    if (!u) return;
    if (me && u.username === me.username) { toast('Você não pode desativar a sua própria conta.'); return; }
    if (u.role === 'admin' && u.active !== false && activeAdmins().length <= 1) { toast('Não dá para desativar o último administrador ativo.'); return; }
    confirmModal(u.active !== false ? 'Desativar usuário' : 'Ativar usuário', (u.active !== false ? 'Desativar "' + u.username + '"? Ele não vai mais conseguir entrar.' : 'Ativar "' + u.username + '" de novo?'), function () {
      u.active = u.active === false ? true : false;
      saveDB(); render();
    });
  }); });
  root.querySelectorAll('[data-user-del]').forEach(function (b) { b.addEventListener('click', function () {
    if (!isAdmin()) { toast('Somente o administrador pode excluir usuários.'); return; }
    var u = db.users.find(function (x) { return x.username === b.dataset.userDel; });
    if (!u) return;
    if (me && u.username === me.username) { toast('Você não pode excluir a sua própria conta.'); return; }
    if (u.role === 'admin' && u.active !== false && activeAdmins().length <= 1) { toast('Não dá para excluir o último administrador ativo.'); return; }
    confirmModal('Excluir usuário', 'Excluir "' + u.username + '"? Depois não dá para voltar atrás.', function () {
      db.users = db.users.filter(function (x) { return x.username !== u.username; });
      saveDB(); render();
    });
  }); });
}
function openUserForm() {
  if (!isAdmin()) { toast('Somente o administrador pode criar usuários.'); return; }
  openModal('<h2>Criar usuário</h2><p class="muted">A senha que você criar é temporária: a pessoa troca no primeiro acesso.</p>' +
    '<form id="user-form" novalidate><label for="u-name">Usuário *</label><input id="u-name" required maxlength="60" placeholder="Ex.: maria" autocomplete="off">' +
    '<label for="u-role">Papel</label><select id="u-role"><option value="operador">Operador (vender, cadastrar e editar)</option><option value="admin">Administrador (tudo, inclusive excluir)</option></select>' +
    passFieldHTML('u-pass', 'Senha temporária (mín. 8 caracteres) *', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    passFieldHTML('u-pass2', 'Repita a senha temporária *', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    '<p id="u-error" class="error" role="alert" hidden></p>' +
    '<div class="modal-actions"><button type="button" class="btn" id="u-cancel">Cancelar</button><button type="submit" class="btn btn-primary">Criar usuário</button></div></form>');
  $('#u-cancel').addEventListener('click', closeModal);
  $('#user-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target, errEl = $('#u-error');
    clearFieldErrors(form); errEl.hidden = true;
    var username = $('#u-name').value.trim().toLowerCase();
    var pass = $('#u-pass').value, pass2 = $('#u-pass2').value;
    var role = $('#u-role').value === 'admin' ? 'admin' : 'operador';
    if (!/^[a-z0-9._-]{3,60}$/.test(username)) { markFieldError($('#u-name'), errEl, 'O usuário precisa ter de 3 a 60 letras ou números, sem espaço. Exemplo: maria.'); return; }
    if (db.users.some(function (x) { return x.username === username; })) { markFieldError($('#u-name'), errEl, 'Já existe um usuário com esse nome. Escolha outro.'); return; }
    var prob = passwordChangeError(null, pass, pass2);
    if (prob) { markFieldError(prob.field === 'new' ? $('#u-pass') : $('#u-pass2'), errEl, prob.msg); return; }
    var nu = { username: username, role: role, salt: '', hash: '', hashAlgo: 'pbkdf2', mustChange: true, active: true };
    db.users.push(nu);
    applyNewPassword(nu, pass, true).then(function () { closeModal(); render(); });
  });
}
function openResetPasswordForm(username) {
  if (!isAdmin()) { toast('Somente o administrador pode trocar a senha de outros usuários.'); return; }
  var u = db.users.find(function (x) { return x.username === username; });
  if (!u) return;
  openModal('<h2>Trocar senha de ' + esc(username) + '</h2><p class="muted">A senha nova é temporária: a pessoa troca no primeiro acesso.</p>' +
    '<form id="reset-form" novalidate>' +
    passFieldHTML('r-pass', 'Nova senha temporária (mín. 8 caracteres)', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    passFieldHTML('r-pass2', 'Repita a nova senha', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    '<p id="r-error" class="error" role="alert" hidden></p>' +
    '<div class="modal-actions"><button type="button" class="btn" id="r-cancel">Cancelar</button><button type="submit" class="btn btn-primary">Trocar senha</button></div></form>');
  $('#r-cancel').addEventListener('click', closeModal);
  $('#reset-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target, errEl = $('#r-error');
    clearFieldErrors(form); errEl.hidden = true;
    var pass = $('#r-pass').value;
    var prob = passwordChangeError(null, pass, $('#r-pass2').value);
    if (prob) { markFieldError(prob.field === 'new' ? $('#r-pass') : $('#r-pass2'), errEl, prob.msg); return; }
    applyNewPassword(u, pass, true).then(function () { closeModal(); render(); });
  });
}

/* Selo de conexão no topo (com internet / sem internet / sincronização
   ligada): um só lugar escreve nele — antes, updateCloudSyncUI() e o
   updateOfflineBadge() do bindShell escreviam o mesmo texto cada um. */
function refreshConnectionBadge() {
  var badge = $('#offline-badge');
  var pill = $('#topbar-offline');
  var online = navigator.onLine !== false;
  if (badge) {
    var active = window.CloudSync && window.CloudSync.isActive();
    badge.textContent = online
      ? (active ? 'Com internet, sincronização ligada' : 'Com internet, dados neste aparelho')
      : 'Sem internet. Funcionando offline, dados neste aparelho';
    badge.classList.toggle('is-offline', !online);
    badge.setAttribute('aria-live', 'polite');
  }
  if (pill) pill.hidden = online;
}
function bindSyncNowButton(btn) {
  if (!btn) return;
  btn.addEventListener('click', function () {
    btn.disabled = true;
    window.CloudSync.syncNow().then(function (res) {
      btn.disabled = false;
      if (res && res.ok) toast('Sincronização concluída.');
      else if (res && res.offline) toast('Sem internet agora. Sincroniza assim que a conexão voltar.');
      else toast('Não consegui sincronizar agora. Tente de novo.');
    });
  });
}
function bindDisableSyncButton(btn) {
  if (!btn) return;
  btn.addEventListener('click', function () {
    if (window.CloudSync) window.CloudSync.setSyncEnabled(false);
    updateCloudSyncUI();
  });
}

/* ---------------- Sincronização entre aparelhos (v4.0) ---------------- */
function cloudBadgeClass(st) {
  if (st === 'connected') return 'badge badge-green';
  if (st === 'syncing' || st === 'offline') return 'badge badge-orange';
  if (st === 'error') return 'badge badge-red';
  return 'badge';
}
function formatCloudLastSync(ts) {
  if (!ts) return 'Última sincronização: ainda não sincronizou.';
  return 'Última sincronização: ' + fmtDateTime(new Date(ts).toISOString()) + '.';
}
function renderCloudSyncCardBody(container) {
  if (!container) return;
  var st = window.CloudSync ? window.CloudSync.getStatus() : { state: 'disabled', label: 'Desligada', lastSyncAt: 0, configured: false, active: false, hasToken: false };
  var badge = document.getElementById('cloud-status-badge');
  var lastEl = document.getElementById('cloud-last-sync');
  if (badge) {
    badge.className = cloudBadgeClass(st.state);
    badge.textContent = st.label;
  }
  if (lastEl) lastEl.textContent = formatCloudLastSync(st.lastSyncAt);

  var mode = !st.configured ? 'off' : (st.hasToken ? 'token' : 'no-token');
  if (container.dataset.mode === mode) {
    return;
  }
  container.dataset.mode = mode;

  if (mode === 'off') {
    container.innerHTML = '<p class="muted">Sincronização desligada neste aparelho. O app continua funcionando 100% local e offline.</p>' +
      '<p><button type="button" class="btn" id="cloud-enable-btn">Ligar sincronização</button></p>';
    var enableBtn = document.getElementById('cloud-enable-btn');
    if (enableBtn) enableBtn.addEventListener('click', function () {
      if (window.CloudSync) window.CloudSync.setSyncEnabled(true);
      updateCloudSyncUI();
    });
    return;
  }
  if (mode.indexOf('token') === 0) {
    container.innerHTML =
      '<p>Este aparelho envia as mudanças para o catálogo do coletivo no GitHub. Os outros aparelhos leem o catálogo sem precisar de token.</p>' +
      '<p class="muted">O token fica guardado só neste aparelho e nunca vai para o site publicado nem para as cópias de segurança.</p>' +
      '<p><button type="button" class="btn" id="cloud-sync-now">Sincronizar agora</button> <button type="button" class="btn" id="cloud-clear-token">Apagar token</button> <button type="button" class="btn" id="cloud-disable-btn">Desligar sincronização</button></p>';
    var syncNowBtn = document.getElementById('cloud-sync-now');
    bindSyncNowButton(syncNowBtn);
    var clearBtn = document.getElementById('cloud-clear-token');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (window.CloudSync) window.CloudSync.clearToken().then(function () {
        toast('Token apagado. Este aparelho continua recebendo as mudanças, mas não envia mais.');
        updateCloudSyncUI();
      });
    });
    bindDisableSyncButton(document.getElementById('cloud-disable-btn'));
    return;
  }
  container.innerHTML =
    '<p class="muted">Este aparelho já recebe as peças, artesãs e rodízios dos outros aparelhos sem precisar de nada. Para este aparelho também ENVIAR as mudanças, cole o token do GitHub abaixo (uma única vez).</p>' +
    '<form id="gh-token-form" novalidate>' +
    '<label for="gh-token">Token do GitHub</label>' +
    '<input id="gh-token" type="password" required maxlength="200" autocomplete="off" placeholder="Cole o token aqui">' +
    '<p id="gh-token-error" class="error" role="alert" hidden></p>' +
    '<p><button type="submit" class="btn btn-primary" id="gh-token-save">Salvar token</button></p></form>' +
    '<details class="advanced"><summary>Como criar o token (2 min, no celular ou no computador)</summary><p>1. Abra <strong>github.com/settings/tokens?type=beta</strong> e entre com a conta do coletivo (multiseada2).<br>2. Toque em “Generate new token”, dê o nome “Espaço Aracati” e marque só o repositório <strong>multiseada2/espaco-aracati</strong>, com a permissão <strong>Contents: leitura e escrita</strong> (nada mais).<br>3. Copie o token, ele só aparece uma vez, e cole aqui. O token fica guardado só neste aparelho.</p></details>' +
    '<p><button type="button" class="btn" id="cloud-sync-now">Sincronizar agora</button> <button type="button" class="btn" id="cloud-disable-btn">Desligar sincronização</button></p>';
  var form = document.getElementById('gh-token-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var errEl = document.getElementById('gh-token-error');
    var tokenInput = document.getElementById('gh-token');
    var btn = document.getElementById('gh-token-save');
    clearFieldErrors(form);
    if (errEl) errEl.hidden = true;
    var v = tokenInput.value.trim();
    if (!v) {
      markFieldError(tokenInput, errEl, 'Cole o token do GitHub.');
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Salvando…';
    window.CloudSync.saveToken(v).then(function () {
      toast('Token salvo. Este aparelho agora envia as mudanças para os outros.');
      updateCloudSyncUI();
      window.CloudSync.syncNow();
    }, function (err) {
      btn.disabled = false;
      btn.textContent = 'Salvar token';
      if (errEl) {
        errEl.textContent = (err && err.message) ? err.message : 'Não consegui salvar o token.';
        errEl.hidden = false;
      }
    });
  });
  var syncBtn = document.getElementById('cloud-sync-now');
  bindSyncNowButton(syncBtn);
  bindDisableSyncButton(document.getElementById('cloud-disable-btn'));
}

function updateCloudSyncUI() {
  var body = document.getElementById('cloud-sync-body');
  if (body) renderCloudSyncCardBody(body);
  refreshConnectionBadge();
}

/* ---------------- Configurações ---------------- */
function renderSettings(view) {
  var user = currentUser();
  var cloudSt = window.CloudSync ? window.CloudSync.getStatus() : { state: 'disabled', label: 'Desligada', lastSyncAt: 0 };
  view.innerHTML =
    '<h1>Configurações</h1><p class="muted">Conta, segurança, sincronização e dados do coletivo.</p>' +
    '<div class="card-grid">' +
    '<section class="card" id="cloud-sync-card"><h2>Sincronização entre aparelhos</h2>' +
    '<p>Estado: <span id="cloud-status-badge" class="' + cloudBadgeClass(cloudSt.state) + '">' + esc(cloudSt.label) + '</span></p>' +
    '<p class="muted" id="cloud-last-sync">' + esc(formatCloudLastSync(cloudSt.lastSyncAt)) + '</p>' +
    '<div id="cloud-sync-body"></div></section>' +
    '<section class="card"><h2>Pedidos de outros aparelhos</h2>' +
    '<p>Pedidos ficam só no aparelho onde foram feitos e não sincronizam. Pedido feito na vitrine de outro aparelho chega aqui pelo código QR: na tela de Pedidos, toque em “Ler pedido por QR” e aponte a câmera para o código que aparece na confirmação do pedido.</p></section>' +
    '<section class="card"><h2>Minha conta</h2><p>Usuário: <strong>' + esc(user.username) + '</strong><br>Papel: ' + esc(user.role === 'admin' ? 'Administrador' : 'Operador') + '</p>' +
    '<form id="pass-form" novalidate>' +
    passFieldHTML('pass-current', 'Senha atual', 'required maxlength="128" autocomplete="current-password"') +
    passFieldHTML('pass-new', 'Nova senha (mín. 8 caracteres)', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    passFieldHTML('pass-confirm', 'Confirmar nova senha', 'required minlength="8" maxlength="128" autocomplete="new-password"') +
    '<p id="pass-error" class="error" role="alert" hidden></p>' +
    '<p><button class="btn btn-primary" type="submit">Trocar senha</button></p></form></section>' +
    '<section class="card"><h2>Aparência e avisos</h2><p>Escolha como o app aparece e avisa neste aparelho.</p>' +
    '<p><label for="theme-select">Tema</label><select id="theme-select"><option value="auto">Automático (seguir o aparelho)</option><option value="claro">Claro</option><option value="escuro">Escuro</option></select></p>' +
    '<p><label for="sound-select">Aviso sonoro de pedidos</label><select id="sound-select"><option value="on">Ligado (tocar quando chegar pedido)</option><option value="off">Silenciado (mudo)</option></select></p>' +
    '<p class="muted">Dá para mudar rápido também pelos botões no topo da tela.</p></section>' +
    '<section class="card"><h2>Cópia de segurança</h2><p>Baixe uma cópia de tudo (peças, vendas, rodízios e rotinas) ou recupere uma cópia que você baixou antes.</p>' +
    '<p class="muted" id="last-backup-info">Última cópia: ainda não foi feita.</p>' +
    '<p class="muted">A cópia inclui as senhas protegidas (códigos, não as senhas). Guarde o arquivo em lugar seguro e não mande para ninguém.</p>' +
    '<p><button type="button" class="btn btn-primary" id="btn-backup">' + icon('download') + ' Baixar cópia de segurança</button></p>' +
    '<p><label for="restore-file">Recuperar cópia de segurança</label><input id="restore-file" type="file" accept="application/json,.json"></p>' +
    '<p><button type="button" class="btn" id="btn-reset-demo">Voltar aos dados de exemplo</button></p></section>' +
    '<section class="card"><h2>Dados e LGPD</h2><p><a class="btn" href="#/privacidade">Ver política de privacidade</a></p>' +
    '<p><button type="button" class="btn" id="btn-export-data">' + icon('download') + ' Baixar meus dados</button></p>' +
    '<p><button type="button" class="btn btn-danger" id="btn-erase">Apagar todos os meus dados</button></p></section>' +
    (isAdmin() ? '<section class="card card-full"><h2>Quem pode entrar (só admin)</h2><p class="muted">Aqui você cria, desativa e troca a senha de quem usa o app. Quem está desativado não consegue entrar. A senha nova é temporária: a pessoa troca no primeiro acesso.</p><p><button type="button" class="btn btn-primary" id="btn-new-user">' + icon('plus') + ' Criar usuário</button></p><div id="users-list"></div></section>' : '') +
    '</div>';

  renderCloudSyncCardBody(document.getElementById('cloud-sync-body'));
  $('#theme-select').value = currentThemeSetting();
  $('#theme-select').addEventListener('change', function (e) { setTheme(e.target.value); });
  $('#sound-select').value = isSoundMuted() ? 'off' : 'on';
  $('#sound-select').addEventListener('change', function (e) {
    var muted = e.target.value === 'off';
    setSoundMuted(muted);
    if (!muted) unlockOrderAudio();
  });
  if (isAdmin()) drawUsersList(view);
  var lastEl = document.getElementById('last-backup-info');
  if (lastEl) lastEl.textContent = lastBackupDate() ? 'Última cópia: ' + fmtDate(lastBackupDate()) + ' (' + daysSinceBackup() + ' dia(s) atrás).' : 'Você ainda não fez uma cópia de segurança.';
  var nb = document.getElementById('btn-new-user');
  if (nb) nb.addEventListener('click', function () { openUserForm(); });
  $('#pass-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target, errEl = $('#pass-error');
    clearFieldErrors(form); errEl.hidden = true;
    var cur = $('#pass-current').value, nw = $('#pass-new').value, cf = $('#pass-confirm').value;
    var prob = passwordChangeError(cur, nw, cf);
    if (prob) { markFieldError(prob.field === 'new' ? $('#pass-new') : $('#pass-confirm'), errEl, prob.msg); return; }
    var u = db.users.find(function (x) { return x.username === user.username; });
    verifyPassword(u, cur).then(function (ok) {
      if (!ok) { markFieldError($('#pass-current'), errEl, 'A senha atual não confere. Digite de novo com calma.'); return; }
      applyNewPassword(u, nw, false).then(function () {
        toast('Senha trocada. Guarde a nova senha em um lugar seguro.');
        form.reset();
      });
    });
  });
  $('#btn-backup').addEventListener('click', function () { downloadBackup(); render(); });
  $('#btn-export-data').addEventListener('click', function () { downloadDbJson('meus-dados-espaco-aracati.json'); recordBackupNow(); toast('Seus dados foram baixados.'); render(); });
  $('#restore-file').addEventListener('change', function (e) {
    var file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { toast('Esse arquivo de cópia é grande demais (limite: 20 MB).'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(reader.result);
        var data = raw && raw.data ? raw.data : raw;
        var clean = sanitizeBackup(data);
        var summary = 'Este arquivo tem ' + clean.pieces.length + ' peça(s), ' + clean.artisans.length + ' artesã(os), ' + clean.sales.length + ' venda(s) e ' + (clean.orders ? clean.orders.length : 0) + ' pedido(s). Trocar todos os dados de agora pelos dados deste arquivo?';
        confirmModal('Recuperar cópia de segurança', summary, function () {
          var keepUsers = db.users;
          var hasActiveAdmin = clean.users.some(function (u) { return u.role === 'admin' && u.active !== false; });
          db = clean;
          if (!db.users.length || !hasActiveAdmin) db.users = keepUsers;
          snapshotPendingOrders();
          applySoundUI();
          saveDB({ replaceAll: true }); toast('Cópia recuperada. Seus dados voltaram.'); render();
        });
      } catch (err) { toast('Esse arquivo não é uma cópia válida. Escolha o arquivo que você baixou antes.'); }
    };
    reader.onerror = function () { toast('Não consegui ler o arquivo escolhido.'); };
    reader.readAsText(file);
  });
  $('#btn-reset-demo').addEventListener('click', function () {
    confirmModal('Voltar aos dados de exemplo', 'Voltar aos dados de exemplo? As peças e vendas que você cadastrou serão apagadas.', function () {
      var users = db.users;
      db = seedDB(); db.users = users; snapshotPendingOrders(); applySoundUI(); saveDB({ replaceAll: true }); render();
    });
  });
  $('#btn-erase').addEventListener('click', function () {
    confirmModal('Apagar todos os dados', 'Apagar TUDO que está neste aparelho (peças, vendas, rodízios e conta)? Depois não dá para voltar atrás.', function () {
      eraseAllData();
    });
  });
}

/* ---------------- Privacidade e LGPD ---------------- */
function renderPrivacy(view) {
  var syncOn = !!(window.CloudSync && window.CloudSync.isActive());
  view.innerHTML =
    '<h1>Privacidade e LGPD</h1><p class="muted">Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p>' +
    '<div class="card"><h2>Como tratamos seus dados</h2>' +
    '<p><strong>Onde ficam os dados:</strong> quando a sincronização entre aparelhos está <strong>desligada</strong>, tudo fica somente neste aparelho, no banco de dados do navegador. Quando a sincronização está <strong>ligada</strong>, peças, artesãs e rodízios ficam TAMBÉM guardados no repositório do coletivo no GitHub (que é público). Os pedidos ficam só no aparelho onde foram feitos e não sincronizam. Estado atual neste aparelho: <strong>' + (syncOn ? 'sincronização ligada' : 'sincronização desligada (só neste aparelho)') + '</strong>. Não usamos rastreadores nem propaganda.</p>' +
    '<details class="advanced"><summary>Detalhes técnicos</summary><p>Banco local IndexedDB, nome <code>espacoAracatiDB</code>. Quando a sincronização está ligada, usa o repositório do coletivo no GitHub (arquivo <code>data/catalog.json</code>) apenas para peças, artesãs e rodízios. Usuários locais, senhas, configurações, checklists de POPs e pedidos nunca saem deste aparelho. O telefone do cliente nunca vai para o catálogo.</p></details>' +
    '<p><strong>O que guardamos:</strong> apenas o necessário para gerir o coletivo — nome e técnica das artesãs, peças, preços, vendas, repasses e, nos pedidos da vitrine, o nome e o telefone informados pelo cliente. Não pedimos CPF, endereço ou dados sensíveis.</p>' +
    '<p><strong>Por que guardamos:</strong> para a loja funcionar (estoque, pedidos, vendas e repasses) e porque a equipe concordou.</p>' +
    '<p><strong>Quem acessa:</strong> quem usa este aparelho com login local e, quando a sincronização estiver ligada, quem tem acesso à conta do coletivo. A conta de administrador gerencia acessos; o operador não pode excluir peças.</p>' +
    '<p><strong>Por quanto tempo:</strong> até você apagar ou voltar aos dados de exemplo. Você pode baixar ou apagar os dados deste aparelho quando quiser, abaixo.</p>' +
    '<p><strong>Seus direitos:</strong> ver, corrigir ou apagar seus dados quando quiser. Fale com a administração do Espaço Aracati.</p>' +
    '<p><strong>Sua senha:</strong> suas senhas de acesso local (admin e operador) nunca vão para a nuvem. Ficam guardadas só neste aparelho como um código protegido, nunca a senha escrita. A conta do coletivo usada na sincronização é separada.</p>' +
    '<details class="advanced"><summary>Detalhes técnicos</summary><p>Senha local guardada com PBKDF2 (100.000 rodadas, SHA-256) e salt único por usuário. A sessão local expira em 12 horas. Base legal: art. 7º, I e V, LGPD.</p></details></div>' +
    '<div class="card"><h2>Seus dados</h2>' +
    '<p><button class="btn" id="pr-export">Baixar meus dados</button> <button class="btn btn-danger" id="pr-erase">Apagar todos os meus dados</button></p></div>';
  $('#pr-export').addEventListener('click', function () { downloadDbJson('meus-dados-espaco-aracati.json'); recordBackupNow(); toast('Seus dados foram baixados.'); });
  $('#pr-erase').addEventListener('click', function () {
    confirmModal('Apagar todos os dados', 'Apagar TUDO que está neste aparelho? Depois não dá para voltar atrás.', function () {
      eraseAllData();
    });
  });
}

/* Botão Mostrar / Ocultar senha (acessível em todo o app) */
document.addEventListener('click', function (e) {
  var btn = e.target && e.target.closest ? e.target.closest('[data-toggle-pass]') : null;
  if (!btn) return;
  var inp = document.getElementById(btn.getAttribute('data-toggle-pass'));
  if (!inp) return;
  var show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.textContent = show ? 'Ocultar' : 'Mostrar';
  btn.setAttribute('aria-pressed', show ? 'true' : 'false');
  btn.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
});

/* ---------------- login, init, PWA ---------------- */
function bindLogin() {
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    unlockOrderAudio();
    var form = e.target;
    clearFieldErrors(form);
    var userInput = $('#login-user'), passInput = $('#login-pass');
    var username = userInput.value.trim().toLowerCase();
    var pass = passInput.value;
    var errEl = $('#login-error'), lockEl = $('#login-lock');
    errEl.hidden = true; lockEl.hidden = true;
    var submitBtn = $('#login-submit');
    var lock = lockInfo(username);
    if (lock.until && Date.now() < lock.until) {
      lockEl.textContent = 'Muitas tentativas erradas. Espere ' + Math.ceil((lock.until - Date.now()) / 60000) + ' minuto(s) e tente de novo.';
      lockEl.hidden = false;
      return;
    }
    var u = db.users.find(function (x) { return x.username === username; });
    if (!u || u.active === false) {
      registerFail(username);
      markFieldError(passInput, errEl, 'Usuário ou senha não conferem. Confira e tente de novo.');
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = 'Entrando…';
    verifyPassword(u, pass).then(function (ok) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Entrar';
      if (!ok) {
        registerFail(username);
        markFieldError(passInput, errEl, 'Usuário ou senha não conferem. Confira e tente de novo.');
        return;
      }
      setLock(username, { attempts: 0, until: 0 });
      setSession(u.username);
      passInput.value = '';
      showApp();
    });
  });
  $('#login-privacy-link').addEventListener('click', function (e) {
    e.preventDefault();
    openModal('<h2>Privacidade (resumo)</h2><p>Com a sincronização desligada, os dados ficam somente neste aparelho. Quando a sincronização entre aparelhos estiver ligada, peças, artesãs e rodízios ficam também no repositório do coletivo no GitHub. Os pedidos ficam só no aparelho onde foram feitos. Suas senhas locais continuam só neste aparelho. Após entrar, veja a política completa em Privacidade e LGPD.</p><div class="modal-actions"><button type="button" class="btn btn-primary" id="pr-close">Fechar</button></div>');
    $('#pr-close').addEventListener('click', closeModal);
  });
}
function registerFail(username) {
  var lock = lockInfo(username);
  lock.attempts += 1;
  if (lock.attempts >= MAX_ATTEMPTS) { lock.until = Date.now() + LOCK_MINUTES * 60 * 1000; lock.attempts = 0; }
  setLock(username, lock);
}
function bindShell() {
  initCrossTabSync();
  $('#btn-logout').addEventListener('click', function () { clearSession(); cart = []; showLogin(); });
  $('#btn-menu').addEventListener('click', function () { setSidebarOpen(!$('#sidebar').classList.contains('open')); });
  $('#btn-bottom-menu').addEventListener('click', function () { setSidebarOpen(!$('#sidebar').classList.contains('open')); });
  var closeMenuBtn = $('#btn-close-menu');
  if (closeMenuBtn) closeMenuBtn.addEventListener('click', function () { setSidebarOpen(false); });
  var backdrop = $('#sidebar-backdrop');
  if (backdrop) backdrop.addEventListener('click', function () { setSidebarOpen(false); });
  document.querySelectorAll('#bottom-nav .bottom-link[data-route]').forEach(function (a) {
    a.addEventListener('click', function () { setSidebarOpen(false); });
  });
  window.addEventListener('hashchange', function () {
    if (currentUser()) render();
    else if (!$('#app-view').hidden) showLogin('Sua sessão expirou depois de 12 horas. Entre de novo para continuar.');
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (!$('#app-view').hidden && !currentUser()) {
      showLogin('Sua sessão expirou depois de 12 horas. Entre de novo para continuar.');
      return;
    }
    /* aba que voltou de segundo plano pode ter perdido avisos: relê o banco */
    if (!$('#app-view').hidden && !syncReloading) runSyncReload();
  });
  /* Ao sair de um campo, aplica o redesenho que ficou adiado. */
  var viewEl = $('#view');
  if (viewEl) viewEl.addEventListener('focusout', function () {
    setTimeout(function () {
      var av = $('#app-view');
      if (pendingSyncRender && av && !av.hidden && !isUserBusyEditing() && currentUser()) render({ silent: true });
    }, 150);
  });
  window.addEventListener('online', refreshConnectionBadge);
  window.addEventListener('offline', refreshConnectionBadge);
  refreshConnectionBadge();
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    $('#btn-install').hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    $('#btn-install').hidden = true;
  });
  $('#btn-install').addEventListener('click', function () {
    if (!deferredPrompt) { toast('Para instalar, use o menu do navegador: “Instalar app” ou “Adicionar à tela inicial”.'); return; }
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () { deferredPrompt = null; $('#btn-install').hidden = true; });
  });
  /* Aviso de nova versão: quando o service worker baixa uma versão nova,
     mostra o banner para atualizar sem perder nada. */
  var updateBtn = $('#btn-update-app');
  if (updateBtn) updateBtn.addEventListener('click', function () {
    updateBtn.disabled = true;
    updateBtn.textContent = 'Atualizando…';
    /* espera as gravações pendentes (no máximo 8 s) antes de trocar a
       versão: recarregar no meio de um saveDB lento perderia dados */
    var proceeded = false;
    function proceed() {
      if (proceeded) return;
      proceeded = true;
      if (window.__swWaiting) {
        window.__swWaiting.postMessage('skipWaiting');
        setTimeout(function () { location.reload(); }, 2000);
      } else {
        location.reload();
      }
    }
    try {
      Promise.race([flushDB(), new Promise(function (r) { setTimeout(r, 8000); })]).then(proceed, proceed);
    } catch (e) { proceed(); }
  });
  var updateLater = $('#btn-update-later');
  if (updateLater) updateLater.addEventListener('click', function () { $('#update-banner').hidden = true; });
}
function showConsentIfNeeded() {
  if (!localStorage.getItem(CONSENT_KEY)) {
    var banner = $('#consent-banner');
    banner.hidden = false;
    $('#btn-consent').addEventListener('click', function () {
      localStorage.setItem(CONSENT_KEY, todayISO());
      banner.hidden = true;
    });
  }
}
document.addEventListener('DOMContentLoaded', function () {
  if (window.CloudSync) {
    window.CloudSync.init({
      role: 'admin',
      onRemoteApplied: function (info) {
        if (!db) return;
        var hasOrders = !!(info && info.hasOrderChanges);
        if (syncReloading) {
          if (hasOrders) syncCheckOrderSound = true;
          syncReloadAgain = true;
          return;
        }
        runSyncReload(hasOrders);
      },
      onStatusChange: function () {
        updateCloudSyncUI();
      },
      onToast: function (msg, ms) {
        toast(msg, ms);
      }
    });
  }
  loadDB().then(function () { return initAuth(); }).then(function () {
    snapshotPendingOrders();
    applyTheme();
    applySoundUI();
    bindThemeButtons();
    bindSoundButtons();
    bindLogin();
    bindShell();
    updateCloudSyncUI();
    showConsentIfNeeded();
    if (currentUser()) showApp(); else showLogin();
  }).catch(function () {
    applyTheme();
    applySoundUI();
    bindThemeButtons();
    bindSoundButtons();
    bindLogin();
    bindShell();
    showLogin('Não foi possível abrir o banco de dados. Tente recarregar a página.');
  });
});
/* Gancho de teste (somente leitura/escrita do próprio aparelho). */
window.__espacoAracati = {
  flush: flushDB,
  cloud: window.CloudSync || null,
  /* conexão do IndexedDB já aberta pelo app: o adaptador de sincronização
     reutiliza ela em vez de abrir uma segunda (ver github-sync.js) */
  idbHandle: function () { return idbDb; },
  audio: {
    get ctx() { return orderAudioCtx; },
    get played() { return orderAudioPlayedCount; },
    get muted() { return isSoundMuted(); },
    unlock: unlockOrderAudio,
    play: playOrderAlertSound
  }
};

/* Registro do service worker (aqui, em arquivo externo, e não inline no
   HTML, porque o CSP do app bloqueia scripts e estilos inline). */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      function showUpdate(worker) {
        window.__swWaiting = worker;
        var banner = document.getElementById('update-banner');
        if (banner) banner.hidden = false;
      }
      if (reg.waiting) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
        });
      });
      reg.update().catch(function () {});
    }).catch(function () {});
    /* Quando a versão nova assume, recarrega uma vez para mostrar ela —
       mas só depois que as gravações pendentes terminarem (no máximo 8 s),
       para não recarregar no meio de um saveDB e perder dados. */
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!reloaded) {
        reloaded = true;
        var done = false;
        function go() { if (!done) { done = true; location.reload(); } }
        try {
          Promise.race([flushDB(), new Promise(function (r) { setTimeout(r, 8000); })]).then(go, go);
        } catch (e) { go(); }
      }
    });
  });
}
