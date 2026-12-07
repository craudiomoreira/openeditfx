/*
 * TOMADAS REPETIDAS — a pessoa erra, para e começa a frase de novo: fica só a última tomada.
 * Usa a transcrição (SRT do Premiere). Mostra a lista para conferir antes de cortar;
 * os cortes vão com a mesma sincronia da remoção de silêncios e a transcrição é ajustada depois.
 */
var Views = window.Views = window.Views || {};
Views.retakes = {
  list: null,
  LEVELS: { strict: 0.8, normal: 0.65, loose: 0.55 },

  opts: function () { return { minSim: this.LEVELS[S.v.retakeLevel || 'normal'] || 0.65 }; },

  render: function (root) {
    var self = this, tr = Engine && Engine.lastTranscript && Engine.lastTranscript();
    var lv = S.v.retakeLevel || 'normal';
    root.innerHTML =
      '<p class="lead">' + esc(t('rt.lead')) + '</p>' +
      '<div class="note" style="margin-bottom:10px">' + icon('info') + '<span>' + esc(t('rt.example')) + '</span></div>' +
      (tr && tr.words && tr.words.length ? '' :
        '<div class="note warn" style="margin-bottom:10px">' + icon('info') + '<span>' + esc(t('rt.needTx')) +
        '<br><button class="btn sm" style="margin-top:6px" id="rtGoTx">' + icon('mic') + esc(t('rt.goTx')) + '</button></span></div>') +
      W.card('repeat', t('rt.how'),
        W.field(t('rt.level'), '<div class="chips" id="rtLevel">' + ['strict', 'normal', 'loose'].map(function (k) {
          return '<button class="chip' + (lv === k ? ' on' : '') + '" data-v="' + k + '">' + esc(t('rt.level.' + k)) + '</button>';
        }).join('') + '</div>', t('rt.levelHint'))) +
      '<div class="btns" style="margin-top:10px"><button class="btn outline" id="rtFind" data-busy-lock' + (tr ? '' : ' disabled') + '>' + icon('search') + esc(t('rt.find')) + '</button></div>' +
      W.progress('rtProg') +
      '<div id="rtOut"></div>';
    if ($('#rtGoTx', root)) $('#rtGoTx', root).onclick = function () { App.go('transcribe'); };
    $$('#rtLevel .chip', root).forEach(function (b) {
      b.onclick = function () { S.set({ retakeLevel: b.getAttribute('data-v') }); $$('#rtLevel .chip', root).forEach(function (x) { x.classList.toggle('on', x === b); }); if (self.list) self.find(root); };
    });
    $('#rtFind', root).onclick = function () { self.find(root); };
    if (this.list) this.renderList(root);
  },

  find: function (root) {
    try { this.list = Engine.retakes(null, this.opts()); }
    catch (e) { showError(e); return; }
    this.renderList(root);
    if (!this.list.length) toast('', t('rt.none'));
  },

  renderList: function (root) {
    var self = this, out = $('#rtOut', root), L = this.list || [];
    if (!out) return;
    if (!L.length) { out.innerHTML = '<div class="hint" style="margin-top:10px">' + esc(t('rt.none')) + '</div>'; return; }
    var nOn = L.filter(function (x) { return x.on; }).length;
    var sec = L.filter(function (x) { return x.on; }).reduce(function (a, x) { return a + (x.end - x.start); }, 0);
    out.innerHTML =
      '<div class="rt-head"><b>' + esc(t('rt.found', { n: L.length })) + '</b><span class="hint">' + esc(t('rt.reviewHint')) + '</span></div>' +
      '<div class="rt-list">' + L.map(function (x, i) {
        return '<div class="rt-item' + (x.on ? ' on' : '') + '" data-i="' + i + '">' +
          '<label class="toggle"><input type="checkbox" data-rc="' + i + '"' + (x.on ? ' checked' : '') + '><span></span></label>' +
          '<div class="rt-body">' +
            '<div class="rt-meta"><span class="rt-time">' + esc(fmtTime(x.start)) + '</span>' +
              '<span class="rt-tag' + (x.sure ? '' : ' warn') + '" data-tip="' + esc(t(x.sure ? 'rt.exactTip' : 'rt.approxTip')) + '">' + esc(t(x.sure ? 'rt.exact' : 'rt.approx')) + '</span>' +
              '<span class="rt-dur">−' + esc((x.end - x.start).toFixed(1)) + ' s</span></div>' +
            '<div class="rt-out"><small>' + esc(t('rt.out')) + '</small> <s>' + esc(x.removed) + '</s></div>' +
            '<div class="rt-keep"><small>' + esc(t('rt.keep')) + '</small> ' + esc(x.kept) + '</div>' +
          '</div>' +
          '<button class="btn sm ghost" data-rgo="' + i + '" data-tip="' + esc(t('rt.goTip')) + '">' + icon('play') + '</button>' +
        '</div>';
      }).join('') + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn primary" id="rtCut" data-busy-lock' + (nOn ? '' : ' disabled') + '>' + icon('scissors') + esc(t('rt.cut', { n: nOn })) + '</button></div>' +
      '<div class="hint" style="margin-top:6px">' + esc(t('rt.cutHint', { s: sec.toFixed(1) })) + '</div>';
    $$('[data-rc]', out).forEach(function (cb) {
      cb.onchange = function () { self.list[Number(cb.getAttribute('data-rc'))].on = cb.checked; self.renderList(root); };
    });
    $$('[data-rgo]', out).forEach(function (b) {
      b.onclick = function () { var x = self.list[Number(b.getAttribute('data-rgo'))]; Host.call('setCTI', { time: Math.max(0, x.start - 1) }).catch(showError); };
    });
    $('#rtCut', out).onclick = function () { self.cut(root); };
  },

  cut: function (root) {
    var self = this, sel = (this.list || []).filter(function (x) { return x.on; });
    if (!sel.length) return;
    var ranges = Views.autoedit.mergeRanges(sel);
    confirmModify().then(function (go) {
      if (!go) return;
      task(root, 'rtProg', function (ctl) {
        return Undo.wrap('retakes', function () { return Ops.removeRanges(ranges, ctl); }, { label: t('undo.retakes') }).then(function (r) {
          // a transcrição passa a seguir a timeline nova (legendas, títulos, Auto Edit)
          try { var tr = Engine.lastTranscript(); if (tr) Engine.setTranscript(Engine.remapTranscript(tr, ranges)); } catch (e) {}
          toast('ok', t('rt.done', { n: sel.length }), t('sum.saved', { s: fmtDur(r.seconds) }));
          self.list = null; $('#rtOut', root).innerHTML = '';
        });
      });
    });
  }
};
