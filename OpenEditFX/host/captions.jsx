/*
 * captions.jsx \u2014 legendas nativas (trilha de legendas a partir de SRT)
 * e legendas/t\u00edtulos animados com MOGRT (um gr\u00e1fico por bloco).
 */

/* args: { srt } \u2014 importa o SRT e cria trilha de legendas na sequ\u00eancia ativa */
FE.captionsFromSrt = function (a) {
  var s = FE.seq();
  if (typeof s.createCaptionTrack !== 'function') throw FE.Err('CAPTIONS_UNSUPPORTED');
  var bin = FE.bin('OpenEdit FX Captions');
  var before = bin.children.numItems;
  app.project.importFiles([a.srt], true, bin, false);
  var item = null;
  for (var i = bin.children.numItems - 1; i >= 0; i--) {
    var c = bin.children[i], mp = '';
    try { mp = c.getMediaPath(); } catch (e) {}
    if (mp && String(mp).replace(/\\/g, '/') === String(a.srt).replace(/\\/g, '/')) { item = c; break; }
  }
  if (!item && bin.children.numItems > before) item = bin.children[bin.children.numItems - 1];
  if (!item) throw FE.Err('SRT_IMPORT_FAILED');
  var fmt = (typeof Sequence !== 'undefined' && Sequence.CAPTION_FORMAT_SUBTITLE !== undefined) ? Sequence.CAPTION_FORMAT_SUBTITLE : 0;
  s.createCaptionTrack(item, 0, fmt);
  return { ok: true };
};

/* ===================== LEGENDAS COM MOGRT (estilo do template) ===================== */

/*
 * Tipo de cada parametro do MOGRT.
 * Cuidado: no Premiere getColorValue() NAO da erro nos parametros que nao sao cor
 * (devolve zeros/lixo). Cor so quando getValue() e o numero ARGB empacotado
 * (16 bits por canal -> sempre >= 2^32 quando ha alguma cor) ou o nome diz "cor".
 */
FE.COLOR_NAME = /colou?r|\bcor\b|\bcores\b/i;
FE.mgtKind = function (p, v) {
  if (typeof v === 'string' && v.charAt(0) === '{' && v.indexOf('textEditValue') >= 0) return 'text';
  if (typeof v === 'boolean') return 'bool';
  if (v && typeof v === 'object' && v.length !== undefined) return 'array';
  if (typeof v === 'string') return 'string';
  var c = null;
  try { c = p.getColorValue(); } catch (e) { c = null; }
  var hasColor = c && c.length === 4;
  if (typeof v === 'number') {
    if (hasColor && v === Math.floor(v) && Math.abs(v) >= 4294967296) return 'color';
    if (hasColor && FE.COLOR_NAME.test(String(p.displayName)) && v === Math.floor(v) && v >= 0) return 'color';
    return 'number';
  }
  return hasColor ? 'color' : 'other';
};

/* Le todos os parametros do componente MOGRT de um clipe */
FE.readMgt = function (clip) {
  var comp = null;
  try { comp = clip.getMGTComponent(); } catch (e) {}
  if (!comp) return null;
  var props = [];
  for (var i = 0; i < comp.properties.numItems; i++) {
    var p = comp.properties[i], v = null;
    try { v = p.getValue(); } catch (e1) {}
    var kind = FE.mgtKind(p, v);
    var item = { index: i, name: String(p.displayName), kind: kind };
    if (kind === 'color') {
      var c = p.getColorValue();
      item.argb = [Number(c[0]), Number(c[1]), Number(c[2]), Number(c[3])];          // exato, para colar
      item.value = [c[1] / 255, c[2] / 255, c[3] / 255, c[0] / 255];                 // r,g,b,a 0-1 (painel)
    } else if (kind === 'array') { item.value = []; for (var k = 0; k < v.length; k++) item.value.push(v[k]); }
    else item.value = v;
    if (kind === 'text') {
      try {
        var o = JSON.parse(v), fi = o.fonteditinfo || o;
        item.text = o.textEditValue; item.font = fi.fontEditValue; item.fontSize = fi.fontSizeEditValue;
      } catch (e3) {}
    }
    props.push(item);
  }
  return props;
};

FE.motionOf = function (clip) {
  var m = FE.motionComp(clip);
  if (!m) return null;
  var out = {};
  var pos = FE.findProp(m, ['Position', 'Posi\u00e7\u00e3o', 'Posici\u00f3n'], 0);
  var sc = FE.findProp(m, ['Scale', 'Escala', '\u00c9chelle'], 1);
  try { if (pos && !pos.isTimeVarying()) out.position = pos.getValue(); } catch (e) {}
  try { if (sc && !sc.isTimeVarying()) out.scale = sc.getValue(); } catch (e2) {}
  return out;
};

FE.selectedMgtClips = function () {
  var s = FE.seq(), sel = s.getSelection(), out = [];
  for (var i = 0; i < sel.length; i++) {
    var ok = false;
    try { ok = !!sel[i].getMGTComponent(); } catch (e) {}
    if (ok) out.push(sel[i]);
  }
  return out;
};

/* Estilo do MOGRT selecionado na timeline (para copiar para todas as legendas) */
FE.mgtInfo = function () {
  var clips = FE.selectedMgtClips();
  if (!clips.length) throw FE.Err('NO_MOGRT_SELECTED');
  var c = clips[0], path = '', pname = '';
  try { path = c.projectItem.getMediaPath(); } catch (e) {}
  try { pname = c.projectItem.name; } catch (e2) {}
  return { name: c.name, projectName: pname, mogrtPath: path, props: FE.readMgt(c), motion: FE.motionOf(c), start: c.start.seconds, end: c.end.seconds };
};

FE.isArr = function (v) { return v instanceof Array || Object.prototype.toString.call(v) === '[object Array]'; };

/*
 * O JSON do texto guarda o estilo por "run" (trechos do texto): fontEditValue,
 * fontSizeEditValue, fontFSBoldValue... sao listas do tamanho de fontTextRunLength.
 * Trocando o texto, os runs antigos nao batem mais e o Premiere volta ao estilo padrao
 * do template (fonte/tamanho/cor somem). Entao: um run so, cobrindo o texto novo,
 * com o estilo do primeiro run.
 */
FE.fixRuns = function (o, len) {
  if (!o || typeof o !== 'object') return;
  var runs = o.fontTextRunLength;
  if (!FE.isArr(runs)) return;
  var n = runs.length;
  if (n > 1) for (var k in o) {
    if (!o.hasOwnProperty(k) || k === 'textEditValue' || k === 'fontTextRunLength') continue;
    if (FE.isArr(o[k]) && o[k].length === n) o[k] = [o[k][0]];
  }
  o.fontTextRunLength = [len];
};
FE.setRunVal = function (o, key, val) {
  if (!o || o[key] === undefined) return false;
  o[key] = FE.isArr(o[key]) ? [val] : val;
  return true;
};

/* Monta o JSON do texto: parte do JSON do estilo (fonte, tamanho...) e troca so o texto */
FE.textJson = function (baseJson, text, style) {
  var o = null;
  try { o = JSON.parse(baseJson); } catch (e) { o = null; }
  if (!o) return null;
  if (text !== null && text !== undefined) {
    o.textEditValue = String(text);
    var len = String(text).length;
    FE.fixRuns(o, len);
    if (o.fonteditinfo) FE.fixRuns(o.fonteditinfo, len);
  }
  if (style && style.font) { if (!FE.setRunVal(o, 'fontEditValue', style.font) && o.fonteditinfo) FE.setRunVal(o.fonteditinfo, 'fontEditValue', style.font); }
  if (style && style.fontSize) { if (!FE.setRunVal(o, 'fontSizeEditValue', style.fontSize) && o.fonteditinfo) FE.setRunVal(o.fonteditinfo, 'fontSizeEditValue', style.fontSize); }
  return JSON.stringify(o);
};

/*
 * Aplica estilo num clipe MOGRT.
 * style: { props:[{name,kind,value}], font, fontSize }  (props vindas da timeline ou do painel)
 * texts: { "Nome do campo": "texto" } \u2014 campos de texto a preencher (os demais mantem o texto atual)
 */
FE.applyMgtStyle = function (clip, style, texts) {
  var comp = clip.getMGTComponent();
  if (!comp) return 0;
  var byName = {}, i, n = 0;
  if (style && style.props) for (i = 0; i < style.props.length; i++) byName[style.props[i].name] = style.props[i];
  for (i = 0; i < comp.properties.numItems; i++) {
    var p = comp.properties[i], name = String(p.displayName), sp = byName[name];
    var hasText = texts && texts.hasOwnProperty(name);
    try {
      var cur = p.getValue();
      var isText = typeof cur === 'string' && cur.charAt(0) === '{' && cur.indexOf('textEditValue') >= 0;
      if (isText) {
        if (!hasText && !(sp && sp.kind === 'text') && !(style && (style.font || style.fontSize))) continue;
        var base = sp && sp.kind === 'text' && sp.value ? sp.value : cur;
        var keep = null;
        try { keep = JSON.parse(cur).textEditValue; } catch (eK) {}
        var js = FE.textJson(base, hasText ? texts[name] : keep, style);
        if (js) { p.setValue(js, true); n++; }
        continue;
      }
      if (!sp) continue;
      var kind = FE.mgtKind(p, cur);
      if (sp.kind === 'color') {
        // cor so com setColorValue: setValue numa cor deixa branco
        if (kind !== 'color' && kind !== 'number' && kind !== 'other') continue;
        var argb = sp.argb;
        if (!argb && sp.value) { var c = sp.value; argb = [Math.round((c[3] === undefined ? 1 : c[3]) * 255), Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)]; }
        if (!argb) continue;
        p.setColorValue(argb[0], argb[1], argb[2], argb[3], true);
        n++;
      } else if (kind === 'color') {
        continue; // parametro de cor no destino, valor de outro tipo na origem: nao mexe
      } else if (sp.kind === 'bool' || sp.kind === 'number' || sp.kind === 'scale' || sp.kind === 'menu' || sp.kind === 'array' || sp.kind === 'point' || sp.kind === 'string') {
        if (sp.value === null || sp.value === undefined) continue;
        if (kind === 'array' && typeof sp.value === 'number') {
          // controle de escala ([x, y, z, travado]) recebendo um numero so: x = y = valor
          var arr = []; for (var q = 0; q < cur.length; q++) arr.push(cur[q]);
          arr[0] = sp.value; if (arr.length > 1) arr[1] = sp.value;
          p.setValue(arr, true); n++;
          continue;
        }
        if ((sp.kind === 'array' || sp.kind === 'point') !== (kind === 'array')) continue; // tipos diferentes (outro template)
        p.setValue(sp.value, true); n++;
      }
    } catch (e) {}
  }
  return n;
};

FE.setMotion = function (clip, motion) {
  if (!motion) return;
  var m = FE.motionComp(clip);
  if (!m) return;
  var pos = FE.findProp(m, ['Position', 'Posi\u00e7\u00e3o', 'Posici\u00f3n'], 0);
  var sc = FE.findProp(m, ['Scale', 'Escala', '\u00c9chelle'], 1);
  try { if (motion.position && pos) pos.setValue(motion.position, true); } catch (e) {}
  try { if (motion.scale && sc) sc.setValue(motion.scale, true); } catch (e2) {}
};

/* Tamanho do quadro do MOGRT (metadados do item no projeto: "1080 x 1920") */
FE.frameOf = function (clip) {
  try {
    var md = String(clip.projectItem.getProjectMetadata());
    var m = md.match(/VideoInfo>\s*(\d+)\s*x\s*(\d+)/);
    if (m) return { w: Number(m[1]), h: Number(m[2]) };
  } catch (e) {}
  try {
    var fi = clip.projectItem.getFootageInterpretation();
    if (fi && fi.frameWidth) return { w: fi.frameWidth, h: fi.frameHeight };
  } catch (e2) {}
  return null;
};
/* Escala (%) para encaixar o quadro do MOGRT na sequencia. mode: width | fit | cover */
FE.fitScale = function (fr, mode) {
  var st = FE.seq().getSettings(), W = st.videoFrameWidth, H = st.videoFrameHeight;
  if (!fr || !fr.w || !fr.h || !W || !H) return 0;
  var sw = W / fr.w, sh = H / fr.h, k;
  if (mode === 'width') k = sw; else if (mode === 'cover') k = Math.max(sw, sh); else k = Math.min(sw, sh);
  if (Math.abs(k - 1) < 0.005) return 0;
  return Math.round(k * 10000) / 100;
};

/*
 * Posicao vertical da legenda (1.6.6). Mexe so na Posicao do Movimento do clipe
 * (normalizada 0..1, como no Controle de efeitos), com valores por proporcao:
 *   pos: { mode: 'template'|'top'|'center'|'bottom'|'custom', y, table: { landscape|portrait|square|feed: {top,center,bottom} } }
 * 'template' (padrao) devolve null: a legenda fica onde o template foi feito (como ate a 1.6.5).
 */
FE.captionAspect = function () {
  var st = FE.seq().getSettings(), W = Number(st.videoFrameWidth), H = Number(st.videoFrameHeight);
  if (!W || !H) return 'landscape';
  var r = W / H;
  return r > 1.2 ? 'landscape' : r >= 0.9 ? 'square' : r >= 0.7 ? 'feed' : 'portrait';
};
FE.captionPosY = function (pos) {
  if (!pos || !pos.mode || pos.mode === 'template') return null;
  var y = null;
  if (pos.mode === 'custom') y = Number(pos.y);
  else {
    var tb = pos.table ? pos.table[FE.captionAspect()] : null;
    if (tb && tb[pos.mode] !== undefined) y = Number(tb[pos.mode]);
  }
  if (y === null || isNaN(y)) return null;
  return Math.max(0.02, Math.min(0.98, y));
};
FE.setPosY = function (clip, y) {
  var m = FE.motionComp(clip);
  if (!m) return false;
  var pos = FE.findProp(m, ['Position', 'Posi\u00e7\u00e3o', 'Posici\u00f3n'], 0);
  if (!pos) return false;
  try {
    var v = pos.getValue(), x = 0.5, yy = y;
    if (v && v.length >= 2) {
      x = Number(v[0]);
      // versoes que devolvem pixels em vez de 0..1
      if (Number(v[0]) > 1.5 || Number(v[1]) > 1.5) yy = y * Number(FE.seq().getSettings().videoFrameHeight);
    }
    pos.setValue([x, yy], true);
    return true;
  } catch (e) { return false; }
};

/*
 * Destaque de palavras de impacto (opcional): so nos itens com hl = true.
 *   a.hl: { color: { name, kind: 'color', argb: [a, r, g, b] } | null, scale: 1.15 | null }
 * A cor vai num parametro de cor do template (o painel escolhe qual); o tamanho multiplica a Escala
 * do Movimento depois do encaixe e da posicao.
 */
FE.bumpScale = function (clip, f) {
  var m = FE.motionComp(clip);
  if (!m || !(f > 0)) return false;
  var sc = FE.findProp(m, ['Scale', 'Escala', '\u00c9chelle'], 1);
  if (!sc) return false;
  try {
    var v = Number(sc.getValue());
    if (!(v > 0)) return false;
    sc.setValue(Math.round(v * f * 100) / 100, true);
    return true;
  } catch (e) { return false; }
};

/* Faixa de video para as legendas: -1 = nova trilha */
FE.captionTrack = function (want) {
  var s = FE.seq();
  if (want !== undefined && want >= 1 && want < s.videoTracks.numTracks) return want;
  FE.qeSeq().addTracks(1, s.videoTracks.numTracks, 0);
  return FE.seq().videoTracks.numTracks - 1;
};

/*
 * Coloca as legendas (um MOGRT por bloco). Chamado em lotes pelo painel.
 * a: { mogrt, items:[{start,end,text,lines,words}], track, overwrite, checkBusy,
 *      lineProps:[campo1, campo2], style, motion, fit, position, hl, from, to }
 */
FE.placeCaptions = function (a) {
  var s = FE.seq();
  if (!a.mogrt || !(new File(a.mogrt)).exists) throw FE.Err('NO_MOGRT');
  if (typeof s.importMGT !== 'function') throw FE.Err('MOGRT_UNSUPPORTED');
  var items = a.items || [];
  var vIdx = FE.captionTrack(a.track);
  s = FE.seq();
  var track = s.videoTracks[vIdx];
  if (FE.trackLocked(track)) throw FE.Err('TRACK_LOCKED');
  // trilha ocupada no intervalo?
  if (a.checkBusy) {
    var from = a.from !== undefined ? a.from : (items.length ? items[0].start : 0);
    var to = a.to !== undefined ? a.to : (items.length ? items[items.length - 1].end : 0);
    var busy = [];
    for (var b = 0; b < track.clips.numItems; b++) { var cb = track.clips[b]; if (cb.start.seconds < to && cb.end.seconds > from) busy.push(cb); }
    if (busy.length && !a.overwrite) throw FE.Err('TRACK_BUSY', busy.length);
    for (b = busy.length - 1; b >= 0; b--) { try { busy[b].remove(false, false); } catch (eR) {} }
  }
  var placed = 0, eps = FE.frameDur(s) / 2, mapped = [];
  if (a.lineProps) for (var lp = 0; lp < a.lineProps.length; lp++) if (a.lineProps[lp]) mapped.push(a.lineProps[lp]);
  var frame = null, fitScale = null, posY = FE.captionPosY(a.position), hlPlaced = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var clip = s.importMGT(a.mogrt, FE.ticksOf(FE.snap(s, it.start)), vIdx, 0);
    if (!clip) continue;
    placed++;
    // encaixe no quadro da sequencia (o MOGRT tem o tamanho da comp dele: 1080x1920, 3840x2160...)
    if (a.fit && a.fit !== 'none' && fitScale === null) {
      frame = FE.frameOf(clip);
      fitScale = frame ? FE.fitScale(frame, a.fit) : 0;
    }
    if (fitScale) FE.setMotion(clip, { scale: fitScale });
    try { var e = new Time(); e.seconds = Math.max(FE.snap(s, it.end), FE.snap(s, it.start) + FE.frameDur(s)); clip.end = e; } catch (eE) {}
    try { clip.name = String(it.text).replace(/[\r\n]+/g, ' ').substr(0, 60); } catch (eN) {}
    var texts = {}, lines = it.lines && it.lines.length ? it.lines : [it.text];
    var props = FE.readMgt(clip) || [];
    if (mapped.length) {
      // linha 1 -> campo 1, linha 2 -> campo 2 ... ; linhas a mais vao juntas no ultimo campo
      for (var m = 0; m < mapped.length; m++) {
        if (m < mapped.length - 1) texts[mapped[m]] = lines[m] || '';
        else texts[mapped[m]] = lines.slice(m).join('\r');
      }
    } else {
      for (var q = 0; q < props.length; q++) if (props[q].kind === 'text') { texts[props[q].name] = lines.join('\r'); break; }
    }
    // apaga os campos de texto do template que nao foram usados (ex.: "Subtitle" padrao)
    if (a.clearUnused) for (var u = 0; u < props.length; u++) if (props[u].kind === 'text' && !texts.hasOwnProperty(props[u].name)) texts[props[u].name] = '';
    FE.applyMgtStyle(clip, a.style, texts);
    if (a.motion) FE.setMotion(clip, a.motion);
    if (posY !== null) FE.setPosY(clip, posY);   // posicao escolhida no painel vence a do estilo copiado
    // linha mais larga que o template: diminui so esse clipe (o texto nao sai cortado nas laterais)
    if (it.shrink && it.shrink < 0.995) {
      var mc = FE.motionComp(clip), scp = mc ? FE.findProp(mc, ['Scale', 'Escala', '\u00c9chelle'], 1) : null;
      try { if (scp) scp.setValue(Math.round(Number(scp.getValue()) * it.shrink * 100) / 100, true); } catch (eS) {}
    }
    // destaque de palavra de impacto (opcional): cor e/ou tamanho so neste clipe
    if (a.hl && it.hl) {
      if (a.hl.color && a.hl.color.name) FE.applyMgtStyle(clip, { props: [a.hl.color] }, null);
      if (a.hl.scale && a.hl.scale !== 1) FE.bumpScale(clip, Number(a.hl.scale));
      hlPlaced++;
    }
  }
  return { placed: placed, track: vIdx, frame: frame, scale: fitScale, posY: posY, highlighted: hlPlaced };
};

/* Reaplica o estilo nos MOGRTs ja colocados (trilha inteira ou selecao), mantendo o texto */
FE.updateCaptions = function (a) {
  var s = FE.seq(), clips = [], i;
  if (a.track >= 0) {
    var t = s.videoTracks[a.track];
    if (!t) throw FE.Err('NO_TRACK');
    for (i = 0; i < t.clips.numItems; i++) { var ok = false; try { ok = !!t.clips[i].getMGTComponent(); } catch (e) {} if (ok) clips.push(t.clips[i]); }
  } else clips = FE.selectedMgtClips();
  if (!clips.length) throw FE.Err('NO_MOGRT_SELECTED');
  var n = 0;
  for (i = 0; i < clips.length; i++) { FE.applyMgtStyle(clips[i], a.style, null); if (a.motion) FE.setMotion(clips[i], a.motion); n++; }
  return { updated: n };
};

/* Trilhas de video com quantos MOGRTs cada uma tem */
FE.mgtTracks = function () {
  var s = FE.seq(), out = [];
  for (var i = 0; i < s.videoTracks.numTracks; i++) {
    var t = s.videoTracks[i], n = 0;
    for (var j = 0; j < t.clips.numItems; j++) { try { if (t.clips[j].getMGTComponent()) n++; } catch (e) {} }
    out.push({ index: i, clips: t.clips.numItems, mogrts: n, locked: FE.trackLocked(t) });
  }
  return out;
};

/*
 * Re-transcrever: legendas MOGRT atuais de uma trilha (texto e tempo de cada uma).
 * a.track >= 1: essa trilha; senao a trilha (V2 em diante) com mais MOGRTs.
 */
FE.mgtTrackOf = function (want) {
  var s = FE.seq(), best = -1, bn = 0, i, j;
  var count = function (t) { var n = 0; for (var k = 0; k < t.clips.numItems; k++) { try { if (t.clips[k].getMGTComponent()) n++; } catch (e) {} } return n; };
  if (want >= 1 && want < s.videoTracks.numTracks && count(s.videoTracks[want]) > 0) return want;
  for (i = 1; i < s.videoTracks.numTracks; i++) { j = count(s.videoTracks[i]); if (j > bn) { bn = j; best = i; } }
  return best;
};
FE.captionClips = function (a) {
  if (a && a.mogrt !== undefined && !(a.mogrt && (new File(a.mogrt)).exists)) throw FE.Err('NO_MOGRT');   // confere ANTES de apagar as atuais
  var s = FE.seq(), idx = FE.mgtTrackOf(a && a.track !== undefined ? a.track : -1), out = [];
  if (idx < 0) throw FE.Err('NO_CAPTIONS_FOUND');
  var t = s.videoTracks[idx];
  if (FE.trackLocked(t)) throw FE.Err('TRACK_LOCKED');
  for (var i = 0; i < t.clips.numItems; i++) {
    var c = t.clips[i], props = null;
    try { if (c.getMGTComponent()) props = FE.readMgt(c); } catch (e) {}
    if (!props) continue;
    var lines = [];
    for (var p = 0; p < props.length; p++) {
      if (props[p].kind !== 'text' || props[p].text === undefined || props[p].text === null) continue;
      var parts = String(props[p].text).split(/\r\n|\r|\n/);
      for (var q = 0; q < parts.length; q++) if (parts[q].replace(/\s+/g, '') !== '') lines.push(parts[q]);
    }
    if (!lines.length) continue;
    out.push({ start: c.start.seconds, end: c.end.seconds, text: lines.join(' '), lines: lines });
  }
  if (!out.length) throw FE.Err('NO_CAPTIONS_FOUND');
  return { track: idx, items: out };
};
/* apaga so os MOGRTs da trilha (o resto fica) */
FE.removeCaptionClips = function (a) {
  var s = FE.seq(), t = s.videoTracks[a.track], n = 0;
  if (!t) throw FE.Err('NO_TRACK');
  if (FE.trackLocked(t)) throw FE.Err('TRACK_LOCKED');
  for (var i = t.clips.numItems - 1; i >= 0; i--) {
    var ok = false;
    try { ok = !!t.clips[i].getMGTComponent(); } catch (e) {}
    if (ok) { try { t.clips[i].remove(false, false); n++; } catch (e2) {} }
  }
  return { removed: n };
};

/* Move o clipe na vertical (dy em fracao da altura do quadro; negativo = sobe) */
FE.shiftPosY = function (clip, dy) {
  var m = FE.motionComp(clip);
  if (!m || !dy) return false;
  var pos = FE.findProp(m, ['Position', 'Posi\u00e7\u00e3o', 'Posici\u00f3n'], 0);
  if (!pos) return false;
  try {
    var v = pos.getValue();
    if (!v || v.length < 2) return false;
    var px = Number(v[0]) > 1.5 || Number(v[1]) > 1.5;
    var d = px ? dy * Number(FE.seq().getSettings().videoFrameHeight) : dy;
    pos.setValue([Number(v[0]), Number(v[1]) + d], true);
    return true;
  } catch (e) { return false; }
};

/* Ha legenda (MOGRT ou clipe em trilha acima da V1) no intervalo, fora da trilha 'skip'? */
FE.captionsInRange = function (a, b, skip) {
  var s = FE.seq(), n = 0;
  for (var i = 1; i < s.videoTracks.numTracks; i++) {
    if (i === skip) continue;
    var t = s.videoTracks[i];
    for (var j = 0; j < t.clips.numItems; j++) {
      var c = t.clips[j];
      if (c.start.seconds < b && c.end.seconds > a) { var mg = false; try { mg = !!c.getMGTComponent(); } catch (e) {} if (mg) n++; }
    }
  }
  return n;
};

/*
 * Nome e cargo (lower third) na agulha da timeline.
 * a: { mogrt, dur, name, role, nameField, roleField, fit, position: 'auto'|'bottom'|'raise'|'top', gap }
 *  - template com 2 campos: nome no campo 1, cargo no campo 2
 *  - template com 1 campo: o cargo vai num segundo clipe, logo abaixo (linha separada)
 *  - 'auto': se ja houver legenda nesse trecho, a tarja sobe para nao ficar em cima dela
 */
FE.placeLowerThird = function (a) {
  var s = FE.seq();
  if (!s) throw FE.Err('NO_SEQUENCE');
  var t0 = Number(s.getPlayerPosition().seconds);
  var dur = Math.max(1, Number(a.dur) || 5);
  var name = String(a.name || ''), role = String(a.role || '');
  var split = !!role && !a.roleField;
  var gap = Number(a.gap) > 0 ? Number(a.gap) : 0.06;
  var vIdx = FE.freeVideoTrack(1, t0, t0 + dur);
  var caps = FE.captionsInRange(t0, t0 + dur, vIdx);
  var mode = a.position || 'auto', dy = 0;
  if (mode === 'raise' || (mode === 'auto' && caps > 0)) dy = -0.2;
  else if (mode === 'top') dy = -0.62;
  var common = { mogrt: a.mogrt, checkBusy: false, clearUnused: true, fit: a.fit || 'fit' };
  var r1 = FE.placeCaptions({ mogrt: common.mogrt, checkBusy: false, clearUnused: true, fit: common.fit, track: vIdx,
    lineProps: split ? [a.nameField || ''] : [a.nameField || '', a.roleField || ''],
    items: [{ start: t0, end: t0 + dur, text: name + (role ? ' - ' + role : ''), lines: split ? [name] : (role ? [name, role] : [name]) }] });
  var c1 = FE.vClipAt(vIdx, t0);
  if (c1) FE.shiftPosY(c1, dy - (split ? gap : 0));
  var r = { placed: r1.placed, track: vIdx, start: t0, raised: dy !== 0, captions: caps, split: split };
  if (split) {
    var v2 = FE.freeVideoTrack(vIdx + 1, t0, t0 + dur);
    var r2 = FE.placeCaptions({ mogrt: common.mogrt, checkBusy: false, clearUnused: true, fit: common.fit, track: v2,
      lineProps: [a.nameField || ''], items: [{ start: t0, end: t0 + dur, text: role, lines: [role] }] });
    var c2 = FE.vClipAt(v2, t0);
    if (c2) FE.shiftPosY(c2, dy);
    r.placed += r2.placed; r.track2 = v2;
  }
  return r;
};

/* Clipe da trilha de video idx que comeca em t (o recem-colocado) */
FE.vClipAt = function (idx, t) {
  var tr = FE.seq().videoTracks[idx], best = null, bd = 1e9;
  if (!tr) return null;
  for (var i = 0; i < tr.clips.numItems; i++) { var d = Math.abs(tr.clips[i].start.seconds - t); if (d < bd) { bd = d; best = tr.clips[i]; } }
  return bd < 0.5 ? best : null;
};
