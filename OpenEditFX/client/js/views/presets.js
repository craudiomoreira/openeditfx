/*
 * PRESETS — biblioteca de efeitos em packs (.prproj + .jpg + .mp4 + .wav)
 * + movimentos rápidos + clonar estilo.
 *
 * Os packs são reconhecidos sozinhos dentro de <plugin>/packs/presets/
 * (ou soltos em <plugin>/packs/). Duplo clique aplica no playhead:
 *   host 'copy'   -> importa o efeito, abre a sequência dele e seleciona os clipes
 *   painel        -> Ctrl/Cmd+C
 *   host 'paste'  -> volta para a sua sequência, reserva trilhas livres e trava as outras
 *   painel        -> Ctrl/Cmd+V
 *   host 'finish' -> confere o que entrou, ajusta escala, destrava, desfaz se algo foi parar no lugar errado
 * Se a cópia não chegar à timeline, cai sozinho para o modo camada de ajuste.
 */
var Views = window.Views = window.Views || {};
Views.presets = {
  PRESETS: [['smooth_zoom', 'zoomIn'], ['punch_in', 'punch'], ['punch_out', 'zoomOut'], ['shake', 'shake'], ['pan', 'pan'], ['rotation', 'rotate'], ['speed_ramp', 'speed'], ['motion_blur', 'blur'], ['scale', 'scale'], ['position', 'target'], ['reset', 'reset']],
  playMax: 48,
  style: null,
  packs: null, pack: 0, cat: 0, q: '', favOnly: false, items: [],

  /* atalhos vindos da busca global / favoritos */
  open: function (q, favOnly) { this.q = q || ''; this.favOnly = !!favOnly; App.go('presets', 'library'); },
  searchCount: function (q) { try { if (!Engine || !Engine.presetSearch) return 0; if (!this.packs) this.loadPacks(); return Engine.presetSearch(q, 400).length; } catch (e) { return 0; } },
  favCount: function () { return Object.keys(Fav.set).filter(function (k) { return k.indexOf('preset:') === 0; }).length; },
  linkCard: function (label) { return '<button class="btn outline" data-pfx-open>' + icon('transition') + esc(label) + '</button>'; },

  /* ---------- movimentos rápidos (usados também nos favoritos da Home) ---------- */
  presetBtn: function (p) {
    return '<div class="preset" role="button" tabindex="0" data-preset="' + p[0] + '" data-tip-key="dyn.' + p[0] + '.tip">' + starBtn('motion', p[0]) + icon(p[1]) + '<span>' + esc(t('dyn.' + p[0])) + '</span></div>';
  },
  bindPresets: function (root) {
    $$('[data-preset]', root).forEach(function (b) {
      var go = function (e) {
        if (e.target.closest('.star')) return;
        var id = b.getAttribute('data-preset');
        Undo.wrap('presets', function () { return Host.call('applyMotion', { preset: id, intensity: S.v.dynamicIntensity }); }, { props: true, label: t('dyn.' + id) }).then(function (r) { toast('ok', t('dyn.applied', { name: t('dyn.' + id), n: r.clips })); }).catch(showError);
      };
      b.addEventListener('click', go);
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(e); });
    });
  },

  render: function (root, sub) {
    var self = this;
    if (sub === 'clone' || sub === 'motion' || sub === 'library') S.set({ presetTab: sub });
    var tab = S.v.presetTab || 'library';
    this.stopPreview();
    $$('.ctx').forEach(function (m) { m.remove(); });
    root.innerHTML = '<div class="row" style="margin-bottom:10px"><div class="seg">' +
      [['library', 'pfx.library'], ['motion', 'pfx.motion'], ['clone', 'clone.title']].map(function (x) {
        return '<button data-ptab="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + esc(t(x[1])) + '</button>';
      }).join('') + '</div></div><div id="pfxBody"></div>';
    $$('[data-ptab]', root).forEach(function (b) { b.onclick = function () { S.set({ presetTab: b.getAttribute('data-ptab') }); self.render(root); }; });
    var body = $('#pfxBody', root);
    if (tab === 'motion') this.renderMotion(body);
    else if (tab === 'clone') this.renderClone(body);
    else this.renderLibrary(body);
  },

  renderMotion: function (el) {
    el.innerHTML = '<p class="lead">' + esc(t('dyn.lead')) + '</p>' +
      W.card('motion', t('pfx.motion'),
        W.slider('dynInt', t('dyn.intensity'), 1, 10, 1, S.v.dynamicIntensity) +
        '<div class="presets">' + this.PRESETS.map(this.presetBtn).join('') + '</div><div class="hint">' + esc(t('dyn.hint')) + '</div>');
    W.bindSlider(el, 'dynInt', null, function (v) { S.set({ dynamicIntensity: v }); });
    this.bindPresets(el);
  },

  renderClone: function (el) {
    var self = this;
    var parts = ['motion', 'scale', 'position', 'effects', 'opacity', 'color', 'transform'];
    var pv = S.v.clonePartsV || { motion: true, scale: true, position: true, effects: true, opacity: true, color: true, transform: true };
    el.innerHTML = '<div id="cloneCard">' + W.card('clone', t('clone.title'),
      '<p class="hint" style="margin-top:0">' + esc(t('clone.lead')) + '</p>' +
      '<div class="chips" style="margin-bottom:10px">' + parts.map(function (p) { return '<button class="chip' + (pv[p] ? ' on' : '') + '" data-part="' + p + '">' + esc(t('clone.' + p)) + '</button>'; }).join('') + '</div>' +
      '<div class="note" id="cloneInfo">' + icon('info') + '<span>' + esc(this.style ? t('clone.copied', { name: this.style.from, n: this.style.components.length }) : t('clone.none')) + '</span></div>' +
      '<div class="btns"><button class="btn" id="cloneCopy">' + icon('copy') + esc(t('clone.copy')) + '</button><button class="btn primary" id="clonePaste"' + (this.style ? '' : ' disabled') + '>' + icon('paste') + esc(t('clone.paste')) + '</button></div>') + '</div>';
    $$('[data-part]', el).forEach(function (b) {
      b.onclick = function () { var o = Object.assign({}, pv); o[b.getAttribute('data-part')] = !o[b.getAttribute('data-part')]; pv = o; S.set({ clonePartsV: o }); b.classList.toggle('on'); };
    });
    $('#cloneCopy', el).onclick = function () {
      Host.call('copyStyle').then(function (st) { self.style = st; toast('ok', t('clone.copied', { name: st.from, n: st.components.length })); self.renderClone(el); }).catch(showError);
    };
    $('#clonePaste', el).onclick = function () {
      confirmModify().then(function (go) {
        if (!go) return;
        Undo.wrap('presets', function () { return Host.call('pasteStyle', { style: self.style, parts: pv }); }, { props: true, label: t('clone.title') }).then(function (r) { toast('ok', t('clone.pasted', { n: r.clips })); }).catch(showError);
      });
    };
  },

  /* ================= biblioteca — estilo Premiere FX 5.2 =================
   * Packs em sanfona (capa + categorias com contador) · destaque com a prévia,
   * o caminho, as etiquetas e o botão "Aplicar no playhead" (aplica o card
   * SELECIONADO por clique) · grade · barra de status.
   * O som da prévia NÃO depende do vídeo: itens só de áudio tocam o próprio arquivo.
   */
  SIZES: [100, 120, 150, 190, 240, 300, 380],
  SIZE_NAMES: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
  SIZE_DEFAULT: 2,
  sel: null, pv: null, el: null,

  loadPacks: function (force) {
    if (!Engine || !Engine.presetPacks) { this.packs = []; return; }
    try { this.packs = force ? Engine.scanPresets() : Engine.presetPacks(); }
    catch (e) { console.error('[OpenEditFX] presets', e); this.packs = []; }
    if (this.pack >= this.packs.length) { this.pack = 0; this.cat = 0; }
  },

  renderLibrary: function (el) {
    var self = this, s = S.v;
    this.stopPreview();
    if (!this.packs) this.loadPacks();
    var packs = this.packs;
    this.el = el; this.pv = null;
    var folderChips = '<span class="chip on" data-tip="' + esc(Engine ? Engine.packsRoot + (Engine.packsRoot.indexOf('\\') >= 0 ? '\\' : '/') + 'presets' : 'packs/presets') + '">' + icon('folder') + esc(t('pfx.packsFolder')) + '</span>' +
      (s.presetFolders || []).map(function (f, i) { return '<span class="chip" data-tip="' + esc(f) + '">' + icon('folder') + esc(f.split(/[\\/]/).filter(Boolean).pop()) + '<button class="x" data-prm="' + i + '" style="border:0;background:none;color:inherit;cursor:pointer;padding:0">×</button></span>'; }).join('');
    var playSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';

    el.innerHTML =
      '<div class="pfx-lib" id="pfxLib">' +
        '<nav class="pfx-packs" id="pfxPacks">' +
          '<div class="pfx-colhead">' + esc(t('pfx.packsHead')) + (packs.length ? ' · ' + packs.length : '') + '</div>' +
          '<div class="pfx-packlist" id="pfxPackList"></div>' +
        '</nav>' +
        '<section class="pfx-main">' +
          '<div class="pfx-bar">' +
            '<div class="pfx-mnav"><select class="select" id="pfxPackSel" aria-label="' + esc(t('pfx.pack')) + '"></select><select class="select" id="pfxCatSel" aria-label="' + esc(t('pfx.category')) + '"></select></div>' +
            '<div class="pfx-barrow">' +
              '<label class="search">' + icon('search') + '<input id="pfxQ" type="search" placeholder="' + esc(t('pfx.searchPh')) + '" value="' + esc(this.q) + '"></label>' +
              '<button class="pfx-ib pfx-favtg' + (this.favOnly ? ' on' : '') + '" id="pfxFav" data-tip-key="pfx.favOnly">' + icon('star') + '</button>' +
              '<button class="pfx-ib' + (s.presetPlayAll ? ' on' : '') + '" id="pfxPlayAll" data-tip-key="pfx.playAll.tip">' + icon('play') + '</button>' +
              '<span class="pfx-size"><button class="pfx-ib" id="pfxSmaller">−</button><b id="pfxSizeL">M</b><button class="pfx-ib" id="pfxBigger">+</button></span>' +
              '<button class="pfx-ib wide' + (s.presetSound !== false ? ' on' : '') + '" id="pfxSound" data-tip-key="pfx.sound.tip">' + icon('music') + '<span id="pfxSoundL"></span></button>' +
              '<button class="pfx-ib' + (s.presetFit !== false ? ' on' : '') + '" id="pfxFit" data-tip-key="pfx.fit.tip">' + icon('scale') + '</button>' +
            '</div>' +
          '</div>' +
          W.progress('pfxP') +
          '<section class="pfx-hero" id="pfxHero">' +
            '<div class="pfx-pv" id="pfxPv"><video id="pfxVid" muted playsinline loop preload="auto"></video><div class="pfx-pv-empty" id="pfxPvE">' + esc(t('pfx.hover')) + '</div><span class="pfx-snd hide" id="pfxSnd"></span></div>' +
            '<div class="pfx-info">' +
              '<div class="pfx-crumbs" id="pfxCrumbs"></div>' +
              '<div class="pfx-pvname" id="pfxPvN"></div>' +
              '<div class="pfx-tags" id="pfxTags"></div>' +
              '<div class="pfx-actions"><button class="pfx-apply" id="pfxApply" disabled>' + playSvg + '<span>' + esc(t('pfx.applyPlayhead')) + '</span></button>' +
                '<button class="pfx-hfav" id="pfxHFav" disabled data-tip-key="tip.favorite">' + icon('star') + '</button></div>' +
              '<div class="pfx-hint" id="pfxHint"></div>' +
            '</div>' +
          '</section>' +
          '<div class="pfx-gridwrap" id="pfxScroll">' +
            '<div class="pfx-grid" id="pfxGrid"></div>' +
            '<details class="pfx-folders"' + (packs.length ? '' : ' open') + '><summary>' + icon('folder') + esc(t('pfx.folders')) + '</summary>' +
              '<div class="chips" style="margin:8px 0">' + folderChips + '</div>' +
              '<p class="hint" style="margin-top:0">' + esc(t('pfx.foldersHint')) + '</p>' +
              '<div class="btns"><button class="btn" id="pfxAdd">' + icon('plus') + esc(t('lib.addFolder')) + '</button><button class="btn" id="pfxRescan">' + icon('refresh') + esc(t('lib.rescan')) + '</button><button class="btn ghost" id="pfxUnlock" data-tip-key="pfx.unlock.tip">' + esc(t('pfx.unlock')) + '</button></div>' +
            '</details>' +
          '</div>' +
          '<footer class="pfx-status"><span id="pfxStat"></span><span class="pfx-status-hint">' + esc(t('pfx.dblclick')) + '</span></footer>' +
        '</section>' +
      '</div>';

    var on = function (id, ev, fn) { var x = $('#' + id, el); if (x) x.addEventListener(ev, fn); };
    $('#pfxPackList', el).addEventListener('click', function (e) {
      var c = e.target.closest('[data-cat]'), h = e.target.closest('[data-pack]');
      if (c) { var pc = c.getAttribute('data-cat').split(':'); self.selectCat(Number(pc[0]), Number(pc[1])); }
      else if (h) self.toggleOpen(Number(h.getAttribute('data-pack')));
    });
    on('pfxPackSel', 'change', function () { self.selectCat(Number(this.value), 0); });
    on('pfxCatSel', 'change', function () { self.selectCat(self.pack, Number(this.value)); });
    on('pfxQ', 'input', debounce(function () { self.q = this.value.trim(); self.renderPacks(); self.paint(el); }, 160));
    on('pfxFav', 'click', function () { self.favOnly = !self.favOnly; this.classList.toggle('on', self.favOnly); self.renderPacks(); self.paint(el); });
    on('pfxSound', 'click', function () { var v = S.v.presetSound === false; S.set({ presetSound: v }); this.classList.toggle('on', v); self.silence(); self.soundLabel(); self.hero(); });
    on('pfxPlayAll', 'click', function () { var v = !S.v.presetPlayAll; S.set({ presetPlayAll: v }); this.classList.toggle('on', v); self.paint(el); });
    on('pfxFit', 'click', function () { var v = S.v.presetFit === false; S.set({ presetFit: v }); this.classList.toggle('on', v); toast('ok', t(v ? 'pfx.fitOn' : 'pfx.fitOff')); self.hero(); });
    on('pfxSmaller', 'click', function () { self.changeSize(-1); });
    on('pfxBigger', 'click', function () { self.changeSize(1); });
    on('pfxApply', 'click', function () { if (self.sel) self.apply(el, self.sel, 'apply'); });
    on('pfxHFav', 'click', function () {
      if (!self.sel) return;
      var onNow = Fav.toggle('preset', self.sel.id);
      var st = $('.pfx-tile.sel .star', el);
      if (st) { st.classList.toggle('on', onNow); st.innerHTML = icon(onNow ? 'starFill' : 'star'); }
      self.hero();
      if (self.favOnly) self.paint(el);
    });
    on('pfxAdd', 'click', function () {
      pickPath({ folder: true, title: t('lib.addFolder') }).then(function (f) {
        if (!f) return;
        var l = (S.v.presetFolders || []).slice(); if (l.indexOf(f) < 0) l.push(f);
        S.set({ presetFolders: l }); self.loadPacks(true); self.renderLibrary(el);
      });
    });
    $$('[data-prm]', el).forEach(function (b) { b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var l = (S.v.presetFolders || []).slice(); l.splice(Number(b.getAttribute('data-prm')), 1); S.set({ presetFolders: l }); self.loadPacks(true); self.renderLibrary(el); }; });
    on('pfxRescan', 'click', function () { self.loadPacks(true); self.renderLibrary(el); toast('ok', t('pfx.scanned', { n: self.packs.length })); });
    on('pfxUnlock', 'click', function () { Host.call('presetRun', { mode: 'unlock' }).then(function (r) { toast(r.ok ? 'ok' : 'warn', r.msg || ''); }).catch(showError); });

    var vid = $('#pfxVid', el);
    var lastT = 0;
    vid.addEventListener('timeupdate', function () { if (this.currentTime < lastT - 0.05) self.restartSounds(); lastT = this.currentTime; });
    vid.addEventListener('error', function () { this.classList.remove('show'); });
    // som só com o mouse em cima de um efeito; ao sair da grade o destaque volta para o selecionado, mudo
    $('#pfxScroll', el).addEventListener('mouseleave', function () {
      clearTimeout(self.hoverTm); self.silence();
      if (self.sel && self.pv !== self.sel) self.preview(self.sel, true);
    });
    // Ctrl + roda do mouse sobre a grade muda o tamanho (igual ao Premiere FX)
    $('#pfxScroll', el).addEventListener('wheel', function (ev) {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault(); self.changeSize(ev.deltaY < 0 ? 1 : -1);
    }, { passive: false });
    this.bindGlobal();

    this.soundLabel();
    this.renderPacks();
    this.fitHeight();
    this.applySize();
    this.paint(el);
    this.hero();
  },

  /* ---------- sanfona de packs ---------- */
  isSingle: function (p) { return p.cats.length === 1 && p.cats[0].name === p.name; },
  packColor: function (name) {
    var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    h = h % 360;
    return 'linear-gradient(135deg, hsl(' + h + ',80%,60%), hsl(' + ((h + 40) % 360) + ',70%,28%))';
  },
  catCount: function (pi, ci) { try { return Engine.presetCategory(pi, ci).length; } catch (e) { return 0; } },
  renderPacks: function () {
    var el = this.el, box = el && $('#pfxPackList', el);
    if (!box) return;
    var self = this, open = S.v.presetOpen || {}, browsing = !this.q && !this.favOnly;
    box.innerHTML = this.packs.map(function (p, pi) {
      var single = self.isSingle(p);
      var isOpen = !single && (open[p.name] !== undefined ? !!open[p.name] : pi === self.pack);
      var meta = single ? t('pfx.count', { n: self.catCount(pi, 0) }) : t(p.cats.length === 1 ? 'pfx.cat1' : 'pfx.cats', { n: p.cats.length });
      return '<div class="pfx-pack' + (isOpen ? ' open' : '') + '">' +
        '<button class="pfx-packhead' + (browsing && pi === self.pack ? ' sel' : '') + '" data-pack="' + pi + '" aria-expanded="' + isOpen + '" title="' + esc(p.name) + '">' +
          '<span class="pfx-cover" data-cover="' + pi + '"></span>' +
          '<span class="pfx-packtext"><span class="pfx-packname">' + esc(p.label) + '</span><span class="pfx-packmeta">' + esc(meta) + '</span></span>' +
          (single ? '' : '<svg class="pfx-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>') +
        '</button>' +
        (single ? '' : '<div class="pfx-packcats">' + p.cats.map(function (c, ci) {
          var on = browsing && pi === self.pack && ci === self.cat;
          return '<button class="pfx-catitem' + (on ? ' sel' : '') + '" data-cat="' + pi + ':' + ci + '" title="' + esc(c.name) + '"><span>' + esc(c.label) + '</span><em>' + self.catCount(pi, ci) + '</em></button>';
        }).join('') + '</div>') +
      '</div>';
    }).join('') || '<div class="hint" style="padding:6px 8px">' + esc(t('pfx.empty')) + '</div>';
    $$('[data-cover]', box).forEach(function (c) {
      var pi = Number(c.getAttribute('data-cover')), img = '';
      try { img = Engine.presetCover ? Engine.presetCover(pi) : ''; } catch (e) {}
      if (img) c.style.backgroundImage = 'url("' + fileUrl(img) + '")';
      else c.style.background = self.packColor(self.packs[pi].name);
    });
    // seletores do painel estreito
    var ps = $('#pfxPackSel', el), cs = $('#pfxCatSel', el), cur = this.packs[this.pack];
    if (ps) ps.innerHTML = this.packs.map(function (p, i) { return '<option value="' + i + '"' + (i === self.pack ? ' selected' : '') + '>' + esc(p.label) + '</option>'; }).join('');
    if (cs) cs.innerHTML = (cur ? cur.cats : []).map(function (c, i) { return '<option value="' + i + '"' + (i === self.cat ? ' selected' : '') + '>' + esc(c.label) + '</option>'; }).join('');
  },
  toggleOpen: function (pi) {
    var p = this.packs[pi];
    if (!p) return;
    if (this.isSingle(p)) { this.selectCat(pi, 0); return; }
    var o = Object.assign({}, S.v.presetOpen || {});
    var head = $('.pfx-packhead[data-pack="' + pi + '"]', this.el);
    var now = !(head && head.getAttribute('aria-expanded') === 'true');
    o[p.name] = now; S.set({ presetOpen: o });
    if (head) { head.setAttribute('aria-expanded', String(now)); head.parentNode.classList.toggle('open', now); }
  },
  selectCat: function (pi, ci) {
    this.pack = pi; this.cat = ci; this.favOnly = false; this.q = '';
    var p = this.packs[pi];
    if (p && !this.isSingle(p)) { var o = Object.assign({}, S.v.presetOpen || {}); o[p.name] = true; S.set({ presetOpen: o }); }
    var q = $('#pfxQ', this.el); if (q) q.value = '';
    var f = $('#pfxFav', this.el); if (f) f.classList.remove('on');
    this.renderPacks();
    var sc = $('#pfxScroll', this.el); if (sc) sc.scrollTop = 0;
    this.paint(this.el);
  },

  /* ---------- tamanho dos cards: − M + (XS…3XL), colunas por degrau ---------- */
  sizeIdx: function () {
    var v = S.v.presetSize || this.SIZES[this.SIZE_DEFAULT], best = 0, L = this.SIZES;
    for (var i = 1; i < L.length; i++) if (Math.abs(L[i] - v) < Math.abs(L[best] - v)) best = i;
    return best;
  },
  /* cada degrau maior tem uma coluna a menos (e cada menor, uma a mais) — o + nunca fica "sem efeito" */
  colTable: function () {
    var wrap = this.el && $('#pfxScroll', this.el), grid = this.el && $('#pfxGrid', this.el);
    if (!wrap || !grid) return null;
    var gap = 10, cs = getComputedStyle(grid);
    var w = wrap.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (!(w > 0)) return null;
    var L = this.SIZES, a = this.SIZE_DEFAULT, cols = [], k;
    var nat = function (i) { return Math.max(1, Math.floor((w + gap) / (L[i] + gap))); };
    cols[a] = nat(a);
    for (k = a + 1; k < L.length; k++) cols[k] = Math.max(1, Math.min(nat(k), cols[k - 1] - 1));
    for (k = a - 1; k >= 0; k--) cols[k] = Math.max(nat(k), cols[k + 1] + 1);
    return cols;
  },
  applySize: function () {
    var el = this.el, grid = el && $('#pfxGrid', el);
    if (!grid) return;
    var i = this.sizeIdx(), px = this.SIZES[i], tb = this.colTable();
    grid.style.setProperty('--tile', px + 'px');
    if (tb) grid.style.gridTemplateColumns = 'repeat(' + tb[i] + ', minmax(0, 1fr))';
    $('#pfxSizeL', el).textContent = this.SIZE_NAMES[i];
    $('#pfxSmaller', el).disabled = i === 0;
    $('#pfxBigger', el).disabled = i === this.SIZES.length - 1 || !!(tb && tb[i] === 1);
    $('#pfxSmaller', el).setAttribute('data-tip', t('pfx.smaller') + ' (' + px + 'px)');
    $('#pfxBigger', el).setAttribute('data-tip', t('pfx.bigger') + ' (' + px + 'px)');
  },
  changeSize: function (d) {
    var i = this.sizeIdx() + d;
    if (i < 0 || i >= this.SIZES.length) return;
    if (d > 0 && $('#pfxBigger', this.el).disabled) return;   // já numa coluna só
    S.set({ presetSize: this.SIZES[i] });
    this.applySize();
  },
  /* a biblioteca ocupa a altura que sobra no painel; packs e grade rolam cada um sozinho até o fim */
  fitHeight: function () {
    var lib = this.el && $('#pfxLib', this.el), main = $('#main');
    if (!lib || !main || !document.contains(lib)) return;
    // posição pelo offsetTop (não sofre a animação de entrada da tela, que usa transform)
    var top = 0, n = lib;
    while (n && n !== main) { top += n.offsetTop; n = n.offsetParent; }
    if (n !== main) { var mr = main.getBoundingClientRect(), lr = lib.getBoundingClientRect(); top = lr.top - mr.top + main.scrollTop; }
    // a margem negativa de .pfx-lib come o padding de baixo do #main: vai até a borda do painel
    lib.style.height = Math.max(320, Math.floor(main.clientHeight - top)) + 'px';
  },
  bindGlobal: function () {
    if (this._bound) return;
    this._bound = true;
    var self = this;
    var alive = function () { return self.el && document.contains(self.el) && $('#pfxLib', self.el); };
    window.addEventListener('resize', debounce(function () { if (alive()) { self.fitHeight(); self.applySize(); } }, 60));
    // Premiere FX 5.2.2: som só com o mouse em cima — sair do painel ou clicar no Premiere silencia
    document.addEventListener('mouseleave', function () { if (alive()) { clearTimeout(self.hoverTm); self.silence(); } });
    window.addEventListener('blur', function () { if (alive()) { clearTimeout(self.hoverTm); self.silence(); } });
  },
  soundLabel: function () {
    var l = this.el && $('#pfxSoundL', this.el);
    if (l) l.textContent = t(S.v.presetSound !== false ? 'pfx.soundOn' : 'pfx.soundOff');
  },

  currentItems: function () {
    if (!Engine || !this.packs || !this.packs.length) return [];
    var items;
    if (this.q) items = Engine.presetSearch(this.q, 400);
    else if (this.favOnly) {
      items = [];
      Object.keys(Fav.set).forEach(function (k) { if (k.indexOf('preset:') === 0) { var it = Engine.presetFind(k.slice(7)); if (it) items.push(it); } });
      return items;
    } else items = Engine.presetCategory(this.pack, this.cat);
    if (this.favOnly) items = items.filter(function (it) { return Fav.has('preset', it.id); });
    return items;
  },

  paint: function (el) {
    var self = this, grid = $('#pfxGrid', el);
    if (!grid) return;
    this.stopVideos();
    var items = this.items = this.currentItems();
    if (!this.packs.length) {
      grid.innerHTML = W.empty(t('pfx.empty'), t('pfx.emptySub'));
      $('#pfxStat', el).textContent = '';
      this.hero();
      return;
    }
    if (!items.length) grid.innerHTML = W.empty(this.q ? t('pfx.noResults', { q: this.q }) : this.favOnly ? t('pfx.noFav') : t('pfx.emptyCat'), '');
    else grid.innerHTML = items.map(function (it, i) {
      var isSel = !!(self.sel && self.sel.id === it.id);
      return '<div class="pfx-tile' + (it.kind === 'audio' ? ' audio' : '') + (isSel ? ' sel' : '') + '" data-i="' + i + '" title="' + esc(it.label + (self.q ? ' — ' + it.pack + ' › ' + it.cat : '')) + '">' +
        '<div class="pfx-th"' + (it.thumb ? ' data-thumb="' + esc(it.thumb) + '"' : '') + (it.video ? ' data-video="' + esc(it.video) + '"' : '') + '>' +
          (it.thumb ? '' : '<span class="pfx-ico">' + icon(it.kind === 'audio' ? 'music' : 'motion') + '</span>') +
          (it.kind === 'audio' ? '<span class="pfx-badge">' + esc(t('pfx.audio')) + '</span>' : '') +
          starBtn('preset', it.id, 'pfx-star') +
        '</div><div class="pfx-name">' + esc(it.label) + '</div></div>';
    }).join('');
    items.forEach(function (it) { if (self.sel && self.sel.id === it.id) self.sel = it; });
    $('#pfxStat', el).textContent = items.length ? t('pfx.count', { n: items.length }) : '';

    // miniaturas sob demanda
    var wrap = $('#pfxScroll', el) || null;
    this.thumbObs = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        var th = e.target; th.style.backgroundImage = 'url("' + fileUrl(th.getAttribute('data-thumb')) + '")';
        self.thumbObs.unobserve(th);
      });
    }, { root: wrap, rootMargin: '300px' });
    $$('.pfx-th[data-thumb]', grid).forEach(function (th) { self.thumbObs.observe(th); });

    // "tocar todos": toca todos os cards visíveis (e os logo abaixo da dobra),
    // desmontando os que saem da tela; o limite é só uma trava de segurança.
    if (S.v.presetPlayAll) {
      this.playing = [];
      this.vidObs = new IntersectionObserver(function (en) {
        en.forEach(function (e) { e.target.setAttribute('data-vis', e.isIntersecting ? '1' : '0'); if (!e.isIntersecting) self.tileVideo(e.target, false); });
        $$('.pfx-th[data-video][data-vis="1"]', grid).forEach(function (th) { self.tileVideo(th, true); });
      }, { root: wrap, rootMargin: '150px' });
      $$('.pfx-th[data-video]', grid).forEach(function (th) { self.vidObs.observe(th); });
    }

    $$('.pfx-tile', grid).forEach(function (tile) {
      var it = items[Number(tile.getAttribute('data-i'))];
      tile.addEventListener('mouseenter', function () { clearTimeout(self.hoverTm); self.hoverTm = setTimeout(function () { self.preview(it); }, 90); });
      tile.addEventListener('mouseleave', function () { clearTimeout(self.hoverTm); });
      tile.addEventListener('click', function (e) { if (e.target.closest('.star')) return; self.select(it, tile); });
      tile.addEventListener('dblclick', function (e) { if (e.target.closest('.star')) return; self.apply(el, it, 'apply'); });
      tile.addEventListener('contextmenu', function (e) { e.preventDefault(); self.menu(el, it, e.clientX, e.clientY); });
      tile.setAttribute('draggable', 'true');
      tile.addEventListener('dragstart', function (e) {
        var f = it.proj || it.audio;
        if (!f) { e.preventDefault(); return; }
        try { e.dataTransfer.setData('com.adobe.cep.dnd.file.0', f); e.dataTransfer.effectAllowed = 'copy'; } catch (er) {}
      });
    });
    this.applySize();
    this.hero();
  },

  tileVideo: function (th, play) {
    var v = th.querySelector('video');
    if (!play) {
      if (!v) return;
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
      v.remove();
      var i = this.playing.indexOf(th); if (i >= 0) this.playing.splice(i, 1);
      return;
    }
    if (v || this.playing.length >= this.playMax) return;
    v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.src = fileUrl(th.getAttribute('data-video'));
    var self = this;
    v.addEventListener('error', function () { self.tileVideo(th, false); });
    th.insertBefore(v, th.firstChild);
    this.playing.push(th);
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  },

  stopVideos: function () {
    if (this.thumbObs) { this.thumbObs.disconnect(); this.thumbObs = null; }
    if (this.vidObs) { this.vidObs.disconnect(); this.vidObs = null; }
    var self = this;
    (this.playing || []).slice().forEach(function (th) { self.tileVideo(th, false); });
    this.playing = [];
  },

  /* ---------- prévia no destaque: vídeo + os .wav do efeito tocando juntos ---------- */
  sounds: [],
  stopSounds: function () { this.sounds.forEach(function (a) { try { a.pause(); a.src = ''; } catch (e) {} }); this.sounds = []; },
  restartSounds: function () { this.sounds.forEach(function (a) { try { a.currentTime = 0; a.play(); } catch (e) {} }); },
  /* para os sons e muda o vídeo do destaque (nos packs de música o som vem do próprio vídeo) */
  silence: function () {
    this.stopSounds();
    var v = this.el && $('#pfxVid', this.el);
    if (v) { try { v.muted = true; v.volume = 0; } catch (e) {} }
  },
  stopPreview: function () { clearTimeout(this.hoverTm); this.silence(); this.stopVideos(); },

  /* sons da prévia: .wav do efeito, ou o próprio arquivo quando o item é só de áudio */
  soundsOf: function (it) {
    var extra = [];
    try { if (it.kind === 'fx' && Engine) extra = Engine.presetSounds(it) || []; else if (it.audio && !it.video) extra = [it.audio]; } catch (e) {}
    return extra;
  },
  /* toca os sons — NÃO depende de nenhum elemento de vídeo na tela (itens de áudio não têm vídeo) */
  playSounds: function (files) {
    var self = this;
    (files || []).slice(0, 6).forEach(function (f) {
      try { var a = new Audio(fileUrl(f)); a.volume = 0.85; var p = a.play(); if (p && p.catch) p.catch(function () {}); self.sounds.push(a); } catch (e) {}
    });
  },

  /* silent = volta do selecionado ao sair da grade: imagem sim, som não */
  preview: function (it, silent) {
    var el = this.el;
    if (!el || !document.contains(el)) return;
    this.pv = it;
    this.stopSounds();
    var extra = this.soundsOf(it);
    it.nSounds = extra.length;
    var sound = S.v.presetSound !== false;
    if (sound && !silent) this.playSounds(extra);
    var v = $('#pfxVid', el), empty = $('#pfxPvE', el);
    if (v) {
      $('#pfxPv', el).style.backgroundImage = it.thumb ? 'url("' + fileUrl(it.thumb) + '")' : '';
      var badge = $('#pfxSnd', el);
      badge.textContent = '♫ ' + extra.length + (sound ? '' : ' · ' + t('pfx.mute'));
      badge.classList.toggle('hide', !extra.length);
      badge.classList.toggle('mudo', !sound);
      if (it.video) {
        v.muted = extra.length ? true : !sound;
        v.volume = (!extra.length && sound) ? 0.85 : 0;
        if (silent) { v.muted = true; v.volume = 0; }
        if (it.thumb) v.poster = fileUrl(it.thumb); else v.removeAttribute('poster');
        if (v.getAttribute('data-src') !== it.video) { v.setAttribute('data-src', it.video); v.src = fileUrl(it.video); }
        v.classList.remove('show'); empty.classList.add('hide');
        // com o vídeo na tela, a miniatura de fundo sai (senão aparece nas laterais do vídeo)
        var pvBox = $('#pfxPv', el);
        var shown = function () {
          v.classList.add('show');
          var src = v.getAttribute('data-src');
          setTimeout(function () { if (v.classList.contains('show') && v.getAttribute('data-src') === src) pvBox.style.backgroundImage = 'none'; }, 170);   // depois do fade (sem piscar preto)
        };
        v.oncanplay = shown;
        if (v.readyState >= 3) shown();
        try { v.currentTime = 0; } catch (e) {}
        var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
      } else {
        try { v.pause(); } catch (e2) {}
        v.classList.remove('show'); v.removeAttribute('src'); v.removeAttribute('data-src');
        empty.textContent = it.kind === 'audio' ? '♫  ' + it.label : t('pfx.noPreview');
        empty.classList.remove('hide');
      }
    }
    this.hero();
  },

  /* clique seleciona (para o botão Aplicar no playhead) */
  select: function (it, tile) {
    var el = this.el;
    $$('.pfx-tile.sel', el).forEach(function (x) { x.classList.remove('sel'); });
    this.sel = it;
    if (tile) tile.classList.add('sel');
    if (this.pv !== it) this.preview(it);
    else this.hero();
  },

  /* destaque: caminho, nome, etiquetas, botão Aplicar e favorito */
  hero: function () {
    var el = this.el;
    if (!el || !$('#pfxHero', el)) return;
    var it = this.pv, sel = this.sel, tags = [];
    if (it) {
      tags.push(t(it.kind === 'fx' ? 'pfx.tagFx' : 'pfx.tagAudio'));
      var n = it.nSounds || 0;
      if (n) tags.push(t(n === 1 ? 'pfx.tagSound1' : 'pfx.tagSounds', { n: n }));
      if (it.kind === 'fx' && S.v.presetFit !== false) tags.push(t('pfx.tagFit'));
      if (it.kind === 'fx' && S.v.presetCenter !== false) tags.push(t('pfx.tagCenter'));
    }
    $('#pfxTags', el).innerHTML = tags.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('');
    $('#pfxPvN', el).textContent = it ? it.label : '';
    var p = this.packs && this.packs[this.pack], c = p && p.cats[this.cat];
    $('#pfxCrumbs', el).innerHTML = it && it.pack ? '<b>' + esc(it.pack) + '</b> › ' + esc(it.cat)
      : this.q ? esc(t('pfx.results', { q: this.q })) : this.favOnly ? esc(t('nav.favorites'))
      : p ? '<b>' + esc(p.label) + '</b>' + (c && c.label !== p.label ? ' › ' + esc(c.label) : '') : '';
    $('#pfxApply', el).disabled = !sel;
    var hf = $('#pfxHFav', el), fav = !!(sel && Fav.has('preset', sel.id));
    hf.disabled = !sel; hf.classList.toggle('on', fav); hf.innerHTML = icon(fav ? 'starFill' : 'star');
    $('#pfxHint', el).textContent = t(sel ? 'pfx.heroReady' : 'pfx.heroPick');
  },

  /* ---------- etapas da aplicação (Importar → Copiar → Colar → Verificar) ---------- */
  Steps: {
    el: null,
    show: function (name) {
      this.hide();
      var names = ['pfx.step0', 'pfx.step1', 'pfx.step2', 'pfx.step3'];
      this.el = h('<div class="pfx-stepsbg" role="dialog" aria-live="polite"><div class="pfx-steps"><div class="pfx-stepshead"><b>' + esc(t('pfx.stepsTitle', { name: name })) + '</b><span>' + esc(t('pfx.stepsWarn')) + '</span></div><div class="pfx-steprow">' +
        names.map(function (k, i) { return '<div class="pfx-step" data-step="' + i + '"><i></i><span>' + esc(t(k)) + '</span></div>'; }).join('') + '</div></div></div>');
      document.body.appendChild(this.el);
      this.mark(0);
    },
    mark: function (n) {
      if (!this.el) return;
      $$('.pfx-step', this.el).forEach(function (s, i) { s.classList.toggle('done', i < n); s.classList.toggle('now', i === n); });
    },
    hide: function () { if (this.el) { this.el.remove(); this.el = null; } }
  },

  /* ---------- menu de contexto ---------- */
  menu: function (el, it, x, y) {
    var self = this;
    $$('.ctx').forEach(function (m) { m.remove(); });
    var fav = Fav.has('preset', it.id);
    var acts = it.kind === 'fx'
      ? [['apply', 'pfx.apply'], ['layer', 'pfx.applyLayer'], ['import', 'pfx.import'], ['fav', fav ? 'pfx.unfav' : 'pfx.fav'], ['reveal', 'pfx.reveal'], ['center', 'pfx.center']]
      : [['apply', 'pfx.applyAudio'], ['import', 'pfx.import'], ['fav', fav ? 'pfx.unfav' : 'pfx.fav'], ['reveal', 'pfx.reveal']];
    var check = function (a) { return a === 'center' ? (S.v.presetCenter !== false ? '✓ ' : '\u2003 ') : ''; };
    var m = h('<div class="ctx" role="menu">' + acts.map(function (a) { return '<button data-act="' + a[0] + '">' + check(a[0]) + esc(t(a[1])) + '</button>'; }).join('') + '</div>');
    document.body.appendChild(m);
    m.style.left = Math.max(4, Math.min(x, window.innerWidth - m.offsetWidth - 6)) + 'px';
    m.style.top = Math.max(4, Math.min(y, window.innerHeight - m.offsetHeight - 6)) + 'px';
    var close = function () { m.remove(); document.removeEventListener('mousedown', out, true); };
    var out = function (e) { if (!m.contains(e.target)) close(); };
    setTimeout(function () { document.addEventListener('mousedown', out, true); }, 0);
    m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act'); close();
      if (a === 'apply') self.apply(el, it, 'apply');
      else if (a === 'layer') self.apply(el, it, 'layer');
      else if (a === 'import') self.apply(el, it, 'import');
      else if (a === 'reveal') { if (Engine) Engine.reveal(it.proj || it.audio || it.thumb); }
      else if (a === 'fav') {
        var onNow = Fav.toggle('preset', it.id);
        var st = $('.pfx-tile[data-i="' + self.items.indexOf(it) + '"] .star', el);
        if (st) { st.classList.toggle('on', onNow); st.innerHTML = icon(onNow ? 'starFill' : 'star'); }
        if (self.favOnly) self.paint(el);
        self.hero();
      }
      else if (a === 'center') {
        // ligado: a transição fica com o MEIO no corte (playhead); desligado: começa no playhead
        var v = S.v.presetCenter === false; S.set({ presetCenter: v });
        toast('ok', t(v ? 'pfx.centerOn' : 'pfx.centerOff'));
        self.hero();
      }
    });
  },

  /* ---------- aplicar ---------- */
  hostRun: function (payload) {
    return Host.call('presetRun', payload).then(function (r) { return r || { ok: false, msg: '' }; });
  },

  sendKey: function (k) {
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); window.blur(); } catch (e) {}
    if (!Engine || !Engine.sendKey) return Promise.resolve({ ok: false, why: 'NO_ENGINE', activated: false });
    return Engine.sendKey(k);
  },

  /* resumo do host (em inglês) -> texto no idioma do painel */
  detail: function (msg) {
    msg = String(msg || ''); var out = [], m;
    if ((m = /applied on V(\d+)/.exec(msg))) out.push(t('pfx.dOn', { v: m[1] }));
    if (/with sound/.test(msg)) out.push(t('pfx.dSound'));
    if (/no sound/.test(msg)) out.push(t('pfx.dNoSound'));
    if ((m = /scaled to fit (\d+x\d+)/.exec(msg))) out.push(t('pfx.dFit', { s: m[1].replace('x', '×') }));
    if ((m = /heads up: (\d+) de (\d+)/.exec(msg))) out.push(t('pfx.dPartial', { a: m[1], b: m[2] }));
    if ((m = /^Imported: drag "([^"]+)"/.exec(msg))) out.push(t('pfx.dImported', { name: m[1] }));
    return out.length ? out.join(' · ') : msg;
  },

  done: function (r, it) {
    if (r.needAdjustmentLayer) { toast('warn', t('pfx.needLayer'), t('pfx.needLayerSub'), 9000); return; }
    if (r.ok) toast('ok', t('pfx.applied', { name: it.label }), this.detail(r.msg));
    else toast('err', t('pfx.failed'), r.msg || '');
  },

  apply: function (el, it, how) {
    var self = this;
    if (Busy.on) { toast('warn', t('msg.busy')); return Promise.resolve(); }
    clearTimeout(this.hoverTm);
    this.silence();
    var payload = Engine.presetPayload(it, how === 'layer' ? 'apply' : how, { fit: S.v.presetFit !== false, center: S.v.presetCenter !== false });
    var steps = how === 'apply' && it.kind === 'fx';
    if (steps) this.Steps.show(it.label);   // cobre o painel: um 2º duplo clique no meio do copiar/colar seria desastre
    return task(el, 'pfxP', function (ctl) {
      if (steps) ctl.step = function (n) { self.Steps.mark(n); };
      ctl.msg(t(how === 'import' ? 'pfx.importing' : 'pfx.applying', { name: it.label }));
      // áudio, importação e modo camada de ajuste: uma chamada só, sem teclado
      if (how === 'import') return self.hostRun(payload).then(function (r) { self.done(r, it); });
      return Undo.wrap('presets', function () {
        if (how !== 'apply' || it.kind !== 'fx') return self.hostRun(payload).then(function (r) { self.done(r, it); });
        return self.copyPaste(it, payload, ctl);
      }, { label: it.label });
    }).then(function (r) { self.Steps.hide(); return r; }, function (e) { self.Steps.hide(); throw e; });
  },

  copyPaste: function (it, payload, ctl, report) {
    var self = this, copied = false;
    report = report || function (r, x) { self.done(r, x); return r; };
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var step = function (mode) { var pl = Object.assign({}, payload, { mode: mode }); return self.hostRun(pl); };
    var fail = function (msg) { var e = new Error('PRESET_FAILED'); e.code = 'PRESET_FAILED'; e.detail = msg; throw e; };
    var keyFail = function (rk) {
      if (rk.why === 'MAC_ACCESSIBILITY') fail(t('pfx.macAccess'));
      if (rk.why === 'UNSUPPORTED_OS' || rk.why === 'NO_ENGINE') return true;
      fail(t('pfx.keyFail') + (rk.why ? ' (' + rk.why + ')' : ''));
    };

    var mark = function (n) { if (ctl.step) ctl.step(n); };
    ctl.msg(t('pfx.opening')); mark(0);
    return step('copy').then(function (r1) {
      if (!r1.ok) { return report(r1, it); }
      ctl.msg(t('pfx.copying')); mark(1);
      return wait(60).then(function () { return self.sendKey('^c'); }).then(function (rc) {
        if (!rc.ok && keyFail(rc)) return 'layer';
        if (rc.activated === false) fail(t('pfx.noWindow'));
        copied = /PProAE|Exchange|TrackItem/i.test(rc.info || '');
        return wait(280);
      }).then(function (x) {
        if (x === 'layer') return 'layer';
        ctl.msg(t('pfx.pasting')); mark(2);
        return step('paste').then(function (r2) {
          if (!r2.ok) fail(r2.msg);
          return wait(400);
        }).then(function () { return self.sendKey('^v'); }).then(function (rv) {
          if (!rv.ok) keyFail(rv);
          if (rv.activated === false) { ctl.msg(t('pfx.waiting')); return wait(700).then(function () { return self.sendKey('^v'); }); }
        }).then(function () { return wait(420); })
          .then(function () { mark(3); return step('finish'); })
          .then(function (r3) {
            // colagem caiu na trilha errada ou não chegou: o host já desfez; tenta mais uma vez
            if (!r3.retry) return r3;
            ctl.msg(t('pfx.retrying'));
            return wait(400).then(function () { return step('paste'); })
              .then(function (r4) { if (!r4.ok) fail(r4.msg); return wait(450); })
              .then(function () { return self.sendKey('^v'); })
              .then(function () { return wait(500); })
              .then(function () { return step('finish'); });
          });
      }).then(function (r) {
        if (r === 'layer' || (!r.ok && !copied && !r.needAdjustmentLayer)) {
          // Ctrl+C não chegou à timeline: modo camada de ajuste (sem teclado)
          if (r !== 'layer') step('finish');
          ctl.msg(t('pfx.layerFallback'));
          return self.hostRun(Object.assign({}, payload, { mode: 'apply' })).then(function (rl) { return report(rl, it); });
        }
        return report(r, it);
      });
    }).catch(function (e) {
      return step('finish').then(function () { throw e; }, function () { throw e; });
    });
  }
};
/* compatibilidade: favoritos/Home usam Views.dynamic */
Views.dynamic = Views.presets;
