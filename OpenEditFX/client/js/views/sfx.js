/* SOUND FX — biblioteca local (preview, favoritos, busca, classificação) + SFX automático */
var Views = window.Views = window.Views || {};
Views.sfx = {
  tab: 'lib', cat: 'all', q: '', sel: {}, plan: null, ROW: 36,

  render: function (root, sub) {
    if (sub === 'auto') this.tab = 'auto';
    if (sub === 'lib') this.tab = 'lib';
    var self = this;
    root.innerHTML = '<div class="row" style="margin-bottom:10px"><div class="seg"><button data-tab="lib" class="' + (this.tab === 'lib' ? 'on' : '') + '">' + esc(t('sfx.library')) + '</button><button data-tab="auto" class="' + (this.tab === 'auto' ? 'on' : '') + '">' + esc(t('sfx.auto')) + '</button></div></div><div id="sfxBody"></div>';
    $$('[data-tab]', root).forEach(function (b) { b.onclick = function () { Player.stop(); self.tab = b.getAttribute('data-tab'); self.render(root); }; });
    if (this.tab === 'lib') this.renderLib($('#sfxBody', root)); else this.renderAuto($('#sfxBody', root));
  },
  onLibrary: function (kind) { if (kind === 'sfx') App.render(); },

  counts: function () {
    var c = { all: Lib.sfx.length, fav: 0 };
    Lib.sfx.forEach(function (f) { c[f.category] = (c[f.category] || 0) + 1; if (Fav.has('sfx', f.path)) c.fav++; });
    return c;
  },

  folders: function () {
    var roots = Engine ? Engine.sfxRoots() : [];
    var s = S.v;
    return '<div class="chips" style="margin-bottom:8px">' +
      (s.usePacksFolder ? '<span class="chip on" data-tip="' + esc(Engine ? (Engine.packDirs ? Engine.packDirs('sfx').join(' · ') : Engine.packsSfx) : 'packs/sfx') + '">' + icon('folder') + esc(t('lib.packsFolder')) + '</span>' : '') +
      (s.sfxFolders || []).map(function (f, i) { return '<span class="chip" data-tip="' + esc(f) + '">' + icon('folder') + esc(f.split(/[\\/]/).filter(Boolean).pop()) + '<button class="x" data-rm="' + i + '" style="border:0;background:none;color:inherit;cursor:pointer;padding:0">×</button></span>'; }).join('') +
      '</div>' + (roots.length ? '' : '');
  },

  renderLib: function (el) {
    var self = this, c = this.counts();
    var cats = ['all', 'fav'].concat(Engine ? Engine.CATEGORIES : ['whoosh', 'hit', 'impact', 'rise', 'transition', 'bassdrop', 'click', 'glitch', 'pop', 'swoosh', 'ui', 'cinematic']);
    el.innerHTML =
      W.card('folder', t('sfx.folders'), this.folders() +
        '<div class="btns"><button class="btn" id="sfxAdd">' + icon('plus') + esc(t('lib.addFolder')) + '</button><button class="btn" id="sfxRescan" data-busy-lock>' + icon('refresh') + esc(t('lib.rescan')) + '</button></div>' +
        '<div class="hint" id="sfxStat">' + esc(Lib.scanning.sfx ? t('lib.scanning') : t('lib.stat', { n: Lib.sfx.length })) + '</div>', '', '') +
      '<div class="chips" id="sfxCats" style="margin-bottom:8px">' + cats.filter(function (k) { return k === 'all' || k === 'fav' || c[k]; }).map(function (k) {
        return '<button class="chip' + (self.cat === k ? ' on' : '') + '" data-cat="' + k + '">' + (k === 'fav' ? icon('star') : '') + esc(k === 'all' ? t('lib.all') : k === 'fav' ? t('nav.favorites') : t('cat.' + k)) + '<span class="c">' + (c[k] || 0) + '</span></button>';
      }).join('') + '</div>' +
      '<label class="search" style="display:block;margin-bottom:8px">' + icon('search') + '<input id="sfxQ" type="search" placeholder="' + esc(t('sfx.searchPh')) + '" value="' + esc(this.q) + '"></label>' +
      '<div class="lib" id="sfxLib"><div class="lib-inner" id="sfxInner"></div></div>' +
      '<div class="bar"><span class="grow" id="sfxSelN"></span><button class="btn ghost" id="sfxSelClear">' + esc(t('sfx.clearSel')) + '</button><button class="btn primary" id="sfxAddSel" data-busy-lock>' + icon('plus') + esc(t('sfx.addSelected')) + '</button></div>';

    $('#sfxAdd', el).onclick = function () {
      pickPath({ folder: true, title: t('lib.addFolder') }).then(function (p) {
        if (!p) return;
        var list = (S.v.sfxFolders || []).slice(); if (list.indexOf(p) < 0) list.push(p);
        S.set({ sfxFolders: list }); self.scan(el);
      });
    };
    $$('[data-rm]', el).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var l = S.v.sfxFolders.slice(); l.splice(Number(b.getAttribute('data-rm')), 1); S.set({ sfxFolders: l }); self.scan(el); }; });
    $('#sfxRescan', el).onclick = function () { self.scan(el); };
    $$('[data-cat]', el).forEach(function (b) { b.onclick = function () { self.cat = b.getAttribute('data-cat'); $$('[data-cat]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); self.filter(); self.paint(el); }; });
    $('#sfxQ', el).addEventListener('input', debounce(function () { self.q = this.value.trim().toLowerCase(); self.filter(); self.paint(el); }, 120));
    $('#sfxSelClear', el).onclick = function () { self.sel = {}; self.paint(el); };
    $('#sfxAddSel', el).onclick = function () { self.addSelected(el); };
    var lib = $('#sfxLib', el);
    lib.addEventListener('scroll', function () { self.paint(el); });
    this.filter(); this.paint(el);
    if (!Lib.sfx.length && !Lib.scanning.sfx) $('#sfxInner', el).innerHTML = W.empty(t('sfx.emptyLib'), t('sfx.emptyLibSub'));
  },

  filter: function () {
    var q = this.q, cat = this.cat;
    this.rows = Lib.sfx.filter(function (f) {
      if (cat === 'fav' && !Fav.has('sfx', f.path)) return false;
      if (cat !== 'all' && cat !== 'fav' && f.category !== cat) return false;
      if (q && (f.name + ' ' + f.folder + ' ' + f.category + ' ' + (f.tags || []).join(' ')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.folder === b.folder ? a.name.localeCompare(b.name, undefined, { numeric: true }) : a.folder.localeCompare(b.folder); });
  },

  /* lista virtual: só desenha as linhas visíveis (aguenta dezenas de milhares de arquivos) */
  paint: function (el) {
    var lib = $('#sfxLib', el), inner = $('#sfxInner', el), rows = this.rows || [], R = this.ROW, self = this;
    if (!lib) return;
    var nSel = Object.keys(this.sel).length;
    $('#sfxSelN', el).textContent = t('sfx.selected', { n: nSel });
    $('#sfxAddSel', el).disabled = !nSel;
    if (!rows.length) { if (Lib.sfx.length) inner.innerHTML = W.empty(t('search.none', { q: this.q || t('cat.' + this.cat) }), ''); inner.style.height = ''; return; }
    inner.style.height = rows.length * R + 'px';
    var from = Math.max(0, Math.floor(lib.scrollTop / R) - 6), to = Math.min(rows.length, from + Math.ceil(lib.clientHeight / R) + 12);
    var cats = Engine ? Engine.CATEGORIES : [];
    var html = '';
    for (var i = from; i < to; i++) {
      var f = rows[i], on = !!this.sel[f.path], fav = Fav.has('sfx', f.path), playing = Player.cur === f.path;
      html += '<div class="sfx' + (on ? ' sel' : '') + '" style="top:' + i * R + 'px" data-i="' + i + '">' +
        '<input type="checkbox" class="ck"' + (on ? ' checked' : '') + ' aria-label="select">' +
        '<button class="play' + (playing ? ' on' : '') + '" data-a="play">' + icon(playing ? 'pause' : 'play') + '</button>' +
        '<span class="nm" title="' + esc(f.rel) + '">' + esc(f.name) + (f.folder ? '<small>' + esc(f.folder) + '</small>' : '') + '</span>' +
        '<select class="select catsel" data-a="cat" data-tip-key="sfx.classify">' + cats.map(function (c) { return '<option value="' + c + '"' + (c === f.category ? ' selected' : '') + '>' + esc(t('cat.' + c)) + '</option>'; }).join('') + '</select>' +
        '<span class="dur">' + fmtDur(f.duration) + '</span>' +
        '<button class="act' + (fav ? ' on' : '') + '" data-a="fav" data-tip-key="tip.favorite">' + icon(fav ? 'starFill' : 'star') + '</button>' +
        '<button class="act" data-a="add" data-tip-key="sfx.addTimeline">' + icon('plus') + '</button></div>';
    }
    inner.innerHTML = html;
    if (!inner._bound) {
      inner._bound = true;
      inner.addEventListener('click', function (e) {
        var row = e.target.closest('.sfx'); if (!row) return;
        var f = self.rows[Number(row.getAttribute('data-i'))]; if (!f) return;
        var a = e.target.closest('[data-a]'), act = a && a.getAttribute('data-a');
        if (act === 'play') Player.toggle(f.path, a);
        else if (act === 'fav') { var on = Fav.toggle('sfx', f.path); a.classList.toggle('on', on); a.innerHTML = icon(on ? 'starFill' : 'star'); }
        else if (act === 'add') self.place([f]);
        else if (act === 'cat') return;
        else if (e.target.classList.contains('ck') || !a) {
          if (self.sel[f.path]) delete self.sel[f.path]; else self.sel[f.path] = f;
          self.paint(el);
        }
      });
      inner.addEventListener('change', function (e) {
        if (!e.target.classList.contains('catsel')) return;
        var f = self.rows[Number(e.target.closest('.sfx').getAttribute('data-i'))];
        if (Engine) Engine.setSfxCategory(f.path, e.target.value);
        f.category = e.target.value;
        toast('ok', t('sfx.reclassified', { name: f.name, cat: t('cat.' + f.category) }));
      });
    }
  },

  scan: function (el) {
    var self = this;
    $('#sfxStat', el).textContent = t('lib.scanning');
    Lib.scan('sfx', function (p) { var s = $('#sfxStat', el); if (s) s.textContent = p.phase === 'list' ? t('lib.listing', { n: p.found }) : t('lib.indexing', { d: p.done, n: p.total }); }).then(function () { self.render($('#main .view')); });
  },

  place: function (files) {
    return Undo.wrap('sfx', function () { return Host.call('placeAtPlayhead', { paths: files.map(function (f) { return { path: f.path, duration: f.duration }; }), gainDb: S.v.sfxGainDb, trackName: S.v.sfxTrackName }); }, { label: t('undo.sfx') })
      .then(function (r) { toast('ok', t('sfx.added', { n: r.placed })); App.refreshSeq(); }).catch(showError);
  },
  addSelected: function (el) {
    var self = this, files = Object.keys(this.sel).map(function (k) { return self.sel[k]; });
    this.place(files).then(function () { self.sel = {}; self.paint(el); });
  },

  /* ---------------- SFX AUTO ---------------- */
  renderAuto: function (el) {
    var s = S.v, self = this, c = this.counts();
    var trig = Object.assign({ cut: true, text: true, transition: true, impact: true }, s.sfxTriggers || {});
    var cats = Engine ? Engine.CATEGORIES : [];
    el.innerHTML =
      '<p class="lead">' + esc(t('sfxa.lead')) + '</p>' +
      '<div class="grid2">' +
      W.card('music', t('sfxa.categories'), '<div class="chips">' + cats.map(function (k) {
        var on = (s.sfxCategories || []).indexOf(k) >= 0;
        return '<button class="chip' + (on ? ' on' : '') + '" data-c="' + k + '"' + (c[k] ? '' : ' disabled style="opacity:.4"') + '>' + esc(t('cat.' + k)) + '<span class="c">' + (c[k] || 0) + '</span></button>';
      }).join('') + '</div><div class="hint">' + esc(t('sfxa.catHint')) + '</div>') +
      W.card('bolt', t('sfxa.triggers'),
        W.toggle('trCut', trig.cut, t('sfxa.tr.cut'), t('sfxa.tr.cutSub')) +
        W.toggle('trText', trig.text && s.sfxSyncTitles, t('sfxa.tr.text'), t('sfxa.tr.textSub')) +
        W.toggle('trImpact', trig.impact, t('sfxa.tr.impact'), t('sfxa.tr.impactSub'), 'sfxa.tr.impact.tip')) +
      '</div>' +
      '<section class="card" style="margin-top:10px">' +
        W.slider('sfxSpace', t('sfxa.spacing'), 0.2, 4, 0.1, s.sfxMinSpacing, function (v) { return Number(v).toFixed(1) + 's'; }, 'sfxa.spacing.tip') +
        '<div class="row"><div class="grow">' + W.field(t('sfxa.volume'), W.stepper('sfxGain', s.sfxGainDb, 'dB', 1, -40)) + '</div><div class="grow">' + W.field(t('set.sfxTrack'), '<input class="input" id="sfxTrackName" value="' + esc(s.sfxTrackName) + '">') + '</div></div>' +
      '</section>' +
      '<div class="btns"><button class="btn" id="sfxPrev" data-busy-lock>' + icon('eye') + esc(t('btn.preview')) + '</button><button class="btn danger" id="sfxClear" data-busy-lock>' + icon('x') + esc(t('sfxa.clear')) + '</button><button class="btn primary" id="sfxGen" data-busy-lock>' + icon('bolt') + esc(t('sfxa.generate')) + '</button></div>' +
      W.progress('sfxProg') + '<div id="sfxPlan"></div>';

    $$('[data-c]', el).forEach(function (b) {
      b.onclick = function () {
        var l = (S.v.sfxCategories || []).slice(), k = b.getAttribute('data-c'), i = l.indexOf(k);
        if (i >= 0) l.splice(i, 1); else l.push(k);
        S.set({ sfxCategories: l }); b.classList.toggle('on', i < 0); self.plan = null; $('#sfxPlan', el).innerHTML = '';
      };
    });
    var trigSave = function () { S.set({ sfxTriggers: { cut: $('#trCut', el).checked, text: $('#trText', el).checked, impact: $('#trImpact', el).checked, transition: $('#trCut', el).checked }, sfxSyncTitles: $('#trText', el).checked }); };
    ['trCut', 'trText', 'trImpact'].forEach(function (id) { $('#' + id, el).onchange = trigSave; });
    W.bindSlider(el, 'sfxSpace', function (v) { return Number(v).toFixed(1) + 's'; }, function (v) { S.set({ sfxMinSpacing: v }); });
    W.bindSteppers(el, function (id, v) { if (id === 'sfxGain') S.set({ sfxGainDb: v }); });
    $('#sfxTrackName', el).onchange = function () { S.set({ sfxTrackName: this.value.trim() || 'SFX' }); };
    $('#sfxPrev', el).onclick = function () { self.preview(el); };
    $('#sfxGen', el).onclick = function () { self.generate(el); };
    $('#sfxClear', el).onclick = function () {
      task(el, 'sfxProg', function () { return Host.call('clearSfx', { trackName: S.v.sfxTrackName }).then(function (r) { toast('ok', t('sfxa.cleared', { n: r.removed })); }); });
    };
    if (this.plan) this.showPlan(el);
  },

  buildPlan: function (ctl) {
    if (!Lib.sfx.length) { var e = new Error('NO_SFX_LIBRARY'); e.code = 'NO_SFX_LIBRARY'; return Promise.reject(e); }
    ctl.msg(t('step.selectSfx'));
    var self = this;
    return Ops.sfxEvents().then(function (ev) {
      if (!ev.length) { var e = new Error('NO_SFX_POINTS'); e.code = 'NO_SFX_POINTS'; throw e; }
      self.plan = Ops.sfxPlan(ev);
      return self.plan;
    });
  },
  preview: function (el) {
    var self = this;
    task(el, 'sfxProg', function (ctl) { return self.buildPlan(ctl).then(function () { self.showPlan(el); }); });
  },
  showPlan: function (el) {
    var p = this.plan, self = this;
    $('#sfxPlan', el).innerHTML = '<section class="card" style="margin-top:10px"><div class="result"><b>' + p.items.length + '</b><span>' + esc(t('sfxa.planned')) + '</span></div>' +
      (p.missing.length ? '<div class="note warn">' + icon('info') + '<span>' + esc(t('sfx.missingCats', { list: p.missing.map(function (c) { return t('cat.' + c); }).join(', ') })) + '</span></div>' : '') +
      '<div class="list">' + (p.items.length ? p.items.map(function (it, i) {
        return '<div class="li"><span class="tm" data-t="' + it.at + '">' + fmtTime(it.at) + '</span><button class="play" data-p="' + i + '">' + icon('play') + '</button><span class="nm">' + esc(it.name) + '</span><span class="tag">' + esc(t('sfx.ev.' + it.reason)) + '</span><button class="x" data-x="' + i + '" aria-label="remove">' + icon('x') + '</button></div>';
      }).join('') : W.empty(t('sfxa.noneTitle'), t('sfxa.noneSub'))) + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn primary" id="sfxApply" data-busy-lock' + (p.items.length ? '' : ' disabled') + '>' + icon('check') + esc(t('sfxa.apply', { n: p.items.length })) + '</button></div></section>';
    $$('[data-p]', el).forEach(function (b) { b.onclick = function () { Player.toggle(p.items[Number(b.getAttribute('data-p'))].path, b); }; });
    $$('[data-x]', el).forEach(function (b) { b.onclick = function () { p.items.splice(Number(b.getAttribute('data-x')), 1); self.showPlan(el); }; });
    $$('[data-t]', el).forEach(function (s) { s.onclick = function () { Host.call('setCTI', { time: Number(s.getAttribute('data-t')) }).catch(showError); }; });
    $('#sfxApply', el).onclick = function () { self.apply(el, p.items); };
  },
  apply: function (el, items) {
    var self = this;
    confirmModify().then(function (go) {
      if (!go) return;
      task(el, 'sfxProg', function (ctl) {
        return Undo.wrap('sfx', function () { return Ops.placeSfx(items, ctl); }, { label: t('undo.sfx') }).then(function (r) { toast('ok', t('sfx.added', { n: r.placed })); self.plan = null; $('#sfxPlan', el).innerHTML = ''; });
      });
    });
  },
  generate: function (el) {
    var self = this;
    if (S.v.autoPreview) return this.preview(el);
    confirmModify().then(function (go) {
      if (!go) return;
      task(el, 'sfxProg', function (ctl) {
        return self.buildPlan(ctl).then(function (p) { return Undo.wrap('sfx', function () { return Ops.placeSfx(p.items, ctl); }, { label: t('undo.sfx') }); }).then(function (r) { toast('ok', t('sfx.added', { n: r.placed })); self.plan = null; });
      });
    });
  }
};
