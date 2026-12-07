/*
 * broll.jsx - B-roll (imagens de apoio) por cima do video principal.
 * Cada item entra na primeira trilha de video livre a partir da V2 cuja trilha de audio
 * de mesmo numero tambem esteja livre (o Premiere poe o som do clipe nela; assim nunca
 * apaga musica ou voz). Depois o som do B-roll e tirado, se pedido.
 */

/* trilha V/A livre no intervalo [t0,t1] a partir de minIdx; cria se precisar */
FE.freeAVTrack = function (minIdx, t0, t1) {
  var s = FE.seq();
  var busy = function (tr) {
    if (!tr) return false;
    if (FE.trackLocked(tr)) return true;
    for (var j = 0; j < tr.clips.numItems; j++) { var c = tr.clips[j]; if (c.start.seconds < t1 && c.end.seconds > t0) return true; }
    return false;
  };
  for (var i = Math.max(1, minIdx || 1); i < s.videoTracks.numTracks; i++) {
    if (busy(s.videoTracks[i])) continue;
    if (i < s.audioTracks.numTracks && busy(s.audioTracks[i])) continue;
    return i;
  }
  var nV = s.videoTracks.numTracks, nA = s.audioTracks.numTracks;
  try { FE.qeSeq().addTracks(1, nV, Math.max(0, nV + 1 - nA), 1, nA, 0, 0); }
  catch (e) { FE.qeSeq().addTracks(1, nV, 0); }
  return FE.seq().videoTracks.numTracks - 1;
};

/*
 * a: { items:[{ path, start, dur }], mute: true, fit: 'cover'|'fit'|'none', bin }
 * -> { placed, missing, tracks:[...] }
 */
FE.placeBroll = function (a) {
  var s = FE.seq();
  if (!s) throw FE.Err('NO_SEQUENCE');
  var items = (a.items || []).slice().sort(function (x, y) { return x.start - y.start; });
  if (!items.length) return { placed: 0, missing: 0 };
  var paths = [], seen = {}, i;
  for (i = 0; i < items.length; i++) if (!seen[items[i].path]) { seen[items[i].path] = 1; paths.push(items[i].path); }
  var map = FE.importMap(paths, a.bin || 'OpenEdit FX B-roll');
  var placed = 0, missing = 0, tracks = {}, eps = FE.frameDur(s);
  for (i = 0; i < items.length; i++) {
    var it = items[i], pi = map[it.path];
    if (!pi) { missing++; continue; }
    s = FE.seq();
    var t0 = FE.snap(s, Math.max(0, Number(it.start))), dur = Math.max(0.5, Number(it.dur) || 3), t1 = t0 + dur;
    // limita o clipe ao tempo pedido (senao o arquivo inteiro entraria e cobriria o que vem depois)
    var cut = false, span = dur;
    try { pi.setInPoint(0, 4); pi.setOutPoint(dur, 4); cut = true; } catch (eIO) {}
    if (!cut) { try { span = Math.max(dur, pi.getOutPoint().seconds - pi.getInPoint().seconds); } catch (eL) {} }
    var vIdx = FE.freeAVTrack(1, t0, t0 + span);
    s = FE.seq();
    var vt = s.videoTracks[vIdx];
    var okO = true; try { vt.overwriteClip(pi, t0); } catch (eO) { okO = false; }
    if (cut) { try { pi.clearInPoint(); pi.clearOutPoint(); } catch (eC) {} }
    if (!okO) { missing++; continue; }
    var c = FE.clipAt(vt, t0, eps);
    if (!c) { missing++; continue; }
    try { var e = new Time(); e.seconds = FE.snap(s, t1); c.end = e; } catch (eE) {}
    // som do B-roll: na trilha de audio de mesmo numero (estava livre); tira se pedido, senao so encurta
    if (vIdx < s.audioTracks.numTracks) {
      var at = s.audioTracks[vIdx];
      for (var k = at.clips.numItems - 1; k >= 0; k--) {
        var ac = at.clips[k];
        if (Math.abs(ac.start.seconds - t0) > eps) continue;
        var same = false; try { same = ac.projectItem && ac.projectItem.nodeId === pi.nodeId; } catch (eP) {}
        if (!same) continue;
        if (a.mute !== false) { try { ac.remove(false, false); } catch (eR) {} }
        else { try { var e2 = new Time(); e2.seconds = FE.snap(s, t1); ac.end = e2; } catch (eA) {} }
      }
    }
    if (a.fit && a.fit !== 'none') {
      var fr = FE.frameOf(c), sc = fr ? FE.fitScale(fr, a.fit) : 0;
      if (sc) FE.setMotion(c, { scale: sc });
    }
    placed++; tracks[vIdx] = 1;
  }
  var tl = []; for (var k2 in tracks) if (tracks.hasOwnProperty(k2)) tl.push(Number(k2));
  return { placed: placed, missing: missing, tracks: tl };
};
