/*
 * undo.jsx - "Desfazer" de cada area do painel.
 *
 * Antes de uma acao: undoBegin tira uma foto dos clipes da sequencia (nodeId + posicao)
 * e faz uma copia da sequencia (bin "OpenEdit FX Backups").
 * Depois: undoEnd compara. Se a acao so ACRESCENTOU clipes, a copia e apagada e o
 * desfazer remove apenas os clipes novos (o resto do que o usuario fez continua).
 * Se a acao cortou/moveu/apagou clipes ou mexeu em propriedades (props), a copia fica
 * e o desfazer troca a sequencia atual pela copia (a atual vai para a bin de backups).
 * Arquivo ASCII puro.
 */
FE._undo = FE._undo || { n: 0, snaps: {} };

FE.undoLog = function (msg) {
  try {
    var dir = new Folder(Folder.userData.fsName + '/OpenEditFX'); if (!dir.exists) dir.create();
    var f = new File(dir.fsName + '/undo.log'); f.encoding = 'UTF-8';
    if (f.open('a')) { f.writeln('[' + new Date().toString() + '] ' + msg); f.close(); }
  } catch (e) {}
};

/* Depois de clonar, garante que a sequencia aberta continua sendo a ORIGINAL
   (em algumas versoes o Premiere deixa a copia como ativa e a acao seguinte
   acabaria indo para a copia). */
FE.keepActive = function (seq) {
  try { var a = app.project.activeSequence; if (a && a.sequenceID === seq.sequenceID) return; } catch (e) {}
  try { app.project.openSequence(seq.sequenceID); } catch (e1) {}
  try { app.project.activeSequence = seq; } catch (e2) {}
  FE.undoLog('copia tinha ficado ativa; reabri a original "' + seq.name + '"');
};

FE.undoPrint = function (s) {
  var out = {}, kinds = [['v', s.videoTracks], ['a', s.audioTracks]];
  for (var k = 0; k < kinds.length; k++) {
    var tracks = kinds[k][1];
    for (var t = 0; t < tracks.numTracks; t++) {
      var tr = tracks[t];
      for (var i = 0; i < tr.clips.numItems; i++) {
        var c = tr.clips[i], id = String(c.nodeId || (kinds[k][0] + t + '@' + c.start.seconds));
        out[id] = kinds[k][0] + t + ':' + c.start.seconds.toFixed(4) + '-' + c.end.seconds.toFixed(4);
      }
    }
  }
  return out;
};

FE.seqById = function (id) {
  for (var i = 0; i < app.project.sequences.numSequences; i++) {
    var q = app.project.sequences[i];
    if (q && q.sequenceID === id) return q;
  }
  return null;
};

FE.undoBegin = function (a) {
  var s = FE.seq(), U = FE._undo;
  var snap = { area: a.area || '', props: !!a.props, seqID: s.sequenceID, seqName: String(s.name), before: FE.undoPrint(s), backupID: null, added: [], destructive: false, t: new Date().getTime() };
  // copia da sequencia (para o caso de a acao cortar, mover ou mudar propriedades)
  try {
    var had = {}, i;
    for (i = 0; i < app.project.sequences.numSequences; i++) had[app.project.sequences[i].sequenceID] = true;
    if (s.clone()) {
      var d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
      for (i = 0; i < app.project.sequences.numSequences; i++) {
        var c = app.project.sequences[i];
        if (had[c.sequenceID]) continue;
        try { c.name = snap.seqName + ' - antes de ' + (a.label || a.area || 'acao') + ' ' + pad(d.getHours()) + 'h' + pad(d.getMinutes()); } catch (eN) {}
        try { if (c.projectItem) c.projectItem.moveBin(FE.bin('OpenEdit FX Backups')); } catch (eB) {}
        snap.backupID = c.sequenceID;
        break;
      }
    }
    FE.keepActive(s);
  } catch (e) { snap.backupError = String(e); }
  var id = 'u' + (++U.n);
  U.snaps[id] = snap;
  return { id: id, backup: !!snap.backupID };
};

/* compara so as posicoes (trilha:inicio-fim): a copia de uma sequencia tem clipes com outros nodeId */
FE.shapeOf = function (p) {
  var v = [], k;
  for (k in p) if (p.hasOwnProperty(k)) v.push(p[k]);
  v.sort();
  return v.join('|');
};
FE.samePrint = function (a, b) { return FE.shapeOf(a) === FE.shapeOf(b); };

FE.undoEnd = function (a) {
  var snap = FE._undo.snaps[a.id];
  if (!snap) return { ok: false };
  var orig = FE.seqById(snap.seqID), bak = snap.backupID ? FE.seqById(snap.backupID) : null;
  // SEGURANCA: se a acao foi parar na COPIA (o Premiere deixou a copia ativa), quem tem o
  // trabalho e a copia. Nunca apagar: troca os papeis (a copia vira a sequencia do usuario).
  if (orig && bak) {
    var pOrig = FE.undoPrint(orig), pBak = FE.undoPrint(bak);
    var origSame = FE.samePrint(pOrig, snap.before), bakSame = FE.samePrint(pBak, snap.before);
    if (origSame && !bakSame) {
      FE.undoLog('a acao foi feita na copia "' + bak.name + '": trocando os papeis');
      var name = snap.seqName, bakName = String(bak.name);
      try { bak.name = name; } catch (e1) {}
      try { orig.name = bakName; } catch (e2) {}
      try { if (bak.projectItem) bak.projectItem.moveBin(app.project.rootItem); } catch (e3) {}
      try { if (orig.projectItem) orig.projectItem.moveBin(FE.bin('OpenEdit FX Backups')); } catch (e4) {}
      try { app.project.openSequence(bak.sequenceID); app.project.activeSequence = bak; } catch (e5) {}
      snap.seqID = bak.sequenceID; snap.backupID = orig.sequenceID;
      orig = FE.seqById(snap.seqID); bak = FE.seqById(snap.backupID);
    }
  }
  var s = orig || FE.seq();
  var after = FE.undoPrint(s), k, added = [], gone = 0;
  for (k in after) if (after.hasOwnProperty(k) && !snap.before.hasOwnProperty(k)) added.push(k);
  for (k in snap.before) if (snap.before.hasOwnProperty(k) && after[k] !== snap.before[k]) gone++;
  snap.added = added;
  snap.destructive = gone > 0;
  var keep = snap.destructive || snap.props;
  var changed = added.length > 0 || snap.destructive || snap.props;
  // a copia so e apagada se for mesmo uma copia intacta e nao estiver aberta
  if ((!keep || !changed) && snap.backupID) {
    var b = FE.seqById(snap.backupID), active = null;
    try { active = app.project.activeSequence; } catch (eA) {}
    var intact = b && FE.samePrint(FE.undoPrint(b), snap.before);
    if (b && intact && !(active && active.sequenceID === b.sequenceID) && app.project.deleteSequence) {
      try { app.project.deleteSequence(b); } catch (eD) {}
      snap.backupID = null;
    } else if (b) FE.undoLog('copia mantida (alterada ou aberta): ' + b.name);
  }
  if (!changed) delete FE._undo.snaps[a.id];
  FE.undoLog('fim "' + snap.area + '": novos=' + added.length + ' alterados=' + gone + ' modo=' + (keep ? 'swap' : 'remove'));
  return { changed: changed, added: added.length, destructive: snap.destructive, mode: keep ? 'swap' : 'remove' };
};

FE.undoApply = function (a) {
  var U = FE._undo, snap = U.snaps[a.id];
  if (!snap) throw FE.Err('UNDO_GONE');
  var cur = FE.seqById(snap.seqID);
  if (!cur) { delete U.snaps[a.id]; throw FE.Err('UNDO_GONE'); }
  var i, t;
  if (snap.destructive || snap.props) {
    var bak = snap.backupID ? FE.seqById(snap.backupID) : null;
    if (!bak) throw FE.Err('UNDO_GONE');
    var name = String(cur.name), d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    try { cur.name = name + ' (desfeito ' + pad(d.getHours()) + 'h' + pad(d.getMinutes()) + ')'; } catch (e1) {}
    try { if (cur.projectItem) cur.projectItem.moveBin(FE.bin('OpenEdit FX Backups')); } catch (e2) {}
    try { bak.name = name; } catch (e3) {}
    try { if (bak.projectItem) bak.projectItem.moveBin(app.project.rootItem); } catch (e4) {}
    try { app.project.openSequence(bak.sequenceID); } catch (e5) {}
    try { app.project.activeSequence = bak; } catch (e6) {}
    // as outras fotos dessa sequencia nao valem mais (a sequencia mudou de identidade)
    for (var k in U.snaps) if (U.snaps.hasOwnProperty(k) && U.snaps[k].seqID === snap.seqID) delete U.snaps[k];
    return { mode: 'swap', name: name };
  }
  // so remove os clipes que a acao colocou
  var want = {}, n = 0;
  for (i = 0; i < snap.added.length; i++) want[snap.added[i]] = true;
  var lists = [cur.videoTracks, cur.audioTracks];
  for (var l = 0; l < lists.length; l++) {
    for (t = 0; t < lists[l].numTracks; t++) {
      var tr = lists[l][t];
      for (i = tr.clips.numItems - 1; i >= 0; i--) {
        var c = tr.clips[i];
        if (want[String(c.nodeId)]) { try { c.remove(false, false); n++; } catch (eR) {} }
      }
    }
  }
  delete U.snaps[a.id];
  return { mode: 'remove', removed: n };
};

FE.undoDrop = function (a) {
  var snap = FE._undo.snaps[a.id];
  if (!snap) return true;
  // saiu da pilha do painel: a copia (se houver) continua na bin de backups, so esquece a foto
  delete FE._undo.snaps[a.id];
  return true;
};
