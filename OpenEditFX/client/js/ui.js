/* ui.js — helpers de interface, configurações, favoritos, toasts, modais, tooltips */

function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function h(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmtTime(sec) {
  sec = Math.max(0, sec || 0);
  var m = Math.floor(sec / 60), s = sec - m * 60;
  var hh = Math.floor(m / 60); m = m % 60;
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return p(hh) + ':' + p(m) + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
}
function fmtDur(sec) { if (sec == null) return '–'; return sec < 60 ? sec.toFixed(1) + 's' : Math.floor(sec / 60) + ':' + ('0' + Math.round(sec % 60)).slice(-2); }
function debounce(fn, ms) { var tm; return function () { var a = arguments, s = this; clearTimeout(tm); tm = setTimeout(function () { fn.apply(s, a); }, ms); }; }

/* ---------- configurações ---------- */
var S = {
  v: {},
  init: function () {
    if (Engine) { this.v = Engine.settings(); return; }
    try { var x = new XMLHttpRequest(); x.open('GET', '../data/presets/defaults.json', false); x.send(null); this.v = JSON.parse(x.responseText); } catch (e) { this.v = {}; }
    try { Object.assign(this.v, JSON.parse(localStorage.getItem('fe.settings') || '{}')); } catch (e2) {}
  },
  set: function (patch) {
    Object.assign(this.v, patch);
    if (Engine) this.v = Engine.saveSettings(patch);
    else try { localStorage.setItem('fe.settings', JSON.stringify(this.v)); } catch (e) {}
    return this.v;
  },
  reset: function () {
    if (Engine) this.v = Engine.resetSettings();
    else { try { localStorage.removeItem('fe.settings'); } catch (e) {} this.init(); }
  }
};

/* ---------- favoritos (sfx, mogrt, tool, motion) ---------- */
var Fav = {
  set: {},
  init: function () {
    var list = Engine ? Engine.favorites() : (function () { try { return JSON.parse(localStorage.getItem('fe.fav') || '[]'); } catch (e) { return []; } })();
    this.set = {}; var self = this; list.forEach(function (k) { self.set[k] = 1; });
  },
  has: function (kind, id) { return !!this.set[kind + ':' + id]; },
  toggle: function (kind, id) {
    var k = kind + ':' + id, on;
    if (Engine) on = Engine.toggleFavorite(kind, id);
    else { on = !this.set[k]; try { var l = Object.keys(this.set); if (on) l.push(k); else l.splice(l.indexOf(k), 1); localStorage.setItem('fe.fav', JSON.stringify(l)); } catch (e) {} }
    if (on) this.set[k] = 1; else delete this.set[k];
    return on;
  }
};
function starBtn(kind, id, extra) {
  var on = Fav.has(kind, id);
  return '<button class="star' + (extra ? ' ' + extra : '') + (on ? ' on' : '') + '" data-fav="' + esc(kind) + '" data-id="' + esc(id) + '" data-tip-key="tip.favorite">' + icon(on ? 'starFill' : 'star') + '</button>';
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-fav]');
  if (!b) return;
  e.stopPropagation(); e.preventDefault();
  var on = Fav.toggle(b.getAttribute('data-fav'), b.getAttribute('data-id'));
  b.classList.toggle('on', on);
  b.innerHTML = icon(on ? 'starFill' : 'star');
  if (window.App && App.view === 'favorites') App.render();
}, true);

/* ---------- toasts ---------- */
function toast(type, title, msg, ms) {
  var el = h('<div class="toast ' + (type || '') + '"><b>' + esc(title) + '</b>' + (msg ? '<span>' + esc(msg) + '</span>' : '') + '</div>');
  var box = $('#toasts');
  while (box.children.length >= 3) box.removeChild(box.firstElementChild);
  box.appendChild(el);
  setTimeout(function () { el.style.transition = 'opacity .25s'; el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 260); }, ms || (type === 'err' ? 6500 : 3600));
}

/* Mensagens amigáveis a partir dos códigos de erro */
function errText(e) {
  var code = (e && (e.code || e.message)) || 'UNKNOWN';
  code = String(code).split(':')[0].split(' ')[0];
  var key = 'err.' + code;
  if (I18N.has(key)) return t(key);
  console.error('[OpenEditFX]', e && e.detail ? e.detail : e);
  return t('err.UNKNOWN');
}
function showError(e) {
  if (e && (e.code === 'CANCELLED' || e.message === 'CANCELLED')) { toast('warn', t('msg.cancelled')); return; }
  toast('err', errText(e), e && e.detail && /HOST_ERROR|EXPORT|WHISPER|API_ERROR|PRESET_FAILED/.test(e.code || e.message) ? String(e.detail).slice(0, 140) : '');
}

/* ---------- modal de confirmação ---------- */
function confirmBox(title, msg, okLabel) {
  return new Promise(function (resolve) {
    var m = h('<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true"><h4>' + esc(title) + '</h4><p>' + esc(msg) + '</p><div class="btns"><button class="btn ghost" data-a="0">' + t('btn.cancel') + '</button><button class="btn primary" data-a="1">' + esc(okLabel || t('btn.continue')) + '</button></div></div></div>');
    document.body.appendChild(m);
    var done = function (v) { m.remove(); document.removeEventListener('keydown', key); resolve(v); };
    var key = function (e) { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
    document.addEventListener('keydown', key);
    m.addEventListener('click', function (e) { var a = e.target.getAttribute('data-a'); if (a !== null) done(a === '1'); else if (e.target === m) done(false); });
    m.querySelector('[data-a="1"]').focus();
  });
}
function confirmModify() {
  if (!S.v.confirmDestructive) return Promise.resolve(true);
  return confirmBox(t('confirm.title'), t('confirm.modify'));
}

/* ---------- tooltips ---------- */
(function () {
  var tip = null, tm = null;
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip],[data-tip-key]');
    clearTimeout(tm);
    if (tip) { tip.remove(); tip = null; }
    if (!el) return;
    tm = setTimeout(function () {
      var tl = el.classList.contains('tab') ? el.querySelector('.tl') : null;
      if (tl && getComputedStyle(tl).display !== 'none') return;   // aba com nome visível não precisa de dica
      var txt = el.getAttribute('data-tip') || t(el.getAttribute('data-tip-key'));
      if (!txt || !document.body.contains(el)) return;
      tip = h('<div class="tip"></div>'); tip.textContent = txt; document.body.appendChild(tip);
      var r = el.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight;
      var x = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
      var y = r.bottom + 6; if (y + hh > window.innerHeight - 6) y = r.top - hh - 6;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    }, 450);
  });
  document.addEventListener('mousedown', function () { clearTimeout(tm); if (tip) { tip.remove(); tip = null; } });
})();

/* ---------- construtores de campos ---------- */
var W = {
  q: function (key) { return key ? ' <span class="q" data-tip-key="' + key + '">?</span>' : ''; },
  slider: function (id, label, min, max, step, val, fmt, tip) {
    var p = (val - min) / (max - min) * 100;
    return '<div class="field"><div class="label">' + esc(label) + W.q(tip) + '<b class="r" id="' + id + '_v">' + esc(fmt ? fmt(val) : val) + '</b></div>' +
      '<input class="range" type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="--p:' + p + '%"></div>';
  },
  bindSlider: function (root, id, fmt, onChange) {
    var el = $('#' + id, root);
    el.addEventListener('input', function () {
      var v = Number(el.value);
      el.style.setProperty('--p', ((v - el.min) / (el.max - el.min) * 100) + '%');
      $('#' + id + '_v', root).textContent = fmt ? fmt(v) : v;
      onChange && onChange(v);
    });
    return el;
  },
  stepper: function (id, val, unit, step, min) {
    return '<span class="stepper" data-step="' + (step || 1) + '" data-min="' + (min == null ? 0 : min) + '"><button type="button" data-d="-1" aria-label="-">−</button><input id="' + id + '" value="' + val + '" inputmode="decimal"><button type="button" data-d="1" aria-label="+">+</button>' + (unit ? '<span class="unit">' + esc(unit) + '</span>' : '') + '</span>';
  },
  bindSteppers: function (root, onChange) {
    $$('.stepper', root).forEach(function (st) {
      var inp = $('input', st), step = Number(st.getAttribute('data-step')), min = Number(st.getAttribute('data-min'));
      var fire = function () { onChange && onChange(inp.id, Number(String(inp.value).replace(',', '.')) || 0); };
      $$('button', st).forEach(function (b) {
        b.addEventListener('click', function () {
          var dec = (String(step).split('.')[1] || '').length;
          inp.value = (Math.max(min, (Number(String(inp.value).replace(',', '.')) || 0) + step * Number(b.getAttribute('data-d')))).toFixed(dec);
          fire();
        });
      });
      inp.addEventListener('change', fire);
    });
  },
  toggle: function (id, on, label, sub, tip) {
    return '<label class="line"><span class="t">' + esc(label) + W.q(tip) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><span class="toggle"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span></span></span></label>';
  },
  select: function (id, opts, val) {
    return '<select class="select" id="' + id + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  },
  field: function (label, inner, hint, tip) {
    return '<div class="field"><div class="label">' + esc(label) + W.q(tip) + '</div>' + inner + (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') + '</div>';
  },
  card: function (iconName, title, body, aside, extra) {
    return '<section class="card accent ' + (extra || '') + '"><div class="card-h"><h3>' + icon(iconName) + esc(title) + '</h3>' + (aside ? '<span class="aside">' + aside + '</span>' : '') + '</div>' + body + '</section>';
  },
  progress: function (id) {
    return '<div class="busy" id="' + id + '"><div class="status"><span class="msg" id="' + id + '_m"></span><button class="btn ghost" id="' + id + '_c" style="height:24px;padding:0 8px">' + t('btn.cancel') + '</button></div><div class="progress" id="' + id + '_b"><div></div></div></div>';
  },
  /* − / + para o tamanho das prévias (salvo por área em S.v[key]) */
  sizeCtl: function (id) {
    return '<span class="pfx-size size-ctl"><button class="icon-btn" id="' + id + 'Smaller" data-tip-key="pfx.smaller" aria-label="−">−</button><button class="icon-btn" id="' + id + 'Bigger" data-tip-key="pfx.bigger" aria-label="+">+</button></span>';
  },
  bindSize: function (root, id, key, gridId, def) {
    var apply = function (v) { var g = $('#' + gridId, root); if (g) g.style.setProperty('--tile', v + 'px'); };
    var step = function (d) {
      var v = Math.max(80, Math.min(360, (Number(S.v[key]) || def) + d));
      var o = {}; o[key] = v; S.set(o); apply(v);
    };
    var a = $('#' + id + 'Smaller', root), b = $('#' + id + 'Bigger', root);
    if (a) a.onclick = function () { step(-30); };
    if (b) b.onclick = function () { step(30); };
    apply(Number(S.v[key]) || def);
  },
  empty: function (title, sub) { return '<div class="empty"><b>' + esc(title) + '</b>' + esc(sub || '') + '</div>'; },
  trackOptions: function (list, prefix, extra) {
    return (extra || []).concat((list || []).map(function (tr) { return [tr.index, prefix + (tr.index + 1) + (tr.name && !/^(audio|video|áudio|vídeo)\s*\d+$/i.test(tr.name) ? ' · ' + tr.name : '')]; }));
  }
};

/*
 * Tarefa com barra de progresso + cancelar.
 * task(rootEl, 'idDoProgress', async function(ctl){ ctl.msg('...'); ctl.pct(0.4); ctl.signal })
 */
var Busy = { on: false };
function task(root, pid, fn) {
  if (Busy.on) { toast('warn', t('msg.busy')); return Promise.resolve(); }
  var box = $('#' + pid, root), msg = $('#' + pid + '_m', root), bar = $('#' + pid + '_b', root), cancel = $('#' + pid + '_c', root);
  var signal = { cancelled: false, onCancel: null };
  var ctl = {
    signal: signal,
    msg: function (s) { if (msg) msg.textContent = s; },
    pct: function (p) { if (!bar) return; if (p == null) bar.classList.add('indet'); else { bar.classList.remove('indet'); bar.firstElementChild.style.width = Math.round(p * 100) + '%'; } },
    check: function () { if (signal.cancelled) { var e = new Error('CANCELLED'); e.code = 'CANCELLED'; throw e; } }
  };
  var onCancel = function () { signal.cancelled = true; if (signal.onCancel) try { signal.onCancel(); } catch (e) {} ctl.msg(t('msg.cancelling')); };
  if (cancel) cancel.onclick = onCancel;
  Busy.on = true; if (box) box.classList.add('on'); ctl.pct(null);
  $$('.btn[data-busy-lock]', root).forEach(function (b) { b.disabled = true; });
  return Promise.resolve().then(function () { return fn(ctl); })
    .catch(showError)
    .then(function (r) {
      Busy.on = false; if (box) box.classList.remove('on');
      $$('.btn[data-busy-lock]', root).forEach(function (b) { b.disabled = false; });
      if (window.App) App.refreshSeq();
      return r;
    });
}

/* ---------- player de preview (um por vez) ---------- */
var Player = {
  audio: new Audio(), cur: null, btn: null,
  toggle: function (path, btn) {
    if (this.cur === path && !this.audio.paused) { this.stop(); return; }
    this.stop();
    this.cur = path; this.btn = btn;
    this.audio.src = fileUrl(path);
    var self = this;
    this.audio.play().then(function () { if (btn) { btn.classList.add('on'); btn.innerHTML = icon('pause'); } }).catch(function () { toast('err', t('err.PREVIEW_FAILED')); self.stop(); });
  },
  stop: function () {
    this.audio.pause();
    if (this.btn) { this.btn.classList.remove('on'); this.btn.innerHTML = icon('play'); }
    this.cur = null; this.btn = null;
  }
};
Player.audio.addEventListener('ended', function () { Player.stop(); });
Player.audio.addEventListener('loadedmetadata', function () {
  if (Engine && Player.cur && isFinite(Player.audio.duration)) Engine.setDuration(Player.cur, Player.audio.duration);
});
