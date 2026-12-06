/* ÁUDIO — Auto Ducking (keyframes na música) e Normalizar (ganho do clipe) */
var Views = window.Views = window.Views || {};
Views.audio = {
  duckState: null, normState: null,

  render: function (root) {
    var s = S.v, self = this, seq = App.seq;
    var tracks = W.trackOptions(seq && seq.audio, 'A', [[-1, t('aud.autoDetect')]]);
    root.innerHTML =
      '<p class="lead">' + esc(t('aud.lead')) + '</p>' +
      W.card('duck', t('aud.ducking'),
        '<div class="row"><div class="grow">' + W.field(t('aud.voiceTrack'), W.select('duVoice', tracks, s.voiceTrack)) + '</div><div class="grow">' + W.field(t('aud.musicTrack'), W.select('duMusic', tracks, s.musicTrack)) + '</div></div>' +
        W.field(t('aud.amount'), '<div class="chips" id="duAmt">' + [-6, -9, -12, -15, -18].map(function (v) { return '<button class="chip' + (v === s.duckAmount ? ' on' : '') + '" data-v="' + v + '">' + v + ' dB</button>'; }).join('') + '</div>', null, 'aud.amount.tip') +
        '<div class="row"><div class="grow">' + W.field(t('aud.attack'), W.stepper('duAtt', s.duckAttack, 'ms', 10)) + '</div><div class="grow">' + W.field(t('aud.release'), W.stepper('duRel', s.duckRelease, 'ms', 10)) + '</div></div>' +
        '<div class="btns"><button class="btn outline" id="duAnalyze" data-busy-lock>' + icon('wave') + esc(t('aud.analyze')) + '</button><button class="btn primary" id="duApply" data-busy-lock disabled>' + icon('duck') + esc(t('aud.applyDuck')) + '</button></div>' +
        W.progress('duProg') + '<div id="duOut"></div>') +
      W.card('level', t('aud.normalize'),
        W.field(t('aud.normTrack'), W.select('noTrack', tracks, s.voiceTrack)) +
        W.slider('noTarget', t('aud.target'), -24, -10, 1, s.normalizeTarget, function (v) { return v + ' dB'; }, 'aud.target.tip') +
        '<div class="btns"><button class="btn outline" id="noAnalyze" data-busy-lock>' + icon('wave') + esc(t('aud.analyze')) + '</button><button class="btn primary" id="noApply" data-busy-lock disabled>' + icon('level') + esc(t('aud.applyNorm')) + '</button></div>' +
        W.progress('noProg') + '<div id="noOut"></div>');

    $('#duVoice', root).onchange = function () { S.set({ voiceTrack: Number(this.value) }); self.duckState = null; };
    $('#duMusic', root).onchange = function () { S.set({ musicTrack: Number(this.value) }); };
    $('#noTrack', root).onchange = function () { self.normState = null; };
    $$('#duAmt .chip', root).forEach(function (b) { b.onclick = function () { S.set({ duckAmount: Number(b.getAttribute('data-v')) }); $$('#duAmt .chip', root).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    W.bindSteppers(root, function (id, v) { if (id === 'duAtt') S.set({ duckAttack: v }); if (id === 'duRel') S.set({ duckRelease: v }); });
    W.bindSlider(root, 'noTarget', function (v) { return v + ' dB'; }, function (v) { S.set({ normalizeTarget: v }); if (self.normState) self.showNorm(root); });
    $('#duAnalyze', root).onclick = function () { self.analyzeDuck(root); };
    $('#duApply', root).onclick = function () { self.applyDuck(root); };
    $('#noAnalyze', root).onclick = function () { self.analyzeNorm(root); };
    $('#noApply', root).onclick = function () { self.applyNorm(root); };
  },

  tracksResolved: function () {
    return Ops.guess().then(function (g) {
      var v = S.v.voiceTrack >= 0 ? S.v.voiceTrack : g.voice, m = S.v.musicTrack >= 0 ? S.v.musicTrack : g.music;
      return { voice: v, music: m };
    });
  },

  analyzeDuck: function (root) {
    var self = this;
    task(root, 'duProg', function (ctl) {
      return self.tracksResolved().then(function (tr) {
        if (tr.music < 0 || tr.music === tr.voice) { var e = new Error('NO_MUSIC_TRACK'); e.code = 'NO_MUSIC_TRACK'; throw e; }
        return Ops.analyze({ range: 'all', track: tr.voice }, ctl).then(function (a) {
          var v = Engine.voice({ offset: a.offset });
          self.duckState = { segments: v.segments, music: tr.music, voice: tr.voice };
          $('#duOut', root).innerHTML = '<div class="result"><b>' + v.segments.length + '</b><span>' + esc(t('aud.voiceFound', { p: Math.round(v.coverage * 100), v: 'A' + (tr.voice + 1), m: 'A' + (tr.music + 1) })) + '</span></div>';
          $('#duApply', root).disabled = false;
        });
      });
    });
  },
  applyDuck: function (root) {
    var st = this.duckState;
    if (!st) return;
    confirmModify().then(function (go) {
      if (!go) return;
      task(root, 'duProg', function (ctl) {
        return Undo.wrap('audio', function () { return Ops.duck(st.segments, st.music, ctl); }, { props: true, label: t('undo.ducking') }).then(function (r) { toast('ok', t('aud.ducked', { n: r.keyframes, c: r.clips })); });
      });
    });
  },

  analyzeNorm: function (root) {
    var self = this;
    task(root, 'noProg', function (ctl) {
      var sel = Number($('#noTrack', root).value);
      return (sel >= 0 ? Promise.resolve(sel) : Ops.guess().then(function (g) { return g.voice; })).then(function (track) {
        if (track < 0) { var e = new Error('NO_AUDIO'); e.code = 'NO_AUDIO'; throw e; }
        return Ops.analyze({ range: 'all', track: track }, ctl).then(function () { self.normState = { track: track }; self.showNorm(root); });
      });
    });
  },
  showNorm: function (root) {
    var n = Engine.normalize({ targetRms: S.v.normalizeTarget });
    this.normState.gain = n.gainDb;
    $('#noOut', root).innerHTML = '<div class="result"><b>' + (n.gainDb > 0 ? '+' : '') + n.gainDb.toFixed(1) + ' dB</b><span>' + esc(t('aud.normInfo', { rms: n.activeRmsDb.toFixed(1), peak: n.peakDb.toFixed(1) })) + '</span></div>';
    $('#noApply', root).disabled = Math.abs(n.gainDb) < 0.1;
  },
  applyNorm: function (root) {
    var st = this.normState;
    confirmModify().then(function (go) {
      if (!go) return;
      task(root, 'noProg', function () { return Undo.wrap('audio', function () { return Host.call('trackGain', { track: st.track, gainDb: st.gain }); }, { props: true, label: t('undo.normalize') }).then(function (r) { toast('ok', t('aud.normalized', { n: r.clips, g: st.gain.toFixed(1) })); }); });
    });
  }
};
