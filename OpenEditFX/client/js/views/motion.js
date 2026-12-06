/*
 * MOTION PRESETS — animação de entrada/saída no clipe selecionado.
 * Os presets (.prproj + .gif de preview, variantes _IN / _OUT) ficam em
 * <plugin>/packs/motion/ ou numa pasta "Motion Presets" dentro de packs/, e são lidos sozinhos.
 * Aplicar (duplo clique ou botão): para cada clipe selecionado, a camada animada do
 * preset entra acima dele — no início (Entrada), terminando no fim (Saída) ou os dois —
 * pelo mesmo copiar/colar dos Presets, e é aparada para não passar do clipe.
 */
var Views = window.Views = window.Views || {};
Views.motion = {
  cat: 'all', q: '', sel: null, list: null,

  load: function (force) {
    try { this.list = Engine && Engine.motionList ? (force ? Engine.scanMotion() : Engine.motionList()) : []; }
    catch (e) { console.error('[OpenEditFX] motion', e); this.list = []; }
  },

  counts: function () {
    var c = { all: this.list.length, fav: 0 }, order = [];
    this.list.forEach(function (f) { if (!c[f.category]) { c[f.category] = 0; order.push(f.category); } c[f.category]++; if (Fav.has('motionp', f.id)) c.fav++; });
    return { c: c, cats: order };
  },

  rows: function () {
    var cat = this.cat, q = this.q.toLowerCase();
    return this.list.filter(function (f) {
      if (cat === 'fav' && !Fav.has('motionp', f.id)) return false;
      if (cat !== 'all' && cat !== 'fav' && f.category !== cat) return false;
      if (q && (f.name + ' ' + f.category).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  },

  mode: function () { return S.v.motionMode || 'in'; },

  render: function (root) {
    var self = this, s = S.v;
    if (!this.list) this.load();
    var cc = this.counts();
    if (this.cat !== 'all' && this.cat !== 'fav' && !cc.c[this.cat]) this.cat = 'all';
    var roots = Engine ? Engine.motionRoots() : [];
    var mode = this.mode();
    root.innerHTML =
      '<p class="lead">' + esc(t('mp.lead')) + '</p>' +
      '<div class="row" style="margin-bottom:10px"><div class="seg" id="mpMode">' +
        [['in', 'mp.in'], ['out', 'mp.out'], ['both', 'mp.both']].map(function (m) { return '<button data-mode="' + m[0] + '" class="' + (mode === m[0] ? 'on' : '') + '">' + esc(t(m[1])) + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="chips" style="margin-bottom:8px">' +
        ['all', 'fav'].concat(cc.cats).map(function (k) {
          return '<button class="chip' + (self.cat === k ? ' on' : '') + '" data-mcat="' + esc(k) + '">' + (k === 'fav' ? icon('star') : '') + esc(k === 'all' ? t('lib.all') : k === 'fav' ? t('nav.favorites') : k) + '<span class="c">' + (cc.c[k] || 0) + '</span></button>';
        }).join('') + '</div>' +
      '<div class="search-row"><label class="search">' + icon('search') + '<input id="mpQ" type="search" placeholder="' + esc(t('mp.searchPh')) + '" value="' + esc(this.q) + '"></label>' + W.sizeCtl('mpSize') + '</div>' +
      W.progress('mpP') +
      '<div class="ta-grid mp-grid" id="mpGrid"></div>' +
      '<div class="bar ta-bar">' +
        '<div class="ta-opts">' +
          '<button class="chip' + (s.motionFit !== false ? ' on' : '') + '" id="mpFit" data-tip-key="pfx.fit.tip">' + icon('scale') + esc(t('pfx.fit')) + '</button></div>' +
        '<span class="grow ta-selname" id="mpSelName"></span>' +
        '<button class="btn primary" id="mpApply" data-busy-lock>' + icon('motion') + esc(t('mp.apply')) + '</button>' +
      '</div>' +
      '<details class="pfx-folders"' + (this.list.length ? '' : ' open') + '><summary>' + icon('folder') + esc(t('mp.folders')) + '</summary>' +
        '<div class="chips" style="margin:8px 0">' + (roots.length ? roots.map(function (r) { var extra = (s.motionFolders || []).indexOf(r); return '<span class="chip' + (extra < 0 ? ' on' : '') + '" data-tip="' + esc(r) + '">' + icon('folder') + esc(r.split(/[\\/]/).filter(Boolean).pop()) + (extra >= 0 ? '<button class="x" data-mrm="' + extra + '" style="border:0;background:none;color:inherit;cursor:pointer;padding:0">×</button>' : '') + '</span>'; }).join('') : '<span class="hint">' + esc(t('ta.noFolder')) + '</span>') + '</div>' +
        '<p class="hint" style="margin-top:0">' + esc(t('mp.foldersHint')) + '</p>' +
        '<div class="btns"><button class="btn" id="mpAdd">' + icon('plus') + esc(t('lib.addFolder')) + '</button><button class="btn" id="mpRescan">' + icon('refresh') + esc(t('lib.rescan')) + '</button><button class="btn ghost" id="mpUnlock" data-tip-key="pfx.unlock.tip">' + esc(t('pfx.unlock')) + '</button></div>' +
      '</details>';

    $$('[data-mode]', root).forEach(function (b) { b.onclick = function () { S.set({ motionMode: b.getAttribute('data-mode') }); $$('[data-mode]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); self.paint(root); }; });
    $$('[data-mcat]', root).forEach(function (b) { b.onclick = function () { self.cat = b.getAttribute('data-mcat'); $$('[data-mcat]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); self.paint(root); }; });
    W.bindSize(root, 'mpSize', 'motionSize', 'mpGrid', 128);
    $('#mpQ', root).addEventListener('input', debounce(function () { self.q = this.value.trim(); self.paint(root); }, 140));
    $('#mpFit', root).onclick = function () { var v = S.v.motionFit === false; S.set({ motionFit: v }); this.classList.toggle('on', v); };
    $('#mpApply', root).onclick = function () { if (self.sel) self.apply(root, self.sel); };
    $('#mpAdd', root).onclick = function () {
      pickPath({ folder: true, title: t('lib.addFolder') }).then(function (p) {
        if (!p) return;
        var l = (S.v.motionFolders || []).slice(); if (l.indexOf(p) < 0) l.push(p);
        S.set({ motionFolders: l }); self.load(true); self.render(root);
      });
    };
    $$('[data-mrm]', root).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var l = (S.v.motionFolders || []).slice(); l.splice(Number(b.getAttribute('data-mrm')), 1); S.set({ motionFolders: l }); self.load(true); self.render(root); }; });
    $('#mpRescan', root).onclick = function () { self.load(true); self.render(root); toast('ok', t('mp.scanned', { n: self.list.length })); };
    $('#mpUnlock', root).onclick = function () { Host.call('presetRun', { mode: 'unlock' }).then(function (r) { toast(r.ok ? 'ok' : 'warn', r.msg || ''); }).catch(showError); };
    this.paint(root);
  },

  /* preview do card: o .gif do modo escolhido (Saída mostra o _OUT) */
  previewOf: function (f, kind) {
    var k = kind || (this.mode() === 'out' ? 'out' : 'in');
    var v = f[k] || f.in || f.out;
    return v && v.preview;
  },

  paint: function (root) {
    var self = this, grid = $('#mpGrid', root);
    if (!grid) return;
    if (this.obs) { this.obs.disconnect(); this.obs = null; }
    var rows = this.rows();
    if (this.sel && !this.list.some(function (f) { return f.id === self.sel.id; })) this.sel = null;
    if (!this.list.length) grid.innerHTML = W.empty(t('mp.empty'), t('mp.emptySub'));
    else if (!rows.length) grid.innerHTML = W.empty(this.q ? t('pfx.noResults', { q: this.q }) : t('ta.noFav'), '');
    else grid.innerHTML = rows.map(function (f, i) {
      var pv = self.previewOf(f);
      return '<div class="ta-tile mp-tile' + (self.sel && self.sel.id === f.id ? ' sel' : '') + '" data-i="' + i + '" tabindex="0" title="' + esc(f.name + ' — ' + f.category) + '">' +
        '<div class="ta-th mp-th"' + (pv ? ' data-pv="' + esc(pv) + '"' : '') + '>' +
          (pv ? '' : '<span class="pfx-ico">' + icon('motion') + '</span>') +
          '<span class="mp-badges">' + (f.in ? '<b data-k="in">IN</b>' : '') + (f.out ? '<b data-k="out">OUT</b>' : '') + '</span>' +
          starBtn('motionp', f.id, 'pfx-star') +
        '</div><div class="pfx-name">' + esc(f.name) + '</div></div>';
    }).join('');
    // gifs só quando o card aparece (são centenas)
    var wrap = $('#main') || null;
    this.obs = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (!e.isIntersecting) return; var th = e.target; th.style.backgroundImage = 'url("' + fileUrl(th.getAttribute('data-pv')) + '")'; self.obs.unobserve(th); });
    }, { root: wrap, rootMargin: '200px' });
    $$('.mp-th[data-pv]', grid).forEach(function (th) { self.obs.observe(th); });
    $$('.mp-tile', grid).forEach(function (tile) {
      var f = rows[Number(tile.getAttribute('data-i'))], th = $('.mp-th', tile);
      // passar no selo IN/OUT mostra aquela variante
      $$('.mp-badges b', tile).forEach(function (b) {
        b.addEventListener('mouseenter', function () { var p = self.previewOf(f, b.getAttribute('data-k')); if (p) th.style.backgroundImage = 'url("' + fileUrl(p) + '")'; });
        b.addEventListener('mouseleave', function () { var p = self.previewOf(f); if (p) th.style.backgroundImage = 'url("' + fileUrl(p) + '")'; });
      });
      tile.addEventListener('click', function (e) { if (e.target.closest('.star')) return; self.select(root, f); });
      tile.addEventListener('dblclick', function (e) { if (e.target.closest('.star')) return; self.select(root, f); self.apply(root, f); });
      tile.addEventListener('keydown', function (e) { if (e.key === 'Enter') { self.select(root, f); self.apply(root, f); } });
    });
    this.updateBar(root);
  },

  select: function (root, f) {
    this.sel = f;
    var rows = this.rows(), i = rows.indexOf(f);
    $$('.mp-tile', root).forEach(function (x) { x.classList.toggle('sel', Number(x.getAttribute('data-i')) === i); });
    this.updateBar(root);
  },

  updateBar: function (root) {
    var n = $('#mpSelName', root);
    if (n) n.textContent = this.sel ? this.sel.name : t('mp.pick');
    var a = $('#mpApply', root); if (a) a.disabled = !this.sel;
  },

  /* aplica nos clipes selecionados: Entrada, Saída ou os dois */
  apply: function (root, f) {
    var self = this, mode = this.mode();
    var kinds = (mode === 'both' ? ['in', 'out'] : [mode]).filter(function (k) { return !!f[k]; });
    if (!kinds.length) { toast('warn', t(mode === 'out' ? 'mp.noOut' : 'mp.noIn', { name: f.name })); return; }
    return task(root, 'mpP', function (ctl) {
      return Undo.wrap('motion', function () { return Host.call('selectedRanges').then(function (ranges) {
        if (!ranges || !ranges.length) { var e = new Error('NO_CLIP_SELECTED'); e.code = 'NO_CLIP_SELECTED'; throw e; }
        var okN = 0, last = null, i = 0;
        var jobs = [];
        ranges.forEach(function (r) { kinds.forEach(function (k) { jobs.push({ r: r, k: k }); }); });
        var next = function () {
          if (i >= jobs.length) return null;
          var j = jobs[i++], file = f[j.k].file, label = f.name + ' ' + j.k.toUpperCase();
          ctl.msg(t('mp.applying', { name: label, i: i, n: jobs.length }));
          ctl.pct((i - 1) / jobs.length);
          var payload = Engine.motionPayload(file, 'copy', label, { start: j.r.start, end: j.r.end, out: j.k === 'out' }, { fit: S.v.motionFit !== false });
          // playhead já no ponto (é o que vale se cair no modo camada de ajuste)
          return Host.call('setCTI', { time: j.k === 'out' ? Math.max(j.r.start, j.r.end - 1) : j.r.start }).catch(function () {})
            .then(function () { return Views.presets.copyPaste({ label: label, kind: 'fx' }, payload, ctl, function (r) { last = r; if (r && r.ok) okN++; return r; }); })
            .then(next);
        };
        return next().then(function () {
          ctl.pct(1);
          if (okN) toast('ok', t('mp.applied', { name: f.name, n: okN }), last && last.ok ? Views.presets.detail(last.msg) : '');
          else if (last && last.needAdjustmentLayer) toast('warn', t('pfx.needLayer'), t('pfx.needLayerSub'), 9000);
          else toast('err', t('pfx.failed'), last && last.msg ? last.msg : '');
        });
      }); }, { label: f.name });
    });
  }
};
