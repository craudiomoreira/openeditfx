/*
 * motion.jsx - Motion Presets: clipes de video selecionados (onde a animacao entra).
 * A aplicacao em si usa o pipeline de copiar/colar de presets.jsx (FE.presetRun),
 * com payload.anchor = { start, end, out } para posicionar a camada no inicio (IN)
 * ou no fim (OUT) do clipe. Arquivo ASCII puro.
 */
FE.selectedRanges = function () {
  var s = FE.seq(), sel = [], out = [], seen = {};
  try { sel = s.getSelection(); } catch (e) { sel = []; }
  for (var i = 0; i < sel.length; i++) {
    var c = sel[i], t = -1;
    try { if (String(c.mediaType) !== 'Video') continue; } catch (e1) {}
    for (var v = 0; v < s.videoTracks.numTracks && t < 0; v++) {
      var tr = s.videoTracks[v];
      for (var j = 0; j < tr.clips.numItems; j++) if (tr.clips[j] === c || (c.nodeId && tr.clips[j].nodeId === c.nodeId)) { t = v; break; }
    }
    if (t < 0) continue;
    var a = c.start.seconds, b = c.end.seconds, key = a.toFixed(3) + '-' + b.toFixed(3);
    if (seen[key]) continue;
    seen[key] = true;
    out.push({ start: a, end: b, track: t, name: String(c.name) });
  }
  out.sort(function (x, y) { return x.start - y.start; });
  return out;
};
