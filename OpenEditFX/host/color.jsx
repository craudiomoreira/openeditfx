/*
 * color.jsx - Auto Zoom (zoom em alguns takes, escala relativa ao clipe).
 * Arquivo ASCII puro.
 */
FE.isGradeable = function (c) {
  var p = '';
  try { p = c.projectItem ? c.projectItem.getMediaPath() : ''; } catch (e) {}
  return !!p && !/\.(mogrt|aegraphic|prproj|wav|mp3|aif|aiff|m4a)$/i.test(p);
};

/*
 * Auto Zoom: a.plan = [{ track, start, type: 'in'|'out', amount, ramp }]
 * ramp 0 = o zoom dura o clipe inteiro (suave); >0 = segundos da rampa e segura.
 * Escala sempre relativa a do clipe (vertical, 1:1, 4K: o enquadramento do usuario e mantido).
 */
FE.autoZoom = function (a) {
  var s = FE.seq(), done = 0, skipped = 0, eps = FE.frameDur(s) / 2 + 0.001;
  for (var i = 0; i < a.plan.length; i++) {
    var z = a.plan[i], tr = s.videoTracks[z.track], clip = null;
    if (!tr) { skipped++; continue; }
    for (var j = 0; j < tr.clips.numItems; j++) if (Math.abs(tr.clips[j].start.seconds - z.start) < eps) { clip = tr.clips[j]; break; }
    var m = clip ? FE.motionComp(clip) : null;
    var scale = m ? FE.findProp(m, ['Scale', 'Escala', '\u00c9chelle', 'Skalierung'], 1) : null;
    if (!scale) { skipped++; continue; }
    var animated = false;
    try { animated = scale.isTimeVarying(); } catch (e) {}
    if (animated) { skipped++; continue; }           // nao estraga animacao que o usuario ja fez
    var s0 = 100;
    try { s0 = Number(scale.getValue()) || 100; } catch (e2) {}
    var dur = clip.end.seconds - clip.start.seconds, big = s0 * (1 + z.amount);
    var ramp = z.ramp > 0 ? Math.min(z.ramp, dur * 0.6) : dur;
    var keys = z.type === 'out'
      ? [{ t: 0, v: big }, { t: ramp, v: s0 }]
      : [{ t: 0, v: s0 }, { t: ramp, v: big }];
    if (z.ramp > 0 && ramp < dur - 0.05) keys.push({ t: dur, v: keys[1].v });
    try { FE.setKeys(clip, scale, keys, true); done++; } catch (e3) { skipped++; }
  }
  return { zoomed: done, skipped: skipped };
};

/* clipes de video (com midia) de uma trilha - para o plano do Auto Zoom */
FE.zoomClips = function (a) {
  var s = FE.seq(), t = a && a.track >= 0 ? a.track : -1, out = [], i, j;
  if (t < 0) {   // trilha principal: a mais baixa com video de verdade
    for (i = 0; i < s.videoTracks.numTracks && t < 0; i++) {
      var c0 = s.videoTracks[i].clips;
      for (j = 0; j < c0.numItems; j++) if (FE.isGradeable(c0[j])) { t = i; break; }
    }
  }
  if (t < 0) return { track: -1, clips: [] };
  var cl = s.videoTracks[t].clips;
  for (j = 0; j < cl.numItems; j++) if (FE.isGradeable(cl[j])) out.push({ start: cl[j].start.seconds, end: cl[j].end.seconds });
  return { track: t, clips: out };
};
