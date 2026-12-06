/*
 * multicam.jsx - corte multicamera automatico (por quem esta falando).
 * As cameras ficam empilhadas em trilhas de video sincronizadas. O plugin corta todas as trilhas
 * de camera nas trocas e DESATIVA os pedacos que nao estao no ar (nada e apagado: para mudar
 * um plano, e so reativar o pedaco). O audio (microfones) nao e tocado.
 * Arquivo ASCII puro.
 */
FE.multicamApply = function (a) {
  var s = FE.seq(), q = FE.qeSeq(), tracks = [], i, j, k;
  var segs = a.segments || [];
  if (!segs.length) throw FE.Err('MC_EMPTY');
  for (i = 0; i < a.cams.length; i++) {
    var idx = a.cams[i];
    if (idx < 0 || idx >= s.videoTracks.numTracks) continue;
    if (FE.trackLocked(s.videoTracks[idx])) throw FE.Err('TRACK_LOCKED', 'V' + (idx + 1));
    tracks.push({ track: s.videoTracks[idx], qe: q.getVideoTrackAt(idx), kind: 'v', index: idx });
  }
  if (tracks.length < 2) throw FE.Err('MC_NEED_2');
  var times = [];
  for (i = 1; i < segs.length; i++) times.push(segs[i].start);
  var razors = FE.razorTimes(s, tracks, times);
  var segAt = function (t) {
    for (var x = 0; x < segs.length; x++) if (t >= segs[x].start && t < segs[x].end) return segs[x];
    return null;
  };
  var on = 0, off = 0, failed = 0, t0 = segs[0].start, t1 = segs[segs.length - 1].end;
  for (k = 0; k < tracks.length; k++) {
    var cl = tracks[k].track.clips;
    for (j = 0; j < cl.numItems; j++) {
      var c = cl[j], mid = (c.start.seconds + c.end.seconds) / 2;
      if (mid < t0 || mid > t1) continue;
      var sg = segAt(mid);
      if (!sg) continue;
      var show = sg.cam === tracks[k].index;
      try { c.disabled = !show; if (show) on++; else off++; } catch (e) { failed++; }
    }
  }
  return { cuts: times.length, razors: razors, shown: on, hidden: off, failed: failed };
};

/* desfaz so a escolha de planos (reativa todos os pedacos das cameras) */
FE.multicamReset = function (a) {
  var s = FE.seq(), n = 0;
  for (var i = 0; i < a.cams.length; i++) {
    var tr = s.videoTracks[a.cams[i]];
    if (!tr) continue;
    for (var j = 0; j < tr.clips.numItems; j++) { try { if (tr.clips[j].disabled) { tr.clips[j].disabled = false; n++; } } catch (e) {} }
  }
  return { enabled: n };
};

/* trilhas com camera de verdade (arquivo de video) e com gravacao de audio - para o palpite inicial */
FE.mcTracks = function () {
  var s = FE.seq(), out = { video: [], audio: [] }, i, j;
  var isVid = /\.(mp4|mov|mxf|m4v|avi|mts|m2ts|mkv|r3d|braw|crm|mpg|mpeg|wmv|webm|3gp|dv)$/i;
  var isAud = /\.(wav|aif|aiff|mp3|m4a|aac|flac|ogg|bwf|mp4|mov|mxf|m4v|mts|mkv)$/i;
  var kinds = [['video', s.videoTracks, isVid], ['audio', s.audioTracks, isAud]];
  for (var k = 0; k < kinds.length; k++) {
    var tracks = kinds[k][1];
    for (i = 0; i < tracks.numTracks; i++) {
      var tr = tracks[i], media = 0, secs = 0;
      for (j = 0; j < tr.clips.numItems; j++) {
        var c = tr.clips[j], p = '';
        try { p = c.projectItem ? String(c.projectItem.getMediaPath()) : ''; } catch (e) {}
        if (p && kinds[k][2].test(p)) { media++; secs += c.end.seconds - c.start.seconds; }
      }
      if (media) out[kinds[k][0]].push({ index: i, name: String(tr.name), clips: media, seconds: secs });
    }
  }
  return out;
};
