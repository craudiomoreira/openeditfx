/*
 * report.js — relatório de erros local.
 * Guarda os últimos erros do painel e monta um relatório (dados técnicos + mensagem do cliente).
 * O cliente gera um arquivo .txt na Área de Trabalho ou copia o texto, e envia manualmente ao suporte.
 * Nada é enviado pela internet.
 */
var Log = (function () {
  var buf = [];
  function stamp() { return new Date().toISOString().replace('T', ' ').slice(0, 19); }
  function str(a) {
    return Array.prototype.map.call(a, function (x) {
      if (x && x.stack) return String(x.stack).split('\n').slice(0, 3).join(' | ');
      if (x && typeof x === 'object') { try { return JSON.stringify(x).slice(0, 300); } catch (e) { return String(x); } }
      return String(x);
    }).join(' ').slice(0, 800);
  }
  function push(level, msg) { buf.push(stamp() + ' [' + level + '] ' + msg); if (buf.length > 60) buf.shift(); }
  try {
    ['error', 'warn'].forEach(function (k) {
      var orig = console[k];
      console[k] = function () { try { push(k === 'error' ? 'ERRO' : 'aviso', str(arguments)); } catch (e) {} return orig.apply(console, arguments); };
    });
    window.addEventListener('error', function (e) { push('ERRO', (e.message || 'erro') + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0)); });
    window.addEventListener('unhandledrejection', function (e) { var r = e.reason || {}; push('ERRO', 'promise: ' + (r.code || r.message || str([r]))); });
  } catch (e) {}
  return {
    note: function (msg) { push('info', String(msg)); },
    recent: function () { return buf.slice(); },
    count: function () { return buf.filter(function (l) { return l.indexOf('[ERRO]') >= 0; }).length; }
  };
})();

var Report = {
  open: function () {
    var self = this;
    var tools = (typeof TOOLS !== 'undefined' ? TOOLS : []).map(function (x) { return [x.id, t('tool.' + x.id)]; });
    var areas = [['', t('rep.areaGeneral')]].concat(tools).concat([['outro', t('rep.areaOther')]]);
    var m = h('<div class="modal-bg"><div class="modal rep-modal" role="dialog" aria-modal="true">' +
      '<h4>' + esc(t('rep.title')) + '</h4>' +
      '<p class="hint">' + esc(t('rep.sub')) + '</p>' +
      W.field(t('rep.name'), '<input class="input" id="repName" autocomplete="name">') +
      W.field(t('rep.email'), '<input class="input" id="repEmail" autocomplete="email" placeholder="' + esc(t('rep.emailOpt')) + '">') +
      W.field(t('rep.area'), W.select('repArea', areas, '')) +
      W.field(t('rep.what'), '<textarea class="input" id="repMsg" rows="4" placeholder="' + esc(t('rep.whatPh')) + '"></textarea>') +
      '<p class="hint" id="repTech"></p>' +
      '<div class="rep-msg" id="repResult" hidden></div>' +
      '<div class="btns">' +
        '<button class="btn ghost" data-a="x">' + esc(t('btn.cancel')) + '</button>' +
        '<button class="btn" id="repCopy">' + icon('copy') + esc(t('rep.copy')) + '</button>' +
        '<button class="btn primary" id="repSave">' + icon('file') + esc(t('rep.save')) + '</button>' +
      '</div></div></div>');
    document.body.appendChild(m);
    var close = function () { m.remove(); };
    m.addEventListener('click', function (e) { if (e.target === m || e.target.getAttribute('data-a') === 'x') close(); });

    // info técnica (preenchida já; versão do Premiere vem do ping, se der)
    var sys = (window.Engine && Engine.systemInfo) ? Engine.systemInfo() : { os: navigator.platform, version: (($('.ver') || {}).textContent || '').replace('v', '') };
    this._sys = sys; this._ppro = '';
    $('#repTech', m).textContent = t('rep.tech', { v: sys.version || '—', os: sys.os || '—', n: Log.count() });
    try { Host.call('ping').then(function (p) { self._ppro = (p && p.app) || ''; $('#repTech', m).textContent = t('rep.tech', { v: sys.version || '—', os: sys.os || '—', n: Log.count() }) + (self._ppro ? ' · Premiere ' + self._ppro : ''); }).catch(function () {}); } catch (e) {}

    var result = function (type, text) { var r = $('#repResult', m); r.className = 'rep-msg ' + type; r.textContent = text; r.hidden = false; };

    $('#repSave', m).addEventListener('click', function () {
      var txt = self.build(m);
      if (txt === null) { result('bad', t('rep.needMsg')); return; }
      if (window.Engine && Engine.saveReport) {
        try { var path = Engine.saveReport(txt); result('ok', t('rep.saved', { p: path })); }
        catch (e) { result('bad', t('rep.saveFail')); }
      } else { self.download(txt); result('ok', t('rep.downloaded')); }
    });
    $('#repCopy', m).addEventListener('click', function () {
      var txt = self.build(m);
      if (txt === null) { result('bad', t('rep.needMsg')); return; }
      var done = function () { result('ok', t('rep.copied')); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { self.legacyCopy(txt); done(); });
        else { self.legacyCopy(txt); done(); }
      } catch (e) { self.legacyCopy(txt); done(); }
    });
  },

  build: function (m) {
    var msg = ($('#repMsg', m).value || '').trim();
    if (!msg) return null;
    var sys = this._sys || {};
    var area = $('#repArea', m);
    var areaLabel = area.options[area.selectedIndex] ? area.options[area.selectedIndex].text : '';
    var L = [
      '===== OPENEDIT FX — RELATÓRIO DE ERRO =====',
      'Data: ' + new Date().toLocaleString(),
      'Nome: ' + (($('#repName', m).value || '').trim() || '—'),
      'E-mail: ' + (($('#repEmail', m).value || '').trim() || '—'),
      'Área: ' + (areaLabel || '—'),
      'Versão do plugin: ' + (sys.version || '—'),
      'Premiere: ' + (this._ppro || '—'),
      'Sistema: ' + (sys.os || '—') + (sys.cpu ? ' · ' + sys.cpu : '') + (sys.ramGb ? ' · ' + sys.ramGb + ' GB' : ''),
      '',
      '----- O que aconteceu -----',
      msg,
      '',
      '----- Últimos erros registrados (' + Log.count() + ') -----',
      (Log.recent().join('\n') || '(nenhum erro registrado nesta sessão)'),
      '================================================='
    ];
    return L.join('\n');
  },

  legacyCopy: function (txt) {
    try { var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch (e) {}
  },
  download: function (txt) {
    try {
      var blob = new Blob(['﻿' + txt], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'OpenEditFX-relatorio-' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.txt';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    } catch (e) {}
  }
};
