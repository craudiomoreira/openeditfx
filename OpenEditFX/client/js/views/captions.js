/*
 * LEGENDAS — fluxo em 4 passos:
 *   1. Arquivo  (.srt / .vtt / .csv — arrastar ou escolher; ex.: SRT exportado pela transcrição do Premiere)
 *   2. Texto    (original ou reorganizado: caracteres, linhas, duração, pausa, palavra por palavra, pontuação…)
 *   3. Estilo   (MOGRT da biblioteca com os controles do próprio template, MOGRT estilizado na timeline, ou nativa)
 *   4. Onde     (trilha nova/existente, sobrescrever, karaokê, também criar legenda nativa)
 * + Atualizar estilo nas legendas já criadas, Copiar/Colar estilo entre clipes.
 */
var Views = window.Views = window.Views || {};
Views.captions = {
  blocks: null, mcat: 'all', mq: '', aspect: 'all', msel: null, tracks: null,

  /* card da biblioteca (também usado na busca global e favoritos) */
  mogrtCard: function (f, lazy) {
    var th = f.thumb ? (lazy === true ? 'data-thumb="' + esc(f.thumb) + '"' : 'style="background-image:url(\'' + fileUrl(f.thumb).replace(/'/g, '%27') + '\')"') : '';
    var st = S.v.captionStyle || {};
    var badge = st.mogrt === f.path && st.source === 'library' ? t('mg.badge.caption') : S.v.titleMogrt === f.path ? t('mg.badge.title') : '';
    return '<div class="mg' + (Views.captions.msel === f.path ? ' on' : '') + '" data-path="' + esc(f.path) + '" title="' + esc(f.rel || f.name) + '">' + starBtn('mogrt', f.path) +
      (badge ? '<span class="badge">' + esc(badge) + '</span>' : '') +
      (f.ae ? '<span class="mg-ae' + (Engine && Engine.aeInstalled && Engine.aeInstalled() ? '' : ' bad') + '" data-tip="' + esc(t(Engine && Engine.aeInstalled && Engine.aeInstalled() ? 'mg.aeOk' : 'mg.aeMissing')) + '">AE</span>' : '') +
      (lazy === true && Views.captions.missingFonts(f).length ? '<span class="mg-warn" data-tip="' + esc(t('cap.fontMissingShort', { fonts: Views.captions.missingFonts(f).join(', ') })) + '">' + icon('info') + '</span>' : '') +
      '<div class="th" ' + th + '>' + (f.thumb ? '' : icon('mogrt')) + (f.video ? '<span class="mg-play">' + icon('play') + '</span>' : '') + '</div><div class="mn">' + esc(f.title || f.name) + '</div></div>';
  },

  proc: function () { return Object.assign({ mode: 'original', maxChars: 32, lines: 1, maxDur: 4, minPause: 0.5, singleWord: false, removePunct: false, removeBreaks: false, uppercase: false }, S.v.capProc || {}); },
  setProc: function (patch) { S.set({ capProc: Object.assign(this.proc(), patch) }); },
  style: function () { return Object.assign({ source: 'library', mogrt: '', edits: {}, font: '', lineProps: [], motion: null, timeline: null, useMotion: true }, S.v.capUi || {}); },
  setStyle: function (patch) { var st = Object.assign(this.style(), patch); S.set({ capUi: st }); this.saveCaptionStyle(); return st; },

  /* ---------- sanfona: uma seção aberta por vez; o cabeçalho mostra o resumo ---------- */
  accOpen: function (id) {
    var o = S.v.capAcc;
    if (o === undefined || o === null) o = 'file';
    return o === id;
  },
  acc: function (id, iconName, title, body, aside) {
    var open = this.accOpen(id);
    return '<section class="card accent cap-acc' + (open ? ' open' : '') + '" data-acc="' + id + '">' +
      '<button type="button" class="card-h acc-h" aria-expanded="' + open + '"><h3>' + icon(iconName) + esc(title) + '</h3>' +
      (aside ? '<span class="aside">' + aside + '</span>' : '') +
      '<svg class="acc-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>' +
      '<div class="acc-b">' + body + '</div></section>';
  },
  openAcc: function (root, id, scroll) {
    S.set({ capAcc: id });
    $$('[data-acc]', root).forEach(function (sec) {
      var on = sec.getAttribute('data-acc') === id;
      sec.classList.toggle('open', on);
      var h = $('.acc-h', sec); if (h) h.setAttribute('aria-expanded', String(on));
    });
    var sec = id && $('[data-acc="' + id + '"]', root);
    if (sec && scroll !== false) setTimeout(function () { try { sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 30);
  },

  render: function (root, sub) {
    var self = this;
    if (sub === 'srt') S.set({ capAcc: 'file' });
    if (sub === 'mogrt') S.set({ capAcc: 'style' });
    root.innerHTML =
      '<p class="lead">' + esc(t('cap.lead')) + '</p>' +
      '<div id="capFile"></div><div id="capText"></div><div id="capStyle"></div><div id="capHl"></div><div id="capWhere"></div>' +
      W.progress('capProg') +
      '<div class="btns" style="margin:10px 0"><button class="btn primary lg" id="capCreate" data-busy-lock>' + icon('captions') + '<span id="capCreateL"></span></button></div>' +
      '<div class="btns" style="margin-bottom:10px"><button class="btn" id="capUpdate" data-busy-lock data-tip-key="cap.update.tip">' + icon('refresh') + esc(t('cap.update')) + '</button>' +
        '<button class="btn" id="capCopy" data-tip-key="cap.copy.tip">' + icon('copy') + esc(t('clone.copy')) + '</button>' +
        '<button class="btn" id="capPaste" data-tip-key="cap.paste.tip">' + icon('paste') + esc(t('clone.paste')) + '</button></div>' +
      '<div id="capRe"></div>' +
      this.titlesCard() +
      this.acc('lt', 'user', t('lt.title'), '<div id="ltBox"></div>');
    this.renderFile(root); this.renderText(root); this.renderStyle(root); this.renderWhere(root);
    if (!root._acc) {
      root._acc = true;
      root.addEventListener('click', function (e) {
        var h = e.target.closest && e.target.closest('.acc-h');
        if (!h || !root.contains(h)) return;
        var id = h.parentNode.getAttribute('data-acc');
        self.openAcc(root, self.accOpen(id) ? '' : id);
      });
    }
    $('#capCreate', root).onclick = function () { self.create(root); };
    $('#capUpdate', root).onclick = function () { self.update(root, false); };
    $('#capCopy', root).onclick = function () { self.copyStyle(root); };
    $('#capPaste', root).onclick = function () { self.update(root, true); };
    this.renderRe(root);
    this.bindTitles(root);
    this.renderLt(root);
    this.refreshCount(root);
    if (sub === 'srt') setTimeout(function () { self.pickFile(root); }, 50);
    if (sub === 'mogrt') setTimeout(function () { var l = $('#capStyle', root); if (l) l.scrollIntoView({ behavior: 'smooth' }); }, 50);
  },
  onLibrary: function (kind) { if (kind === 'mogrt') { var r = $('#main .view'); if (r && $('#capStyle', r)) { this.renderStyle(r); this.renderLt(r); } } },

  /* chips "Todos / Funciona sem After Effects / Precisa do After Effects" (só aparece se houver templates do AE) */
  originChips: function () {
    var nAe = Lib.mogrt.filter(function (m) { return m.ae; }).length;
    if (!nAe) { this.morigin = 'all'; return ''; }
    var o = this.morigin || 'all', aeOk = Engine && Engine.aeInstalled && Engine.aeInstalled();
    var chip = function (v, label, n) { return '<button class="chip' + (o === v ? ' on' : '') + '" data-mo="' + v + '">' + esc(label) + '<span class="c">' + n + '</span></button>'; };
    return '<div class="chips" style="margin-bottom:6px">' + chip('all', t('mg.originAll'), Lib.mogrt.length) + chip('pr', t('mg.originPr'), Lib.mogrt.length - nAe) + chip('ae', t('mg.originAe'), nAe) + '</div>' +
      (aeOk ? '' : '<div class="note warn" style="margin-bottom:8px">' + icon('info') + '<span>' + esc(t('mg.aeNote', { n: nAe })) + '</span></div>');
  },

  /* ---------- fontes que faltam: aviso na biblioteca + instalar ---------- */
  missingAll: function () {
    var self = this, fonts = {}, paths = [];
    Lib.mogrt.forEach(function (m) { var mf = self.missingFonts(m); if (mf.length) { paths.push(m.path); mf.forEach(function (f) { fonts[f] = 1; }); } });
    return { fonts: Object.keys(fonts), paths: paths };
  },
  fontsNote: function () {
    var a = this.missingAll();
    if (!a.fonts.length) return '';
    return '<div class="note warn" style="margin-bottom:8px">' + icon('info') + '<span>' + esc(t('font.libNote', { n: a.fonts.length, m: a.paths.length })) +
      '<br><button class="btn sm" style="margin-top:6px" data-fontfix="all">' + icon('download') + esc(t('font.fixAll', { n: a.fonts.length })) + '</button></span></div>';
  },
  fontFix: function (btn) {
    var self = this, mode = btn.getAttribute('data-fontfix'), ps = [], paths = [];
    if (mode === 'all') { var a = this.missingAll(); ps = a.fonts; paths = a.paths; }
    else {
      var m = Lib.mogrt.find(function (x) { return x.path === btn.getAttribute('data-path'); });
      if (!m) return;
      ps = this.missingFonts(m); paths = [m.path];
    }
    if (!ps.length || !Engine || !Engine.installFonts) return;
    var folders = S.v.fontFolders || [];
    var msg = t('font.confirm', { fonts: ps.join(', ') }) + (folders.length ? ' ' + t('font.confirmFolders', { dirs: folders.join(', ') }) : '');
    confirmBox(t('font.confirmTitle'), msg, t('font.install')).then(function (go) {
      if (!go) return;
      self.runFontInstall(ps, paths, { online: true, folders: folders });
    });
  },
  /* janela de progresso + instalação (pack, pastas do usuário, Google Fonts) */
  runFontInstall: function (ps, paths, o) {
    var self = this;
    var pm = h('<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true"><h4>' + esc(t('font.working')) + '</h4><p id="fontProg" class="hint">' + esc(t('font.progStart')) + '</p></div></div>');
    document.body.appendChild(pm);
    var pr = pm.querySelector('#fontProg');
    var onProgress = function (x) {
      if (!pr) return;
      pr.textContent = x.phase === 'list' ? t('font.progList', { n: x.n }) : t('font.progRead', { i: x.i, n: x.n });
    };
    Engine.installFonts(ps, paths, o.online !== false, { folders: o.folders || [], skipPacks: !!o.skipPacks, onProgress: onProgress }).then(function (r) {
      pm.remove();
      self.fontResult(r, ps, paths);
    }, function (e) { pm.remove(); toast('err', t('font.fail'), String(e && e.message || e).slice(0, 140)); });
  },
  fontResult: function (r, ps, paths) {
    var self = this;
    var still = ps.filter(function (f) { return !Engine.fontInstalled(f); });
    var ok = (r.results || []).filter(function (x) { return x.how && still.indexOf(x.ps) < 0; });
    var odd = (r.results || []).filter(function (x) { return x.how && still.indexOf(x.ps) >= 0; });
    var how = function (x) { return x.how === 'pack' ? t('font.fromPack') : x.how === 'folder' ? t('font.fromFolder') : t('font.fromGoogle'); };
    var list = function (arr, f) { return '<ul style="margin:4px 0 10px;padding-left:18px">' + arr.map(f).join('') + '</ul>'; };
    var html = '<h4>' + esc(t('font.resultTitle')) + '</h4><div style="max-height:60vh;overflow:auto">';
    if (ok.length) html += '<p><b>' + esc(t('font.okN', { n: ok.length })) + '</b></p>' + list(ok, function (x) { return '<li>' + esc(x.ps) + ' <small style="opacity:.7">(' + esc(how(x)) + ')</small></li>'; }) +
      '<div class="note" style="margin-bottom:10px">' + icon('info') + '<span>' + esc(t('font.restart')) + '</span></div>';
    if (odd.length) html += '<p><b>' + esc(t('font.oddN', { n: odd.length })) + '</b></p><p class="hint">' + esc(t('font.oddHint')) + '</p>' + list(odd, function (x) { return '<li>' + esc(x.ps) + '</li>'; });
    var notFound = still.filter(function (f) { return !odd.some(function (x) { return x.ps === f; }); });
    var retry = still.slice();   // inclui as de nome diferente: no HD pode estar o arquivo exato
    if (notFound.length) {
      html += '<p><b>' + esc(t('font.missN', { n: notFound.length })) + '</b></p>' + list(notFound, function (f) {
        return '<li>' + esc(f) + ' <a href="#" data-url="https://www.google.com/search?q=' + encodeURIComponent(String(f).replace(/-/g, ' ') + ' font') + '">' + esc(t('font.search')) + '</a></li>';
      }) + '<p class="hint">' + esc(t('font.missHint')) + '</p>';
    }
    if (retry.length) {
      var folders = S.v.fontFolders || [];
      html += '<div class="note" style="margin:4px 0 10px">' + icon('folder') + '<span>' + esc(t('font.folderHint')) +
        '<br><button class="btn sm" style="margin-top:6px" data-fdir="pick">' + icon('folder') + esc(t('font.folderPick')) + '</button>' +
        (folders.length ? '<br><small style="opacity:.75">' + esc(t('font.folderSaved')) + '</small>' + folders.map(function (d, i) {
          return '<br><small>' + esc(d) + ' <a href="#" data-fdir-rm="' + i + '" data-tip="' + esc(t('font.folderRemove')) + '">×</a></small>';
        }).join('') : '') + '</span></div>';
    }
    if ((r.links || []).length) html += '<p><b>' + esc(t('font.links')) + '</b></p>' + list(r.links, function (l) { return '<li><a href="#" data-url="' + esc(l.url) + '">' + esc(l.name) + '</a></li>'; });
    html += '</div><div class="btns"><button class="btn primary" data-a="1">' + esc(t('font.close')) + '</button></div>';
    var mm = h('<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>');
    document.body.appendChild(mm);
    var refresh = function () { var v = $('#main .view'); if (v && $('#capStyle', v)) Views.captions.renderStyle(v); };
    var close = function () { mm.remove(); refresh(); };
    mm.addEventListener('click', function (e) {
      var u = e.target.closest('[data-url]');
      if (u) { e.preventDefault(); Links.open(u.getAttribute('data-url')); return; }
      var rm = e.target.closest('[data-fdir-rm]');
      if (rm) {
        e.preventDefault();
        var l = (S.v.fontFolders || []).slice(); l.splice(Number(rm.getAttribute('data-fdir-rm')), 1); S.set({ fontFolders: l });
        mm.remove(); self.fontResult(r, ps, paths); return;
      }
      if (e.target.closest('[data-fdir="pick"]')) {
        pickPath({ folder: true, title: t('font.folderPick') }).then(function (dir) {
          if (!dir) return;
          var l = (S.v.fontFolders || []).slice(); if (l.indexOf(dir) < 0) l.push(dir); S.set({ fontFolders: l });
          mm.remove();
          self.runFontInstall(retry, paths || [], { online: false, folders: [dir], skipPacks: true });
        });
        return;
      }
      if (e.target.getAttribute('data-a') !== null || e.target === mm) close();
    });
  },

  /* ---------------- NOME E CARGO (lower third) ---------------- */
  lt: function () { return Object.assign({ mogrt: '', nameField: '', roleField: '', name: '', role: '', dur: 5, position: 'auto' }, S.v.lt || {}); },
  setLt: function (patch) { var v = Object.assign(this.lt(), patch); S.set({ lt: v }); return v; },
  ltRe: /lower|third|tarja|nome|name|cargo|\bl3\b|identif/i,
  ltLike: function (x) { return this.ltRe.test((x.folder || '') + ' ' + x.name + ' ' + (x.rel || '')); },
  /* templates com cara de lower third primeiro (pasta ou nome com lower/third/tarja/nome/name) */
  ltTemplates: function () {
    var self = this;
    return Lib.mogrt.slice().sort(function (a, b) {
      var sa = self.ltLike(a) ? 0 : 1, sb = self.ltLike(b) ? 0 : 1;
      return sa - sb || String(a.title || a.name).localeCompare(String(b.title || b.name), undefined, { numeric: true });
    });
  },
  /* vídeo de prévia ao passar o mouse no card */
  bindMgPreview: function (c, f) {
    if (!f || !f.video) return;
    c.onmouseenter = function () {
      var th = $('.th', c), el;
      if (!th || $('.pv', th)) return;
      if (/\.gif$/i.test(f.video)) { el = document.createElement('img'); el.className = 'pv'; el.src = fileUrl(f.video); }
      else { el = document.createElement('video'); el.className = 'pv'; el.src = fileUrl(f.video); el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; }
      th.appendChild(el);
    };
    c.onmouseleave = function () { $$('.th .pv', c).forEach(function (x) { try { x.pause && x.pause(); } catch (e) {} x.remove(); }); };
  },
  /* grade de templates (só ela é redesenhada na busca, para não perder o foco) */
  renderLtGrid: function (root) {
    var self = this, wrap = $('#ltGridWrap', root);
    if (!wrap) return;
    var lt = this.lt(), all = this.ltTemplates(), nLike = all.filter(function (x) { return self.ltLike(x); }).length;
    if (this.ltOnly === undefined) this.ltOnly = nLike > 0;
    if (!nLike) this.ltOnly = false;
    var q = (this.ltQ || '').toLowerCase();
    var list = all.filter(function (x) {
      if (self.ltOnly && !self.ltLike(x)) return false;
      if (q && ((x.title || x.name) + ' ' + (x.folder || '') + ' ' + (x.rel || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var page = this.ltPage || 36;
    wrap.innerHTML =
      (nLike ? '<div class="chips" style="margin-bottom:6px">' +
        '<button class="chip' + (this.ltOnly ? ' on' : '') + '" data-lto="1">' + esc(t('lt.onlyLike')) + '<span class="c">' + nLike + '</span></button>' +
        '<button class="chip' + (this.ltOnly ? '' : ' on') + '" data-lto="0">' + esc(t('mg.originAll')) + '<span class="c">' + all.length + '</span></button></div>' : '') +
      (list.length ? '<div class="mgrid" id="ltGrid" style="--tile:104px;max-height:300px">' + list.slice(0, page).map(function (x) { return self.mogrtCard(x, false); }).join('') +
        (list.length > page ? '<button class="btn sm" id="ltMore" style="grid-column:1/-1">' + esc(t('lt.more', { n: list.length - page })) + '</button>' : '') + '</div>'
        : '<div class="hint">' + esc(Lib.mogrt.length ? t('lt.noMatch') : t('lt.noTemplates')) + '</div>');
    $$('.mg', wrap).forEach(function (c) {
      var f = Lib.mogrt.find(function (m) { return m.path === c.getAttribute('data-path'); });
      c.classList.toggle('on', !!f && f.path === lt.mogrt);
      $$('.badge', c).forEach(function (x) { x.remove(); });
      c.onclick = function (e) {
        if (e.target.closest('.star') || !f) return;
        var tf = f.textFields || [];
        self.setLt({ mogrt: f.path, nameField: tf[0] || '', roleField: tf[1] || '' });
        self.renderLt(root);
      };
      self.bindMgPreview(c, f);
    });
    $$('[data-lto]', wrap).forEach(function (x) { x.onclick = function () { self.ltOnly = x.getAttribute('data-lto') === '1'; self.ltPage = 36; self.renderLtGrid(root); }; });
    if ($('#ltMore', wrap)) $('#ltMore', wrap).onclick = function () { self.ltPage = page + 72; self.renderLtGrid(root); };
  },
  /* importa arquivos .mogrt soltos (copia para a pasta "Templates importados/Nome e cargo") */
  ltImport: function (root) {
    var self = this;
    pickPath({ multiple: true, title: t('lt.importTitle'), types: ['mogrt'] }).then(function (files) {
      if (!files || !files.length) return;
      var r;
      try { r = Engine.importMogrts(files, 'Nome e cargo'); } catch (e) { toast('err', String(e.message || e)); return; }
      if (!r || !r.files.length) { toast('warn', t('lt.importNone')); return; }
      var l = (S.v.mogrtFolders || []).slice();
      if (l.indexOf(r.dir) < 0) l.push(r.dir);
      S.set({ mogrtFolders: l });
      self.ltPending = r.files[0];
      self.ltOnly = false; self.ltQ = '';
      self.setLt({ mogrt: r.files[0], nameField: '', roleField: '' });
      toast('ok', t('lt.imported', { n: r.files.length }));
      Lib.scan('mogrt');
    });
  },
  renderLt: function (root) {
    var self = this, box = $('#ltBox', root);
    if (!box) return;
    var lt = this.lt(), people = S.v.ltPeople || [];
    var same = function (x, y) { return String(x).replace(/\\/g, '/').toLowerCase() === String(y).replace(/\\/g, '/').toLowerCase(); };
    var m = lt.mogrt ? Lib.mogrt.find(function (x) { return same(x.path, lt.mogrt); }) : null;
    if (m && this.ltPending && same(this.ltPending, m.path)) {   // recém-importado: já escolhe os campos
      this.ltPending = null;
      var tf0 = m.textFields || [];
      lt = this.setLt({ mogrt: m.path, nameField: tf0[0] || '', roleField: tf0[1] || '' });
    }
    if (lt.mogrt && !m && !(this.ltPending && same(this.ltPending, lt.mogrt))) { lt = this.setLt({ mogrt: '', nameField: '', roleField: '' }); }
    var fields = (m && m.textFields) || [];
    var nameOpts = fields.map(function (f) { return [f, f]; });
    if (!nameOpts.length) nameOpts = [['', t('lt.noField')]];
    var roleOpts = [['', t('lt.roleBelow')]].concat(fields.map(function (f) { return [f, f]; }));
    var needsAe = !!(m && Engine && Engine.mogrtNeedsAe && Engine.mogrtNeedsAe(m.path));
    var how = !m ? '' : (lt.roleField ? t('lt.how2') : t('lt.how1'));
    var posOpts = [['auto', t('lt.posAuto')], ['bottom', t('lt.posBottom')], ['raise', t('lt.posRaise')], ['top', t('lt.posTop')]];
    var pv = '';
    if (m) {
      var media = m.video ? (/\.gif$/i.test(m.video) ? '<img src="' + esc(fileUrl(m.video)) + '">' : '<video src="' + esc(fileUrl(m.video)) + '" muted loop autoplay playsinline></video>')
        : (m.thumb ? '<img src="' + esc(fileUrl(m.thumb)) + '">' : '<div class="lt-pv-empty">' + icon('mogrt') + '<span>' + esc(t('lt.noPreview')) + '</span></div>');
      pv = '<div class="lt-pv"><div class="lt-pv-media">' + media + '</div><div class="lt-pv-info"><b>' + esc(m.title || m.name) + '</b>' +
        '<small>' + esc((m.folder || '') + (m.ae ? ' · After Effects' : ' · Premiere')) + '</small>' +
        '<small>' + esc(t('lt.fieldsN', { n: fields.length })) + '</small></div></div>';
    }
    box.innerHTML =
      '<div class="hint" style="margin-bottom:8px">' + esc(t('lt.hint')) + '</div>' +
      '<div class="label">' + esc(t('lt.template')) + '</div>' +
      '<div class="row" style="margin-bottom:8px;gap:6px"><label class="search grow">' + icon('search') + '<input id="ltQ" placeholder="' + esc(t('lt.searchPh')) + '" value="' + esc(this.ltQ || '') + '"></label>' +
      '<button class="btn" id="ltImport" data-tip="' + esc(t('lt.importTip')) + '">' + icon('plus') + esc(t('lt.import')) + '</button>' +
      '<button class="btn" id="ltFolder" data-tip-key="lib.addFolder">' + icon('folder') + '</button></div>' +
      '<div id="ltGridWrap"></div>' +
      '<div class="hint" style="margin:6px 0 10px">' + esc(t('lt.templateHint')) + '</div>' +
      pv +
      (needsAe ? '<div class="note warn" style="margin:0 0 8px">' + icon('info') + '<span>' + esc(t('err.NEEDS_AE')) + '</span></div>' : '') +
      (m ? '<div class="lt-row">' + W.field(t('lt.nameField'), W.select('ltNameField', nameOpts, lt.nameField)) + W.field(t('lt.roleField'), W.select('ltRoleField', roleOpts, lt.roleField)) + '</div>' +
        '<div class="hint" style="margin:-4px 0 10px">' + esc(how) + '</div>' : '') +
      (people.length ? W.field(t('lt.people'), '<div class="lt-people">' + people.map(function (pp, i) {
        return '<button class="chip" data-ltp="' + i + '" data-tip="' + esc(t('lt.peopleTip')) + '">' + esc(pp.name) + (pp.role ? '<small>' + esc(pp.role) + '</small>' : '') + '<span class="x" data-ltx="' + i + '" data-tip="' + esc(t('lt.removeTip')) + '">×</span></button>';
      }).join('') + '</div>') : '') +
      W.field(t('lt.name'), '<input class="input" id="ltName" maxlength="80" value="' + esc(lt.name) + '" placeholder="' + esc(t('lt.namePh')) + '">') +
      W.field(t('lt.role'), '<input class="input" id="ltRole" maxlength="120" value="' + esc(lt.role) + '" placeholder="' + esc(t('lt.rolePh')) + '">') +
      '<div class="lt-row">' + W.field(t('lt.dur'), W.stepper('ltDur', lt.dur, 's', 1, 1)) + W.field(t('lt.pos'), W.select('ltPos', posOpts, lt.position || 'auto')) + '</div>' +
      '<div class="hint" style="margin:-4px 0 4px">' + esc(t('lt.durHint') + ' ' + t('lt.posHint')) + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" id="ltSave">' + icon('star') + esc(t('lt.save')) + '</button>' +
      '<button class="btn outline" id="ltGo" data-busy-lock' + (needsAe || !m ? ' disabled' : '') + '>' + icon('user') + esc(t('lt.insert')) + '</button></div>' +
      '<div class="hint" style="margin-top:6px">' + esc(t('lt.insertHint')) + '</div>';

    this.renderLtGrid(root);
    $('#ltQ', box).addEventListener('input', debounce(function () { self.ltQ = this.value.trim(); self.ltPage = 36; self.renderLtGrid(root); }, 200));
    $('#ltImport', box).onclick = function () { self.ltImport(root); };
    $('#ltFolder', box).onclick = function () { pickPath({ folder: true, title: t('lib.addFolder') }).then(function (p) { if (!p) return; var l = (S.v.mogrtFolders || []).slice(); if (l.indexOf(p) < 0) l.push(p); S.set({ mogrtFolders: l }); self.ltOnly = false; toast('', t('lib.scanning')); Lib.scan('mogrt'); }); };
    if ($('#ltNameField', box)) $('#ltNameField', box).onchange = function () { self.setLt({ nameField: this.value }); };
    if ($('#ltRoleField', box)) $('#ltRoleField', box).onchange = function () { self.setLt({ roleField: this.value }); self.renderLt(root); };
    $('#ltPos', box).onchange = function () { self.setLt({ position: this.value }); };
    $('#ltName', box).oninput = function () { self.setLt({ name: this.value }); };
    $('#ltRole', box).oninput = function () { self.setLt({ role: this.value }); };
    W.bindSteppers(box, function (id, v) { if (id === 'ltDur') self.setLt({ dur: Math.max(1, Math.min(60, v || 5)) }); });
    $$('[data-ltp]', box).forEach(function (b) {
      b.onclick = function (e) {
        var i = Number(b.getAttribute('data-ltp')), list = (S.v.ltPeople || []).slice();
        if (e.target.closest('[data-ltx]')) { list.splice(i, 1); S.set({ ltPeople: list }); self.renderLt(root); return; }
        var pp = list[i]; if (!pp) return;
        self.setLt({ name: pp.name, role: pp.role || '' }); self.renderLt(root);
      };
    });
    $('#ltSave', box).onclick = function () {
      var cur = self.lt(), nm = String(cur.name || '').trim();
      if (!nm) { toast('warn', t('err.NO_LT_NAME')); return; }
      var list = (S.v.ltPeople || []).filter(function (pp) { return pp.name.toLowerCase() !== nm.toLowerCase(); });
      list.unshift({ name: nm, role: String(cur.role || '').trim() });
      S.set({ ltPeople: list.slice(0, 30) });
      toast('ok', t('lt.saved', { name: nm }));
      self.renderLt(root);
    };
    $('#ltGo', box).onclick = function () {
      var cur = self.lt();
      confirmModify().then(function (go) {
        if (!go) return;
        task(root, 'capProg', function (ctl) {
          ctl && ctl.msg && ctl.msg(t('lt.inserting'));
          return Undo.wrap('captions', function () { return Ops.createLowerThird(cur); }, { label: t('undo.lt') }).then(function (r) {
            toast('ok', t('lt.done', { name: cur.name }) + (r && r.raised && r.captions ? ' — ' + t('lt.raisedNote') : ''));
          });
        });
      });
    };
  },

  /* ---------------- 1. ARQUIVO ---------------- */
  renderFile: function (root) {
    var tr = Engine && Engine.lastTranscript(), self = this, el = $('#capFile', root);
    var name = tr && tr.file ? String(tr.file).split(/[\\/]/).pop() : '';
    var dur = tr && tr.segments.length ? tr.segments[tr.segments.length - 1].end : 0;
    el.innerHTML = this.acc('file', 'upload', t('cap.s1'),
      (tr ? '<div class="filebox"><div class="fileic">' + icon('file') + '</div><div class="grow"><b>' + esc(name || t('cap.fromTx')) + '</b><small>' + esc(t('cap.fileInfo', { n: tr.segments.length, w: tr.words.length, d: fmtDur(dur) })) + '</small></div>' +
        '<button class="btn" id="capPick">' + esc(t('cap.change')) + '</button><button class="btn ghost" id="capClear" aria-label="x">' + icon('x') + '</button></div>'
        : '<div class="drop" id="capDrop" role="button" tabindex="0">' + icon('upload') + '<b>' + esc(t('cap.drop')) + '</b><small>' + esc(t('cap.dropSub')) + '</small></div>') +
      '<div class="hint">' + esc(t('cap.srtHint')) + '</div>', tr ? esc(name || t('cap.fromTx')) : '.srt · .vtt · .csv');
    var drop = $('#capDrop', el);
    if (drop) {
      drop.onclick = function () { self.pickFile(root); };
      drop.onkeydown = function (e) { if (e.key === 'Enter') self.pickFile(root); };
    }
    if ($('#capPick', el)) $('#capPick', el).onclick = function () { self.pickFile(root); };
    if ($('#capClear', el)) $('#capClear', el).onclick = function () { Engine.clearTranscript(); self.blocks = null; self.renderFile(root); self.renderText(root); self.refreshCount(root); };
    // arrastar e soltar em qualquer lugar da aba
    if (!root._dnd) {
      root._dnd = true;
      root.addEventListener('dragover', function (e) { e.preventDefault(); var d = $('#capDrop', root); if (d) d.classList.add('over'); });
      root.addEventListener('dragleave', function () { var d = $('#capDrop', root); if (d) d.classList.remove('over'); });
      root.addEventListener('drop', function (e) {
        e.preventDefault();
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f && f.path) self.loadFile(root, f.path);
        else if (f) toast('warn', t('cap.dropNoPath'));
      });
    }
  },
  pickFile: function (root) {
    var self = this;
    pickPath({ title: t('footer.importSrt'), types: ['srt', 'vtt', 'csv'] }).then(function (p) { if (p) self.loadFile(root, p); });
  },
  loadFile: function (root, p) {
    if (!/\.(srt|vtt|csv)$/i.test(p)) { toast('err', t('err.SRT_INVALID')); return; }
    try {
      if (Engine.setFps && App.seq) Engine.setFps(App.seq.fps);
      var tr = Engine.transcriptFromSrt(p);
      toast('ok', t('tx.loaded', { n: tr.segments.length, w: tr.words.length }));
    } catch (e) { showError(e); return; }
    this.blocks = null;
    this.renderFile(root); this.renderText(root); this.refreshCount(root);
  },

  /* ---------------- 2. TEXTO ---------------- */
  renderText: function (root) {
    var el = $('#capText', root), self = this, p = this.proc();
    var tr = Engine && Engine.lastTranscript();
    if ($('#capRe', root)) this.renderRe(root);
    if (!tr) { el.innerHTML = ''; return; }
    if (!this.blocks) this.blocks = Engine.processCaptions(tr, Ops.captionOpts());
    var b = this.blocks;
    el.innerHTML = this.acc('text', 'title', t('cap.s2'),
      '<div class="seg" style="margin-bottom:10px"><button data-mode="original" class="' + (p.mode === 'original' ? 'on' : '') + '">' + esc(t('cap.mode.original')) + '</button><button data-mode="reflow" class="' + (p.mode === 'reflow' ? 'on' : '') + '">' + esc(t('cap.mode.reflow')) + '</button></div>' +
      (p.mode === 'reflow' ?
        W.slider('cpChars', t('cap.maxChars'), 6, 80, 1, p.maxChars, null, 'cap.maxChars.tip') +
        '<div class="row"><div class="grow">' + W.field(t('cap.lines'), W.select('cpLines', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], p.lines)) + '</div>' +
        '<div class="grow">' + W.field(t('cap.maxDur'), W.stepper('cpDur', Number(p.maxDur).toFixed(1), 's', 0.5, 0.5)) + '</div>' +
        '<div class="grow">' + W.field(t('cap.minPause'), W.stepper('cpPause', Number(p.minPause).toFixed(2), 's', 0.05, 0), null, 'cap.minPause.tip') + '</div></div>' +
        W.toggle('cpSingle', p.singleWord, t('cap.singleWord'), t('cap.singleWordSub'))
        : '<div class="hint" style="margin-top:-4px;margin-bottom:6px">' + esc(t('cap.originalHint')) + '</div>') +
      W.toggle('cpPunct', p.removePunct, t('cap.removePunct')) +
      W.toggle('cpBreaks', p.removeBreaks, t('cap.removeBreaks')) +
      W.toggle('cpUpper', p.uppercase, t('cap.uppercase')) +
      '<div class="label" style="margin-top:10px">' + esc(t('cap.preview', { n: b.length })) + '</div><div class="list" id="capList">' + b.map(function (x, i) {
        return '<div class="li"><span class="tm" data-t="' + x.start + '">' + fmtTime(x.start) + '</span><span class="nm" contenteditable="true" data-i="' + i + '" spellcheck="false" style="user-select:text">' + esc(x.text.replace(/\n/g, ' / ')) + '</span></div>';
      }).join('') + '</div><div class="hint">' + esc(t('cap.editHint')) + '</div>', esc(t('cap.blocks', { n: b.length })));
    var redo = function () { self.blocks = null; self.renderText(root); self.refreshCount(root); };
    $$('[data-mode]', el).forEach(function (bt) { bt.onclick = function () { self.setProc({ mode: bt.getAttribute('data-mode') }); redo(); }; });
    if ($('#cpChars', el)) W.bindSlider(el, 'cpChars', null, debounce(function (v) { self.setProc({ maxChars: v }); redo(); }, 250));
    if ($('#cpLines', el)) $('#cpLines', el).onchange = function () { self.setProc({ lines: Number(this.value) }); redo(); };
    W.bindSteppers(el, function (id, v) { if (id === 'cpDur') self.setProc({ maxDur: v }); if (id === 'cpPause') self.setProc({ minPause: v }); redo(); });
    [['cpSingle', 'singleWord'], ['cpPunct', 'removePunct'], ['cpBreaks', 'removeBreaks'], ['cpUpper', 'uppercase']].forEach(function (x) {
      var c = $('#' + x[0], el); if (c) c.onchange = function () { var o = {}; o[x[1]] = c.checked; self.setProc(o); redo(); };
    });
    $$('[contenteditable]', el).forEach(function (s) {
      s.onblur = function () { var b2 = self.blocks[Number(s.getAttribute('data-i'))]; b2.text = s.textContent.replace(/ \/ /g, '\n'); b2.lines = b2.text.split('\n'); };
    });
    $$('[data-t]', el).forEach(function (s) { s.onclick = function () { Host.call('setCTI', { time: Number(s.getAttribute('data-t')) }).catch(showError); }; });
  },

  /* ---------------- 3. ESTILO ---------------- */
  renderStyle: function (root) {
    var el = $('#capStyle', root), st = this.style(), self = this;
    var cur = st.source === 'native' ? t('cap.src.native') : st.source === 'timeline' && st.timeline ? st.timeline.name : (Lib.mogrt.find(function (m) { return m.path === st.mogrt; }) || {});
    if (typeof cur !== 'string') cur = cur.title || cur.name || '';
    el.innerHTML = this.acc('style', 'mogrt', t('cap.s3'),
      '<div class="seg" style="margin-bottom:10px"><button data-src="library" class="' + (st.source === 'library' ? 'on' : '') + '">' + esc(t('cap.src.library')) + '</button><button data-src="timeline" class="' + (st.source === 'timeline' ? 'on' : '') + '">' + esc(t('cap.src.timeline')) + '</button><button data-src="native" class="' + (st.source === 'native' ? 'on' : '') + '">' + esc(t('cap.src.native')) + '</button></div>' +
      '<div id="capStyleBody"></div>', cur ? esc(cur) : '');
    $$('[data-src]', el).forEach(function (b) { b.onclick = function () { self.setStyle({ source: b.getAttribute('data-src') }); self.renderStyle(root); self.renderWhere(root); self.refreshCount(root); }; });
    var body = $('#capStyleBody', el);
    if (st.source === 'native') body.innerHTML = '<div class="note">' + icon('info') + '<span>' + esc(t('cap.nativeHint')) + '</span></div>';
    else if (st.source === 'timeline') this.renderTimelineStyle(root, body);
    else this.renderLibraryStyle(root, body);
  },

  /* biblioteca: grade + controles do template escolhido */
  renderLibraryStyle: function (root, body) {
    var oldGrid = $('#mgGrid', body), keepTop = oldGrid ? oldGrid.scrollTop : 0, mainEl = $('#main'), keepMain = mainEl ? mainEl.scrollTop : 0;
    setTimeout(function () { var g = $('#mgGrid', body); if (g && keepTop) g.scrollTop = keepTop; if (mainEl) mainEl.scrollTop = keepMain; }, 0);
    var self = this, st = this.style();
    if (!this.msel) this.msel = st.mogrt || null;
    // pastas da pasta packs (Moght): uma linha com as pastas principais e, se houver, uma com as subpastas
    // pastas escolhidas pelo usuário viram um grupo com o nome da pasta; as subpastas ficam na 2ª linha
    var extra = (S.v.mogrtFolders || []).map(function (f) { return String(f).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase(); });
    var isExtra = function (m) { return extra.indexOf(String(m.root || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()) >= 0; };
    var rootName = function (m) { return String(m.root || '').split(/[\\/]/).filter(Boolean).pop() || ''; };
    var parts = function (m) { var p = String(m.folder || '').split('/').filter(Boolean); return isExtra(m) ? [rootName(m)].concat(p) : p; };
    var gOf = function (m) { var p = parts(m); return p.length ? p[0] : ''; };
    var sOf = function (m) { return parts(m).slice(1).join(' / '); };
    var groups = {}, order = [];
    Lib.mogrt.forEach(function (m) {
      var g = gOf(m), k = g.toLowerCase();
      if (!groups[k]) { groups[k] = { label: g || t('mg.loose'), n: 0, subs: {}, extra: isExtra(m) ? m.root : null }; order.push(k); }
      groups[k].n++;
      var sb = sOf(m); if (sb) groups[k].subs[sb] = (groups[k].subs[sb] || 0) + 1;
    });
    order.sort(function (x, y) { return groups[x].label.localeCompare(groups[y].label, undefined, { numeric: true }); });
    if (this.mfolder === undefined) this.mfolder = S.v.capFolder || 'all';
    if (this.mfolder !== 'all' && !groups[this.mfolder]) this.mfolder = 'all';
    var g = this.mfolder !== 'all' ? groups[this.mfolder] : null;
    var subs = g ? Object.keys(g.subs).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }) : [];
    if (!g || !g.subs[this.msub]) this.msub = '';
    var list = Lib.mogrt.filter(function (m) {
      if (self.mfolder !== 'all' && gOf(m).toLowerCase() !== self.mfolder) return false;
      if (self.msub && sOf(m) !== self.msub) return false;
      if (self.mq && (m.name + ' ' + (m.title || '') + ' ' + m.folder).toLowerCase().indexOf(self.mq) < 0) return false;
      if (self.morigin === 'pr' && m.ae) return false;
      if (self.morigin === 'ae' && !m.ae) return false;
      return true;
    });
    this.mpage = this.mpage || 60;
    var sel = Lib.mogrt.find(function (m) { return m.path === self.msel; });
    body.innerHTML =
      '<div class="chips folders" style="margin-bottom:6px"><button class="chip' + (self.mfolder === 'all' ? ' on' : '') + '" data-mf="all">' + icon('grid') + esc(t('lib.all')) + '<span class="c">' + Lib.mogrt.length + '</span></button>' +
        order.map(function (k) { return '<button class="chip' + (self.mfolder === k ? ' on' : '') + '" data-mf="' + esc(k) + '"' + (groups[k].extra ? ' data-tip="' + esc(groups[k].extra) + '"' : '') + '>' + icon('folder') + esc(groups[k].label) + '<span class="c">' + groups[k].n + '</span>' + (groups[k].extra ? '<span class="x" data-mrm="' + esc(groups[k].extra) + '" data-tip-key="mg.removeFolder">×</span>' : '') + '</button>'; }).join('') + '</div>' +
      (subs.length ? '<div class="chips subfolders" style="margin:0 0 8px 14px"><button class="chip' + (!self.msub ? ' on' : '') + '" data-ms="">' + esc(t('lib.all')) + '</button>' + subs.map(function (sb) { return '<button class="chip' + (self.msub === sb ? ' on' : '') + '" data-ms="' + esc(sb) + '">' + esc(sb) + '<span class="c">' + g.subs[sb] + '</span></button>'; }).join('') + '</div>' : '') +
      this.originChips() +
      this.fontsNote() +
      '<div class="row" style="margin-bottom:8px"><label class="search grow">' + icon('search') + '<input id="mgQ" type="search" placeholder="' + esc(t('mg.searchPh')) + '" value="' + esc(this.mq) + '"></label>' +
        '<button class="btn" id="mgAdd" data-tip-key="lib.addFolder">' + icon('plus') + '</button><button class="btn" id="mgScan" data-tip-key="lib.rescan">' + icon('refresh') + '</button>' + W.sizeCtl('mgSize') + '</div>' +
      (list.length ? '<div class="mgrid" id="mgGrid">' + list.slice(0, this.mpage).map(function (m) { return self.mogrtCard(m, true); }).join('') +
        (list.length > this.mpage ? '<button class="btn ghost mg-more" id="mgMore">' + esc(t('mg.more', { n: list.length - this.mpage })) + '</button>' : '') + '</div>' : W.empty(Lib.mogrt.length ? t('search.none', { q: this.mq }) : t('mg.empty'), Lib.mogrt.length ? '' : t('mg.emptySub'))) +
      '<div id="capParams"></div>';
    $$('[data-mf]', body).forEach(function (b) { b.onclick = function () { self.mfolder = b.getAttribute('data-mf'); self.msub = ''; self.mpage = 60; S.set({ capFolder: self.mfolder }); self.renderLibraryStyle(root, body); }; });
    $$('[data-ms]', body).forEach(function (b) { b.onclick = function () { self.msub = b.getAttribute('data-ms'); self.mpage = 60; self.renderLibraryStyle(root, body); }; });
    $$('[data-mo]', body).forEach(function (b) { b.onclick = function () { self.morigin = b.getAttribute('data-mo'); self.mpage = 60; self.renderLibraryStyle(root, body); }; });
    if ($('#mgMore', body)) $('#mgMore', body).onclick = function () { var top = $('#mgGrid', body).scrollTop; self.mpage += 120; self.renderLibraryStyle(root, body); var gr = $('#mgGrid', body); if (gr) gr.scrollTop = top; };
    W.bindSize(body, 'mgSize', 'mogrtSize', 'mgGrid', 118);
    // miniaturas só quando o card aparece
    if (this.thObs) this.thObs.disconnect();
    var grid = $('#mgGrid', body);
    if (grid) {
      this.thObs = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (!e.isIntersecting) return; var th = e.target; th.style.backgroundImage = 'url(\'' + fileUrl(th.getAttribute('data-thumb')).replace(/'/g, '%27') + '\')'; self.thObs.unobserve(th); });
      }, { root: grid, rootMargin: '200px' });
      $$('.th[data-thumb]', grid).forEach(function (th) { self.thObs.observe(th); });
    }
    $('#mgQ', body).addEventListener('input', debounce(function () { self.mq = this.value.trim().toLowerCase(); self.mpage = 60; self.renderLibraryStyle(root, body); var q = $('#mgQ', root); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250));
    $('#mgAdd', body).onclick = function () { pickPath({ folder: true, title: t('lib.addFolder') }).then(function (p) { if (!p) return; var l = (S.v.mogrtFolders || []).slice(); if (l.indexOf(p) < 0) l.push(p); S.set({ mogrtFolders: l }); toast('', t('lib.scanning')); Lib.scan('mogrt'); }); };
    $$('[data-mrm]', body).forEach(function (x) { x.onclick = function (e) {
      e.stopPropagation(); e.preventDefault();
      var f = x.getAttribute('data-mrm'), n = function (v) { return String(v).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase(); };
      S.set({ mogrtFolders: (S.v.mogrtFolders || []).filter(function (v) { return n(v) !== n(f); }) });
      self.mfolder = 'all'; Lib.scan('mogrt');
    }; });
    $('#mgScan', body).onclick = function () { toast('', t('lib.scanning')); Lib.scan('mogrt'); };
    $$('.mg', body).forEach(function (c) {
      var f = Lib.mogrt.find(function (m) { return m.path === c.getAttribute('data-path'); });
      c.onclick = function (e) {
        if (e.target.closest('.star')) return;
        self.msel = f.path;
        var lp = (S.v.capLineMap || {})[f.path] || (f.textFields || []).slice(0, 6);
        self.setStyle({ mogrt: f.path, lineProps: lp, font: (S.v.capFonts || {})[f.path] || '' });
        // só marca o card e mostra os controles: a grade não é redesenhada (não pula para o topo)
        $$('.mg', body).forEach(function (x) { x.classList.toggle('on', x === c); });
        self.renderParams(root, $('#capParams', body), f);
        self.renderWhere(root); self.refreshCount(root);
        var pb = $('#capParams', body); if (pb && pb.scrollIntoViewIfNeeded) setTimeout(function () { try { pb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 30);
      };
      if (f && f.video) {
        c.onmouseenter = function () {
          var th = $('.th', c), el;
          if (/\.gif$/i.test(f.video)) { el = document.createElement('img'); el.className = 'pv'; el.src = fileUrl(f.video); }
          else { el = document.createElement('video'); el.className = 'pv'; el.src = fileUrl(f.video); el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; }
          th.appendChild(el);
        };
        c.onmouseleave = function () { $$('.th .pv', c).forEach(function (x) { try { x.pause && x.pause(); } catch (e) {} x.remove(); }); };
      }
    });
    if (sel) this.renderParams(root, $('#capParams', body), sel);
  },

  /* Controles do template (como no painel Gráficos essenciais) */
  renderParams: function (root, box, m) {
    var self = this, st = this.style();
    var edits = (S.v.capEdits || {})[m.path] || {};
    var params = (m.params || []).filter(function (p) { return ['color', 'number', 'scale', 'bool', 'menu'].indexOf(p.kind) >= 0 && !/^highlight (start|end)$/i.test(p.name); });
    var texts = (m.params || []).filter(function (p) { return p.kind === 'text'; });
    var lp = st.lineProps || [];
    var font = texts.find(function (p) { return p.font; });
    var toHex = function (c) { return '#' + c.slice(0, 3).map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2); }).join(''); };
    var groups = {};
    params.forEach(function (p) { var g = p.group || ''; (groups[g] = groups[g] || []).push(p); });
    var ctrl = function (p) {
      var v = edits.hasOwnProperty(p.name) ? edits[p.name] : p.value, id = 'pm_' + p.id.replace(/[^a-z0-9]/gi, '');
      if (p.kind === 'color') return '<label class="pm"><span>' + esc(p.name) + '</span><input type="color" data-p="' + esc(p.name) + '" data-k="color" value="' + toHex(v || [1, 1, 1, 1]) + '"></label>';
      if (p.kind === 'bool') return '<label class="pm"><span>' + esc(p.name) + '</span><span class="toggle"><input type="checkbox" data-p="' + esc(p.name) + '" data-k="bool"' + (v ? ' checked' : '') + '><span></span></span></label>';
      if (p.kind === 'menu' && p.items) return '<label class="pm"><span>' + esc(p.name) + '</span><select class="select" data-p="' + esc(p.name) + '" data-k="menu">' + p.items.map(function (it, i) { return '<option value="' + (i + 1) + '"' + (Number(v) === i + 1 ? ' selected' : '') + '>' + esc(it) + '</option>'; }).join('') + '</select></label>';
      if (p.kind === 'scale') { var sv = Array.isArray(v) ? v[0] : v; return '<label class="pm"><span>' + esc(p.name) + ' (%)</span><input class="input num" id="' + id + '" type="number" step="1" min="1" data-p="' + esc(p.name) + '" data-k="scale" value="' + esc(sv) + '"></label>'; }
      if (p.kind === 'number') return '<label class="pm"><span>' + esc(p.name) + '</span><input class="input num" id="' + id + '" type="number" step="any" data-p="' + esc(p.name) + '" data-k="number" value="' + esc(v) + '"' + (p.min !== undefined ? ' min="' + p.min + '"' : '') + (p.max !== undefined ? ' max="' + p.max + '"' : '') + '></label>';
      return '';
    };
    var textOpts = [['', t('cap.none')]].concat(texts.map(function (p) { return [p.name, p.name]; }));
    box.innerHTML = '<div class="tpl">' +
      '<div class="tpl-h"><div class="tpl-th" style="' + (m.thumb ? 'background-image:url(\'' + fileUrl(m.thumb).replace(/'/g, '%27') + '\')' : '') + '"></div><div class="grow"><b>' + esc(m.title || m.name) + '</b><small>' + esc((m.fonts || []).join(', ') || '') + (m.aspect ? ' · ' + ({ landscape: '16:9', portrait: '9:16', square: '1:1' })[m.aspect] : '') + '</small></div>' +
        '<button class="btn ghost" id="pmReset" data-tip-key="cap.resetParams">' + icon('reset') + '</button></div>' +
      this.lineSelects('pm', texts.map(function (p) { return p.name; }), lp) +
      this.fontBlock(m, font, st) +
      Object.keys(groups).map(function (g, gi) {
        if (!g) return '<div class="pms">' + groups[g].map(ctrl).join('') + '</div>';
        var og = S.v.capPmOpen || {}, open = og.hasOwnProperty(g) ? !!og[g] : gi === 0;   // 1º grupo aberto, o resto recolhido
        return '<details class="pm-g" data-g="' + esc(g) + '"' + (open ? ' open' : '') + '><summary>' + esc(g.charAt(0) + g.slice(1).toLowerCase()) + '<em>' + groups[g].length + '</em></summary><div class="pms">' + groups[g].map(ctrl).join('') + '</div></details>';
      }).join('') +
      (!params.length ? '<div class="hint">' + esc(t('cap.noParams')) + '</div>' : '') +
      '</div>';
    var save = function () {
      var all = Object.assign({}, S.v.capEdits || {}), e = {};
      $$('[data-p]', box).forEach(function (inp) {
        var name = inp.getAttribute('data-p'), k = inp.getAttribute('data-k'), def = params.find(function (p) { return p.name === name; });
        var v;
        if (k === 'color') { var h = inp.value.replace('#', ''); v = [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255, 1]; if (toHex(def.value || [0, 0, 0]) === inp.value) return; }
        else if (k === 'bool') { v = inp.checked; if (v === !!def.value) return; }
        else { v = Number(inp.value); if (v === Number(Array.isArray(def.value) ? def.value[0] : def.value)) return; }
        e[name] = v;
      });
      all[m.path] = e;
      S.set({ capEdits: all });
      self.saveCaptionStyle();
    };
    $$('[data-p]', box).forEach(function (inp) { inp.addEventListener('change', save); });
    $$('details.pm-g', box).forEach(function (d) { d.addEventListener('toggle', function () { var og = Object.assign({}, S.v.capPmOpen || {}); og[d.getAttribute('data-g')] = d.open; S.set({ capPmOpen: og }); }); });
    this.bindLineSelects(box, 'pm', function (l) {
      var map = Object.assign({}, S.v.capLineMap || {}); map[m.path] = l; S.set({ capLineMap: map });
      self.setStyle({ lineProps: l });
    });
    this.bindFontBlock(box, m, function (ps) {
      var map = Object.assign({}, S.v.capFonts || {}); if (ps) map[m.path] = ps; else delete map[m.path]; S.set({ capFonts: map });
      self.setStyle({ font: ps }); self.saveCaptionStyle(); self.renderParams(root, box, m);
    });
    $('#pmReset', box).onclick = function () { var all = Object.assign({}, S.v.capEdits || {}); delete all[m.path]; S.set({ capEdits: all }); var fm = Object.assign({}, S.v.capFonts || {}); delete fm[m.path]; S.set({ capFonts: fm }); self.setStyle({ font: '' }); self.renderParams(root, box, m); };
  },

  /* ---------- fonte do template: escolher entre as fontes instaladas + aviso de fonte que falta ---------- */
  fontsList: function () { try { return Engine && Engine.fonts ? Engine.fonts() : []; } catch (e) { return []; } },
  fontLabel: function (ps) {
    var f = this.fontsList().find(function (x) { return x.ps === ps; });
    return f ? f.family + (f.style && !/^regular$/i.test(f.style) ? ' ' + f.style : '') : ps;
  },
  fontFamilyOf: function (ps) { var f = this.fontsList().find(function (x) { return x.ps === ps; }); return f ? f.family : String(ps || '').split('-')[0]; },
  missingFonts: function (m) {
    if (!Engine || !Engine.fontInstalled) return [];
    var list = (m.fonts || []).slice(), tp = (m.params || []).find(function (p) { return p.kind === 'text' && p.font; });
    if (tp && list.indexOf(tp.font) < 0) list.push(tp.font);
    return list.filter(function (ps) { return ps && !Engine.fontInstalled(ps); });
  },
  fontBlock: function (m, font, st) {
    var cur = st.font || '', def = font ? font.font : '', miss = this.missingFonts(m), self = this;
    var html = '';
    if (miss.length) html += '<div class="note warn">' + icon('info') + '<span>' + esc(t('cap.fontMissing', { fonts: miss.join(', ') })) +
      '<br><button class="btn sm" style="margin-top:6px" data-fontfix="tpl" data-path="' + esc(m.path) + '">' + icon('download') + esc(t('font.fix')) + '</button></span></div>';
    if (cur && Engine && Engine.fontInstalled && !Engine.fontInstalled(cur)) html += '<div class="note warn">' + icon('info') + '<span>' + esc(t('cap.fontMissingPick', { font: cur })) + '</span></div>';
    if (!font) return html;
    if (!font.fontEditable) return html + '<div class="hint">' + esc(t('cap.fontLocked')) + '</div>';
    var shown = cur || def;
    html += W.field(t('cap.font'),
      '<div class="fontpick" id="fpBox"><button class="input fp-btn" id="fpBtn" type="button" style="font-family:\'' + esc(this.fontFamilyOf(shown)) + '\', sans-serif">' + esc(cur ? this.fontLabel(cur) : t('cap.fontDefault', { font: self.fontLabel(def) })) + '</button>' +
      (cur ? '<button class="btn ghost" id="fpReset" type="button" data-tip-key="cap.fontReset">' + icon('reset') + '</button>' : '') +
      '<div class="fp-pop hidden" id="fpPop"><label class="search">' + icon('search') + '<input id="fpQ" type="search" placeholder="' + esc(t('cap.fontSearch')) + '"></label><div class="fp-list" id="fpList"></div></div></div>',
      t('cap.fontHint2'));
    return html;
  },
  bindFontBlock: function (box, m, onPick) {
    var self = this, btn = $('#fpBtn', box), pop = $('#fpPop', box);
    if (!btn) return;
    var paint = function (q) {
      var fams = {}, order = [];
      self.fontsList().forEach(function (f) { var k = f.family; if (!fams[k]) { fams[k] = []; order.push(k); } fams[k].push(f); });
      q = (q || '').toLowerCase();
      var hits = order.filter(function (k) { return !q || k.toLowerCase().indexOf(q) >= 0; }).slice(0, 150);
      $('#fpList', box).innerHTML = hits.length ? hits.map(function (k) {
        return '<div class="fp-fam"><div class="fp-name" style="font-family:\'' + esc(k) + '\', sans-serif">' + esc(k) + '</div><div class="fp-styles">' +
          fams[k].map(function (f) { return '<button type="button" class="chip" data-ps="' + esc(f.ps) + '">' + esc(f.style) + '</button>'; }).join('') + '</div></div>';
      }).join('') : W.empty(self.fontsList().length ? t('search.none', { q: q }) : t('cap.fontNone'), '');
      $$('[data-ps]', box).forEach(function (b) { b.onclick = function () { pop.classList.add('hidden'); onPick(b.getAttribute('data-ps')); }; });
    };
    btn.onclick = function () {
      var open = pop.classList.toggle('hidden') === false;
      if (open) { paint(''); setTimeout(function () { $('#fpQ', box).focus(); }, 0); }
    };
    $('#fpQ', box).addEventListener('input', debounce(function () { paint(this.value.trim()); }, 120));
    if ($('#fpReset', box)) $('#fpReset', box).onclick = function () { onPick(''); };
  },

  /*
   * Campos do template para cada linha da legenda (até 4).
   * Mostra um seletor por campo de texto que o template tem; linhas a mais vão para o último campo.
   */
  lineSelects: function (prefix, names, lp) {
    var n = Math.min(6, Math.max(1, names.length));
    var opts = [['', t('cap.none')]].concat(names.map(function (x) { return [x, x]; }));
    var html = '<div class="hint" style="margin:0 0 6px">' + esc(names.length > 1 ? t('cap.fieldsFound', { n: names.length }) : t('cap.fieldsOne')) + '</div><div class="row">';
    for (var i = 0; i < n; i++) html += '<div class="grow">' + W.field(t('cap.lineN', { n: i + 1 }), W.select(prefix + 'Line' + i, opts, lp[i] || ''), null, i === 0 ? 'cap.line1.tip' : null) + '</div>';
    html += '</div>' + W.toggle(prefix + 'Clear', S.v.capClearUnused !== false, t('cap.clearUnused'), t('cap.clearUnusedSub'));
    return html;
  },
  bindLineSelects: function (box, prefix, onSave) {
    var read = function () { var l = []; for (var i = 0; i < 6; i++) { var el = $('#' + prefix + 'Line' + i, box); if (el) l.push(el.value); } return l; };
    for (var i = 0; i < 6; i++) { var el = $('#' + prefix + 'Line' + i, box); if (el) el.onchange = function () { onSave(read()); }; }
    var c = $('#' + prefix + 'Clear', box); if (c) c.onchange = function () { S.set({ capClearUnused: this.checked }); };
  },

  /* timeline: pega fonte, cor, posição… de um MOGRT já estilizado na sequência */
  renderTimelineStyle: function (root, body) {
    var self = this, st = this.style(), tl = st.timeline;
    var colors = tl ? tl.props.filter(function (p) { return p.kind === 'color' && p.value; }).slice(0, 8) : [];
    var texts = tl ? tl.props.filter(function (p) { return p.kind === 'text'; }) : [];
    var textOpts = [['', t('cap.none')]].concat(texts.map(function (p) { return [p.name, p.name]; }));
    var lp = st.lineProps || [];
    var mogrtOpts = [['', t('cap.chooseMogrt')]].concat(Lib.mogrt.map(function (m) { return [m.path, (m.title || m.name) + (m.folder ? ' — ' + m.folder : '')]; }));
    body.innerHTML =
      '<div class="note">' + icon('info') + '<span>' + esc(t('cap.tlHow')) + '</span></div>' +
      '<button class="btn outline block" id="tlGrab">' + icon('target') + esc(t('cap.tlGrab')) + '</button>' +
      (tl ? '<div class="tpl" style="margin-top:10px"><div class="tpl-h"><div class="grow"><b>' + esc(tl.name) + '</b><small>' + esc(t('cap.tlInfo', { n: tl.props.length })) + (texts[0] && texts[0].font ? ' · ' + esc(String(texts[0].font)) : '') + '</small></div>' +
          '<div class="swatches">' + colors.map(function (c) { return '<i title="' + esc(c.name) + '" style="background:rgb(' + c.value.slice(0, 3).map(function (v) { return Math.round(v * 255); }).join(',') + ')"></i>'; }).join('') + '</div></div>' +
        W.field(t('cap.template'), W.select('tlMogrt', mogrtOpts, st.mogrt), st.mogrt ? '' : t('cap.tlPickFile')) +
        this.lineSelects('tl', texts.map(function (p) { return p.name; }), lp) +
        W.toggle('tlMotion', st.useMotion, t('cap.tlMotion'), t('cap.tlMotionSub')) + '</div>' : '');
    $('#tlGrab', body).onclick = function () {
      Host.call('mgtInfo').then(function (info) {
        // acha o .mogrt correspondente: caminho do item ou nome igual na biblioteca
        var path = /\.mogrt$/i.test(info.mogrtPath || '') ? info.mogrtPath : '';
        if (!path) {
          var nm = String(info.projectName || info.name || '').toLowerCase();
          var hit = Lib.mogrt.find(function (m) { return String(m.title || m.name).toLowerCase() === nm; }) || Lib.mogrt.find(function (m) { return nm && nm.indexOf(String(m.title || m.name).toLowerCase()) >= 0; });
          if (hit) path = hit.path;
        }
        var tx = info.props.filter(function (p) { return p.kind === 'text'; });
        self.setStyle({ timeline: info, mogrt: path || self.style().mogrt, lineProps: tx.slice(0, 6).map(function (p) { return p.name; }), motion: info.motion });
        toast('ok', t('cap.tlGrabbed', { name: info.name }));
        self.renderStyle(root); self.refreshCount(root);
      }).catch(showError);
    };
    if (tl) {
      $('#tlMogrt', body).onchange = function () { self.setStyle({ mogrt: this.value }); self.renderStyle(root); };
      this.bindLineSelects(body, 'tl', function (l) { self.setStyle({ lineProps: l }); });
      $('#tlMotion', body).onchange = function () { self.setStyle({ useMotion: this.checked }); };
    }
  },

  /* Salva o estilo final em S.v.captionStyle (usado aqui e pelo Auto Edit) */
  saveCaptionStyle: function () {
    var st = this.style(), out = { source: st.source, mogrt: st.mogrt, lineProps: st.lineProps || [] };
    if (st.source === 'library' && st.mogrt) {
      var m = Lib.mogrt.find(function (x) { return x.path === st.mogrt; });
      var edits = (S.v.capEdits || {})[st.mogrt] || {};
      out.style = { props: Object.keys(edits).map(function (name) {
        var def = m && (m.params || []).find(function (p) { return p.name === name; });
        return { name: name, kind: def ? def.kind : (Array.isArray(edits[name]) ? 'color' : typeof edits[name] === 'boolean' ? 'bool' : 'number'), value: edits[name] };
      }), font: st.font || '' };
    } else if (st.source === 'timeline' && st.timeline) {
      out.style = { props: st.timeline.props.filter(function (p) { return p.kind !== 'other'; }) };
      out.motion = st.useMotion ? st.timeline.motion : null;
    }
    S.set({ captionStyle: out });
    return out;
  },

  /* ---------------- 4. ONDE ---------------- */
  /* ---------- destaque de palavras de impacto (opcional, nasce desligado) ---------- */
  hlCfg: function () { return Object.assign({ on: false, amount: 'medium', colorOn: false, color: '#FFC400', param: '', scaleOn: false, scale: 115, upper: false, emoji: false }, S.v.capHl || {}); },
  setHl: function (patch) { S.set({ capHl: Object.assign(this.hlCfg(), patch) }); },
  colorParams: function () {
    var st = this.style();
    if (st.source === 'timeline' && st.timeline) return (st.timeline.props || []).filter(function (p) { return p.kind === 'color'; }).map(function (p) { return p.name; });
    if (st.source === 'library' && st.mogrt) {
      var m = Lib.mogrt.find(function (x) { return x.path === st.mogrt; });
      return m ? (m.params || []).filter(function (p) { return p.kind === 'color'; }).map(function (p) { return p.name; }) : [];
    }
    return [];
  },
  renderHl: function (root) {
    var el = $('#capHl', root), self = this;
    if (!el) return;
    var h = this.hlCfg(), native = this.style().source === 'native', cps = this.colorParams();
    // parâmetro de cor do template atual (o "Highlight"/"Destaque" dele, se tiver)
    var param = cps.indexOf(h.param) >= 0 ? h.param : (cps.find(function (n) { return /highlight|destaque|realce|accent|acento|resalt/i.test(n); }) || cps[0] || '');
    if (h.on && param !== h.param) { h.param = param; this.setHl({ param: param }); }
    var chips = ['low', 'medium', 'high'].map(function (k) { return '<button type="button" class="chip' + (h.amount === k ? ' on' : '') + '" data-hla="' + k + '">' + esc(t('cap.hl.a.' + k)) + '</button>'; }).join('');
    var body = W.toggle('hlOn', h.on, t('cap.hl.on')) + '<div class="hint">' + esc(t('cap.hl.lead')) + '</div>';
    if (h.on) {
      body += '<div class="cap-hl">' +
        W.field(t('cap.hl.amount'), '<div class="chips">' + chips + '</div>') +
        W.toggle('hlUpper', h.upper, t('cap.hl.upper')) +
        W.toggle('hlEmoji', h.emoji, t('cap.hl.emoji'), h.emoji ? t('cap.hl.emojiHint') : '') +
        (native ? '<div class="note">' + icon('info') + '<span>' + esc(t('cap.hl.nativeOnly')) + '</span></div>' :
          W.toggle('hlColorOn', h.colorOn, t('cap.hl.color')) +
          (h.colorOn ? (cps.length
            ? '<div class="cap-hl-row">' + W.select('hlParam', cps.map(function (n) { return [n, n]; }), param) + '<input type="color" id="hlColor" value="' + esc(h.color) + '" aria-label="' + esc(t('cap.hl.color')) + '"></div><div class="hint">' + esc(t('cap.hl.param')) + '</div>'
            : '<div class="hint">' + esc(t('cap.hl.noColor')) + '</div>') : '') +
          W.toggle('hlScaleOn', h.scaleOn, t('cap.hl.scale')) +
          (h.scaleOn ? W.slider('hlScale', t('cap.hl.size'), 105, 150, 1, h.scale, function (v) { return v + '%'; }) : '') +
          '<div class="hint">' + esc(t('cap.hl.whole')) + '</div>') +
        '<div class="cap-hl-pv" id="hlPv"></div>' +
      '</div>';
    }
    el.innerHTML = this.acc('hl', 'star', t('cap.hl.title'), body, esc(t(h.on ? 'cap.hl.sumOn' : 'cap.hl.sumOff')));
    var on = function (id, fn) { var x = $('#' + id, el); if (x) x.onchange = fn; };
    on('hlOn', function () { self.setHl({ on: this.checked }); self.renderHl(root); });
    on('hlUpper', function () { self.setHl({ upper: this.checked }); self.hlPreview(root); });
    on('hlEmoji', function () { self.setHl({ emoji: this.checked }); self.renderHl(root); });
    on('hlColorOn', function () { self.setHl({ colorOn: this.checked, param: param }); self.renderHl(root); });
    on('hlParam', function () { self.setHl({ param: this.value }); });
    on('hlColor', function () { self.setHl({ color: this.value }); self.hlPreview(root); });
    on('hlScaleOn', function () { self.setHl({ scaleOn: this.checked }); self.renderHl(root); });
    $$('[data-hla]', el).forEach(function (b) { b.onclick = function () { self.setHl({ amount: b.getAttribute('data-hla') }); self.renderHl(root); }; });
    if ($('#hlScale', el)) W.bindSlider(el, 'hlScale', function (v) { return v + '%'; }, function (v) { self.setHl({ scale: v }); });
    this.hlPreview(root);
  },
  /* prévia: quais legendas ganham destaque, com a palavra marcada */
  hlPreview: function (root) {
    var box = $('#hlPv', root);
    if (!box) return;
    var h = this.hlCfg(), tr = Engine && Engine.lastTranscript && Engine.lastTranscript();
    if (!tr) { box.innerHTML = '<div class="hint">' + esc(t('cap.hl.pvEmpty')) + '</div>'; return; }
    var blocks = this.blocks || Engine.processCaptions(tr, Ops.captionOpts());
    var out = Engine.highlightCaptions(blocks, { amount: h.amount, upper: h.upper, emoji: h.emoji });
    var hot = out.filter(function (b) { return b.hl; });
    var color = h.colorOn && !(/native/.test(this.style().source)) ? h.color : '';
    var mark = function (b) {
      var set = {}; (b.hlWords || []).forEach(function (w) { set[String(w).toLowerCase().replace(/[^\p{L}\p{N}%$]+/gu, '')] = 1; });
      return esc(b.text.replace(/\n/g, ' ')).replace(/[\p{L}\p{N}$%]+/gu, function (tok) { return set[tok.toLowerCase()] ? '<mark' + (color ? ' style="background:' + esc(color) + '"' : '') + '>' + tok + '</mark>' : tok; });
    };
    box.innerHTML = '<div class="cap-hl-pvh">' + esc(t('cap.hl.pv', { n: hot.length, t: out.length })) + '</div>' +
      hot.slice(0, 4).map(function (b) { return '<div class="cap-hl-line"><em>' + fmtTime(b.start) + '</em><span>' + mark(b) + '</span></div>'; }).join('');
  },

  renderWhere: function (root) {
    this.renderHl(root);
    var el = $('#capWhere', root), self = this, st = this.style(), s = S.v;
    var m = Lib.mogrt.find(function (x) { return x.path === st.mogrt; });
    var trackOpts = [[-1, t('cap.newTrack')]].concat((this.tracks || (App.seq ? App.seq.video : [])).filter(function (v) { return v.index >= 1; }).map(function (v) { return [v.index, 'V' + (v.index + 1) + (v.mogrts ? ' · ' + t('cap.nMogrts', { n: v.mogrts }) : v.clips ? ' · ' + t('cap.nClips', { n: v.clips }) : '')]; }));
    if (st.source === 'native') { el.innerHTML = ''; return; }
    var pos = this.pos();
    var trackSel = trackOpts.find(function (o) { return String(o[0]) === String(s.capTrack != null ? s.capTrack : -1); });
    var summary = (trackSel ? trackSel[1].split(' · ')[0] : t('cap.newTrack')) + ' · ' + t('cap.pos.' + pos.mode);
    el.innerHTML = this.acc('where', 'target', t('cap.s4'),
      W.field(t('cap.track'), W.select('cwTrack', trackOpts, s.capTrack != null ? s.capTrack : -1)) +
      W.toggle('cwAsk', s.capAskOverwrite !== false, t('cap.askOverwrite')) +
      W.field(t('cap.fit'), W.select('cwFit', [['fit', t('cap.fit.fit')], ['width', t('cap.fit.width')], ['none', t('cap.fit.none')]], s.capFit || 'fit'), t('cap.fitHint'), 'cap.fit.tip') +
      '<div id="capPosBox"></div>', esc(summary));
    $('#cwTrack', el).onchange = function () { S.set({ capTrack: Number(this.value) }); };
    $('#cwAsk', el).onchange = function () { S.set({ capAskOverwrite: this.checked }); };
    $('#cwFit', el).onchange = function () { S.set({ capFit: this.value }); };
    this.renderPos(root);
    if (!this.tracks) Host.call('mgtTracks').then(function (tr) { self.tracks = tr; self.renderWhere(root); }).catch(function () {});
  },

  /* ---------- posição da legenda (antes de aplicar), por proporção da sequência ---------- */
  pos: function () { return Object.assign({ mode: 'template', y: 0.8 }, S.v.capPos || {}); },
  setPos: function (patch) { S.set({ capPos: Object.assign(this.pos(), patch) }); },
  ASPECTS: [['landscape', '16:9', 'cap.pos.asp.landscape', 16 / 9], ['portrait', '9:16', 'cap.pos.asp.portrait', 9 / 16], ['square', '1:1', 'cap.pos.asp.square', 1], ['feed', '4:5', 'cap.pos.asp.feed', 4 / 5]],
  posY: function (pos, asp) {
    if (pos.mode === 'custom') return Math.max(0.02, Math.min(0.98, Number(pos.y) || 0.8));
    var tb = Ops.CAP_POS[asp]; return tb && tb[pos.mode] !== undefined ? tb[pos.mode] : null;
  },
  renderPos: function (root) {
    var box = $('#capPosBox', root), self = this;
    if (!box) return;
    var pos = this.pos();
    var seq = App.seq || null, seqAsp = seq && seq.width ? Ops.posAspectOf(seq.width, seq.height) : null;
    if (!this.pvAsp) this.pvAsp = seqAsp || 'landscape';
    var asp = this.pvAsp, A = this.ASPECTS.find(function (a) { return a[0] === asp; });
    var y = this.posY(pos, asp);
    var modes = ['template', 'top', 'center', 'bottom', 'custom'];
    box.innerHTML =
      W.field(t('cap.pos'), '<div class="chips" id="cwPos">' + modes.map(function (m) { return '<button type="button" class="chip' + (pos.mode === m ? ' on' : '') + '" data-pos="' + m + '">' + esc(t('cap.pos.' + m)) + '</button>'; }).join('') + '</div>', null, 'cap.pos.tip') +
      (pos.mode === 'custom' ? W.slider('cwPosY', t('cap.pos.height'), 5, 95, 1, Math.round(pos.y * 100), function (v) { return v + '%'; }) : '') +
      '<div class="cap-pos">' +
        '<div class="cap-asp" id="cwAsp">' + this.ASPECTS.map(function (a) {
          return '<button type="button" class="chip' + (a[0] === asp ? ' on' : '') + '" data-asp="' + a[0] + '">' + esc(a[1] + ' ' + t(a[2])) + (a[0] === seqAsp ? ' •' : '') + '</button>';
        }).join('') + '</div>' +
        '<div class="cap-stage"><div class="cap-frame asp-' + asp + '" id="cwFrame" style="aspect-ratio:' + A[3] + '" data-tip-key="cap.pos.drag">' +
          (asp === 'portrait' ? '<i class="cap-safe top"></i><i class="cap-safe bottom"></i><i class="cap-safe side"></i>' : '') +
          '<div class="cap-bar' + (y === null ? ' tpl' : '') + '" id="cwBar" style="top:' + ((y === null ? 0.5 : y) * 100) + '%">' + esc(y === null ? t('cap.pos.tplBar') : t('cap.pos.sample')) + '</div>' +
        '</div></div>' +
        '<div class="hint">' + esc(seqAsp ? t('cap.pos.seqIs', { a: (this.ASPECTS.find(function (a) { return a[0] === seqAsp; }) || A)[1] }) : t('cap.pos.noSeq')) + ' ' + esc(t(pos.mode === 'template' ? 'cap.pos.templateHint' : 'cap.pos.hint')) + '</div>' +
      '</div>';
    $$('[data-pos]', box).forEach(function (b) { b.onclick = function () { self.setPos({ mode: b.getAttribute('data-pos') }); self.renderWhere(root); }; });
    $$('[data-asp]', box).forEach(function (b) { b.onclick = function () { self.pvAsp = b.getAttribute('data-asp'); self.renderPos(root); }; });
    if ($('#cwPosY', box)) W.bindSlider(box, 'cwPosY', function (v) { return v + '%'; }, function (v) { self.setPos({ y: v / 100 }); var bar = $('#cwBar', box); if (bar) bar.style.top = v + '%'; });
    // clicar/arrastar na prévia: vira "Personalizado" na altura escolhida
    var frame = $('#cwFrame', box);
    frame.onmousedown = function (e) {
      e.preventDefault();
      var at = function (ev) {
        var r = frame.getBoundingClientRect(), v = Math.round(Math.max(0.05, Math.min(0.95, (ev.clientY - r.top) / r.height)) * 100);
        var bar = $('#cwBar', box); if (bar) { bar.style.top = v + '%'; bar.classList.remove('tpl'); bar.textContent = t('cap.pos.sample'); }
        return v / 100;
      };
      var last = at(e);
      var move = function (ev) { last = at(ev); };
      var up = function () {
        document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
        self.setPos({ mode: 'custom', y: last }); self.renderWhere(root);
      };
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    };
  },

  refreshCount: function (root) {
    var st = this.style(), n = this.blocks ? this.blocks.length : 0;
    var l = $('#capCreateL', root);
    if (l) l.textContent = t(st.source === 'native' ? 'cap.createNative' : 'cap.createN', { n: n });
    var b = $('#capCreate', root);
    if (b) b.disabled = !n || (st.source !== 'native' && !st.mogrt);
  },

  create: function (root, overwrite) {
    var self = this, blocks = this.blocks || [];
    if (!blocks.length) { toast('warn', t('cap.noBlocks'), t('cap.noBlocksSub')); return; }
    this.saveCaptionStyle();
    var go = function (ow) {
      task(root, 'capProg', function (ctl) {
        return Undo.wrap('captions', function () { return Ops.createCaptions(blocks, ctl, { overwrite: ow }); }, { label: t('undo.captions') }).then(function (r) {
          toast('ok', t('cap.created', { n: r.placed }));
          self.tracks = null; self.renderWhere(root);
        }).catch(function (e) {
          if (e.code === 'TRACK_BUSY') {
            return confirmBox(t('cap.busyTitle'), t('cap.busyMsg', { n: e.detail }), t('cap.overwrite')).then(function (ok) { if (ok) setTimeout(function () { go(true); }, 0); });
          }
          throw e;
        });
      });
    };
    confirmModify().then(function (ok) { if (ok) go(!!overwrite || S.v.capAskOverwrite === false); });
  },

  /* Atualizar: reaplica o estilo atual na trilha escolhida (ou colar nos clipes selecionados) */
  update: function (root, selection) {
    var cs = this.saveCaptionStyle(), self = this;
    var style = selection && this.copied ? this.copied.style : cs.style;
    var motion = selection && this.copied ? this.copied.motion : cs.motion;
    if (!style || !style.props) { toast('warn', t('cap.noStyle')); return; }
    var track = selection ? -1 : S.v.capTrack;
    if (!selection && !(track >= 1)) { toast('warn', t('cap.pickTrack')); return; }
    task(root, 'capProg', function () {
      return Undo.wrap('captions', function () { return Host.call('updateCaptions', { track: track, style: style, motion: motion }); }, { props: true, label: t('undo.capStyle') }).then(function (r) { toast('ok', t('cap.updated', { n: r.updated })); });
    });
  },
  /* ---------------- RE-TRANSCREVER ----------------
   * Troca as legendas que já estão na timeline por novas com o template escolhido agora.
   * Texto: o das legendas atuais (mantém correções feitas à mão) ou refeito da transcrição
   * (com as opções do passo 2 e a largura do novo template). */
  renderRe: function (root) {
    var el = $('#capRe', root), self = this, hasTx = !!(Engine && Engine.lastTranscript());
    if (!el) return;
    var src = hasTx ? (S.v.capReSource || 'captions') : 'captions';
    el.innerHTML = this.acc('re', 'refresh', t('cap.re.title'),
      '<p class="hint" style="margin-top:0">' + esc(t('cap.re.lead')) + '</p>' +
      W.field(t('cap.re.source'), '<div class="chips" id="capReSrc">' + ['captions', 'transcript'].map(function (k) {
        return '<button class="chip' + (src === k ? ' on' : '') + '" data-v="' + k + '"' + (k === 'transcript' && !hasTx ? ' disabled' : '') + '>' + esc(t('cap.re.src.' + k)) + '</button>';
      }).join('') + '</div>', t(src === 'transcript' ? 'cap.re.src.transcriptHint' : 'cap.re.src.captionsHint')) +
      '<div class="btns" style="margin-top:8px"><button class="btn outline" id="capReGo" data-busy-lock data-tip-key="cap.re.tip">' + icon('refresh') + esc(t('cap.re.go')) + '</button></div>');
    $$('#capReSrc .chip', el).forEach(function (b) { b.onclick = function () { if (b.disabled) return; S.set({ capReSource: b.getAttribute('data-v') }); self.renderRe(root); }; });
    $('#capReGo', el).onclick = function () { self.retranscribe(root); };
  },
  retranscribe: function (root) {
    var self = this, st = this.style();
    if (st.source === 'native' || !st.mogrt) { toast('warn', t('cap.re.noMogrt'), t('cap.re.noMogrtSub')); return; }
    this.saveCaptionStyle();
    var useTx = S.v.capReSource === 'transcript' && Engine && Engine.lastTranscript();
    Host.call('captionClips', { track: S.v.capTrack != null ? S.v.capTrack : -1, mogrt: st.mogrt }).then(function (cur) {
      var blocks;
      if (useTx) blocks = (self.blocks && self.blocks.length ? self.blocks : Ops.captionBlocks(Engine.lastTranscript()));
      else {
        // texto das legendas atuais; linha larga demais para o novo template é quebrada de novo
        var fit = Ops.templateFit(), max = fit && fit.charsFit ? fit.charsFit : 0, nl = (S.v.capProc || {}).lines || 1;
        blocks = cur.items.map(function (it) {
          var lines = it.lines.slice();
          if (max && lines.some(function (l) { return l.length > max; })) lines = self.wrap(it.text, max, Math.max(nl, lines.length));
          if ((S.v.capProc || {}).uppercase) lines = lines.map(function (l) { return l.toUpperCase(); });
          return { start: it.start, end: it.end, text: lines.join(' '), lines: lines };
        });
      }
      if (!blocks.length) { toast('warn', t('cap.noBlocks'), t('cap.noBlocksSub')); return; }
      return confirmBox(t('cap.re.confirmTitle'), t('cap.re.confirmMsg', { n: cur.items.length, track: 'V' + (cur.track + 1), m: blocks.length }), t('cap.re.go')).then(function (ok) {
        if (!ok) return;
        task(root, 'capProg', function (ctl) {
          return Undo.wrap('captions', function () {
            ctl.msg(t('cap.re.removing'));
            return Host.call('removeCaptionClips', { track: cur.track }).then(function () {
              return Ops.createCaptions(blocks, ctl, { track: cur.track, checkBusy: false, mogrtOnly: true });
            });
          }, { label: t('undo.capRe') }).then(function (r) {
            toast('ok', t('cap.re.done', { n: r.placed }));
            self.tracks = null; self.renderWhere(root);
          });
        });
      });
    }).catch(showError);
  },
  /* quebra o texto em até n linhas de no máximo max caracteres (sem cortar palavra) */
  wrap: function (text, max, n) {
    var words = String(text).split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) { if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
    if (cur) lines.push(cur);
    if (lines.length > n) { var head = lines.slice(0, n - 1); head.push(lines.slice(n - 1).join(' ')); lines = head; }
    return lines;
  },

  copyStyle: function () {
    var self = this;
    Host.call('mgtInfo').then(function (info) {
      self.copied = { style: { props: info.props.filter(function (p) { return p.kind !== 'other'; }) }, motion: info.motion };
      toast('ok', t('clone.copied', { name: info.name, n: info.props.length }));
    }).catch(showError);
  },

  /* ---------------- títulos animados ---------------- */
  titlesCard: function () {
    var s = S.v;
    var mogrtOpts = [['', t('cap.chooseMogrt')]].concat(Lib.mogrt.map(function (m) { return [m.path, (m.title || m.name) + (m.folder ? ' — ' + m.folder : '')]; }));
    return this.acc('titles', 'bolt', t('cap.titles'),
      W.field(t('cap.titleTemplate'), W.select('capTitleMogrt', mogrtOpts, s.titleMogrt)) +
      W.field(t('ae.titleDensity'), W.select('capDensity', [['low', t('density.low')], ['medium', t('density.medium')], ['high', t('density.high')]], s.titleDensity)) +
      '<div class="hint">' + esc(t('cap.titlesHint')) + '</div><div id="capTitlesPrev"></div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn" id="capTitlesPreview">' + icon('eye') + esc(t('btn.preview')) + '</button><button class="btn outline" id="capTitlesGo" data-busy-lock>' + icon('title') + esc(t('cap.createTitles')) + '</button></div>');
  },
  bindTitles: function (root) {
    $('#capTitleMogrt', root).onchange = function () { S.set({ titleMogrt: this.value }); };
    $('#capDensity', root).onchange = function () { S.set({ titleDensity: this.value }); $('#capTitlesPrev', root).innerHTML = ''; };
    $('#capTitlesPreview', root).onclick = function () {
      var tr = Engine && Engine.lastTranscript();
      if (!tr) { toast('warn', t('err.NO_TRANSCRIPT')); return; }
      var items = Engine.titles(tr, S.v.titleDensity);
      $('#capTitlesPrev', root).innerHTML = '<div class="list" style="margin-top:8px">' + (items.length ? items.map(function (x) { return '<div class="li"><span class="tm">' + fmtTime(x.start) + '</span><span class="nm">' + esc(x.text) + '</span></div>'; }).join('') : W.empty(t('cap.noTitles'), '')) + '</div>';
    };
    $('#capTitlesGo', root).onclick = function () {
      var tr = Engine && Engine.lastTranscript();
      if (!tr) { toast('warn', t('err.NO_TRANSCRIPT')); return; }
      confirmModify().then(function (go) {
        if (!go) return;
        task(root, 'capProg', function (ctl) { return Undo.wrap('captions', function () { return Ops.createTitles(tr, ctl); }, { label: t('undo.titles') }).then(function (r) { toast('ok', t('cap.titlesCreated', { n: r.placed })); }); });
      });
    };
  }
};

/* botões "Instalar fontes" (aviso do template e da biblioteca) */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-fontfix]');
  if (b && !b.disabled) { e.preventDefault(); e.stopPropagation(); Views.captions.fontFix(b); }
});
