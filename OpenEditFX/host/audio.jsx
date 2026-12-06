/*
 * audio.jsx \u2014 Auto Ducking (keyframes de volume) e normaliza\u00e7\u00e3o por ganho de clipe.
 * Nada \u00e9 destrutivo: s\u00f3 keyframes / n\u00edvel do efeito Volume do clipe.
 */

/*
 * args: { track, segments:[{start,end}] (voz, em segundos da timeline),
 *         amountDb (ex.: -12), attack (ms), release (ms) }
 */
FE.duck = function (a) {
  var s = FE.seq();
  if (a.track < 0 || a.track >= s.audioTracks.numTracks) throw FE.Err('NO_MUSIC_TRACK');
  var track = s.audioTracks[a.track];
  if (!track.clips.numItems) throw FE.Err('NO_MUSIC_TRACK');
  var att = (a.attack || 100) / 1000, rel = (a.release || 300) / 1000, amt = a.amountDb || -12;
  var segs = a.segments || [];
  var keysTotal = 0, clipsDone = 0;
  for (var c = 0; c < track.clips.numItems; c++) {
    var clip = track.clips[c];
    var lvl = FE.volumeLevel(clip);
    if (!lvl) continue;
    var cs = clip.start.seconds, ce = clip.end.seconds, base = clip.inPoint.seconds;
    // n\u00edvel base = valor atual (se j\u00e1 tinha keyframes, usa o 1\u00ba)
    var baseVal;
    try {
      if (lvl.isTimeVarying()) { var ks = lvl.getKeys(); baseVal = ks && ks.length ? lvl.getValueAtKey(ks[0]) : lvl.getValue(); }
      else baseVal = lvl.getValue();
    } catch (e) { baseVal = FE.dbToVal(0); }
    var baseDb = FE.valToDb(baseVal);
    var duckVal = FE.dbToVal(baseDb + amt);
    // limpa keyframes antigos e recria
    try { if (lvl.isTimeVarying()) lvl.setTimeVarying(false); } catch (e2) {}
    lvl.setValue(baseVal, true);
    lvl.setTimeVarying(true);
    var pts = []; // [tempo da timeline, valor]
    for (var i = 0; i < segs.length; i++) {
      var g = segs[i];
      if (g.end + rel < cs || g.start - att > ce) continue;
      pts.push([g.start - att, baseVal]);
      pts.push([g.start, duckVal]);
      pts.push([g.end, duckVal]);
      pts.push([g.end + rel, baseVal]);
    }
    if (!pts.length) { lvl.setTimeVarying(false); lvl.setValue(baseVal, true); continue; }
    var lastT = -1;
    for (var p = 0; p < pts.length; p++) {
      var tl = Math.max(cs, Math.min(ce - 0.001, pts[p][0]));
      if (tl <= lastT + 0.002) continue;
      lastT = tl;
      var kt = FE.time(base + (tl - cs));
      lvl.addKey(kt);
      lvl.setValueAtKey(kt, pts[p][1], p === pts.length - 1);
      keysTotal++;
    }
    clipsDone++;
  }
  return { clips: clipsDone, keyframes: keysTotal };
};

/* Ajusta o ganho (dB) de todos os clipes de uma trilha. args: { track, gainDb } */
FE.trackGain = function (a) {
  var s = FE.seq();
  var track = s.audioTracks[a.track];
  if (!track) throw FE.Err('NO_AUDIO');
  var n = 0, mul = Math.pow(10, a.gainDb / 20);
  for (var c = 0; c < track.clips.numItems; c++) {
    var lvl = FE.volumeLevel(track.clips[c]);
    if (!lvl) continue;
    try {
      if (lvl.isTimeVarying()) {
        var ks = lvl.getKeys();
        for (var k = 0; ks && k < ks.length; k++) lvl.setValueAtKey(ks[k], lvl.getValueAtKey(ks[k]) * mul, k === ks.length - 1);
      } else lvl.setValue(lvl.getValue() * mul, true);
      n++;
    } catch (e) {}
  }
  return { clips: n };
};

/* Detecta trilha de voz e de m\u00fasica pelo nome / conte\u00fado */
/*
 * a.exclude: arquivos que foram sincronizados (camera, gravador): a trilha deles e fala,
 * nunca "musica" - senao "Nao cortar a musica" e o ducking pegariam o gravador externo.
 */
FE.trackHasMedia = function (tr, set) {
  for (var j = 0; j < tr.clips.numItems; j++) {
    var p = '';
    try { p = tr.clips[j].projectItem ? String(tr.clips[j].projectItem.getMediaPath()).toLowerCase() : ''; } catch (e) {}
    if (p && set[p]) return true;
  }
  return false;
};
FE.guessTracks = function (a) {
  var s = FE.seq(), voice = -1, music = -1, i, ex = {}, k;
  if (a && a.exclude) for (k = 0; k < a.exclude.length; k++) ex[String(a.exclude[k]).toLowerCase()] = true;
  for (i = 0; i < s.audioTracks.numTracks; i++) {
    var n = (s.audioTracks[i].name || '').toLowerCase();
    if (voice < 0 && /voz|voice|vo\b|dial|narr|fala/.test(n)) voice = i;
    if (music < 0 && /music|m\u00fasica|musica|bgm|trilha|song/.test(n)) music = i;
  }
  // heur\u00edstica: A1 = voz; m\u00fasica = trilha com clipes mais longos (exceto voz/SFX)
  if (voice < 0) for (i = 0; i < s.audioTracks.numTracks; i++) if (s.audioTracks[i].clips.numItems) { voice = i; break; }
  // a.strict: so e musica com certeza (nome da trilha ou arquivo de musica: mp3, m4a...).
  // Usado no corte de silencios e no ducking do Auto Edit: um gravador externo (.wav longo, trilha sem nome)
  // nunca pode ser "protegido como musica" - senao fica de fora do corte e perde a sincronia.
  if (music < 0 && a && a.strict) {
    for (i = 0; i < s.audioTracks.numTracks && music < 0; i++) {
      if (i === voice || FE.trackHasMedia(s.audioTracks[i], ex)) continue;
      var cs = s.audioTracks[i].clips, nm = 0;
      for (var q = 0; q < cs.numItems; q++) {
        var mp = '';
        try { mp = cs[q].projectItem ? String(cs[q].projectItem.getMediaPath()) : ''; } catch (eM) {}
        if (/\.(mp3|m4a|aac|ogg|oga|opus|flac|wma)$/i.test(mp)) nm++;
      }
      if (cs.numItems && nm === cs.numItems) music = i;
    }
    return { voice: voice, music: music, strict: true };
  }
  if (music < 0) {
    var best = 0;
    for (i = 0; i < s.audioTracks.numTracks; i++) {
      if (i === voice || /sfx/i.test(s.audioTracks[i].name) || FE.trackHasMedia(s.audioTracks[i], ex)) continue;
      var cl = s.audioTracks[i].clips, avg = 0;
      for (var j = 0; j < cl.numItems; j++) avg += cl[j].end.seconds - cl[j].start.seconds;
      avg = cl.numItems ? avg / cl.numItems : 0;
      if (avg > best) { best = avg; music = i; }
    }
  }
  return { voice: voice, music: music };
};
