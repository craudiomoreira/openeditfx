/*
 * B-ROLL DA PASTA — imagens de apoio tiradas das pastas do próprio usuário.
 * A fala diz "praia" -> entra por cima do vídeo um clipe cujo nome (ou pasta) tem "praia".
 * Usa a transcrição. Mostra a lista para conferir e trocar o clipe antes de inserir.
 */
var Views = window.Views = window.Views || {};
Views.broll = {
  list: null,
  files: null,

  folders: function () { return (S.v.brollFolders || []).slice(); },
  opts: function () {
    return { folders: this.folders(), dur: Number(S.v.brollDur) || 3, minGap: S.v.brollGap != null ? Number(S.v.brollGap) : 8, max: Number(S.v.brollMax) || 40 };
  },
  base: function (p) { return String(p).split(/[\\/]/).pop(); },

  render: function (root) {
    var self = this, tr = Engine && Engine.lastTranscript && Engine.lastTranscript();
    var F = this.folders(), o = this.opts();
    root.innerHTML =
      '<p class="lead">' + esc(t('br.lead')) + '</p>' +
      '<div class="note" style="margin-bottom:10px">' + icon('info') + '<span>' + esc(t('br.example')) + '</span></div>' +
      (tr && tr.words && tr.words.length ? '' :
        '<div class="note warn" style="margin-bottom:10px">' + icon('info') + '<span>' + esc(t('br.needTx')) +
        '<br><button class="btn sm" style="margin-top:6px" id="brGoTx">' + icon('mic') + esc(t('br.goTx')) + '</button></span></div>') +
      W.card('folder', t('br.folders'),
        '<div class="br-folders">' + (F.length ? F.map(function (p, i) {
          return '<div class="br-folder"><span class="br-path" title="' + esc(p) + '">' + esc(p) + '</span>' +
            '<button class="btn sm ghost" data-brdel="' + i + '" data-tip="' + esc(t('br.remove')) + '">' + icon('x') + '</button></div>';
        }).join('') : '<div class="hint">' + esc(t('br.noFolders')) + '</div>') + '</div>' +
        '<div class="btns" style="margin-top:8px"><button class="btn" id="brAdd">' + icon('plus') + esc(t('br.add')) + '</button>' +
        (F.length ? '<button class="btn ghost" id="brRescan">' + icon('refresh') + esc(t('lib.rescan')) + '</button>' : '') + '</div>' +
        '<div class="hint" id="brCount" style="margin-top:6px"></div>' +
        '<div class="hint" style="margin-top:6px">' + esc(t('br.namingTip')) + '</div>') +
      W.card('gear', t('br.options'),
        W.slider('brDur', t('br.dur'), 1, 10, 0.5, o.dur, function (v) { return v + ' s'; }) +
        W.slider('brGap', t('br.gap'), 0, 30, 1, o.minGap, function (v) { return v + ' s'; }, 'br.gap.tip') +
        W.slider('brMax', t('br.max'), 1, 100, 1, o.max) +
        W.toggle('brMute', S.v.brollMute !== false, t('br.mute'), t('br.muteSub')) +
        W.toggle('brFill', S.v.brollFill !== false, t('br.fill'), t('br.fillSub'))) +
      '<div class="btns" style="margin-top:10px"><button class="btn outline" id="brFind" data-busy-lock' + (tr && F.length ? '' : ' disabled') + '>' + icon('search') + esc(t('br.find')) + '</button></div>' +
      W.progress('brProg') +
      '<div id="brOut"></div>';
    if ($('#brGoTx', root)) $('#brGoTx', root).onclick = function () { App.go('transcribe'); };
    $('#brAdd', root).onclick = function () {
      pickPath({ folder: true, title: t('br.add') }).then(function (p) {
        if (!p) return; var l = self.folders(); if (l.indexOf(p) < 0) l.push(p);
        S.set({ brollFolders: l }); self.list = null; self.render(root);
      });
    };
    if ($('#brRescan', root)) $('#brRescan', root).onclick = function () { self.count(root, true); };
    $$('[data-brdel]', root).forEach(function (b) {
      b.onclick = function () { var l = self.folders(); l.splice(Number(b.getAttribute('data-brdel')), 1); S.set({ brollFolders: l }); self.list = null; self.render(root); };
    });
    var re = debounce(function () { if (self.list) self.find(root); }, 300);
    W.bindSlider(root, 'brDur', function (v) { return v + ' s'; }, function (v) { S.set({ brollDur: v }); re(); });
    W.bindSlider(root, 'brGap', function (v) { return v + ' s'; }, function (v) { S.set({ brollGap: v }); re(); });
    W.bindSlider(root, 'brMax', null, function (v) { S.set({ brollMax: v }); re(); });
    $('#brMute', root).onchange = function () { S.set({ brollMute: this.checked }); };
    $('#brFill', root).onchange = function () { S.set({ brollFill: this.checked }); };
    $('#brFind', root).onclick = function () { self.find(root, true); };
    if (F.length) this.count(root, false);
    if (this.list) this.renderList(root);
  },

  count: function (root, force) {
    var el = $('#brCount', root);
    try {
      var files = Engine.brollScan(this.folders(), force);
      var v = files.filter(function (f) { return f.kind === 'video'; }).length;
      if (el) el.textContent = t('br.count', { v: v, i: files.length - v });
      if (force) toast('', t('br.count', { v: v, i: files.length - v }));
    } catch (e) { if (el) el.textContent = ''; }
  },

  find: function (root, rescan) {
    var o = this.opts(); o.rescan = !!rescan;
    try { this.list = Engine.brollPlan(null, o); }
    catch (e) { showError(e); return; }
    if (rescan) this.count(root, false);
    this.renderList(root);
    if (!this.list.length) toast('', t('br.none'));
  },

  preview: function (p) {
    var u = fileUrl(p);
    if (/\.(mp4|mov|m4v|webm)$/i.test(p)) return '<video class="br-pv" src="' + esc(u) + '" muted loop playsinline preload="metadata"></video>';
    if (/\.(jpe?g|png|bmp|gif)$/i.test(p)) return '<img class="br-pv" src="' + esc(u) + '">';
    return '<div class="br-pv br-pv-x">' + icon('folder') + '</div>';
  },

  renderList: function (root) {
    var self = this, out = $('#brOut', root), L = this.list || [];
    if (!out) return;
    if (!L.length) { out.innerHTML = '<div class="hint" style="margin-top:10px">' + esc(t('br.none')) + '</div>'; return; }
    var nOn = L.filter(function (x) { return x.on; }).length;
    out.innerHTML =
      '<div class="rt-head"><b>' + esc(t('br.found', { n: L.length })) + '</b><span class="hint">' + esc(t('br.reviewHint')) + '</span></div>' +
      '<div class="rt-list">' + L.map(function (x, i) {
        var ctx = esc(x.context).replace('[' + esc(x.word), '<mark>' + esc(x.word)).replace(/\]/, '</mark>');
        var alts = (x.alts || [x.path]);
        return '<div class="rt-item br-item' + (x.on ? ' on' : '') + '">' +
          '<label class="toggle"><input type="checkbox" data-bc="' + i + '"' + (x.on ? ' checked' : '') + '><span></span></label>' +
          self.preview(x.path) +
          '<div class="rt-body">' +
            '<div class="rt-meta"><span class="rt-time">' + esc(fmtTime(x.start)) + '</span><span class="rt-tag">' + esc(x.word) + '</span>' +
              '<span class="rt-dur">' + esc(x.dur) + ' s</span></div>' +
            '<div class="br-ctx">' + ctx + '</div>' +
            (alts.length > 1 ? '<select class="select br-sel" data-bs="' + i + '">' + alts.map(function (p) {
              return '<option value="' + esc(p) + '"' + (p === x.path ? ' selected' : '') + '>' + esc(self.base(p)) + '</option>';
            }).join('') + '</select>' : '<div class="hint br-file" title="' + esc(x.path) + '">' + esc(self.base(x.path)) + '</div>') +
          '</div>' +
          '<button class="btn sm ghost" data-bgo="' + i + '" data-tip="' + esc(t('br.goTip')) + '">' + icon('play') + '</button>' +
        '</div>';
      }).join('') + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn primary" id="brPlace" data-busy-lock' + (nOn ? '' : ' disabled') + '>' + icon('image') + esc(t('br.place', { n: nOn })) + '</button></div>' +
      '<div class="hint" style="margin-top:6px">' + esc(t('br.placeHint')) + '</div>';
    $$('[data-bc]', out).forEach(function (cb) {
      cb.onchange = function () { self.list[Number(cb.getAttribute('data-bc'))].on = cb.checked; self.renderList(root); };
    });
    $$('[data-bs]', out).forEach(function (sel) {
      sel.onchange = function () { var x = self.list[Number(sel.getAttribute('data-bs'))]; x.path = sel.value; self.renderList(root); };
    });
    $$('[data-bgo]', out).forEach(function (b) {
      b.onclick = function () { var x = self.list[Number(b.getAttribute('data-bgo'))]; Host.call('setCTI', { time: Math.max(0, x.start - 1) }).catch(showError); };
    });
    $$('video.br-pv', out).forEach(function (v) {
      v.onmouseenter = function () { try { v.play(); } catch (e) {} };
      v.onmouseleave = function () { try { v.pause(); } catch (e) {} };
    });
    $('#brPlace', out).onclick = function () { self.place(root); };
  },

  place: function (root) {
    var self = this, sel = (this.list || []).filter(function (x) { return x.on; });
    if (!sel.length) return;
    var args = {
      items: sel.map(function (x) { return { path: x.path, start: x.start, dur: x.dur }; }),
      mute: S.v.brollMute !== false, fit: S.v.brollFill !== false ? 'cover' : 'none'
    };
    task(root, 'brProg', function (ctl) {
      ctl && ctl.msg && ctl.msg(t('br.placing'));
      return Undo.wrap('broll', function () { return Host.call('placeBroll', args); }, { label: t('undo.broll') }).then(function (r) {
        r = r || {};
        toast('ok', t('br.done', { n: r.placed || 0 }), r.missing ? t('br.missing', { n: r.missing }) : '');
        self.list = null; $('#brOut', root).innerHTML = '';
      });
    });
  }
};
