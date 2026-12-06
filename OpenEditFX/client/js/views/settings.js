/* CONFIGURAÇÕES */
var Views = window.Views = window.Views || {};
Views.settings = {
  render: function (root) {
    var s = S.v;
    var langOpts = I18N.LANGS.map(function (l) { return [l.code, l.name]; });
    root.innerHTML =
      '<div class="grid2">' +
      W.card('gear', t('set.general'),
        W.field(t('set.language'), W.select('stLang', langOpts, s.language)) +
        W.field(t('set.theme'), W.select('stTheme', [['dark', t('theme.dark')], ['graphite', t('theme.graphite')], ['light', t('theme.light')]], s.theme)) +
        W.toggle('stBackup', s.autoBackup, t('set.autoBackup'), t('set.autoBackupSub')) +
        W.toggle('stPreview', s.autoPreview, t('set.autoPreview'), t('set.autoPreviewSub')) +
        W.toggle('stConfirm', s.confirmDestructive, t('set.confirm'), t('set.confirmSub'))) +
      W.card('folder', t('set.libraries'),
        W.toggle('stPacks', s.usePacksFolder, t('set.usePacks'), t('set.usePacksSub')) +
        W.field(t('set.sfxFolders'), '<div class="hint" style="margin:0 0 6px">' + esc((s.sfxFolders || []).join(' · ') || t('set.none')) + '</div><button class="btn" id="stSfx">' + icon('plus') + esc(t('lib.addFolder')) + '</button>') +
        W.field(t('set.mogrtFolders'), '<div class="hint" style="margin:0 0 6px">' + esc((s.mogrtFolders || []).join(' · ') || t('set.none')) + '</div><button class="btn" id="stMogrt">' + icon('plus') + esc(t('lib.addFolder')) + '</button>') +
        '<div class="btns" style="margin-top:6px"><button class="btn" id="stOpenPacks">' + icon('folder') + esc(t('set.openPacks')) + '</button></div>') +
      W.card('music', t('set.editing'),
        W.field(t('set.sfxTrack'), '<input class="input" id="stSfxTrack" value="' + esc(s.sfxTrackName) + '">', t('set.sfxTrackHint')) +
        W.slider('stSens', t('set.audioSensitivity'), 1, 10, 1, s.sensitivity)) +
      W.card('gear', t('set.tools'),
        W.field(t('set.ffmpeg'), '<input class="input" id="stFf" value="' + esc(s.ffmpegPath) + '" placeholder="' + esc(t('set.ffmpegAuto')) + '">', Engine ? (Engine.ffmpeg() ? t('set.ffmpegFound', { p: Engine.ffmpeg() }) : t('set.ffmpegMissing')) : '')) +
      W.card('info', t('set.store'),
        '<div class="btns"><button class="btn" id="stBuy">' + icon('external') + esc(t('set.buy')) + '</button><button class="btn" id="stStore">' + icon('external') + esc(t('set.storeLink')) + '</button></div>' +
        '<p class="hint">' + esc(t('set.linksHint')) + '</p>') +
      W.card('info', t('set.support'),
        '<div class="btns"><button class="btn" id="stReport">' + icon('file') + esc(t('rep.open')) + '</button></div>' +
        '<p class="hint">' + esc(t('set.supportHint')) + '</p>') +
      '</div>' +
      '<div class="btns" style="margin-top:10px"><button class="btn danger" id="stReset">' + icon('reset') + esc(t('set.reset')) + '</button></div>' +
      '<p class="hint">' + esc(t('set.dataDir', { p: Engine ? Engine.dataDir : '—' })) + '</p>';

    var on = function (id, ev, fn) { var el = $('#' + id, root); if (el) el['on' + ev] = fn; };
    on('stLang', 'change', function () { S.set({ language: this.value }); I18N.set(this.value); App.chrome(); App.render(); });
    on('stTheme', 'change', function () { S.set({ theme: this.value }); document.documentElement.setAttribute('data-theme', this.value); });
    on('stBackup', 'change', function () { S.set({ autoBackup: this.checked }); });
    on('stPreview', 'change', function () { S.set({ autoPreview: this.checked }); });
    on('stConfirm', 'change', function () { S.set({ confirmDestructive: this.checked }); });
    on('stPacks', 'change', function () { S.set({ usePacksFolder: this.checked }); Lib.scan('sfx').then(function () { return Lib.scan('mogrt'); }); });
    on('stSfx', 'click', function () { pickPath({ folder: true }).then(function (p) { if (!p) return; var l = (S.v.sfxFolders || []).slice(); if (l.indexOf(p) < 0) l.push(p); S.set({ sfxFolders: l }); Lib.scan('sfx'); App.render(); }); });
    on('stMogrt', 'click', function () { pickPath({ folder: true }).then(function (p) { if (!p) return; var l = (S.v.mogrtFolders || []).slice(); if (l.indexOf(p) < 0) l.push(p); S.set({ mogrtFolders: l }); Lib.scan('mogrt'); App.render(); }); });
    on('stOpenPacks', 'click', function () {
      if (!Engine) return;
      var p = require('path').join(Engine.extRoot, 'packs');
      try { require('child_process').spawn(process.platform === 'win32' ? 'explorer' : 'open', [p], { detached: true }); } catch (e) { toast('', p); }
    });
    on('stBuy', 'click', function () { Links.repo(); });
    on('stStore', 'click', function () { Links.issues(); });
    on('stReport', 'click', function () { if (window.Report) Report.open(); });
    on('stSfxTrack', 'change', function () { S.set({ sfxTrackName: this.value.trim() || 'SFX' }); });
    W.bindSlider(root, 'stSens', null, function (v) { S.set({ sensitivity: v }); });
    on('stFf', 'change', function () { S.set({ ffmpegPath: this.value.trim() }); App.render(); });
    on('stReset', 'click', function () {
      confirmBox(t('set.reset'), t('set.resetConfirm'), t('set.reset')).then(function (ok) {
        if (!ok) return;
        S.reset(); I18N.set(S.v.language); document.documentElement.setAttribute('data-theme', S.v.theme);
        App.chrome(); App.render(); toast('ok', t('set.resetDone'));
      });
    });
  }
};
