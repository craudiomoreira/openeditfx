/*
 * textanim.jsx - Animacao de texto: troca o texto selecionado na timeline por um
 * MOGRT animado, no mesmo lugar e com a mesma duracao, levando junto o texto e,
 * se pedido, fonte, tamanho, cor e posicao do original.
 * Usa FE.readMgt / FE.textJson / FE.mgtKind / FE.setMotion / FE.motionOf (captions.jsx).
 * Arquivo ASCII puro.
 */

FE.SOURCE_TEXT = /^(source text|texto de origem|texto de origen|texte source|quelltext|testo sorgente)$/i;

/* Indice da trilha de video de um clipe (ou -1) */
FE.videoTrackOf = function (clip) {
  var s = FE.seq();
  for (var t = 0; t < s.videoTracks.numTracks; t++) {
    var tr = s.videoTracks[t];
    for (var i = 0; i < tr.clips.numItems; i++) {
      var c = tr.clips[i];
      if (c === clip || (c.nodeId && clip.nodeId && c.nodeId === clip.nodeId)) return t;
    }
  }
  return -1;
};

/* So mexe em texto: MOGRT/grafico ou clipe com componente Texto (nunca em video comum) */
FE.isTextClip = function (clip) {
  try { if (clip.getMGTComponent()) return true; } catch (e) {}
  try {
    for (var c = 0; c < clip.components.numItems; c++) {
      var comp = clip.components[c];
      if (/text/i.test(String(comp.matchName || '')) || /^(text|texto|texte)$/i.test(String(comp.displayName || ''))) return true;
      for (var k = 0; k < comp.properties.numItems; k++) if (FE.SOURCE_TEXT.test(String(comp.properties[k].displayName))) return true;
    }
  } catch (e2) {}
  return false;
};

FE.parseTextJson = function (v) {
  if (typeof v !== 'string' || v.indexOf('textEditValue') < 0) return null;
  try {
    var o = JSON.parse(v), fi = o.fonteditinfo || o;
    var first = function (x) { return FE.isArr(x) ? x[0] : x; };
    return { text: o.textEditValue, font: first(fi.fontEditValue), size: first(fi.fontSizeEditValue) };
  } catch (e) { return null; }
};

/*
 * Le o que der do texto de origem: MOGRT (legenda, titulo) ou texto nativo do Premiere.
 * -> { text, font, size, argb, motion }
 */
FE.textSourceOf = function (clip) {
  var out = { text: '', font: '', size: 0, argb: null, motion: null };
  var props = null;
  try { props = FE.readMgt(clip); } catch (e) { props = null; }
  if (props) {
    var lines = [], firstColor = null, fillColor = null;
    for (var i = 0; i < props.length; i++) {
      var p = props[i];
      if (p.kind === 'text') {
        if (p.text) lines.push(p.text);
        if (!out.font && p.font) out.font = FE.isArr(p.font) ? p.font[0] : p.font;
        if (!out.size && p.fontSize) out.size = Number(FE.isArr(p.fontSize) ? p.fontSize[0] : p.fontSize) || 0;
      } else if (p.kind === 'color' && p.argb) {
        if (!firstColor) firstColor = p.argb;
        if (!fillColor && /fill|preench|relleno|^colou?r$|^cor$|text/i.test(p.name)) fillColor = p.argb;
      }
    }
    out.text = lines.join('\r');
    out.argb = fillColor || firstColor;
  } else {
    // texto nativo (ferramenta Texto): componente Texto > "Texto de origem"
    try {
      for (var c = 0; c < clip.components.numItems && !out.text; c++) {
        var comp = clip.components[c];
        for (var k = 0; k < comp.properties.numItems; k++) {
          var pr = comp.properties[k], v = null;
          var isSrc = FE.SOURCE_TEXT.test(String(pr.displayName));
          try { v = pr.getValue(); } catch (e2) { v = null; }
          var j = FE.parseTextJson(v);
          if (j && (isSrc || j.text)) { out.text = j.text || ''; out.font = j.font || ''; out.size = Number(j.size) || 0; break; }
        }
      }
    } catch (e3) {}
  }
  if (!out.text) { try { out.text = String(clip.name || ''); } catch (e4) {} }   // o Premiere nomeia o clipe de texto com o proprio texto
  try { out.motion = FE.motionOf(clip); } catch (e5) {}
  return out;
};

/* Preenche o MOGRT animado com o texto (e o estilo) do original */
FE.fillTextAnim = function (clip, src, keepStyle) {
  var comp = clip.getMGTComponent();
  if (!comp) return false;
  var textDone = false, colorDone = false, scaleProp = null;
  for (var i = 0; i < comp.properties.numItems; i++) {
    var p = comp.properties[i], name = String(p.displayName), cur = null;
    try { cur = p.getValue(); } catch (e) { continue; }
    var kind = FE.mgtKind(p, cur);
    if (kind === 'text' && !textDone) {
      var style = keepStyle ? { font: src.font || '', fontSize: src.size || 0 } : null;
      var js = FE.textJson(cur, src.text, style);
      if (js) { p.setValue(js, true); textDone = true; }
    } else if (keepStyle && kind === 'color' && !colorDone && src.argb && /^(colou?r|cor|fill|fill colou?r|text colou?r)$/i.test(name)) {
      p.setColorValue(src.argb[0], src.argb[1], src.argb[2], src.argb[3], true); colorDone = true;
    } else if (kind === 'array' && !scaleProp && cur.length >= 3 && /^(scale|escala)\b/i.test(name)) {
      scaleProp = { p: p, v: cur };   // escala da camada de texto ([x, y, z]); o 'Scale' do grupo de animacao e um ponto [x, y]
    }
  }
  // o template aumenta o texto pela escala da camada (ex.: 351%); com o tamanho do original,
  // a escala volta a 100% para o texto sair do mesmo tamanho que estava
  if (keepStyle && src.size && scaleProp && scaleProp.v && scaleProp.v.length >= 2) {
    var arr = []; for (var q = 0; q < scaleProp.v.length; q++) arr.push(scaleProp.v[q]);
    arr[0] = 100; arr[1] = 100;
    try { scaleProp.p.setValue(arr, true); } catch (e6) {}
  }
  return textDone;
};

/*
 * a: { mogrt, keepStyle, replace, atPlayhead, text }
 *  replace=true : o MOGRT entra no lugar do texto (mesma trilha, mesmo inicio e fim)
 *  replace=false: entra numa trilha nova acima e o original fica desativado
 */
FE.textAnimApply = function (a) {
  var s = FE.seq();
  if (!a.mogrt || !(new File(a.mogrt)).exists) throw FE.Err('NO_MOGRT');
  if (typeof s.importMGT !== 'function') throw FE.Err('MOGRT_UNSUPPORTED');
  var sel = [], raw = [];
  if (!a.forcePlayhead) { try { raw = s.getSelection(); } catch (e) { raw = []; } }
  for (var i = 0; i < raw.length; i++) {
    if (!FE.isTextClip(raw[i])) continue;
    var vt = FE.videoTrackOf(raw[i]);
    if (vt >= 0) sel.push({ clip: raw[i], track: vt });
  }
  var jobs = [];
  if (!sel.length) {
    if (!a.atPlayhead) throw FE.Err('NO_TEXT_SELECTED');
    var cti = 0; try { cti = s.getPlayerPosition().seconds; } catch (e1) {}
    jobs.push({ start: cti, end: cti + 4, track: -1, src: { text: a.text || 'Texto', font: '', size: 0, argb: null, motion: null } });
  } else {
    for (var j = 0; j < sel.length; j++) {
      var c = sel[j].clip;
      jobs.push({ clip: c, start: c.start.seconds, end: c.end.seconds, track: sel[j].track, src: FE.textSourceOf(c) });
    }
  }
  var newTrack = null, done = 0, names = [];
  for (var k = 0; k < jobs.length; k++) {
    var jb = jobs[k], vIdx = jb.track;
    if (jb.clip && a.replace !== false) {
      try { jb.clip.remove(false, false); } catch (eR) {}
    } else {
      if (newTrack === null) newTrack = FE.captionTrack(-1);
      vIdx = newTrack;
      if (jb.clip) { try { jb.clip.disabled = true; } catch (eD) {} }
    }
    s = FE.seq();
    var nc = s.importMGT(a.mogrt, FE.ticksOf(FE.snap(s, jb.start)), vIdx, 0);
    if (!nc) continue;
    try { var e = new Time(); e.seconds = Math.max(FE.snap(s, jb.end), FE.snap(s, jb.start) + FE.frameDur(s)); nc.end = e; } catch (eE) {}
    try { nc.name = String(jb.src.text).replace(/[\r\n]+/g, ' ').substr(0, 60); } catch (eN) {}
    FE.fillTextAnim(nc, jb.src, a.keepStyle !== false && !!jb.clip);
    if (a.keepStyle !== false && jb.src.motion) FE.setMotion(nc, jb.src.motion);
    done++; names.push(jb.src.text);
  }
  return { applied: done, track: newTrack, texts: names };
};
