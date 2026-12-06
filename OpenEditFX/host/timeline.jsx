/*
 * timeline.jsx \u2014 cortes, remo\u00e7\u00e3o de trechos com sincronia, pontos de edi\u00e7\u00e3o,
 * transi\u00e7\u00f5es, presets de din\u00e2mica (motion) e copiar/colar estilo.
 */

/* Lista de trilhas edit\u00e1veis (n\u00e3o travadas) \u2014 [{track, qe, kind, index}] */
FE.editableTracks = function (s, opts) {
  var q = FE.qeSeq(), out = [], i, skipA = {}, skipV = {};
  if (opts && opts.skipAudio) for (i = 0; i < opts.skipAudio.length; i++) skipA[opts.skipAudio[i]] = true;
  if (opts && opts.skipVideo) for (i = 0; i < opts.skipVideo.length; i++) skipV[opts.skipVideo[i]] = true;
  for (i = 0; i < s.videoTracks.numTracks; i++) if (!FE.trackLocked(s.videoTracks[i]) && !skipV[i]) out.push({ track: s.videoTracks[i], qe: q.getVideoTrackAt(i), kind: 'v', index: i });
  for (i = 0; i < s.audioTracks.numTracks; i++) if (!FE.trackLocked(s.audioTracks[i]) && !skipA[i]) out.push({ track: s.audioTracks[i], qe: q.getAudioTrackAt(i), kind: 'a', index: i });
  return out;
};

/* Corta (razor) todas as trilhas edit\u00e1veis em cada tempo \u2014 s\u00f3 onde existe clipe atravessando */
FE.razorTimes = function (s, tracks, times) {
  var n = 0, eps = FE.frameDur(s) / 2;
  for (var k = times.length - 1; k >= 0; k--) {
    var t = FE.snap(s, times[k]);
    var tc = null;
    for (var i = 0; i < tracks.length; i++) {
      var clips = tracks[i].track.clips, hit = false;
      for (var j = 0; j < clips.numItems; j++) {
        var c = clips[j];
        if (c.start.seconds < t - eps && c.end.seconds > t + eps) { hit = true; break; }
      }
      if (!hit) continue;
      if (!tc) tc = FE.tc(s, t);
      tracks[i].qe.razor(tc);
      n++;
    }
  }
  return n;
};

/* Corta nos tempos informados (Auto Cut). args: { times:[s], skipAudio:[idx] } */
FE.razorAt = function (a) {
  var s = FE.seq();
  var tracks = FE.editableTracks(s, a);
  var times = a.times.slice(0).sort(function (x, y) { return x - y; });
  var n = FE.razorTimes(s, tracks, times);
  return { cuts: times.length, razors: n };
};

/*
 * Remove trechos e fecha os buracos mantendo sincronia entre trilhas.
 * args: { ranges:[{start,end}], skipAudio:[idx], skipVideo:[idx] }
 * 1) razor em todas as bordas  2) apaga peda\u00e7os dentro dos trechos
 * 3) puxa cada clipe restante para a esquerda pela soma dos trechos anteriores
 */
FE.removeRanges = function (a) {
  var s = FE.seq();
  var ranges = a.ranges || [];
  if (!ranges.length) return { removed: 0, seconds: 0 };
  var eps = FE.frameDur(s) / 2, i, j, k;
  // normaliza em frames e ordena
  var R = [];
  for (i = 0; i < ranges.length; i++) {
    var st = FE.snap(s, ranges[i].start), en = FE.snap(s, ranges[i].end);
    if (en - st >= FE.frameDur(s)) R.push({ start: st, end: en });
  }
  R.sort(function (x, y) { return x.start - y.start; });
  var tracks = FE.editableTracks(s, a);
  if (!tracks.length) throw FE.Err('ALL_LOCKED');

  // 1) razor
  var times = [];
  for (i = 0; i < R.length; i++) { times.push(R[i].start); times.push(R[i].end); }
  FE.razorTimes(s, tracks, times);

  // 2) apagar peda\u00e7os dentro dos trechos (sem ripple)
  var removed = 0;
  for (i = 0; i < tracks.length; i++) {
    var clips = tracks[i].track.clips;
    var del = [];
    for (j = 0; j < clips.numItems; j++) {
      var c = clips[j], cs = c.start.seconds, ce = c.end.seconds;
      for (k = 0; k < R.length; k++) {
        if (cs >= R[k].start - eps && ce <= R[k].end + eps) { del.push(c); break; }
        // rabicho de menos de meio frame dentro do trecho (comum em \u00e1udio): apara para n\u00e3o sobrepor depois
        if (cs < R[k].start - eps && ce > R[k].start && ce <= R[k].start + eps) { try { c.end = FE.time(R[k].start); } catch (eT) {} break; }
        if (R[k].start > ce) break;
      }
    }
    for (j = del.length - 1; j >= 0; j--) { try { del[j].remove(false, false); removed++; } catch (e) {} }
  }

  // 3) deslocar \u2014 calcula o destino de cada clipe pelo tempo ORIGINAL
  var shiftAt = function (t) {
    var sh = 0;
    for (var q = 0; q < R.length; q++) { if (R[q].end <= t + eps) sh += R[q].end - R[q].start; else break; }
    return sh;
  };
  var canMove = true, moved = 0, failed = 0;
  var jobs = [];
  for (i = 0; i < tracks.length; i++) {
    var cl = tracks[i].track.clips;
    for (j = 0; j < cl.numItems; j++) {
      var it = cl[j], orig = it.start.seconds, sh = shiftAt(orig);
      if (sh > eps) jobs.push({ item: it, target: orig - sh, shift: sh, orig: orig });
    }
  }
  // da esquerda para a direita: cada clipe s\u00f3 anda para espa\u00e7o j\u00e1 livre
  jobs.sort(function (x, y) { return x.orig - y.orig; });
  for (i = 0; i < jobs.length; i++) {
    var jb = jobs[i];
    try {
      var now = jb.item.start.seconds;
      if (Math.abs(now - jb.target) <= eps) continue; // clipe linkado j\u00e1 foi movido junto
      if (typeof jb.item.move !== 'function') { canMove = false; break; }
      jb.item.move(FE.time(jb.target - now));
      moved++;
    } catch (e) { failed++; }
  }
  if (!canMove) throw FE.Err('MOVE_UNSUPPORTED');
  var total = 0;
  for (i = 0; i < R.length; i++) total += R[i].end - R[i].start;
  return { removed: R.length, pieces: removed, moved: moved, failed: failed, seconds: Math.round(total * 100) / 100 };
};

/* Pontos de edi\u00e7\u00e3o (in\u00edcio de clipes) nas trilhas de v\u00eddeo \u2014 usados p/ transi\u00e7\u00f5es e SFX */
FE.editPoints = function (a) {
  var s = FE.seq(), pts = {}, out = [], eps = FE.frameDur(s);
  var only = a && a.track >= 0 ? a.track : -1;
  for (var i = 0; i < s.videoTracks.numTracks; i++) {
    if (only >= 0 && i !== only) continue;
    if (only < 0 && i > 0) break; // padr\u00e3o: trilha V1 (v\u00eddeo principal)
    var clips = s.videoTracks[i].clips;
    for (var j = 1; j < clips.numItems; j++) {
      var t = clips[j].start.seconds, prevEnd = clips[j - 1].end.seconds;
      if (Math.abs(t - prevEnd) <= eps) { var key = Math.round(t * 100); if (!pts[key]) { pts[key] = 1; out.push(t); } }
    }
  }
  return out;
};

/* Tempos de in\u00edcio de gr\u00e1ficos/textos nas trilhas acima de V1 (para SFX de texto) */
FE.graphicStarts = function () {
  var s = FE.seq(), out = [];
  for (var i = 1; i < s.videoTracks.numTracks; i++) {
    var clips = s.videoTracks[i].clips;
    for (var j = 0; j < clips.numItems; j++) {
      var c = clips[j], isText = false, nm = c.name || '';
      try { isText = !!c.getMGTComponent(); } catch (e) {}
      if (isText || /text|texto|title|t[i\u00ed]tulo|caption|legenda/i.test(nm)) out.push({ time: c.start.seconds, name: nm, track: i });
    }
  }
  return out;
};

/* Transi\u00e7\u00f5es nos pontos de edi\u00e7\u00e3o. args: { points:[s], name, frames, track } */
FE.addTransitions = function (a) {
  var q = FE.qe();
  if (!q) throw FE.Err('QE_UNAVAILABLE');
  var s = FE.seq(), qs = FE.qeSeq();
  var names = [a.name || 'Cross Dissolve', 'Cross Dissolve', 'Dissolu\u00e7\u00e3o cruzada', 'Disoluci\u00f3n cruzada', 'Fondu encha\u00een\u00e9'];
  var tr = null;
  for (var n = 0; n < names.length && !tr; n++) { try { tr = q.project.getVideoTransitionByName(names[n]); } catch (e) {} }
  if (!tr) throw FE.Err('TRANSITION_NOT_FOUND', a.name);
  var frames = a.frames || 10;
  var durTc = '00:00:00:' + (frames < 10 ? '0' : '') + frames;
  var vi = a.track >= 0 ? a.track : 0;
  var qt = qs.getVideoTrackAt(vi);
  var want = {}, eps = FE.frameDur(s), added = 0;
  var pts = a.points || FE.editPoints({ track: vi });
  for (var i = 0; i < pts.length; i++) want[Math.round(pts[i] / eps)] = true;
  for (var j = 0; j < qt.numItems; j++) {
    var it = qt.getItemAt(j);
    if (!it || it.type === 'Empty') continue;
    var st = Number(it.start.secs);
    if (want[Math.round(st / eps)]) {
      try { it.addTransition(tr, true, durTc, '0:00', 0.5, false, true); added++; } catch (e2) {
        try { it.addTransition(tr, true, durTc); added++; } catch (e3) {}
      }
    }
  }
  return { added: added };
};

/* ======================= DIN\u00c2MICA / MOTION ======================= */
FE.motionComp = function (clip) {
  return FE.findComponent(clip, ['AE.ADBE Motion'], ['Motion', 'Movimento', 'Movimiento', 'Trajectoire', 'Bewegung']);
};
FE.selectedVideoClips = function () {
  var s = FE.seq(), sel = s.getSelection(), out = [];
  for (var i = 0; i < sel.length; i++) {
    try { if (sel[i].mediaType === 'Video' && FE.motionComp(sel[i])) out.push(sel[i]); } catch (e) {}
  }
  if (!out.length) throw FE.Err('NO_CLIP_SELECTED');
  return out;
};

/* Define keyframes [{t (seg, relativo ao in\u00edcio do clipe), v}] numa propriedade */
FE.setKeys = function (clip, prop, keys, ease) {
  var base = clip.inPoint.seconds;
  if (!prop.isTimeVarying()) prop.setTimeVarying(true);
  // remove keys antigos dentro do intervalo
  try {
    var old = prop.getKeys();
    if (old) for (var o = old.length - 1; o >= 0; o--) prop.removeKey(old[o]);
  } catch (e) {}
  for (var i = 0; i < keys.length; i++) {
    var tt = FE.time(base + keys[i].t);
    prop.addKey(tt);
    prop.setValueAtKey(tt, keys[i].v, i === keys.length - 1);
    if (ease) { try { prop.setInterpolationTypeAtKey(tt, 5, false); } catch (e2) {} }
  }
};

/*
 * Presets de din\u00e2mica no(s) clipe(s) selecionado(s).
 * args: { preset, intensity (1-10) }
 */
FE.applyMotion = function (a) {
  var clips = FE.selectedVideoClips();
  var k = (a.intensity || 5) / 5; // 1 = padr\u00e3o
  var applied = 0;
  for (var c = 0; c < clips.length; c++) {
    var clip = clips[c], m = FE.motionComp(clip);
    var pos = FE.findProp(m, ['Position', 'Posi\u00e7\u00e3o', 'Posici\u00f3n'], 0);
    var scale = FE.findProp(m, ['Scale', 'Escala', '\u00c9chelle', 'Skalierung'], 1);
    var rot = FE.findProp(m, ['Rotation', 'Rota\u00e7\u00e3o', 'Rotaci\u00f3n'], 4);
    var dur = clip.end.seconds - clip.start.seconds;
    var s0 = 100;
    try { if (!scale.isTimeVarying()) s0 = Number(scale.getValue()); } catch (e) {}
    var p0 = [0.5, 0.5];
    try { if (!pos.isTimeVarying()) p0 = pos.getValue(); } catch (e2) {}
    switch (a.preset) {
      case 'smooth_zoom':
        FE.setKeys(clip, scale, [{ t: 0, v: s0 }, { t: dur, v: s0 * (1 + 0.10 * k) }], true); break;
      case 'punch_in':
        FE.setKeys(clip, scale, [{ t: 0, v: s0 * (1 + 0.18 * k) }, { t: dur, v: s0 * (1 + 0.20 * k) }], false); break;
      case 'punch_out':
        FE.setKeys(clip, scale, [{ t: 0, v: s0 * (1 + 0.20 * k) }, { t: Math.min(0.35, dur), v: s0 }], true); break;
      case 'shake':
        var keys = [], n = 10, amp = 0.012 * k, len = Math.min(0.6, dur);
        for (var i = 0; i <= n; i++) {
          var f = 1 - i / n;
          keys.push({ t: len * i / n, v: [p0[0] + (Math.random() * 2 - 1) * amp * f, p0[1] + (Math.random() * 2 - 1) * amp * f] });
        }
        keys[keys.length - 1].v = [p0[0], p0[1]];
        FE.setKeys(clip, scale, [{ t: 0, v: s0 * (1 + 0.05 * k) }, { t: len, v: s0 * (1 + 0.05 * k) }], false);
        FE.setKeys(clip, pos, keys, false); break;
      case 'pan':
        FE.setKeys(clip, scale, [{ t: 0, v: s0 * (1 + 0.12 * k) }, { t: dur, v: s0 * (1 + 0.12 * k) }], false);
        FE.setKeys(clip, pos, [{ t: 0, v: [p0[0] - 0.04 * k, p0[1]] }, { t: dur, v: [p0[0] + 0.04 * k, p0[1]] }], true); break;
      case 'rotation':
        FE.setKeys(clip, scale, [{ t: 0, v: s0 * (1 + 0.06 * k) }, { t: dur, v: s0 * (1 + 0.06 * k) }], false);
        FE.setKeys(clip, rot, [{ t: 0, v: -2 * k }, { t: dur, v: 2 * k }], true); break;
      case 'scale':
        scale.setValue(s0 * (1 + 0.1 * k), true); break;
      case 'position':
        if (pos.isTimeVarying()) pos.setTimeVarying(false);
        pos.setValue([0.5, 0.5], true); scale.setValue(100, true); break;
      case 'speed_ramp':
        FE.speedRamp(clip, 1 + 0.5 * k); break;
      case 'motion_blur':
        FE.motionBlur(clip, k); break;
      case 'reset':
        if (scale.isTimeVarying()) scale.setTimeVarying(false); scale.setValue(100, true);
        if (pos.isTimeVarying()) pos.setTimeVarying(false); pos.setValue([0.5, 0.5], true);
        if (rot.isTimeVarying()) rot.setTimeVarying(false); rot.setValue(0, true); break;
      default: throw FE.Err('UNKNOWN_PRESET', a.preset);
    }
    applied++;
  }
  return { clips: applied };
};

/* Speed ramp: acelera o clipe via QE (ripple mant\u00e9m o resto da timeline colado) */
FE.speedRamp = function (clip, speed) {
  var qs = FE.qeSeq();
  var qi = FE.qeItemFor(qs, clip);
  if (!qi) throw FE.Err('QE_UNAVAILABLE');
  qi.setSpeed(speed, '', false, false, true);
};

/* Motion blur: adiciona o efeito Transform com shutter angle */
FE.motionBlur = function (clip, k) {
  var q = FE.qe(), qs = FE.qeSeq();
  var eff = null, names = ['Transform', 'Transformar', 'Transformaci\u00f3n', 'Transformer'];
  for (var i = 0; i < names.length && !eff; i++) { try { eff = q.project.getVideoEffectByName(names[i]); } catch (e) {} }
  if (!eff) throw FE.Err('EFFECT_NOT_FOUND', 'Transform');
  var qi = FE.qeItemFor(qs, clip);
  if (!qi) throw FE.Err('QE_UNAVAILABLE');
  qi.addVideoEffect(eff);
  var comps = clip.components, tc = comps[comps.numItems - 1];
  for (var p = 0; p < tc.properties.numItems; p++) {
    var pr = tc.properties[p], dn = pr.displayName;
    if (/composition|composi\u00e7\u00e3o|composici\u00f3n/i.test(dn) && /shutter|obturador/i.test(dn)) { try { pr.setValue(false, true); } catch (e2) {} }
    else if (/shutter angle|\u00e2ngulo do obturador|\u00e1ngulo de obturador/i.test(dn)) { try { pr.setValue(Math.min(360, 180 * k), true); } catch (e3) {} }
  }
};

/* Acha o item QE correspondente a um TrackItem (mesma trilha + mesmo in\u00edcio) */
FE.qeItemFor = function (qs, clip) {
  var s = FE.seq(), eps = FE.frameDur(s) / 2;
  var isV = clip.mediaType === 'Video';
  var tracks = isV ? s.videoTracks : s.audioTracks;
  for (var i = 0; i < tracks.numTracks; i++) {
    var cl = tracks[i].clips;
    for (var j = 0; j < cl.numItems; j++) {
      if (cl[j].nodeId === clip.nodeId) {
        var qt = isV ? qs.getVideoTrackAt(i) : qs.getAudioTrackAt(i);
        for (var n = 0; n < qt.numItems; n++) {
          var it = qt.getItemAt(n);
          if (it && it.type !== 'Empty' && Math.abs(Number(it.start.secs) - clip.start.seconds) < eps) return it;
        }
      }
    }
  }
  return null;
};

/* ======================= CLONAR ESTILO ======================= */
FE.readProp = function (clip, p) {
  var r = { name: p.displayName, varying: false };
  try {
    if (p.isTimeVarying()) {
      r.varying = true; r.keys = [];
      var ks = p.getKeys(), base = clip.inPoint.seconds;
      for (var i = 0; ks && i < ks.length; i++) r.keys.push({ t: ks[i].seconds - base, v: p.getValueAtKey(ks[i]) });
    } else r.value = p.getValue();
  } catch (e) { r.skip = true; }
  return r;
};
FE.writeProp = function (clip, p, d) {
  if (d.skip) return;
  try {
    if (d.varying && d.keys && d.keys.length) {
      var dur = clip.end.seconds - clip.start.seconds, ks = [];
      for (var i = 0; i < d.keys.length; i++) if (d.keys[i].t <= dur + 0.01) ks.push(d.keys[i]);
      FE.setKeys(clip, p, ks, false);
    } else if (d.value !== undefined) {
      if (p.isTimeVarying()) p.setTimeVarying(false);
      p.setValue(d.value, true);
    }
  } catch (e) {}
};

/* Copia o estilo do 1\u00ba clipe selecionado */
FE.copyStyle = function () {
  var clip = FE.selectedVideoClips()[0];
  var style = { from: clip.name, components: [] };
  for (var i = 0; i < clip.components.numItems; i++) {
    var c = clip.components[i];
    var comp = { matchName: c.matchName, displayName: c.displayName, props: [] };
    for (var p = 0; p < c.properties.numItems; p++) comp.props.push(FE.readProp(clip, c.properties[p]));
    style.components.push(comp);
  }
  return style;
};

/*
 * Cola estilo nos clipes selecionados.
 * args: { style, parts: {motion, scale, position, effects, opacity, color, transform} }
 */
FE.pasteStyle = function (a) {
  var clips = FE.selectedVideoClips(), st = a.style, parts = a.parts || {};
  var q = FE.qe(), qs = null;
  try { qs = FE.qeSeq(); } catch (e) {}
  var done = 0;
  var isMotion = function (mn) { return mn === 'AE.ADBE Motion'; };
  var isOpacity = function (mn) { return mn === 'AE.ADBE Opacity'; };
  var isLumetri = function (mn) { return /Lumetri/i.test(mn); };
  var isTransform = function (mn) { return /Geometry2|Transform/i.test(mn); };
  for (var c = 0; c < clips.length; c++) {
    var clip = clips[c];
    for (var i = 0; i < st.components.length; i++) {
      var sc = st.components[i], mn = sc.matchName;
      var want = isMotion(mn) ? (parts.motion || parts.scale || parts.position) : isOpacity(mn) ? parts.opacity : isLumetri(mn) ? parts.color : isTransform(mn) ? (parts.transform || parts.effects) : parts.effects;
      if (!want) continue;
      // acha (ou adiciona) o componente no clipe de destino
      var target = null, used = {};
      for (var t = 0; t < clip.components.numItems; t++) if (clip.components[t].matchName === mn && !used[t]) { target = clip.components[t]; used[t] = 1; break; }
      if (!target && !isMotion(mn) && !isOpacity(mn) && q && qs) {
        try {
          var eff = q.project.getVideoEffectByName(sc.displayName);
          var qi = FE.qeItemFor(qs, clip);
          if (eff && qi) { qi.addVideoEffect(eff); target = clip.components[clip.components.numItems - 1]; }
        } catch (e2) {}
      }
      if (!target) continue;
      for (var p = 0; p < sc.props.length && p < target.properties.numItems; p++) {
        var d = sc.props[p];
        if (isMotion(mn) && !parts.motion) {
          var dn = d.name;
          var isScale = /scale|escala|\u00e9chelle/i.test(dn), isPos = /position|posi\u00e7\u00e3o|posici\u00f3n/i.test(dn);
          if (!((parts.scale && isScale) || (parts.position && isPos))) continue;
        }
        FE.writeProp(clip, target.properties[p], d);
      }
    }
    done++;
  }
  return { clips: done };
};
