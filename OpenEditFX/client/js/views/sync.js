/* SINCRONIZAR — alinha câmeras e áudios externos pela forma de onda (multicâmera) */
var Views = window.Views = window.Views || {};
Views.sync = {
  state: null,   // { units, frame, results, ref }

  render: function (root) {
    var s = S.v, self = this;
    root.innerHTML =
      '<p class="lead">' + esc(t('sy.lead')) + '</p>' +
      W.card('sync', t('sy.title'),
        W.toggle('sySel', s.syncSelected !== false, t('sy.onlySel'), t('sy.onlySelSub')) +
        W.toggle('syMute', !!s.syncMuteCams, t('sy.mute'), t('sy.muteSub')) +
        '<div class="btns"><button class="btn outline" id="syAnalyze" data-busy-lock>' + icon('wave') + esc(t('sy.analyze')) + '</button>' +
        '<button class="btn primary" id="syApply" data-busy-lock disabled>' + icon('sync') + esc(t('sy.apply')) + '</button></div>' +
        W.progress('syProg') + '<div id="syOut"></div>') +
      W.card('info', t('sy.mcTitle'), '<ol class="sy-steps">' + [1, 2, 3].map(function (i) { return '<li>' + esc(t('sy.mc' + i)) + '</li>'; }).join('') + '</ol>');
    $('#sySel', root).onchange = function () { S.set({ syncSelected: this.checked }); };
    $('#syMute', root).onchange = function () { S.set({ syncMuteCams: this.checked }); };
    $('#syAnalyze', root).onclick = function () { self.analyze(root); };
    $('#syApply', root).onclick = function () { self.apply(root); };
    if (this.state && this.state.results) this.list(root);
  },

  /* renderiza pelo Premiere as trilhas que precisam (quando não há ffmpeg) */
  renderTracks: function (units, ctl) {
    var need = {};
    units.forEach(function (u) { if (!u.videoOnly && u.items.some(function (it) { return it.t === 'a'; })) need[u.items.filter(function (it) { return it.t === 'a'; })[0].track] = true; });
    var tracks = Object.keys(need).map(Number), files = {};
    return Ops.wavPreset().then(function (preset) {
      if (!preset) return files;
      return tracks.reduce(function (p, tr, i) {
        return p.then(function () {
          ctl.check();
          ctl.msg(t('sy.rendering', { t: 'A' + (tr + 1), i: i + 1, n: tracks.length }));
          return Host.call('exportMixdown', { out: Engine.tmp('sync_A' + (tr + 1) + '_' + Date.now() + '.wav'), preset: preset, range: 'all', track: tr }).then(function (r) { files[tr] = r; });
        });
      }, Promise.resolve()).then(function () { return files; });
    });
  },

  /* lê o áudio de cada fonte (ffmpeg; sem ffmpeg, render de cada trilha pelo Premiere) e tira a impressão */
  listen: function (units, ctl) {
    var ff = Engine.ffmpeg();
    return (ff ? Promise.resolve({}) : this.renderTracks(units, ctl)).then(function (files) {
      units.forEach(function (u) {
        var a = u.items.filter(function (it) { return it.t === 'a'; })[0];
        if (!ff && a && files[a.track]) { u.wav = files[a.track].file; u.wavOffset = files[a.track].offset || 0; }
      });
      ctl.msg(t('sy.listening', { n: units.length }));
      return Engine.syncAnalyze(units, function (p) { ctl.pct(p); }, ctl.signal);
    });
  },

  /*
   * Etapa do Auto Edit: exatamente o mesmo fluxo da aba Sincronizar (todas as fontes da sequência,
   * referência automática, move tudo o que tiver confiança média ou alta) e guarda os arquivos sincronizados.
   * -> { synced, skipped: motivo|null, failed, low }
   */
  auto: function (ctl) {
    var self = this;
    ctl.msg(t('sy.reading'));
    return Host.call('syncUnits', { selected: false }).then(function (r) {
      var units = r.units;
      if (units.length < 2) return { synced: 0, skipped: 'single' };
      return self.listen(units, ctl).then(function (an) {
        ctl.check();
        ctl.msg(t('sy.matching'));
        var sol = Engine.syncSolve(an.ref), results = {};
        sol.results.forEach(function (x) { x.on = x.ok && x.id !== sol.ref; results[x.id] = x; });
        var st = { units: units, frame: r.frame, ref: sol.ref, results: results };
        var low = sol.results.filter(function (x) { return x.id !== sol.ref && !x.on; }).length;
        var used = units.filter(function (u) { return u.id === sol.ref || results[u.id].on; });
        self.remember(used);
        var p = self.plan(st);
        if (!p.moves.length) return { synced: 0, skipped: 'nomatch', low: low };
        ctl.msg(t('sy.moving'));
        return Host.call('syncApply', p).then(function (a) { return { synced: p.moves.length - (p.pushed ? 1 : 0), failed: a.failed, low: low, disabled: a.disabled }; });
      });
    });
  },

  analyze: function (root) {
    var self = this;
    task(root, 'syProg', function (ctl) {
      Ops.needEngine();
      ctl.msg(t('sy.reading'));
      return Host.call('syncUnits', { selected: S.v.syncSelected !== false }).then(function (r) {
        if (r.units.length < 2) { var e = new Error('SYNC_NEED_2'); e.code = 'SYNC_NEED_2'; throw e; }
        var units = r.units;
        return self.listen(units, ctl).then(function (an) {
          ctl.check();
          ctl.msg(t('sy.matching'));
          ctl.pct(null);
          self.state = { units: units, frame: r.frame, info: an.units, ref: an.ref };
          return new Promise(function (res) { setTimeout(res, 30); }).then(function () { self.solve(root, an.ref); });
        });
      });
    });
  },

  solve: function (root, ref) {
    var st = this.state;
    var r = Engine.syncSolve(ref);
    st.ref = r.ref;
    st.results = {};
    r.results.forEach(function (x) { x.on = x.ok && x.id !== r.ref; st.results[x.id] = x; });
    this.list(root);
  },

  unitById: function (id) { return this.state.units.filter(function (u) { return u.id === id; })[0]; },

  list: function (root) {
    var st = this.state, self = this, out = $('#syOut', root);
    var info = {}; (st.info || []).forEach(function (i) { info[i.id] = i; });
    var ok = 0;
    var rows = st.units.map(function (u) {
      var r = st.results[u.id] || {}, isRef = u.id === st.ref, inf = info[u.id] || {};
      if (r.ok && !isRef) ok++;
      var where = [u.vTrack, u.items.some(function (it) { return it.t === 'a'; }) ? u.track : ''].filter(Boolean).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' · ');
      var status = isRef ? '<span class="sy-lv ref">' + esc(t('sy.ref')) + '</span>'
        : r.ok ? '<span class="sy-off">' + (r.delta >= 0 ? '+' : '−') + Math.abs(r.delta).toFixed(3).replace('.', ',') + ' s</span><span class="sy-lv ' + r.level + '">' + esc(t('sy.lv.' + r.level)) + '</span>'
        : '<span class="sy-lv low">' + esc(I18N.has('sy.fail.' + r.reason) ? t('sy.fail.' + r.reason) : t('sy.fail.nomatch')) + '</span>';
      return '<div class="sy-row' + (isRef ? ' is-ref' : '') + '">' +
        '<input type="radio" name="syRef" value="' + u.id + '"' + (isRef ? ' checked' : '') + (inf.error || inf.silent ? ' disabled' : '') + ' data-tip="' + esc(t('sy.makeRef')) + '">' +
        '<input type="checkbox" class="ck" data-id="' + u.id + '"' + (r.on ? ' checked' : '') + (r.ok && !isRef ? '' : ' disabled') + '>' +
        '<span class="sy-nm"><b>' + esc(u.name) + '</b><small>' + esc(where + ' · ' + fmtTime(u.end - u.start) + (u.hasVideo ? '' : ' · ' + t('sy.audioOnly')) + (r.via ? ' · ' + t('sy.via', { n: (self.unitById(r.via) || {}).name || '' }) : '')) + '</small></span>' +
        status + '</div>';
    }).join('');
    out.innerHTML = '<section class="card" style="margin-top:10px"><div class="result"><b>' + ok + '/' + (st.units.length - 1) + '</b><span>' + esc(t('sy.found')) + '</span></div>' +
      '<div class="sy-list">' + rows + '</div><div class="hint">' + esc(t('sy.refHint')) + '</div></section>';
    $$('input[name="syRef"]', out).forEach(function (rb) {
      rb.onchange = function () {
        if (Busy.on) return;
        task(root, 'syProg', function (ctl) { ctl.msg(t('sy.matching')); return new Promise(function (res) { setTimeout(res, 30); }).then(function () { self.solve(root, rb.value); }); });
      };
    });
    $$('.ck', out).forEach(function (cb) { cb.onchange = function () { st.results[cb.getAttribute('data-id')].on = cb.checked; self.paintBtn(root); }; });
    this.paintBtn(root);
  },

  paintBtn: function (root) {
    var st = this.state, n = 0;
    if (st && st.results) Object.keys(st.results).forEach(function (k) { if (st.results[k].on) n++; });
    var b = $('#syApply', root);
    if (!b) return;
    b.disabled = !n;
    b.innerHTML = icon('sync') + esc(n ? t('sy.applyN', { n: n }) : t('sy.apply'));
  },

  /* monta os movimentos (se alguém fosse parar antes do 0, empurra tudo para a direita) */
  /* guarda os arquivos sincronizados: as trilhas deles são fala (nunca "música" no corte/ducking) */
  remember: function (units) {
    var l = (S.v.syncedPaths || []).slice();
    units.forEach(function (u) { if (u && u.path && l.indexOf(u.path) < 0) l.push(u.path); });
    S.set({ syncedPaths: l.slice(-300) });
  },

  plan: function (stIn) {
    var st = stIn || this.state, fr = st.frame || 0, moves = [], minStart = 0;
    var chosen = st.units.filter(function (u) { var r = st.results[u.id]; return r && r.on && r.ok; });
    chosen.forEach(function (u) { minStart = Math.min(minStart, u.start + st.results[u.id].delta); });
    var push = minStart < 0 ? -minStart : 0;
    if (push && fr) push = Math.ceil(push / fr - 1e-6) * fr;
    chosen.forEach(function (u) { moves.push({ delta: st.results[u.id].delta + push, snap: u.hasVideo, items: u.items }); });
    var byId = function (id) { return st.units.filter(function (u) { return u.id === id; })[0]; };
    if (push) { var ref = byId(st.ref); if (ref) moves.push({ delta: push, snap: true, items: ref.items }); }
    // áudio das câmeras: só quando há uma fonte só de áudio (gravador) entre as sincronizadas
    var disable = [];
    if (S.v.syncMuteCams) {
      var synced = chosen.concat([byId(st.ref)]).filter(Boolean);
      if (synced.some(function (u) { return !u.hasVideo; })) synced.forEach(function (u) { if (u.hasVideo) u.items.forEach(function (it) { if (it.t === 'a') disable.push(it); }); });
    }
    return { moves: moves, disable: disable, pushed: push };
  },

  apply: function (root) {
    var self = this, p = this.plan();
    if (!p.moves.length) return;
    confirmModify().then(function (go) {
      if (!go) return;
      task(root, 'syProg', function (ctl) {
        ctl.msg(t('sy.moving'));
        var st = self.state, used = st.units.filter(function (u) { return u.id === st.ref || (st.results[u.id] && st.results[u.id].on); });
        return Undo.wrap('sync', function () { return Host.call('syncApply', p); }, { props: p.disable.length > 0, label: t('undo.sync') }).then(function (r) {
          self.remember(used);
          if (r.failed) toast('warn', t('sy.partial', { n: r.moved, f: r.failed }), t('sy.partialSub'));
          else toast('ok', t('sy.done', { n: p.moves.length }), r.disabled ? t('sy.muted', { n: r.disabled }) : '');
          self.state = null; $('#syOut', root).innerHTML = ''; self.paintBtn(root);
        });
      });
    });
  }
};
