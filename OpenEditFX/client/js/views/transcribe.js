/*
 * TRANSCRIÇÃO — usa a transcrição nativa do Premiere Pro (23+).
 * O usuário transcreve no painel Texto do Premiere, exporta o SRT e importa aqui.
 * O texto alimenta legendas animadas, títulos, cortes por frase e SFX em palavras fortes.
 */
var Views = window.Views = window.Views || {};
Views.transcribe = {
  render: function (root, sub) {
    var s = S.v, self = this;
    var langOpts = I18N.LANGS.map(function (l) { return [l.code, l.name]; });
    var steps = [1, 2, 3, 4].map(function (i) { return '<div class="line"><span class="n">' + i + '</span><span class="t">' + esc(t('tx.step' + i)) + '<small>' + esc(t('tx.step' + i + '.sub')) + '</small></span></div>'; }).join('');
    root.innerHTML =
      '<p class="lead">' + esc(t('tx.lead')) + '</p>' +
      W.card('mic', t('tx.howTitle'), steps, esc(t('tx.howAside'))) +
      '<section class="card">' + W.field(t('tx.language'), W.select('txLang', langOpts, s.transcribeLang), t('tx.languageHint')) + '</section>' +
      '<button class="btn primary lg block" id="txImport">' + icon('upload') + esc(t('footer.importSrt')) + '</button>' +
      '<div id="txOut"></div>';
    $('#txLang', root).onchange = function () { S.set({ transcribeLang: this.value }); };
    $('#txImport', root).onclick = function () { self.importSrt(root); };
    this.show(root);
    if (sub === 'start' && !(Engine && Engine.lastTranscript())) setTimeout(function () { self.importSrt(root); }, 60);
  },

  importSrt: function (root) {
    var self = this;
    Promise.resolve().then(Ops.importSrt).then(function (tr) {
      if (!tr) return;
      Views.captions.blocks = null;
      self.show(root);
    }).catch(showError);
  },

  show: function (root) {
    var tr = Engine && Engine.lastTranscript(), out = $('#txOut', root);
    if (!out) return;
    if (!tr || !tr.segments || !tr.segments.length) { out.innerHTML = ''; return; }
    var wordsBySeg = tr.segments.map(function (sg) {
      return tr.words.filter(function (w) { return w.start >= sg.start - 0.01 && w.end <= sg.end + 0.01; });
    });
    var name = tr.file ? String(tr.file).split(/[\\/]/).pop() : '';
    out.innerHTML = '<section class="card" style="margin-top:10px"><div class="card-h"><h3>' + icon('captions') + esc(t('tx.result')) + '</h3><span class="aside">' + esc(name ? name + ' · ' : '') + esc(t('tx.words', { n: tr.words.length })) + '</span></div>' +
      '<div class="tx">' + tr.segments.map(function (sg, i) {
        var ws = wordsBySeg[i];
        var txt = ws.length ? ws.map(function (w) { return w.hl ? '<mark>' + esc(w.w) + '</mark>' : esc(w.w); }).join(' ') : esc(sg.text);
        return '<p><span class="ts" data-t="' + sg.start + '">' + fmtTime(sg.start).slice(3, 8) + '</span>' + txt + '</p>';
      }).join('') + '</div><div class="hint">' + esc(t('tx.hlHint')) + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" id="txCopy">' + icon('copy') + esc(t('tx.copy')) + '</button><button class="btn ghost" id="txClear">' + icon('x') + esc(t('tx.clear')) + '</button><button class="btn outline" id="txCaps">' + icon('captions') + esc(t('tx.toCaptions')) + '</button></div></section>';
    $$('[data-t]', out).forEach(function (s) { s.onclick = function () { Host.call('setCTI', { time: Number(s.getAttribute('data-t')) }).catch(showError); }; });
    $('#txCopy', out).onclick = function () {
      var text = tr.segments.map(function (s) { return s.text; }).join('\n');
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('ok', t('tx.copied'));
    };
    $('#txClear', out).onclick = function () { Engine.clearTranscript(); Views.captions.blocks = null; out.innerHTML = ''; };
    $('#txCaps', out).onclick = function () { Views.captions.blocks = null; App.go('captions'); };
  }
};
