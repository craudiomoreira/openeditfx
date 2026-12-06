/*
 * sfx.jsx \u2014 trilha de SFX, importa\u00e7\u00e3o e posicionamento dos efeitos sonoros.
 * Os SFX s\u00e3o importados na bin "OpenEdit FX SFX" (uma \u00fanica importa\u00e7\u00e3o por lote).
 */
FE.SFX_BIN = 'OpenEdit FX SFX';

/* Acha a trilha de SFX pelo nome; se n\u00e3o existir, cria uma no fim. args: { name, create } */
FE.ensureSfxTrack = function (a) {
  var s = FE.seq(), name = (a && a.name) || 'SFX', i;
  for (i = 0; i < s.audioTracks.numTracks; i++) {
    if (String(s.audioTracks[i].name).toLowerCase() === name.toLowerCase()) return { index: i, created: false, name: s.audioTracks[i].name };
  }
  if (a && a.create === false) return { index: -1 };
  var before = s.audioTracks.numTracks;
  var qs = FE.qeSeq();
  // addTracks(nV\u00eddeo, depoisDoV\u00eddeo, n\u00c1udio, tipo\u00c1udio(1=est\u00e9reo), depoisDo\u00c1udio, nSubmix, tipoSubmix)
  qs.addTracks(0, 0, 1, 1, before, 0, 0);
  s = FE.seq();
  if (s.audioTracks.numTracks <= before) throw FE.Err('TRACK_CREATE_FAILED');
  var idx = s.audioTracks.numTracks - 1;
  try { s.audioTracks[idx].name = name; } catch (e) {}
  return { index: idx, created: true, name: s.audioTracks[idx].name };
};

/* Importa arquivos (uma vez) e devolve mapa caminho -> ProjectItem */
FE.importMap = function (paths, binName) {
  var bin = FE.bin(binName);
  var norm = function (p) { return String(p).replace(/\\/g, '/').toLowerCase(); };
  var map = {}, need = [], i, have = {};
  var scan = function () {
    for (var c = 0; c < bin.children.numItems; c++) {
      var it = bin.children[c], mp = '';
      try { mp = it.getMediaPath(); } catch (e) {}
      if (mp) have[norm(mp)] = it;
    }
  };
  scan();
  for (i = 0; i < paths.length; i++) if (!have[norm(paths[i])]) need.push(paths[i]);
  if (need.length) {
    app.project.importFiles(need, true, bin, false);
    scan();
  }
  for (i = 0; i < paths.length; i++) map[paths[i]] = have[norm(paths[i])] || null;
  return map;
};

/* Encontra o clipe rec\u00e9m-colocado numa trilha no tempo t */
FE.clipAt = function (track, t, eps) {
  for (var i = 0; i < track.clips.numItems; i++) if (Math.abs(track.clips[i].start.seconds - t) <= eps) return track.clips[i];
  return null;
};

/*
 * Coloca SFX. args: { items:[{path,time,gainDb}], track (-1 = cria/acha "SFX"), trackName }
 */
FE.placeSfx = function (a) {
  var s = FE.seq();
  var items = a.items || [];
  if (!items.length) return { placed: 0 };
  var tIdx = a.track;
  if (tIdx === undefined || tIdx < 0 || tIdx >= s.audioTracks.numTracks) tIdx = FE.ensureSfxTrack({ name: a.trackName || 'SFX' }).index;
  s = FE.seq();
  var track = s.audioTracks[tIdx];
  if (FE.trackLocked(track)) throw FE.Err('SFX_TRACK_LOCKED');
  var paths = [], seen = {}, i;
  for (i = 0; i < items.length; i++) if (!seen[items[i].path]) { seen[items[i].path] = 1; paths.push(items[i].path); }
  var map = FE.importMap(paths, FE.SFX_BIN);
  var placed = 0, missing = 0, eps = FE.frameDur(s);
  items.sort(function (x, y) { return x.time - y.time; });
  for (i = 0; i < items.length; i++) {
    var it = items[i], pi = map[it.path];
    if (!pi) { missing++; continue; }
    var t = FE.snap(s, Math.max(0, it.time));
    track.overwriteClip(pi, t);
    placed++;
    if (it.gainDb !== undefined && it.gainDb !== 0) {
      var c = FE.clipAt(track, t, eps);
      var lvl = c ? FE.volumeLevel(c) : null;
      if (lvl) { try { lvl.setValue(FE.dbToVal(it.gainDb), true); } catch (e) {} }
    }
  }
  return { placed: placed, missing: missing, track: tIdx };
};

/* Coloca SFX selecionados no CTI (um depois do outro). args: { paths, track, gainDb } */
FE.placeAtPlayhead = function (a) {
  var s = FE.seq(), t = s.getPlayerPosition().seconds, items = [];
  for (var i = 0; i < a.paths.length; i++) { items.push({ path: a.paths[i].path, time: t, gainDb: a.gainDb }); t += a.paths[i].duration || 1; }
  return FE.placeSfx({ items: items, track: a.track, trackName: a.trackName });
};

/* Remove SFX colocados pelo plugin (s\u00f3 clipes que vieram da bin do plugin) */
FE.clearSfx = function (a) {
  var s = FE.seq(), removed = 0;
  var r = FE.ensureSfxTrack({ name: a && a.trackName || 'SFX', create: false });
  var idx = a && a.track >= 0 ? a.track : r.index;
  if (idx < 0 || idx >= s.audioTracks.numTracks) return { removed: 0 };
  var track = s.audioTracks[idx];
  for (var i = track.clips.numItems - 1; i >= 0; i--) {
    var c = track.clips[i], fromUs = false;
    try { fromUs = c.projectItem && c.projectItem.getMediaPath() && (FE.inBin(c.projectItem, FE.SFX_BIN) || FE.inBin(c.projectItem, 'Frame Editor SFX', true)); } catch (e) {}
    if (fromUs) { c.remove(false, false); removed++; }
  }
  return { removed: removed };
};
FE.inBin = function (item, binName, noCreate) {
  var bin = null, root = app.project.rootItem;
  if (noCreate) { for (var k = 0; k < root.children.numItems; k++) if (root.children[k].type === ProjectItemType.BIN && root.children[k].name === binName) bin = root.children[k]; }
  else bin = FE.bin(binName);
  if (!bin) return false;
  for (var i = 0; i < bin.children.numItems; i++) if (bin.children[i].nodeId === item.nodeId) return true;
  return false;
};
