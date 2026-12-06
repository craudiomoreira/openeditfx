/*
 * CORTE MULTICÂMERA AUTOMÁTICO — etapa do Auto Edit (configuração aparece quando a etapa está ligada).
 * Cada pessoa: o microfone dela (trilha de áudio) e a câmera dela (trilha de vídeo).
 * O plugin mede quem fala e corta as câmeras; os planos fora do ar ficam DESATIVADOS
 * (reative um pedaço na timeline para trocar o plano à mão).
 */
var Views = window.Views = window.Views || {};
Views.multicam = {
  PACE: { calm: { minShot: 3, minSpeech: 1.6 }, normal: { minShot: 2, minSpeech: 1.2 }, fast: { minShot: 1.2, minSpeech: 0.8 } },

  /* configuração inicial pelo que existe na timeline */
  guess: function () {
    // trilhas com câmera de verdade e com gravação (o Premiere informa; legendas/títulos/MOGRT ficam de fora)
    var seq = this._tracks || App.seq || { video: [], audio: [] };
    var vids = (seq.video || []).filter(function (t) { return t.clips > 0; }).map(function (t) { return t.index; });
    var auds = (seq.audio || []).filter(function (t) { return t.clips > 0 && !/music|m[uú]sica|bgm|trilha|song|sfx/i.test(t.name || ''); }).map(function (t) { return t.index; });
    var wide = vids.length >= 3 ? vids[0] : -1, cams = vids.length >= 3 ? vids.slice(1) : vids.slice();
    var n = Math.max(2, Math.min(4, Math.min(cams.length || 2, auds.length || 2)));
    var mics = auds.length > n ? auds.slice(auds.length - n) : auds;
    var people = [];
    for (var i = 0; i < n; i++) people.push({ mic: mics.length ? mics[i % mics.length] : i, cam: cams.length ? cams[i % cams.length] : i });
    return { people: people, wide: wide, pace: 'normal', vary: false };
  },
  cfg: function () { return S.v.multicam && S.v.multicam.people && S.v.multicam.people.length ? JSON.parse(JSON.stringify(S.v.multicam)) : this.guess(); },
  save: function (c) { S.set({ multicam: c }); },

  mount: function (box) {
    var self = this;
    if (!this._tracks && !this._asking) {
      // pergunta ao Premiere quais trilhas são câmeras/gravações e monta de novo
      this._asking = true;
      Host.call('mcTracks').then(function (r) { self._tracks = r; self._asking = false; if (document.body.contains(box)) self.mount(box); }).catch(function () { self._asking = false; self._tracks = { video: [], audio: [], failed: true }; });
    }
    var c = this.cfg(), seq = App.seq || { video: [], audio: [] };
    var aOpts = W.trackOptions(seq.audio, 'A'), vOpts = W.trackOptions(seq.video, 'V');
    var wOpts = [[-1, t('mc.noWide')]].concat(vOpts);
    box.innerHTML = W.card('grid', t('mc.title'),
      '<p class="hint" style="margin-top:0">' + esc(t('mc.lead')) + '</p>' +
      '<div class="mc-people">' + c.people.map(function (p, i) {
        return '<div class="mc-row"><span class="mc-who">' + esc(t('mc.person', { n: i + 1 })) + '</span>' +
          '<label class="mc-f"><small>' + esc(t('mc.mic')) + '</small>' + W.select('mcMic' + i, aOpts, p.mic) + '</label>' +
          '<label class="mc-f"><small>' + esc(t('mc.cam')) + '</small>' + W.select('mcCam' + i, vOpts, p.cam) + '</label>' +
          (c.people.length > 2 ? '<button class="icon-btn" data-mcrm="' + i + '" aria-label="×">×</button>' : '') + '</div>';
      }).join('') + '</div>' +
      (c.people.length < 4 ? '<div class="btns" style="margin:6px 0 2px"><button class="btn ghost" id="mcAdd">' + icon('plus') + esc(t('mc.add')) + '</button></div>' : '') +
      W.field(t('mc.wide'), W.select('mcWide', wOpts, c.wide), t('mc.wideHint')) +
      W.field(t('mc.pace'), '<div class="chips" id="mcPace">' + ['calm', 'normal', 'fast'].map(function (k) { return '<button class="chip' + (c.pace === k ? ' on' : '') + '" data-v="' + k + '">' + esc(t('mc.pace.' + k)) + '</button>'; }).join('') + '</div>', null, 'mc.pace.tip') +
      W.toggle('mcVary', !!c.vary, t('mc.vary'), t('mc.varySub')), '', 'ae-cfg');
    if (this._tracks) this.save(c);   // só grava o palpite depois de saber quais trilhas são câmeras
    var upd = function () {
      var n = c.people.length;
      for (var i = 0; i < n; i++) { c.people[i].mic = Number($('#mcMic' + i, box).value); c.people[i].cam = Number($('#mcCam' + i, box).value); }
      c.wide = Number($('#mcWide', box).value); c.vary = $('#mcVary', box).checked;
      self.save(c);
    };
    $$('select', box).forEach(function (sel) { sel.onchange = upd; });
    $('#mcVary', box).onchange = upd;
    $$('#mcPace .chip', box).forEach(function (b) { b.onclick = function () { c.pace = b.getAttribute('data-v'); self.save(c); $$('#mcPace .chip', box).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    if ($('#mcAdd', box)) $('#mcAdd', box).onclick = function () { var g = self.guess(); c.people.push({ mic: (aOpts[c.people.length] || aOpts[0] || [0])[0], cam: (vOpts[c.people.length] || vOpts[0] || [0])[0] }); void g; self.save(c); self.mount(box); };
    $$('[data-mcrm]', box).forEach(function (b) { b.onclick = function () { c.people.splice(Number(b.getAttribute('data-mcrm')), 1); self.save(c); self.mount(box); }; });
  },

  camsOf: function (c) {
    var l = c.people.map(function (p) { return p.cam; });
    if (c.wide >= 0) l.push(c.wide);
    return l.filter(function (v, i, a) { return a.indexOf(v) === i; });
  },

  /* renderiza o áudio de cada microfone e monta o plano (usado pela aba e pelo Auto Edit) */
  compute: function (c, ctl) {
    var mics = c.people.map(function (p) { return p.mic; }), uniq = mics.filter(function (v, i, a) { return a.indexOf(v) === i; });
    if (this.camsOf(c).length < 2) { var e = new Error('MC_NEED_2'); e.code = 'MC_NEED_2'; return Promise.reject(e); }
    if (uniq.length < mics.length) { var e2 = new Error('MC_SAME_MIC'); e2.code = 'MC_SAME_MIC'; return Promise.reject(e2); }
    var files = {};
    return uniq.reduce(function (p, tr, i) {
      return p.then(function () {
        ctl.check();
        ctl.msg(t('mc.rendering', { t: 'A' + (tr + 1), i: i + 1, n: uniq.length }));
        return Ops.renderAudio({ range: 'all', track: tr }, null).then(function (r) { files[tr] = r; });
      });
    }, Promise.resolve()).then(function () {
      ctl.msg(t('mc.listening')); ctl.pct(null);
      var pace = Views.multicam.PACE[c.pace] || Views.multicam.PACE.normal;
      return Engine.multicamPlan(mics.map(function (m) { return { file: files[m].file, offset: files[m].offset || 0 }; }),
        { cams: c.people.map(function (p) { return p.cam; }), wide: c.wide, minShot: pace.minShot, minSpeech: pace.minSpeech, lead: 0.2, maxShot: c.vary && c.wide >= 0 ? 8 : 0, wideShot: 2.5 },
        function (p) { ctl.pct(p); }, ctl.signal);
    });
  }
};
