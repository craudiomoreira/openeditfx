/* AUTO CUT — detecta pontos de corte (pausas, frases, cenas), mostra a lista e aplica */
var Views = window.Views = window.Views || {};
Views.cuts = {
  cuts: null, analyzed: null,

  render: function (root) {
    var s = S.v, self = this;
    root.innerHTML =
      '<p class="lead">' + esc(t('cut.lead')) + '</p>' +
      '<div class="grid2">' +
      W.card('scissors', t('cut.detect'),
        W.field(t('cut.mode'), W.select('cutMode', [['pauses', t('cut.mode.pauses')], ['phrases', t('cut.mode.phrases')], ['scenes', t('cut.mode.scenes')]], s.cutMode), null, 'cut.mode.tip') +
        W.slider('cutSens', t('cut.sensitivity'), 1, 10, 1, s.cutSensitivity, null, 'cut.sensitivity.tip') +
        '<div id="cutSceneBox">' + W.slider('cutScene', t('cut.sceneThr'), 0.15, 0.7, 0.05, s.sceneThreshold, function (v) { return Number(v).toFixed(2); }, 'cut.sceneThr.tip') + '</div>') +
      W.card('target', t('cut.precision'),
        W.field(t('cut.minPause'), W.stepper('cutMinPause', Number(s.minPause).toFixed(2), 's', 0.05)) +
        W.field(t('cut.minClip'), W.stepper('cutMinClip', Number(s.minClip).toFixed(1), 's', 0.5), t('cut.minClipHint')) +
        W.field(t('sil.padding'), '<div class="row">' + W.stepper('cutPadB', s.cutPadBefore, t('sil.before'), 10) + W.stepper('cutPadA', s.cutPadAfter, t('sil.after'), 10) + '</div>', t('cut.paddingHint'))) +
      '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn outline" id="cutAnalyze" data-busy-lock>' + icon('wave') + esc(t('cut.analyze')) + '</button></div>' +
      W.progress('cutProg') + '<div id="cutOut"></div>';

    var showScene = function () { $('#cutSceneBox', root).classList.toggle('hidden', S.v.cutMode !== 'scenes'); };
    showScene();
    $('#cutMode', root).onchange = function () { S.set({ cutMode: this.value }); showScene(); self.cuts = null; $('#cutOut', root).innerHTML = ''; };
    W.bindSlider(root, 'cutSens', null, function (v) { S.set({ cutSensitivity: v }); self.recompute(root); });
    W.bindSlider(root, 'cutScene', function (v) { return Number(v).toFixed(2); }, function (v) { S.set({ sceneThreshold: v }); });
    W.bindSteppers(root, function (id, v) {
      var m = { cutMinPause: 'minPause', cutMinClip: 'minClip', cutPadB: 'cutPadBefore', cutPadA: 'cutPadAfter' }; var p = {}; p[m[id]] = v; S.set(p); self.recompute(root);
    });
    $('#cutAnalyze', root).onclick = function () { self.analyze(root); };
    if (this.cuts) this.list(root);
  },

  /* posição do corte dentro da pausa: depois do fim da fala + padding, antes da volta - padding */
  place: function (c) {
    if (!c.pause) return c.time;
    var a = c.time - c.pause / 2 + S.v.cutPadAfter / 1000, b = c.time + c.pause / 2 - S.v.cutPadBefore / 1000;
    return b > a ? (a + b) / 2 : c.time;
  },

  recompute: function (root) {
    if (!this.analyzed || S.v.cutMode !== 'pauses' || !Engine) return;
    var r = Engine.pauses({ sensitivity: S.v.cutSensitivity, minPause: S.v.minPause, minClip: S.v.minClip, offset: this.analyzed.offset });
    var self = this;
    this.cuts = r.cuts.map(function (c) { return { time: self.place(c), reason: 'pause', pause: c.pause, on: true }; });
    this.list(root);
  },

  analyze: function (root) {
    var self = this, mode = S.v.cutMode;
    task(root, 'cutProg', function (ctl) {
      if (mode === 'pauses') {
        return Ops.analyze({ range: 'all', track: S.v.silenceTrack }, ctl).then(function (a) { self.analyzed = a; self.recompute(root); });
      }
      if (mode === 'phrases') {
        return Promise.resolve().then(function () { return Ops.needTranscript(); }).then(function (tr2) {
          var segs = tr2.segments, out = [], last = -1e9;
          for (var i = 1; i < segs.length; i++) {
            var tm = (segs[i - 1].end + segs[i].start) / 2;
            if (tm - last >= S.v.minClip) { out.push({ time: tm, reason: 'phrase', label: segs[i].text.slice(0, 40), on: true }); last = tm; }
          }
          self.cuts = out; self.list(root);
        });
      }
      // cenas (ffmpeg)
      ctl.msg(t('cut.scanning'));
      return Host.call('videoClips', { track: 0 }).then(function (clips) {
        if (!clips.length) { var e = new Error('NO_VIDEO'); e.code = 'NO_VIDEO'; throw e; }
        return Engine.sceneCuts(clips, S.v.sceneThreshold, ctl.signal, function (p) { ctl.pct(p); });
      }).then(function (cuts) { self.cuts = cuts.map(function (c) { c.on = true; return c; }); self.list(root); });
    });
  },

  list: function (root) {
    var out = $('#cutOut', root), cuts = this.cuts || [], self = this;
    var n = cuts.filter(function (c) { return c.on; }).length;
    out.innerHTML = '<section class="card" style="margin-top:10px"><div class="result"><b>' + cuts.length + '</b><span>' + esc(t('cut.found')) + '</span></div>' +
      '<div class="list">' + (cuts.length ? cuts.map(function (c, i) {
        return '<label class="li"><input type="checkbox" class="ck" data-i="' + i + '"' + (c.on ? ' checked' : '') + ' style="accent-color:var(--accent)"><span class="tm" data-t="' + c.time + '">' + fmtTime(c.time) + '</span><span class="nm">' + esc(c.label || (c.pause ? t('cut.pauseOf', { s: c.pause.toFixed(2) }) : '')) + '</span><span class="tag">' + esc(t('cut.reason.' + c.reason)) + '</span></label>';
      }).join('') : W.empty(t('cut.none'), t('cut.noneSub'))) + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn ghost" id="cutClear">' + esc(t('btn.cancel')) + '</button><button class="btn primary" id="cutApply" data-busy-lock' + (n ? '' : ' disabled') + '>' + icon('scissors') + esc(t('cut.apply', { n: n })) + '</button></div></section>';
    $$('.ck', out).forEach(function (cb) {
      cb.onchange = function () {
        cuts[Number(cb.getAttribute('data-i'))].on = cb.checked;
        var k = cuts.filter(function (c) { return c.on; }).length, b = $('#cutApply', root);
        b.disabled = !k; b.innerHTML = icon('scissors') + esc(t('cut.apply', { n: k }));
      };
    });
    $$('[data-t]', out).forEach(function (el) { el.onclick = function (e) { e.preventDefault(); Host.call('setCTI', { time: Number(el.getAttribute('data-t')) }).catch(showError); }; });
    $('#cutClear', root).onclick = function () { self.cuts = null; out.innerHTML = ''; };
    $('#cutApply', root).onclick = function () { self.apply(root); };
  },

  apply: function (root) {
    var self = this, times = this.cuts.filter(function (c) { return c.on; }).map(function (c) { return c.time; });
    confirmModify().then(function (go) {
      if (!go) return;
      task(root, 'cutProg', function (ctl) {
        return Undo.wrap('cuts', function () { ctl.msg(t('step.detectCuts')); return Host.call('razorAt', { times: times }); }, { label: t('undo.cuts') }).then(function (r) {
          toast('ok', t('cut.applied', { n: r.cuts }));
          self.cuts = null; $('#cutOut', root).innerHTML = '';
        });
      });
    });
  }
};
