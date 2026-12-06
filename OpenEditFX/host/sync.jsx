/*
 * sync.jsx - sincronizacao de cameras e audios (multicamera).
 * syncUnits: lista as "fontes" da timeline (cada arquivo de camera/gravador, com o video e o
 *            audio ligados a ele). syncApply: move cada fonte pelo atraso calculado no painel.
 * Arquivo ASCII puro.
 */
FE.SYNC_SKIP = /\.(png|jpe?g|gif|bmp|tiff?|psd|ai|eps|svg|webp|heic|exr|dpx|tga|prproj|mogrt|aegraphic)$/i;

FE.syncMedia = function (c) {
  var p = '';
  try { p = c.projectItem ? c.projectItem.getMediaPath() : ''; } catch (e) {}
  return p;
};

FE.syncUnits = function (a) {
  var s = FE.seq(), selIds = {}, selKeys = {}, useSel = false, i, t, j, raw = [];
  var keyOf = function (p, c) { return p + '|' + c.start.seconds.toFixed(3) + '|' + c.inPoint.seconds.toFixed(3); };
  if (a && a.selected) {
    try { raw = s.getSelection(); } catch (e) { raw = []; }
    // selecionar so o video (ou so o audio) de uma camera ja leva o par dela junto
    for (i = 0; i < raw.length; i++) {
      try { selIds[String(raw[i].nodeId)] = true; useSel = true; var sp = FE.syncMedia(raw[i]); if (sp) selKeys[keyOf(sp, raw[i])] = true; } catch (e1) {}
    }
  }
  var picked = function (p, c, id) { return !useSel || selIds[id] || selKeys[keyOf(p, c)]; };
  var units = [], byKey = {}, byNode = {};
  var mk = function (p, c, label) {
    var u = { id: 's' + units.length, name: '', path: p, start: c.start.seconds, end: c.end.seconds, inPoint: c.inPoint.seconds, track: label, hasVideo: false, items: [] };
    try { u.name = String(c.projectItem.name); } catch (e) { u.name = String(c.name); }
    units.push(u);
    byKey[keyOf(p, c)] = u;
    return u;
  };
  // 1) audio: cada arquivo vira uma fonte (canais em trilhas separadas sao a mesma fonte)
  for (t = 0; t < s.audioTracks.numTracks; t++) {
    var at = s.audioTracks[t];
    for (j = 0; j < at.clips.numItems; j++) {
      var c = at.clips[j], p = FE.syncMedia(c), id = String(c.nodeId);
      if (!p || FE.SYNC_SKIP.test(p)) continue;
      if (!picked(p, c, id)) continue;
      var u = byKey[keyOf(p, c)] || mk(p, c, 'A' + (t + 1));
      u.items.push({ t: 'a', track: t, nodeId: id, start: c.start.seconds });
      byNode[id] = u;
      try {
        if (c.getLinkedItems) {
          var L = c.getLinkedItems();
          for (var m = 0; L && m < L.numItems; m++) byNode[String(L[m].nodeId)] = u;
        }
      } catch (eL) {}
    }
  }
  // 2) video: vai junto com o audio dele; video sem audio na timeline vira fonte propria (le o audio do arquivo)
  for (t = 0; t < s.videoTracks.numTracks; t++) {
    var vt = s.videoTracks[t];
    for (j = 0; j < vt.clips.numItems; j++) {
      var v = vt.clips[j], vp = FE.syncMedia(v), vid = String(v.nodeId);
      if (!vp || FE.SYNC_SKIP.test(vp)) continue;
      var w = byNode[vid] || byKey[keyOf(vp, v)];
      if (!w) {
        if (!picked(vp, v, vid)) continue;
        w = mk(vp, v, 'V' + (t + 1));
        w.videoOnly = true;
      }
      w.items.push({ t: 'v', track: t, nodeId: vid, start: v.start.seconds });
      if (!w.hasVideo) { w.hasVideo = true; w.vTrack = 'V' + (t + 1); }
    }
  }
  return { units: units, frame: FE.frameDur(s), selected: useSel };
};

FE.syncFind = function (s, it) {
  var tracks = it.t === 'v' ? s.videoTracks : s.audioTracks, tr = tracks[it.track], i;
  if (!tr) return null;
  for (i = 0; i < tr.clips.numItems; i++) if (String(tr.clips[i].nodeId) === it.nodeId) return tr.clips[i];
  return null;
};

/*
 * a.moves: [{ delta, snap, items: [{ t, track, nodeId, start }] }]
 * a.disable: [{ t, track, nodeId }]  (audio das cameras a desativar)
 */
FE.syncApply = function (a) {
  var s = FE.seq(), fd = FE.frameDur(s), list = [], i, k;
  for (i = 0; i < a.moves.length; i++) {
    var mv = a.moves[i], d = Number(mv.delta);
    if (mv.snap && fd) d = Math.round(d / fd) * fd;
    for (k = 0; k < mv.items.length; k++) list.push({ it: mv.items[k], d: d });
  }
  // move primeiro quem vai para a esquerda (da esquerda p/ direita), depois quem vai para a direita (da direita p/ esquerda)
  list.sort(function (x, y) {
    if ((x.d < 0) !== (y.d < 0)) return x.d < 0 ? -1 : 1;
    return x.d < 0 ? x.it.start - y.it.start : y.it.start - x.it.start;
  });
  var moved = 0, failed = 0, tol = Math.max(0.002, fd / 2);
  for (i = 0; i < list.length; i++) {
    var x = list[i], c = FE.syncFind(s, x.it);
    if (!c) { failed++; continue; }
    var target = x.it.start + x.d, shift = target - c.start.seconds;
    if (Math.abs(shift) >= 0.0001) {   // clipe ligado ja pode ter vindo junto
      try { c.move(FE.time(shift)); } catch (e) { FE.undoLog && FE.undoLog('sync: move falhou ' + e); }
    }
    if (Math.abs(c.start.seconds - target) <= tol) moved++;
    else { failed++; FE.undoLog && FE.undoLog('sync: clipe ' + x.it.nodeId + ' ficou em ' + c.start.seconds + ' (alvo ' + target + ')'); }
  }
  var disabled = 0;
  for (i = 0; a.disable && i < a.disable.length; i++) {
    var dc = FE.syncFind(s, a.disable[i]);
    if (!dc) continue;
    try { dc.disabled = true; disabled++; } catch (eD) {}
  }
  return { moved: moved, failed: failed, disabled: disabled };
};
