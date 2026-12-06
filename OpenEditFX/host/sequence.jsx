/*
 * sequence.jsx \u2014 informa\u00e7\u00f5es da sequ\u00eancia, backup, render do mix de \u00e1udio, CTI.
 */

/* Resumo da sequ\u00eancia ativa (rodap\u00e9 + seletores de trilha) */
FE.seqInfo = function () {
  if (!app.project || !app.project.activeSequence) return null;
  var s = app.project.activeSequence, st = s.getSettings();
  var info = {
    name: s.name, id: s.sequenceID,
    width: st.videoFrameWidth, height: st.videoFrameHeight,
    fps: Math.round(FE.TICKS / Number(s.timebase) * 1000) / 1000,
    duration: Number(s.end) / FE.TICKS,
    inPoint: Number(s.getInPointAsTime().seconds), outPoint: Number(s.getOutPointAsTime().seconds),
    cti: Number(s.getPlayerPosition().seconds),
    video: [], audio: []
  };
  var i;
  for (i = 0; i < s.videoTracks.numTracks; i++) {
    var v = s.videoTracks[i];
    info.video.push({ index: i, name: v.name, clips: v.clips.numItems, locked: FE.trackLocked(v), muted: FE.trackMuted(v) });
  }
  for (i = 0; i < s.audioTracks.numTracks; i++) {
    var a = s.audioTracks[i];
    info.audio.push({ index: i, name: a.name, clips: a.clips.numItems, locked: FE.trackLocked(a), muted: FE.trackMuted(a) });
  }
  return info;
};

/* Duplica a sequ\u00eancia como backup (a original continua ativa e \u00e9 a que ser\u00e1 editada) */
FE.backupSequence = function () {
  var s = FE.seq();
  var before = {};
  var i;
  for (i = 0; i < app.project.sequences.numSequences; i++) before[app.project.sequences[i].sequenceID] = true;
  var ok = s.clone();
  if (!ok) throw FE.Err('BACKUP_FAILED');
  var d = new Date();
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var name = s.name + ' - Backup ' + pad(d.getHours()) + 'h' + pad(d.getMinutes());
  for (i = 0; i < app.project.sequences.numSequences; i++) {
    var c = app.project.sequences[i];
    if (!before[c.sequenceID]) {
      try { c.name = name; } catch (e) {}
      // move para a bin "OpenEdit FX Backups"
      try {
        var bin = FE.bin('OpenEdit FX Backups');
        if (c.projectItem) c.projectItem.moveBin(bin);
      } catch (e2) {}
      if (FE.keepActive) FE.keepActive(s);
      return { name: name };
    }
  }
  return { name: name };
};

/* Retorna (cria se preciso) uma bin na raiz do projeto */
FE.bin = function (name) {
  var root = app.project.rootItem;
  for (var i = 0; i < root.children.numItems; i++) {
    var c = root.children[i];
    if (c.type === ProjectItemType.BIN && c.name === name) return c;
  }
  return root.createBin(name);
};

/*
 * Renderiza o \u00e1udio da sequ\u00eancia em WAV (usa preset do pr\u00f3prio Premiere).
 * args: { out, preset, range: 'all'|'inout', track: -1 | \u00edndice (s\u00f3 essa trilha) }
 * Retorna { file, offset } \u2014 offset = in\u00edcio do trecho em segundos na timeline.
 */
FE.exportMixdown = function (a) {
  var s = FE.seq();
  if (!a.preset || !(new File(a.preset)).exists) throw FE.Err('NO_WAV_PRESET');
  var hasAudio = false, i;
  for (i = 0; i < s.audioTracks.numTracks; i++) if (s.audioTracks[i].clips.numItems) hasAudio = true;
  if (!hasAudio) throw FE.Err('NO_AUDIO');
  // isola a trilha escolhida (muta as outras temporariamente)
  var restore = [];
  if (a.track !== undefined && a.track >= 0) {
    if (a.track >= s.audioTracks.numTracks) throw FE.Err('NO_AUDIO');
    for (i = 0; i < s.audioTracks.numTracks; i++) {
      var t = s.audioTracks[i];
      var was = FE.trackMuted(t);
      restore.push(was);
      try { t.setMute(i === a.track ? 0 : 1); } catch (e) {}
    }
  }
  var range = a.range === 'inout' ? 1 : 0;
  var offset = range === 1 ? Number(s.getInPointAsTime().seconds) : 0;
  var res;
  try {
    var f = new File(a.out);
    if (f.exists) f.remove();
    res = s.exportAsMediaDirect(a.out, a.preset, range);
  } finally {
    for (i = 0; i < restore.length; i++) { try { s.audioTracks[i].setMute(restore[i] ? 1 : 0); } catch (e3) {} }
  }
  if (!(new File(a.out)).exists) throw FE.Err('EXPORT_FAILED', res);
  return { file: a.out, offset: offset };
};

/* Clipes de \u00e1udio (fonte + posi\u00e7\u00e3o) \u2014 fallback quando n\u00e3o h\u00e1 preset WAV */
FE.audioClips = function (a) {
  var s = FE.seq(), out = [];
  for (var i = 0; i < s.audioTracks.numTracks; i++) {
    if (a && a.track >= 0 && i !== a.track) continue;
    var t = s.audioTracks[i];
    if (FE.trackMuted(t)) continue;
    for (var j = 0; j < t.clips.numItems; j++) {
      var c = t.clips[j];
      if (!c.projectItem) continue;
      var p = '';
      try { p = c.projectItem.getMediaPath(); } catch (e) {}
      if (!p) continue;
      out.push({ path: p, start: c.start.seconds, end: c.end.seconds, inPoint: c.inPoint.seconds, track: i });
    }
  }
  return out;
};

/* Clipes de v\u00eddeo (para detec\u00e7\u00e3o de cena com ffmpeg) */
FE.videoClips = function (a) {
  var s = FE.seq(), out = [];
  var idx = a && a.track >= 0 ? a.track : 0;
  if (idx >= s.videoTracks.numTracks) return out;
  var t = s.videoTracks[idx];
  for (var j = 0; j < t.clips.numItems; j++) {
    var c = t.clips[j], p = '';
    try { p = c.projectItem ? c.projectItem.getMediaPath() : ''; } catch (e) {}
    if (p) out.push({ path: p, start: c.start.seconds, end: c.end.seconds, inPoint: c.inPoint.seconds });
  }
  return out;
};

FE.setCTI = function (a) { var s = FE.seq(); s.setPlayerPosition(FE.ticksOf(a.time)); return true; };
FE.getCTI = function () { return FE.seq().getPlayerPosition().seconds; };

/* Seleciona arquivo/pasta via di\u00e1logo nativo */
FE.pickFolder = function (a) {
  var f = Folder.selectDialog(a && a.title ? a.title : 'Selecionar pasta');
  return f ? f.fsName : null;
};
FE.pickFile = function (a) {
  var filter = a && a.filter ? a.filter : '*.*';
  if ($.os.indexOf('Windows') < 0) filter = function (f) { return f instanceof Folder || !a || !a.ext || new RegExp('\\.(' + a.ext + ')$', 'i').test(f.name); };
  var f = File.openDialog(a && a.title ? a.title : 'Selecionar arquivo', filter, false);
  return f ? f.fsName : null;
};
