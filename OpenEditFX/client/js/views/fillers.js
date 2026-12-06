/*
 * VÍCIOS DE LINGUAGEM — etapa do Auto Edit (configuração aparece quando a etapa está ligada).
 * A transcrição acha a palavra ("ãh", "tipo", "né", "eu eu"...) e o áudio acha onde ela começa e
 * termina (de pausa a pausa). Só sai o que tem pausa clara dos dois lados; o corte vai junto
 * com o dos silêncios (mesma sincronia) e a transcrição é ajustada depois.
 */
var Views = window.Views = window.Views || {};
Views.fillers = {
  list: null,

  words: function () {
    var lang = S.v.transcribeLang || 'pt-BR';
    var base = S.v.fillerWords && S.v.fillerWords[lang] ? S.v.fillerWords[lang] : (Engine && Engine.fillerDefaults ? Engine.fillerDefaults(lang) : []);
    return base.slice();
  },
  saveWords: function (arr) {
    var lang = S.v.transcribeLang || 'pt-BR', all = Object.assign({}, S.v.fillerWords || {});
    all[lang] = arr; S.set({ fillerWords: all });
  },
  active: function () { var off = S.v.fillerOff || []; return this.words().filter(function (w) { return off.indexOf(w) < 0; }); },

  /* configuração (dentro do Auto Edit): palavras, hesitações, repetições */
  mount: function (box) {
    var self = this, s = S.v, off = s.fillerOff || [];
    box.innerHTML = W.card('mic', t('fl.title'),
      '<p class="hint" style="margin-top:0">' + esc(t('fl.lead')) + '</p>' +
      W.field(t('fl.words'), '<div class="chips" id="flWords">' + this.words().map(function (w) {
        return '<button class="chip' + (off.indexOf(w) < 0 ? ' on' : '') + '" data-fw="' + esc(w) + '">' + esc(w) + '<span class="x" data-frm="' + esc(w) + '" data-tip-key="fl.remove">×</span></button>';
      }).join('') + '</div>' +
        '<div class="row" style="margin-top:6px"><input class="input grow" id="flAdd" placeholder="' + esc(t('fl.addPh')) + '"><button class="btn" id="flAddBtn">' + icon('plus') + '</button><button class="btn ghost" id="flReset" data-tip-key="fl.reset">' + icon('reset') + '</button></div>') +
      W.toggle('flHes', s.fillerHes !== false, t('fl.hes'), t('fl.hesSub')) +
      W.toggle('flRep', s.fillerRepeats !== false, t('fl.rep'), t('fl.repSub')), '', 'ae-cfg');
    $$('[data-fw]', box).forEach(function (b) {
      b.onclick = function (e) {
        if (e.target.closest('[data-frm]')) return;
        var w = b.getAttribute('data-fw'), o = (S.v.fillerOff || []).slice(), i = o.indexOf(w);
        if (i >= 0) o.splice(i, 1); else o.push(w);
        S.set({ fillerOff: o }); b.classList.toggle('on', i >= 0);
      };
    });
    $$('[data-frm]', box).forEach(function (x) {
      x.onclick = function (e) { e.stopPropagation(); var w = x.getAttribute('data-frm'); self.saveWords(self.words().filter(function (y) { return y !== w; })); self.mount(box); };
    });
    var add = function () {
      var v = String($('#flAdd', box).value || '').trim().toLowerCase();
      if (!v) return;
      var l = self.words(); if (l.indexOf(v) < 0) l.push(v);
      self.saveWords(l); self.mount(box);
    };
    $('#flAddBtn', box).onclick = add;
    $('#flAdd', box).addEventListener('keydown', function (e) { if (e.key === 'Enter') add(); });
    $('#flReset', box).onclick = function () { var all = Object.assign({}, S.v.fillerWords || {}); delete all[S.v.transcribeLang || 'pt-BR']; S.set({ fillerWords: all, fillerOff: [] }); self.mount(box); };
    $('#flHes', box).onchange = function () { S.set({ fillerHes: this.checked }); };
    $('#flRep', box).onchange = function () { S.set({ fillerRepeats: this.checked }); };
  },

  opts: function (offset) { return { offset: offset || 0, words: this.active(), hesitations: S.v.fillerHes !== false, repeats: S.v.fillerRepeats !== false }; }
};
