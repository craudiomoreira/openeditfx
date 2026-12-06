/*
 * undo.js — "Desfazer" por área.
 *   Undo.wrap('silence', fn, { props: true })  -> roda fn com foto antes/depois
 *   barra #undoBar mostra "Desfazer <ação>" da área aberta
 * O host decide: só acrescentou clipes -> remove os clipes novos;
 * cortou/moveu/mudou propriedades -> troca a sequência pela cópia feita antes.
 */
var Undo = {
  MAX: 5,
  stacks: {},
  active: 0,

  wrap: function (area, fn, opts) {
    opts = opts || {};
    var self = this;
    if (!IN_CEP && !window.__adobe_cep__) return Promise.resolve().then(fn);
    var label = opts.label || t('nav.' + area);
    return Host.call('undoBegin', { area: area, label: label, props: !!opts.props }).catch(function () { return null; }).then(function (b) {
      self.active++;
      var finish = function () {
        self.active--;
        if (!b) return Promise.resolve();
        return Host.call('undoEnd', { id: b.id }).then(function (e) {
          if (e && e.changed) self.push(area, { id: b.id, label: label, mode: e.mode, time: new Date() });
        }).catch(function () {});
      };
      return Promise.resolve().then(fn).then(function (r) { return finish().then(function () { return r; }); },
        function (err) { return finish().then(function () { throw err; }); });
    });
  },

  push: function (area, entry) {
    var st = this.stacks[area] = this.stacks[area] || [];
    st.push(entry);
    while (st.length > this.MAX) { var old = st.shift(); Host.call('undoDrop', { id: old.id }).catch(function () {}); }
    this.paint();
  },

  areaOf: function (view) { return view === 'dynamic' ? 'presets' : view; },

  paint: function () {
    var bar = document.getElementById('undoBar');
    if (!bar || !window.App) return;
    var area = this.areaOf(App.view), st = this.stacks[area] || [];
    if (!st.length || App.query) { bar.innerHTML = ''; bar.classList.add('hidden'); return; }
    var e = st[st.length - 1], hh = ('0' + e.time.getHours()).slice(-2) + ':' + ('0' + e.time.getMinutes()).slice(-2);
    bar.classList.remove('hidden');
    bar.innerHTML = '<span class="u-txt">' + icon('reset') + '<span>' + esc(t('undo.last', { what: e.label, time: hh })) + (st.length > 1 ? ' <b>+' + (st.length - 1) + '</b>' : '') + '</span></span>' +
      '<button class="btn ghost" id="undoBtn" data-busy-lock data-tip-key="undo.tip">' + icon('reset') + esc(t('undo.btn')) + '</button>';
    var self = this;
    document.getElementById('undoBtn').onclick = function () { self.undo(area); };
  },

  undo: function (area) {
    var st = this.stacks[area] || [], self = this;
    if (!st.length) return;
    if (Busy.on) { toast('warn', t('msg.busy')); return; }
    var e = st[st.length - 1];
    var msg = e.mode === 'swap' ? t('undo.confirmSwap', { what: e.label }) : t('undo.confirmRemove', { what: e.label });
    confirmBox(t('undo.title'), msg, t('undo.btn')).then(function (ok) {
      if (!ok) return;
      Busy.on = true;
      Host.call('undoApply', { id: e.id }).then(function (r) {
        st.pop();
        if (r.mode === 'swap') {
          // a sequência foi trocada: as outras ações dela não podem mais ser desfeitas uma a uma
          Object.keys(self.stacks).forEach(function (k) { self.stacks[k] = []; });
          toast('ok', t('undo.doneSwap', { what: e.label }), t('undo.doneSwapSub'));
        } else toast('ok', t('undo.doneRemove', { what: e.label, n: r.removed }));
      }).catch(function (err) {
        if (err && err.code === 'UNDO_GONE') st.pop();
        showError(err);
      }).then(function () { Busy.on = false; self.paint(); if (window.App) App.refreshSeq(); });
    });
  }
};
