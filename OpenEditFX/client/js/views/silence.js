/* REMOVE SILENCE — analisa, mostra os trechos na forma de onda, remove com sincronia */
var Views = window.Views = window.Views || {};
Views.silence = {
  state: null, // { offset, duration, overview, result }

  render: function (root) {
    var s = S.v, self = this, seq = App.seq;
    var trackOpts = W.trackOptions(seq && seq.audio, 'A', [[-2, t('sil.trackAuto')], [-1, t('sil.trackMix')]]);
    root.innerHTML =
      '<p class="lead">' + esc(t('sil.lead')) + '</p>' +
      '<div class="grid2">' +
      W.card('target', t('sil.where'),
        W.field(t('sil.range'), W.select('silRange', [['all', t('sil.range.all')], ['inout', t('sil.range.inout')]], s.silenceRange)) +
        W.field(t('sil.track'), W.select('silTrack', trackOpts, s.silenceTrack), t('sil.trackHint')) +
        W.toggle('silProtect', s.protectMusic, t('sil.protectMusic'), t('sil.protectMusicSub')) +
        W.toggle('silBackup', s.autoBackup, t('set.autoBackup'), t('set.autoBackupSub'))) +
      W.card('silence', t('sil.precision'),
        W.slider('silSens', t('sil.sensitivity'), 1, 10, 1, s.sensitivity, null, 'sil.sensitivity.tip') +
        W.field(t('sil.minSilence'), W.stepper('silMin', Number(s.minSilence).toFixed(2), 's', 0.05), null, 'sil.minSilence.tip') +
        W.field(t('sil.threshold'), '<div class="row"><span class="grow">' + W.select('silThrMode', [['auto', t('sil.thr.auto')], ['manual', t('sil.thr.manual')]], s.thresholdDb === 'auto' ? 'auto' : 'manual') + '</span>' + W.stepper('silThr', s.thresholdDb === 'auto' ? -40 : s.thresholdDb, 'dB', 1, -90) + '</div>', null, 'sil.threshold.tip') +
        W.field(t('sil.padding'), '<div class="row">' + W.stepper('silPadB', s.padBefore, t('sil.before'), 10) + W.stepper('silPadA', s.padAfter, t('sil.after'), 10) + '</div>', t('sil.paddingHint'), 'sil.padding.tip')) +
      '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn outline" id="silAnalyze" data-busy-lock>' + icon('wave') + esc(t('sil.analyze')) + '</button></div>' +
      W.progress('silProg') +
      '<div id="silOut"></div>';

    var save = function (patch) { S.set(patch); self.redetect(root); };
    $('#silRange', root).onchange = function () { S.set({ silenceRange: this.value }); self.state = null; $('#silOut', root).innerHTML = ''; };
    $('#silTrack', root).onchange = function () { S.set({ silenceTrack: Number(this.value) }); self.state = null; $('#silOut', root).innerHTML = ''; };
    $('#silProtect', root).onchange = function () { S.set({ protectMusic: this.checked }); };
    $('#silBackup', root).onchange = function () { S.set({ autoBackup: this.checked }); };
    W.bindSlider(root, 'silSens', null, debounce(function (v) { save({ sensitivity: v }); }, 120));
    $('#silThrMode', root).onchange = function () { save({ thresholdDb: this.value === 'auto' ? 'auto' : Number($('#silThr', root).value) }); };
    W.bindSteppers(root, function (id, v) {
      if (id === 'silMin') save({ minSilence: Math.max(0.1, v) });
      if (id === 'silThr') { $('#silThrMode', root).value = 'manual'; save({ thresholdDb: -Math.abs(v) }); }
      if (id === 'silPadB') save({ padBefore: v });
      if (id === 'silPadA') save({ padAfter: v });
    });
    $('#silAnalyze', root).onclick = function () { self.analyze(root); };
    if (this.state) this.redetect(root);
  },

  analyze: function (root) {
    var self = this;
    task(root, 'silProg', function (ctl) {
      return Ops.analyze({ range: S.v.silenceRange, track: S.v.silenceTrack }, ctl).then(function (a) {
        self.state = { offset: a.offset, duration: a.info.duration, overview: Engine.overview(600), levels: a.info.levels };
        self.redetect(root);
      });
    });
  },

  opts: function () {
    var s = S.v;
    return { sensitivity: s.sensitivity, minSilence: s.minSilence, thresholdDb: s.thresholdDb, padBefore: s.padBefore, padAfter: s.padAfter, offset: this.state ? this.state.offset : 0 };
  },

  /* Recalcula na hora quando o usuário mexe nos ajustes (não precisa renderizar de novo) */
  redetect: function (root) {
    if (!this.state || !Engine) return;
    var r, self = this;
    try { r = Engine.silences(this.opts()); } catch (e) { return; }
    this.state.result = r;
    var out = $('#silOut', root); if (!out) return;
    out.innerHTML = '<section class="card" style="margin-top:10px">' +
      '<div class="result"><b>' + r.ranges.length + '</b><span>' + esc(t('sil.found', { s: fmtDur(r.total) })) + '</span><span class="r" style="margin-left:auto;color:var(--faint);font-size:11px">' + esc(t('sil.thrUsed', { db: r.thresholdDb })) + '</span></div>' +
      '<canvas class="wave" id="silWave"></canvas>' +
      '<div class="section-title">' + esc(t('sil.preview')) + '</div>' +
      '<div class="list" id="silList">' + (r.ranges.length ? r.ranges.map(function (g) {
        return '<div class="li"><span class="tm" data-t="' + g.start + '">' + fmtTime(g.start) + '</span><span class="nm">' + esc(fmtDur(g.dur)) + '</span></div>';
      }).join('') : W.empty(t('sil.none'), t('sil.noneSub'))) + '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn primary lg" id="silRemove" data-busy-lock' + (r.ranges.length ? '' : ' disabled') + '>' + icon('scissors') + esc(t('sil.remove', { n: r.ranges.length })) + '</button></div></section>';
    this.draw($('#silWave', root), r.ranges);
    $$('[data-t]', out).forEach(function (el) { el.onclick = function () { Host.call('setCTI', { time: Number(el.getAttribute('data-t')) }).catch(showError); }; });
    $('#silWave', root).onclick = function (e) {
      var rc = this.getBoundingClientRect();
      Host.call('setCTI', { time: self.state.offset + (e.clientX - rc.left) / rc.width * self.state.duration }).catch(showError);
    };
    $('#silRemove', root).onclick = function () { self.remove(root); };
  },

  draw: function (cv, ranges) {
    var st = this.state, dpr = window.devicePixelRatio || 1;
    var w = cv.clientWidth, hh = cv.clientHeight;
    cv.width = w * dpr; cv.height = hh * dpr;
    var g = cv.getContext('2d'); g.scale(dpr, dpr);
    var css = getComputedStyle(document.documentElement);
    var ov = st.overview, n = ov.length, bw = w / n;
    var floor = Math.max(-80, st.levels.floor - 6);
    g.fillStyle = 'rgba(255,92,92,.18)';
    ranges.forEach(function (r) { var x = (r.start - st.offset) / st.duration * w; g.fillRect(x, 0, Math.max(1, r.dur / st.duration * w), hh); });
    g.fillStyle = css.getPropertyValue('--accent').trim() || '#FFAA00';
    for (var i = 0; i < n; i++) {
      var v = Math.max(0, Math.min(1, (ov[i] - floor) / (0 - floor)));
      var bh = Math.max(1, v * (hh - 8));
      g.fillRect(i * bw, (hh - bh) / 2, Math.max(1, bw - 0.5), bh);
    }
    if (this.state.result) {
      var thr = this.state.result.thresholdDb, y = (1 - Math.max(0, Math.min(1, (thr - floor) / (0 - floor)))) * (hh - 8) / 2 + 4;
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([3, 3]);
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.moveTo(0, hh - y); g.lineTo(w, hh - y); g.stroke();
    }
  },

  remove: function (root) {
    var self = this, ranges = this.state.result.ranges;
    confirmModify().then(function (go) {
      if (!go) return;
      task(root, 'silProg', function (ctl) {
        return Undo.wrap('silence', function () { return Ops.removeRanges(ranges, ctl); }, { label: t('undo.silence') }).then(function (r) {
          toast('ok', t('sil.removed', { n: r.removed }), t('sum.saved', { s: fmtDur(r.seconds) }));
          self.state = null; $('#silOut', root).innerHTML = '';
        });
      });
    });
  }
};
