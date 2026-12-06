/*
 * ANIMAÇÃO DE TEXTO — MOGRTs com o efeito no texto.
 * Os packs ficam em <plugin>/packs/textanim/ (ou qualquer pasta "TEXT ANIMATION" em packs/)
 * e são lidos sozinhos. O vídeo de preview só mostra a animação; o que entra é o .mogrt.
 * Aplicar (duplo clique ou botão): troca o(s) texto(s) selecionado(s) na timeline pela
 * animação, no mesmo lugar e duração, levando texto, fonte, tamanho e cor.
 */
var Views = window.Views = window.Views || {};
Views.textanim = {
  cat: 'all', q: '', sel: null, list: null, scanning: false, scannedOnce: false,
  playMax: 48, playing: null, vidObs: null,

  load: function () { this.list = Engine && Engine.textAnimList ? Engine.textAnimList() : []; },

  scan: function (el, quiet) {
    var self = this;
    if (!Engine || this.scanning) return;
    this.scanning = true;
    if (!quiet) this.paint(el);
    Engine.scanTextAnim().then(function (r) {
      self.scanning = false; self.scannedOnce = true; self.load();
      if (!quiet || r.added || r.removed) toast('ok', t('ta.scanned', { n: r.total }));
      if (App.view === 'textanim') self.render(el);
    }).catch(function (e) { self.scanning = false; showError(e); });
  },

  counts: function () {
    var c = { all: this.list.length, fav: 0 }, order = [];
    this.list.forEach(function (f) { if (!c[f.category]) { c[f.category] = 0; order.push(f.category); } c[f.category]++; if (Fav.has('textanim', f.path)) c.fav++; });
    return { c: c, cats: order };
  },

  rows: function () {
    var cat = this.cat, q = this.q.toLowerCase();
    return this.list.filter(function (f) {
      if (cat === 'fav' && !Fav.has('textanim', f.path)) return false;
      if (cat !== 'all' && cat !== 'fav' && f.category !== cat) return false;
      if (q && (f.name + ' ' + f.category + ' ' + (f.title || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  },

  render: function (root) {
    var self = this, s = S.v;
    if (!this.list) this.load();
    if (!this.scannedOnce && Engine && !this.scanning) this.scan(root, Engine.textAnimScanned());
    var cc = this.counts();
    if (this.cat !== 'all' && this.cat !== 'fav' && !cc.c[this.cat]) this.cat = 'all';
    var roots = Engine ? Engine.textAnimRoots() : [];
    root.innerHTML =
      '<p class="lead">' + esc(t('ta.lead')) + '</p>' +
      '<div class="chips" id="taCats" style="margin-bottom:8px">' +
        ['all', 'fav'].concat(cc.cats).map(function (k) {
          return '<button class="chip' + (self.cat === k ? ' on' : '') + '" data-tcat="' + esc(k) + '">' + (k === 'fav' ? icon('star') : '') + esc(k === 'all' ? t('lib.all') : k === 'fav' ? t('nav.favorites') : k) + '<span class="c">' + (cc.c[k] || 0) + '</span></button>';
        }).join('') + '</div>' +
      '<div class="search-row"><label class="search">' + icon('search') + '<input id="taQ" type="search" placeholder="' + esc(t('ta.searchPh')) + '" value="' + esc(this.q) + '"></label>' + W.sizeCtl('taSize') + '</div>' +
      '<div class="ta-grid" id="taGrid"></div>' +
      '<div class="bar ta-bar">' +
        '<div class="ta-opts">' +
          '<button class="chip' + (s.textAnimPlayAll ? ' on' : '') + '" id="taPlayAll" data-tip-key="pfx.playAll.tip">' + icon('play') + esc(t('pfx.playAll')) + '</button>' +
          '<button class="chip' + (s.textAnimKeepStyle !== false ? ' on' : '') + '" id="taKeep" data-tip-key="ta.keep.tip">' + icon('captions') + esc(t('ta.keep')) + '</button>' +
          '<button class="chip' + (s.textAnimReplace !== false ? ' on' : '') + '" id="taReplace" data-tip-key="ta.replace.tip">' + icon('reset') + esc(t('ta.replace')) + '</button>' +
        '</div>' +
        '<span class="grow ta-selname" id="taSelName"></span>' +
        '<button class="btn ghost" id="taPlayhead" data-tip-key="ta.playhead.tip">' + icon('plus') + esc(t('ta.playhead')) + '</button>' +
        '<button class="btn primary" id="taApply">' + icon('title') + esc(t('ta.apply')) + '</button>' +
      '</div>' +
      '<details class="pfx-folders"' + (this.list.length ? '' : ' open') + '><summary>' + icon('folder') + esc(t('ta.folders')) + '</summary>' +
        '<div class="chips" style="margin:8px 0">' + (roots.length ? roots.map(function (r) { var extra = (s.textAnimFolders || []).indexOf(r); return '<span class="chip' + (extra < 0 ? ' on' : '') + '" data-tip="' + esc(r) + '">' + icon('folder') + esc(r.split(/[\\/]/).filter(Boolean).pop()) + (extra >= 0 ? '<button class="x" data-trm="' + extra + '" style="border:0;background:none;color:inherit;cursor:pointer;padding:0">×</button>' : '') + '</span>'; }).join('') : '<span class="hint">' + esc(t('ta.noFolder')) + '</span>') + '</div>' +
        '<p class="hint" style="margin-top:0">' + esc(t('ta.foldersHint')) + '</p>' +
        '<div class="btns"><button class="btn" id="taAdd">' + icon('plus') + esc(t('lib.addFolder')) + '</button><button class="btn" id="taRescan">' + icon('refresh') + esc(t('lib.rescan')) + '</button></div>' +
      '</details>';

    $$('[data-tcat]', root).forEach(function (b) { b.onclick = function () { self.cat = b.getAttribute('data-tcat'); $$('[data-tcat]', root).forEach(function (x) { x.classList.toggle('on', x === b); }); self.paint(root); }; });
    W.bindSize(root, 'taSize', 'textAnimSize', 'taGrid', 128);
    $('#taQ', root).addEventListener('input', debounce(function () { self.q = this.value.trim(); self.paint(root); }, 140));
    $('#taPlayAll', root).onclick = function () { var v = !S.v.textAnimPlayAll; S.set({ textAnimPlayAll: v }); this.classList.toggle('on', v); self.paint(root); };
    $('#taKeep', root).onclick = function () { var v = S.v.textAnimKeepStyle === false; S.set({ textAnimKeepStyle: v }); this.classList.toggle('on', v); };
    $('#taReplace', root).onclick = function () { var v = S.v.textAnimReplace === false; S.set({ textAnimReplace: v }); this.classList.toggle('on', v); };
    $('#taApply', root).onclick = function () { if (self.sel) self.apply(self.sel, false); };
    $('#taPlayhead', root).onclick = function () { if (self.sel) self.apply(self.sel, true); };
    $('#taAdd', root).onclick = function () {
      pickPath({ folder: true, title: t('lib.addFolder') }).then(function (p) {
        if (!p) return;
        var l = (S.v.textAnimFolders || []).slice(); if (l.indexOf(p) < 0) l.push(p);
        S.set({ textAnimFolders: l }); self.scan(root);
      });
    };
    $$('[data-trm]', root).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var l = (S.v.textAnimFolders || []).slice(); l.splice(Number(b.getAttribute('data-trm')), 1); S.set({ textAnimFolders: l }); self.scan(root); }; });
    $('#taRescan', root).onclick = function () { self.scan(root); };
    this.paint(root);
  },

  paint: function (root) {
    var self = this, grid = $('#taGrid', root);
    if (!grid) return;
    this.stopVideos();
    var rows = this.rows();
    if (this.sel && !this.list.some(function (f) { return f.path === self.sel.path; })) this.sel = null;
    if (this.scanning && !this.list.length) grid.innerHTML = W.empty(t('lib.scanning'), '');
    else if (!this.list.length) grid.innerHTML = W.empty(t('ta.empty'), t('ta.emptySub'));
    else if (!rows.length) grid.innerHTML = W.empty(this.q ? t('pfx.noResults', { q: this.q }) : t('ta.noFav'), '');
    else grid.innerHTML = rows.map(function (f, i) {
      return '<div class="ta-tile' + (self.sel && self.sel.path === f.path ? ' sel' : '') + '" data-i="' + i + '" tabindex="0" title="' + esc(f.name + ' — ' + f.category) + '">' +
        '<div class="ta-th"' + (f.preview ? ' data-preview="' + esc(f.preview) + '"' : '') + ' style="' + (f.thumb ? 'background-image:url(\'' + fileUrl(f.thumb).replace(/'/g, '%27') + '\')' : '') + '">' +
          (f.preview ? '<span class="ta-play">' + icon('play') + '</span>' : '') + starBtn('textanim', f.path, 'pfx-star') +
        '</div><div class="pfx-name">' + esc(f.name) + '</div></div>';
    }).join('');
    var playAll = !!S.v.textAnimPlayAll;
    $$('.ta-tile', grid).forEach(function (tile) {
      var f = rows[Number(tile.getAttribute('data-i'))], th = $('.ta-th', tile);
      // no modo "tocar todos" a prévia já roda sozinha; o hover só é prévia quando está desligado
      if (!playAll) {
        tile.addEventListener('mouseenter', function () { self.preview(th, f, true); });
        tile.addEventListener('mouseleave', function () { self.preview(th, f, false); });
      }
      tile.addEventListener('click', function (e) { if (e.target.closest('.star')) return; self.select(root, f); });
      tile.addEventListener('dblclick', function (e) { if (e.target.closest('.star')) return; self.select(root, f); self.apply(f, false); });
      tile.addEventListener('keydown', function (e) { if (e.key === 'Enter') { self.select(root, f); self.apply(f, false); } });
    });

    // "tocar todos": autoplay de cada prévia visível (e logo abaixo da dobra)
    if (playAll) {
      this.playing = [];
      var wrap = $('#main') || null;
      this.vidObs = new IntersectionObserver(function (en) {
        en.forEach(function (e) { e.target.setAttribute('data-vis', e.isIntersecting ? '1' : '0'); if (!e.isIntersecting) self.tileVideo(e.target, false); });
        $$('.ta-th[data-preview][data-vis="1"]', grid).forEach(function (th) { self.tileVideo(th, true); });
      }, { root: wrap, rootMargin: '150px' });
      $$('.ta-th[data-preview]', grid).forEach(function (th) { self.vidObs.observe(th); });
    }

    this.updateBar(root);
  },

  tileVideo: function (th, play) {
    var v = th.querySelector('video');
    if (!play) {
      if (!v) return;
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
      v.remove();
      var i = this.playing ? this.playing.indexOf(th) : -1; if (i >= 0) this.playing.splice(i, 1);
      return;
    }
    if (v || !this.playing || this.playing.length >= this.playMax) return;
    var src = th.getAttribute('data-preview'); if (!src) return;
    var self = this;
    v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.src = fileUrl(src);
    v.addEventListener('error', function () { self.tileVideo(th, false); });
    th.insertBefore(v, th.firstChild);
    this.playing.push(th);
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  },

  stopVideos: function () {
    if (this.vidObs) { this.vidObs.disconnect(); this.vidObs = null; }
    var self = this;
    (this.playing || []).slice().forEach(function (th) { self.tileVideo(th, false); });
    this.playing = [];
  },

  select: function (root, f) {
    this.sel = f;
    $$('.ta-tile', root).forEach(function (x) { x.classList.remove('sel'); });
    var rows = this.rows(), i = rows.indexOf(f);
    var tile = $('.ta-tile[data-i="' + i + '"]', root); if (tile) tile.classList.add('sel');
    this.updateBar(root);
  },

  updateBar: function (root) {
    var n = $('#taSelName', root);
    if (n) n.textContent = this.sel ? this.sel.name : t('ta.pick');
    var a = $('#taApply', root), p = $('#taPlayhead', root);
    if (a) a.disabled = !this.sel; if (p) p.disabled = !this.sel;
  },

  /* preview: o vídeo toca dentro do próprio card enquanto o mouse está em cima */
  preview: function (th, f, on) {
    var v = th.querySelector('video');
    if (!on) { if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} v.remove(); } return; }
    if (!f.preview || v) return;
    v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
    v.src = fileUrl(f.preview);
    v.addEventListener('error', function () { v.remove(); });
    th.insertBefore(v, th.firstChild);
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  },

  apply: function (f, atPlayhead) {
    var s = S.v;
    var args = { mogrt: f.path, keepStyle: s.textAnimKeepStyle !== false, replace: s.textAnimReplace !== false, atPlayhead: !!atPlayhead, text: t('ta.defaultText') };
    if (atPlayhead) args.forcePlayhead = true;
    var go = function () {
      return Undo.wrap('textanim', function () { return Host.call('textAnimApply', args); }, { label: f.name }).then(function (r) {
        toast('ok', t('ta.applied', { name: f.name, n: r.applied }), r.texts && r.texts.length ? r.texts.slice(0, 3).join(' · ').replace(/\r/g, ' ') : '');
        if (window.App) App.refreshSeq();
      }).catch(showError);
    };
    if (atPlayhead) return go();
    return confirmModify().then(function (ok) { if (ok) return go(); });
  }
};
