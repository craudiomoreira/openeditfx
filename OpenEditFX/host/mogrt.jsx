/*
 * mogrt.jsx \u2014 aplica Motion Graphics Templates (.mogrt) na timeline
 * e preenche o texto / estilo (fonte, tamanho, cor) quando o template exp\u00f5e esses campos.
 */

/* Primeira trilha de v\u00eddeo livre no intervalo [a,b] a partir de minIdx (cria se precisar) */
FE.freeVideoTrack = function (minIdx, a, b) {
  var s = FE.seq();
  for (var i = Math.max(1, minIdx || 1); i < s.videoTracks.numTracks; i++) {
    var t = s.videoTracks[i];
    if (FE.trackLocked(t)) continue;
    var busy = false;
    for (var j = 0; j < t.clips.numItems; j++) { var c = t.clips[j]; if (c.start.seconds < b && c.end.seconds > a) { busy = true; break; } }
    if (!busy) return i;
  }
  FE.qeSeq().addTracks(1, s.videoTracks.numTracks, 0);
  return FE.seq().videoTracks.numTracks - 1;
};

/* L\u00ea o valor de texto de um par\u00e2metro (Premiere guarda texto como JSON com textEditValue) */
FE.setTextParam = function (prop, text) {
  var v = prop.getValue();
  if (typeof v === 'string' && v.charAt(0) === '{') {
    try {
      var o = JSON.parse(v);
      if (o.textEditValue !== undefined) { o.textEditValue = text; prop.setValue(JSON.stringify(o), true); return true; }
    } catch (e) {}
  }
  if (typeof v === 'string') { prop.setValue(text, true); return true; }
  return false;
};

FE.hexToColor = function (hex) {
  var h = String(hex).replace('#', '');
  return [1, parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
};

/*
 * args: { mogrt, items:[{text,start,end}], minTrack, style:{size,color,font}, setDuration:true }
 * Coloca um gr\u00e1fico por item. Retorna quantos foram criados.
 */
FE.placeMogrts = function (a) {
  var s = FE.seq();
  if (!a.mogrt || !(new File(a.mogrt)).exists) throw FE.Err('NO_MOGRT');
  if (typeof s.importMGT !== 'function') throw FE.Err('MOGRT_UNSUPPORTED');
  var items = a.items || [], placed = 0, textSet = 0;
  // escolhe UMA trilha livre para todo o lote (mant\u00e9m legendas organizadas)
  var first = items.length ? items[0].start : 0, last = items.length ? items[items.length - 1].end : 0;
  var vIdx = a.track >= 1 ? a.track : FE.freeVideoTrack(a.minTrack || 1, first, last);
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var clip = s.importMGT(a.mogrt, FE.ticksOf(FE.snap(s, it.start)), vIdx, 0);
    if (!clip) continue;
    placed++;
    if (a.setDuration !== false && it.end > it.start) {
      try { var e = new Time(); e.seconds = FE.snap(s, it.end); clip.end = e; } catch (e1) {}
    }
    var comp = null;
    try { comp = clip.getMGTComponent(); } catch (e2) {}
    if (!comp) continue;
    var textDone = false;
    for (var p = 0; p < comp.properties.numItems; p++) {
      var pr = comp.properties[p], dn = String(pr.displayName);
      if (!textDone && it.text !== undefined) {
        try { if (FE.setTextParam(pr, it.text)) { textDone = true; textSet++; continue; } } catch (e3) {}
      }
      if (!a.style) continue;
      try {
        if (a.style.size && /size|tamanho|tama\u00f1o|font size/i.test(dn)) pr.setValue(Number(a.style.size), true);
        else if (a.style.color && /colou?r|cor\b|fill|preenchimento/i.test(dn)) pr.setColorValue ? pr.setColorValue.apply(pr, FE.hexToColor(a.style.color).concat([true])) : null;
        else if (a.style.position && /position|posi/i.test(dn)) {
          var y = a.style.position === 'top' ? 0.15 : a.style.position === 'middle' ? 0.5 : 0.82;
          pr.setValue([0.5, y], true);
        }
      } catch (e4) {}
    }
  }
  return { placed: placed, texts: textSet, track: vIdx };
};

/* Aplica um MOGRT no CTI. args: { mogrt } */
FE.mogrtAtPlayhead = function (a) {
  var s = FE.seq();
  var t = s.getPlayerPosition().seconds;
  return FE.placeMogrts({ mogrt: a.mogrt, items: [{ start: t, end: 0 }], setDuration: false });
};
