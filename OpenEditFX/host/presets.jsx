/*
 * presets.jsx - biblioteca de presets (packs de efeitos .prproj).
 * Pipeline de aplicacao herdado do Premiere FX: importa o projeto do efeito,
 * abre a sequencia, seleciona os clipes, o painel manda Ctrl+C / Ctrl+V,
 * e o host trava/verifica trilhas, ajusta escala e desfaz se algo der errado.
 *
 * Painel: Host.call('presetRun', payload) -> { ok, msg, ... }
 *   payload.mode: 'copy' | 'paste' | 'finish' | 'apply' | 'import' | 'unlock' | 'diag'
 * Arquivo ASCII puro: acentos ficam como \uXXXX.
 */
FE.PFX = (function () {

	var TEMP_BIN = 'OpenEdit FX (presets)';

	/* =======================================================
	   LOG  (ES3 \u2014 sem toISOString)
	   ======================================================= */
	var logFile = null;

	function pad(n, w) {
		var s = String(n);
		while (s.length < w) s = '0' + s;
		return s;
	}

	function stamp() {
		var d = new Date();
		return d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2) +
		       ' ' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':' + pad(d.getSeconds(), 2);
	}

	function logInit() {
		try {
			var dir = new Folder(Folder.userData.fsName + '/OpenEditFX');
			if (!dir.exists) dir.create();
			logFile = new File(dir.fsName + '/presets-host.log');
		} catch (e) { logFile = null; }
	}

	function log(msg) {
		if (!logFile) return;
		try {
			logFile.encoding = 'UTF-8';
			if (logFile.open('a')) {
				logFile.writeln('[' + stamp() + '] ' + msg);
				logFile.close();
			}
		} catch (e) {}
	}

	/* =======================================================
	   Utilidades
	   ======================================================= */
	function ok(msg, extra) {
		var r = { ok: true, msg: msg };
		if (extra) for (var k in extra) r[k] = extra[k];
		log('OK: ' + msg);
		return JSON.stringify(r);
	}

	function fail(msg, extra) {
		var r = { ok: false, msg: msg };
		if (extra) for (var k in extra) r[k] = extra[k];
		log('FALHA: ' + msg);
		return JSON.stringify(r);
	}

	function baseFile(p) {
		var s = String(p).replace(/\\/g, '/');
		return s.substring(s.lastIndexOf('/') + 1);
	}

	function baseName(p) {
		var s = baseFile(p), d = s.lastIndexOf('.');
		return d > 0 ? s.substring(0, d) : s;
	}

	function secs(t) {
		try {
			if (t === null || t === undefined) return 0;
			if (typeof t === 'number') return t;
			if (typeof t.seconds === 'number') return t.seconds;
			return Number(t) || 0;
		} catch (e) { return 0; }
	}

	function mkTime(sec) {
		try { var t = new Time(); t.seconds = sec; return t; } catch (e) { return sec; }
	}

	/** Sequ\u00eancia ativa, sempre rec\u00e9m-lida (objetos velhos ficam obsoletos). */
	function liveSeq() {
		try { return app.project.activeSequence; } catch (e) { return null; }
	}

	/** Assinatura de todos os clipes de uma trilha, para achar o novo por diferen\u00e7a. */
	function clipSignatures(track) {
		var sig = {}, n = 0;
		try {
			n = track.clips.numItems;
			for (var i = 0; i < n; i++) {
				var c = track.clips[i];
				sig[String(c.nodeId || '') + '@' + secs(c.start).toFixed(4) + '#' + i] = true;
			}
		} catch (e) { log('clipSignatures: ' + e); }
		return { sig: sig, count: n };
	}

	function findNewClip(track, before, wantStart) {
		var best = null, bestDelta = 1e9;
		try {
			for (var i = 0; i < track.clips.numItems; i++) {
				var c = track.clips[i];
				var key = String(c.nodeId || '') + '@' + secs(c.start).toFixed(4) + '#' + i;
				if (before.sig[key]) continue;
				var d = Math.abs(secs(c.start) - wantStart);
				if (d < bestDelta) { bestDelta = d; best = c; }
			}
			// nada "novo" pela assinatura: cai para o mais pr\u00f3ximo do tempo pedido
			if (!best) {
				for (var j = 0; j < track.clips.numItems; j++) {
					var c2 = track.clips[j];
					var d2 = Math.abs(secs(c2.start) - wantStart);
					if (d2 < 0.2 && d2 < bestDelta) { bestDelta = d2; best = c2; }
				}
			}
		} catch (e) { log('findNewClip: ' + e); }
		return best;
	}

	function findOrCreateBin(name) {
		var root = app.project.rootItem;
		try {
			for (var i = 0; i < root.children.numItems; i++) {
				var c = root.children[i];
				if (c.name === name && c.type === ProjectItemType.BIN) return c;
			}
		} catch (e) {}
		try { return root.createBin(name); } catch (e) { log('createBin: ' + e); return root; }
	}

	/* =======================================================
	   Inser\u00e7\u00e3o de clipe \u2014 tr\u00eas estrat\u00e9gias
	   ======================================================= */
	/**
	 * Coloca `projItem` na trilha `trackIdx` no tempo `at` (segundos).
	 * Devolve { clip, how } ou { clip:null, tried:[...] }.
	 */
	function trackAt(trackIdx, isAudio) {
		var s = liveSeq();
		if (!s) return null;
		var tracks = isAudio ? s.audioTracks : s.videoTracks;
		if (trackIdx >= tracks.numTracks) return null;
		return tracks[trackIdx];
	}

	/** Uma passada de inser\u00e7\u00e3o: tenta as estrat\u00e9gias e devolve o clipe criado. */
	function tryPlace(trackIdx, at, projItem, isAudio, tried) {
		var strategies = [
			{ name: 'overwriteClip(seconds)', run: function (tr) { tr.overwriteClip(projItem, at); } },
			{ name: 'overwriteClip(Time)',    run: function (tr) { tr.overwriteClip(projItem, mkTime(at)); } },
			{ name: 'insertClip(Time)',       run: function (tr) { tr.insertClip(projItem, mkTime(at)); } }
		];

		for (var i = 0; i < strategies.length; i++) {
			var tr = trackAt(trackIdx, isAudio);
			if (!tr) { tried.push(strategies[i].name + ': trilha inexistente'); continue; }

			var before = clipSignatures(tr);
			try { strategies[i].run(tr); }
			catch (e) { tried.push(strategies[i].name + ': ' + e); continue; }

			// REL\u00ca a trilha \u2014 o objeto anterior n\u00e3o enxerga o clipe novo
			var trAfter = trackAt(trackIdx, isAudio);
			if (!trAfter) { tried.push(strategies[i].name + ': trilha sumiu'); continue; }

			var after = clipSignatures(trAfter);
			var clip = findNewClip(trAfter, before, at);

			log('  ' + strategies[i].name + ' -> clipes ' + before.count + ' => ' + after.count +
			    (clip ? ' | caiu em ' + secs(clip.start).toFixed(3) + 's' : ' | nenhum clipe novo'));

			if (clip) return { clip: clip, how: strategies[i].name };
			tried.push(strategies[i].name + ': sem clipe novo (' + before.count + '=>' + after.count + ')');
		}
		return { clip: null, how: null };
	}

	/**
	 * Coloca `projItem` na trilha `trackIdx` no tempo `at` (segundos).
	 *
	 * POR QUE TEM CORRE\u00c7\u00c3O: o overwriteClip do Premiere n\u00e3o p\u00f5e o clipe no
	 * tempo pedido quando o projectItem tem in-point pr\u00f3prio \u2014 e o
	 * "FXMASTER Layer" dos packs \u00e9 uma SEQU\u00caNCIA aninhada, com in-point.
	 * Medido no host.log: pedido 81,133s -> caiu em 102,850s; pedido
	 * 52,300s -> caiu em 74,017s. Sempre +21,717s, o in-point do item.
	 * Os .wav, que t\u00eam in-point zero, ca\u00edam certinho no playhead.
	 * Em vez de tentar prever o deslocamento, o painel MEDE onde caiu e
	 * corrige: primeiro tenta mover o clipe; se n\u00e3o der, tira e recoloca
	 * descontando o erro observado.
	 */
	function placeClip(trackIdx, at, projItem, isAudio) {
		var tried = [];
		var r = tryPlace(trackIdx, at, projItem, isAudio, tried);
		if (!r.clip) return { clip: null, tried: tried };

		var clip = r.clip, how = r.how, corrected = false;

		// At\u00e9 2 passadas de corre\u00e7\u00e3o \u2014 a primeira mata o in-point, a segunda
		// pega a sobra do arredondamento de frame (o efeito \u00e9 23,976p e a
		// sequ\u00eancia do usu\u00e1rio pode ser 60p).
		for (var pass = 0; pass < 2; pass++) {
			var err = secs(clip.start) - at;
			if (Math.abs(err) <= 0.02) break;

			log('    posi\u00e7\u00e3o ' + err.toFixed(3) + 's fora do pedido \u2014 corrigindo (passada ' + (pass + 1) + ')');

			var fixed = null;
			try {
				if (clip.move) {
					clip.move(mkTime(-err));
					var tr = trackAt(trackIdx, isAudio);
					fixed = tr ? clipNear(tr, at) : null;
					if (fixed) how = how + ' + move()';
				}
			} catch (e) { log('    move() falhou: ' + e); }

			if (!fixed) {
				try { clip.remove(false, false); } catch (e2) { log('    remove() falhou: ' + e2); }
				var r2 = tryPlace(trackIdx, at - err, projItem, isAudio, tried);
				if (!r2.clip) {
					log('    recoloca\u00e7\u00e3o falhou; devolvo o clipe ao ponto original');
					var r3 = tryPlace(trackIdx, at, projItem, isAudio, tried);
					return { clip: r3.clip, how: r3.how, tried: tried, corrected: corrected };
				}
				fixed = r2.clip;
				how = r2.how + ' + compensado';
			}

			clip = fixed;
			corrected = true;
			log('    -> agora em ' + secs(clip.start).toFixed(3) + 's');
		}

		return { clip: clip, how: how, tried: tried, corrected: corrected };
	}

	/* =======================================================
	   Camada de ajuste
	   -------------------------------------------------------
	   O efeito dos packs \u00e9, no XML do .prproj:
	       <VideoClip> <AdjustmentLayer>true</AdjustmentLayer>
	       + VideoFilterComponent "Transform" (AE.ADBE Geometry) com keyframes
	   Ou seja: uma CAMADA DE AJUSTE carregando um Transform animado.

	   Colocar a sequ\u00eancia do efeito (ou a "FXMASTER Layer") na timeline d\u00e1
	   um nest OPACO \u2014 tela preta \u2014, porque um nest renderiza o pr\u00f3prio
	   conte\u00fado em vez de deixar passar o v\u00eddeo de baixo. S\u00f3 uma camada de
	   ajuste de verdade age sobre as trilhas debaixo.

	   O Premiere n\u00e3o tem API para criar camada de ajuste nem para marcar um
	   clipe como tal. Ent\u00e3o: procuramos uma no projeto, tentamos criar pelo
	   QE, e se n\u00e3o houver, avisamos o usu\u00e1rio para criar uma vez.
	   ======================================================= */
	function findAdjustmentLayerItem(item, depth) {
		if (!item || depth > 8) return null;
		try {
			for (var i = 0; i < item.children.numItems; i++) {
				var c = item.children[i];
				try { if (c.isAdjustmentLayer && c.isAdjustmentLayer()) return c; } catch (e) {}
				var isBin = false;
				try { isBin = (c.type === ProjectItemType.BIN); } catch (e2) {}
				if (isBin) {
					var hit = findAdjustmentLayerItem(c, depth + 1);
					if (hit) return hit;
				}
			}
		} catch (e3) {}
		return null;
	}

	/** Lista os m\u00e9todos do qe.project no log \u2014 \u00e9 assim que descubro o que existe. */
	function logQEMethods() {
		try {
			app.enableQE();
			var ms = qe.project.reflect.methods, names = [];
			for (var i = 0; i < ms.length; i++) names.push(String(ms[i].name));
			names.sort();
			log('  m\u00e9todos de qe.project: ' + names.join(', '));
		} catch (e) { log('  reflect do qe.project falhou: ' + e); }
	}

	function ensureAdjustmentLayer() {
		var found = findAdjustmentLayerItem(app.project.rootItem, 0);
		if (found) { log('  camada de ajuste no projeto: "' + found.name + '"'); return found; }

		log('  nenhuma camada de ajuste no projeto \u2014 tentando criar');
		logQEMethods();
		try {
			app.enableQE();
			var criadores = ['newAdjustmentLayer', 'newAdjustmentlayer', 'newadjustmentlayer'];
			for (var i = 0; i < criadores.length; i++) {
				if (qe.project[criadores[i]]) {
					log('  tentando qe.project.' + criadores[i] + '()');
					try { qe.project[criadores[i]](); } catch (e1) { log('   falhou: ' + e1); }
					found = findAdjustmentLayerItem(app.project.rootItem, 0);
					if (found) { log('  criada via QE: "' + found.name + '"'); return found; }
				}
			}
		} catch (e) { log('  cria\u00e7\u00e3o via QE falhou: ' + e); }
		return null;
	}

	/** Total de clipes em todas as trilhas de \u00e1udio da sequ\u00eancia ativa. */
	function countAudioClips() {
		var n = 0;
		try {
			var s = liveSeq();
			for (var t = 0; t < s.audioTracks.numTracks; t++) n += s.audioTracks[t].clips.numItems;
		} catch (e) {}
		return n;
	}

	/** Clipe que come\u00e7a perto de `at`. */
	function clipNear(track, at) {
		var best = null, bestD = 0.25;
		try {
			for (var i = 0; i < track.clips.numItems; i++) {
				var c = track.clips[i];
				var d = Math.abs(secs(c.start) - at);
				if (d < bestD) { bestD = d; best = c; }
			}
		} catch (e) {}
		return best;
	}

	/* =======================================================
	   Importa\u00e7\u00e3o
	   ======================================================= */
	function sequenceIdMap() {
		var m = {};
		try {
			for (var i = 0; i < app.project.sequences.numSequences; i++)
				m[app.project.sequences[i].sequenceID] = true;
		} catch (e) { log('sequenceIdMap: ' + e); }
		return m;
	}

	function newSequencesSince(before) {
		var out = [];
		try {
			for (var i = 0; i < app.project.sequences.numSequences; i++) {
				var s = app.project.sequences[i];
				if (!before[s.sequenceID]) out.push(s);
			}
		} catch (e) { log('newSequencesSince: ' + e); }
		return out;
	}

	/** Lista o nome de todo projectItem que \u00e9 sequ\u00eancia, em toda a \u00e1rvore. */
	function collectSequenceItems(item, out, depth) {
		if (!item || depth > 8) return out;
		try {
			for (var i = 0; i < item.children.numItems; i++) {
				var c = item.children[i];
				var isSeq = false;
				try { isSeq = c.isSequence ? c.isSequence() : false; } catch (e) {}
				if (isSeq) out.push(String(c.name));
				try { if (c.type === ProjectItemType.BIN) collectSequenceItems(c, out, depth + 1); } catch (e) {}
			}
		} catch (e) { log('collectSequenceItems: ' + e); }
		return out;
	}

	/** Descreve a \u00e1rvore do projeto no log (s\u00f3 quando algo d\u00e1 errado). */
	function dumpTree(item, depth, lines) {
		if (!item || depth > 4) return lines;
		try {
			for (var i = 0; i < item.children.numItems; i++) {
				var c = item.children[i];
				var kind = '?';
				try {
					if (c.type === ProjectItemType.BIN) kind = 'BIN';
					else if (c.isSequence && c.isSequence()) kind = 'SEQ';
					else if (c.isAdjustmentLayer && c.isAdjustmentLayer()) kind = 'ADJ';
					else kind = 'MEDIA';
				} catch (e) {}
				var pad = '';
				for (var d = 0; d < depth; d++) pad += '  ';
				lines.push(pad + '- [' + kind + '] ' + c.name);
				if (kind === 'BIN') dumpTree(c, depth + 1, lines);
			}
		} catch (e) { lines.push('erro: ' + e); }
		return lines;
	}

	function seqByName(name) {
		try {
			for (var i = 0; i < app.project.sequences.numSequences; i++) {
				var s = app.project.sequences[i];
				if (String(s.name) === String(name)) return s;
			}
		} catch (e) {}
		return null;
	}

	function seqCount() {
		try { return app.project.sequences.numSequences; } catch (e) { return 0; }
	}

	/**
	 * Importa a sequ\u00eancia do efeito.
	 *
	 * v1.2 \u2014 INVERTEU A ORDEM. Antes tentava importSequences() primeiro com os
	 * UIDs lidos do XML; quando esses UIDs n\u00e3o batem com o que o Premiere
	 * espera, ele importa a M\u00cdDIA do projeto e nenhuma sequ\u00eancia \u2014 e a\u00ed o
	 * importFiles seguinte vira no-op, porque o arquivo "j\u00e1 foi importado".
	 * Resultado: s\u00f3 os .wav apareciam no projeto. Agora importFiles vem
	 * primeiro (traz o projeto inteiro, sequ\u00eancias inclu\u00eddas) e importSequences
	 * \u00e9 s\u00f3 \u00faltimo recurso.
	 */
	function importEffect(file, seqIds) {
		var beforeMap = sequenceIdMap();
		var beforeN   = seqCount();
		var bin = findOrCreateBin(TEMP_BIN);
		var via = null, err = null;

		log('  import: ' + seqCount() + ' sequ\u00eancias no projeto antes');

		try {
			app.project.importFiles([file], true, bin, false);
			via = 'importFiles';
		} catch (e) {
			err = String(e);
			log('  importFiles falhou: ' + e);
		}

		var found = newSequencesSince(beforeMap);
		log('  ap\u00f3s importFiles: ' + seqCount() + ' sequ\u00eancias (' + found.length + ' novas por ID)');

		// Colis\u00e3o de sequenceID entre packs: pega as \u00faltimas pelo aumento da contagem.
		if (!found.length && seqCount() > beforeN) {
			try {
				for (var k = beforeN; k < seqCount(); k++) found.push(app.project.sequences[k]);
				log('  recuperadas ' + found.length + ' por contagem (IDs colidiram)');
			} catch (e2) { log('  recupera\u00e7\u00e3o por contagem falhou: ' + e2); }
		}

		// \u00daltimo recurso: os UIDs lidos do XML, um a um.
		if (!found.length && seqIds && seqIds.length) {
			for (var i = 0; i < seqIds.length; i++) {
				try { app.project.importSequences(file, [seqIds[i]]); }
				catch (e3) { log('  importSequences(' + seqIds[i] + '): ' + e3); }
			}
			found = newSequencesSince(beforeMap);
			if (found.length) via = 'importSequences';
			log('  ap\u00f3s importSequences: ' + found.length + ' novas');
		}

		// Ainda nada: procura projectItems de sequ\u00eancia e casa pelo nome.
		if (!found.length) {
			var names = collectSequenceItems(app.project.rootItem, [], 0);
			log('  projectItems do tipo sequ\u00eancia: ' + (names.length ? names.join(' | ') : 'nenhum'));
			for (var n = 0; n < names.length; n++) {
				var sq = seqByName(names[n]);
				if (sq && !beforeMap[sq.sequenceID]) found.push(sq);
			}
			if (found.length) via = 'busca por nome';
		}

		if (!found.length) {
			log('  \u00c1RVORE DO PROJETO ap\u00f3s a importa\u00e7\u00e3o:');
			var lines = dumpTree(app.project.rootItem, 1, []);
			for (var L = 0; L < lines.length && L < 120; L++) log('    ' + lines[L]);
		}

		log('  import via ' + (via || 'NADA') + ' \u2014 ' + found.length + ' sequ\u00eancia(s)');
		for (var f = 0; f < found.length; f++) log('    sequ\u00eancia: "' + found[f].name + '"');

		return { seqs: found, via: via, error: err };
	}

	/** Junta tudo que ficou solto na raiz dentro do bin do painel. */
	function tidyRoot(knownBefore) {
		try {
			var bin = findOrCreateBin(TEMP_BIN);
			var root = app.project.rootItem;
			for (var i = root.children.numItems - 1; i >= 0; i--) {
				var c = root.children[i];
				if (knownBefore[String(c.name)]) continue;
				if (String(c.name) === TEMP_BIN) continue;
				try { if (c.moveBin) c.moveBin(bin); } catch (e) {}
			}
		} catch (e) { log('tidyRoot: ' + e); }
	}

	function rootNames() {
		var m = {};
		try {
			var root = app.project.rootItem;
			for (var i = 0; i < root.children.numItems; i++) m[String(root.children[i].name)] = true;
		} catch (e) {}
		return m;
	}

	/** Procura em toda a \u00e1rvore do projeto um item com esse nome de arquivo. */
	function findItemByName(item, wantLower, depth) {
		if (!item || depth > 8) return null;
		try {
			for (var i = 0; i < item.children.numItems; i++) {
				var c = item.children[i];
				if (String(c.name).toLowerCase() === wantLower) return c;
				var isBin = false;
				try { isBin = (c.type === ProjectItemType.BIN); } catch (e) {}
				if (isBin) {
					var hit = findItemByName(c, wantLower, depth + 1);
					if (hit) return hit;
				}
			}
		} catch (e) {}
		return null;
	}

	/**
	 * Devolve o projectItem de um arquivo solto.
	 * Se ele J\u00c1 est\u00e1 no projeto (veio junto com o .prproj), reaproveita \u2014
	 * reimportar n\u00e3o funciona, o Premiere ignora arquivo repetido.
	 */
	function importOne(file) {
		var want = baseFile(file).toLowerCase();

		var existing = findItemByName(app.project.rootItem, want, 0);
		if (existing) { log('    j\u00e1 no projeto: ' + existing.name); return existing; }

		var bin = findOrCreateBin(TEMP_BIN);
		var before = 0;
		try { before = bin.children.numItems; } catch (e) {}
		try { app.project.importFiles([file], true, bin, false); }
		catch (e) { log('    importOne falhou (' + file + '): ' + e); return null; }

		var hit = findItemByName(app.project.rootItem, want, 0);
		if (hit) return hit;
		try { if (bin.children.numItems > before) return bin.children[bin.children.numItems - 1]; }
		catch (e2) { log('    importOne busca: ' + e2); }
		return null;
	}

	function pickTemplate(seqs, wantedName) {
		if (!seqs.length) return null;
		var i, s, want = String(wantedName || '').toLowerCase();

		for (i = 0; i < seqs.length; i++)
			if (String(seqs[i].name).toLowerCase() === want) return seqs[i];
		for (i = 0; i < seqs.length; i++) {
			s = String(seqs[i].name).toLowerCase();
			if (want && (s.indexOf(want) >= 0 || want.indexOf(s) >= 0)) return seqs[i];
		}
		for (i = 0; i < seqs.length; i++)
			if (readTemplateClips(seqs[i]).length) return seqs[i];
		return seqs[0];
	}

	/* =======================================================
	   Leitura da sequ\u00eancia-modelo
	   ======================================================= */
	function readTemplateClips(seq) {
		var out = [];
		try {
			for (var t = 0; t < seq.videoTracks.numTracks; t++) {
				var track = seq.videoTracks[t];
				for (var c = 0; c < track.clips.numItems; c++) {
					var clip = track.clips[c];
					if (!clip) continue;
					var pi = null, isAdj = false;
					try { pi = clip.projectItem; } catch (e) {}
					try { isAdj = pi ? pi.isAdjustmentLayer() : false; } catch (e) {}
					out.push({
						trackIndex: t,
						start: secs(clip.start), end: secs(clip.end),
						duration: secs(clip.end) - secs(clip.start),
						projectItem: pi, item: clip, isAdj: isAdj,
						name: String(clip.name)
					});
				}
			}
		} catch (e) { log('readTemplateClips: ' + e); }
		return out;
	}

	function readTemplateAudio(seq) {
		var out = [];
		try {
			for (var t = 0; t < seq.audioTracks.numTracks; t++) {
				var track = seq.audioTracks[t];
				for (var c = 0; c < track.clips.numItems; c++) {
					var clip = track.clips[c];
					if (!clip) continue;
					var api = null;
					try { api = clip.projectItem; } catch (e) {}
					out.push({
						trackIndex: t,
						start: secs(clip.start), end: secs(clip.end),
						duration: secs(clip.end) - secs(clip.start),
						inPoint: secs(clip.inPoint),
						name: String(clip.name), item: clip, projectItem: api
					});
				}
			}
		} catch (e) { log('readTemplateAudio: ' + e); }
		return out;
	}

	/* =======================================================
	   Trilhas
	   ======================================================= */
	function qeSeqMatches(name) {
		try {
			var qs = qe.project.getActiveSequence();
			return (qs && String(qs.name) === String(name)) ? qs : null;
		} catch (e) { return null; }
	}

	/** Adiciona trilhas SOMENTE se o QE estiver apontando para a sequ\u00eancia certa. */
	function ensureTracks(seqName, needVideo, needAudio) {
		var s = liveSeq();
		if (!s) return;
		var haveV = s.videoTracks.numTracks, haveA = s.audioTracks.numTracks;
		var addV = Math.max(0, needVideo - haveV), addA = Math.max(0, needAudio - haveA);
		if (!addV && !addA) return;

		try { app.enableQE(); } catch (e) { log('enableQE: ' + e); return; }
		var qs = qeSeqMatches(seqName);
		if (!qs) { log('addTracks pulado: QE n\u00e3o est\u00e1 na sequ\u00eancia "' + seqName + '"'); return; }
		try {
			qs.addTracks(addV, haveV, addA, haveA);
			log('addTracks: +' + addV + 'V +' + addA + 'A');
		} catch (e) { log('addTracks falhou: ' + e); }
	}

	/**
	 * A m\u00eddia do .prproj aponta para o PC de quem criou o pack (G:\..., /Volumes/...),
	 * ent\u00e3o os .wav entram offline. Como o painel j\u00e1 sabe o caminho local, religa
	 * com changeMediaPath em vez de importar de novo \u2014 importar de novo n\u00e3o
	 * funciona: o Premiere ignora arquivo que j\u00e1 est\u00e1 no projeto.
	 */
	function relinkIfOffline(projItem, localPath) {
		if (!projItem || !localPath) return projItem;
		var offline = false;
		try { offline = projItem.isOffline ? projItem.isOffline() : false; } catch (e) {}
		if (!offline) return projItem;
		try {
			projItem.changeMediaPath(localPath);
			log('    religado: ' + projItem.name + ' -> ' + localPath);
		} catch (e) { log('    changeMediaPath falhou (' + projItem.name + '): ' + e); }
		return projItem;
	}

	/** A trilha tem algum clipe cobrindo o intervalo? */
	function trackBusy(track, from, to) {
		try {
			for (var c = 0; c < track.clips.numItems; c++) {
				var cl = track.clips[c];
				if (secs(cl.end) > from + 0.001 && secs(cl.start) < to - 0.001) return true;
			}
		} catch (e) {}
		return false;
	}

	/**
	 * Primeira trilha LIVRE acima do que j\u00e1 existe no trecho onde o efeito vai
	 * entrar. Antes eu usava "a trilha mais alta ocupada + 1", que subia uma
	 * trilha nova a cada aplica\u00e7\u00e3o e ia empilhando V2, V3, V4...
	 */
	/**
	 * Bloco de `howMany` trilhas de v\u00eddeo livres, acima de tudo que j\u00e1 tem
	 * conte\u00fado, criando trilhas se faltar. Mesmo tratamento do \u00e1udio: antes
	 * eu olhava s\u00f3 o trecho do efeito e pedia UMA trilha, ent\u00e3o efeito de
	 * duas camadas de v\u00eddeo colocava a segunda por cima do que houvesse.
	 */
	function pickVideoTrack(from, to, howMany, seqName) {
		var s = liveSeq();
		if (!s) return 0;
		if (howMany < 1) howMany = 1;

		/* Reaproveitar trilha em vez de empilhar: basta estar livre NESTE
		   trecho. Para v\u00eddeo o piso \u00e9 a trilha mais alta ocupada no trecho \u2014
		   a camada de ajuste precisa ficar acima do que ela vai afetar, mas
		   n\u00e3o precisa ficar acima de conte\u00fado que est\u00e1 em outro ponto da
		   timeline. */
		var inicio = 0, tv0 = s.videoTracks, z0;
		for (z0 = 0; z0 < tv0.numTracks; z0++)
			if (trackBusy(tv0[z0], from, to)) inicio = z0 + 1;
		if (inicio < 1) inicio = 1;                    // nunca em cima do V1

		function procura() {
			var tr = liveSeq().videoTracks;
			for (var t = inicio; t + howMany <= tr.numTracks; t++) {
				var livre = true;
				for (var k = 0; k < howMany; k++)
					if (trackBusy(tr[t + k], from, to)) { livre = false; break; }
				if (livre) return t;
			}
			return -1;
		}

		var idx = procura();
		if (idx >= 0) { log('    v\u00eddeo a partir de V' + (idx + 1) + ' (acima da trilha ' + inicio + ')'); return idx; }

		var antes = s.videoTracks.numTracks;
		var faltam = Math.max(howMany, inicio + howMany - antes);
		criaTrilhas(false, faltam, seqName);

		/* As trilhas criadas entram NO FIM e s\u00e3o vazias por defini\u00e7\u00e3o \u2014 o
		   \u00edndice da primeira \u00e9 o n\u00famero de trilhas de antes. Procurar de novo
		   aqui era o erro: o DOM demora a enxergar as trilhas rec\u00e9m-criadas,
		   a busca falhava e o c\u00f3digo ca\u00eda num "usa a menos pior" que devolvia
		   trilha ocupada. */
		var depoisV = liveSeq().videoTracks.numTracks;
		if (depoisV > antes) {
			log('    criei ' + (depoisV - antes) + ' trilha(s) de v\u00eddeo \u2014 usando V' + (antes + 1));
			return antes;
		}

		idx = procura();
		if (idx >= 0) { log('    v\u00eddeo a partir de V' + (idx + 1) + ' depois de criar'); return idx; }

		var tr3 = liveSeq().videoTracks;
		for (var t3 = Math.max(1, inicio); t3 + howMany <= tr3.numTracks; t3++) {
			var ok3 = true;
			for (var k3 = 0; k3 < howMany; k3++)
				if (trackBusy(tr3[t3 + k3], from, to)) { ok3 = false; break; }
			if (ok3) {
				log('    sem criar trilha: V' + (t3 + 1) + ' est\u00e1 livre no trecho');
				return t3;
			}
		}

		log('    N\u00c3O consegui criar trilha de v\u00eddeo (' + antes + ' antes, ' + depoisV + ' depois)');
		return -1;
	}

	/**
	 * Cria trilhas e CONFIRMA pela contagem.
	 *
	 * O log entregou a diferen\u00e7a: criar trilha de v\u00eddeo funcionava
	 * ("criei 1 trilha(s) de v\u00eddeo \u2014 usando V5") e a de \u00e1udio n\u00e3o
	 * ("N\u00c3O consegui criar trilha de \u00e1udio (4 antes, 4 depois)").
	 * O addTracks do QE aceita um par\u00e2metro a mais para \u00e1udio \u2014 o TIPO da
	 * trilha (mono, est\u00e9reo, adaptativa). Sem informar o tipo, ele ignora o
	 * pedido em sil\u00eancio. Aqui as varia\u00e7\u00f5es s\u00e3o tentadas at\u00e9 a contagem
	 * subir de verdade.
	 *
	 * As trilhas novas entram sempre no fim: v\u00eddeo acima da \u00faltima de v\u00eddeo,
	 * \u00e1udio abaixo da \u00faltima de \u00e1udio.
	 */
	var apiSeqLogada = false;

	function logaApiDaSequenciaQE(qs) {
		if (apiSeqLogada || !qs) return;
		apiSeqLogada = true;
		try {
			var ms = qs.reflect.methods, nomes = [];
			for (var i = 0; i < ms.length; i++) nomes.push(String(ms[i].name));
			nomes.sort();
			log('    m\u00e9todos da sequ\u00eancia QE: ' + nomes.join(', '));
		} catch (e) { log('    reflect da sequ\u00eancia QE falhou: ' + e); }
	}

	/**
	 * Cria trilhas e CONFIRMA pela contagem. Trilha nova entra sempre no fim:
	 * v\u00eddeo acima da \u00faltima de v\u00eddeo, \u00e1udio abaixo da \u00faltima de \u00e1udio.
	 *
	 * O QE DOM \u00e9 conhecido por devolver objetos que ficam obsoletos assim que
	 * a estrutura da sequ\u00eancia muda. Como o v\u00eddeo \u00e9 criado primeiro, o objeto
	 * de sequ\u00eancia que eu guardava para a chamada do \u00e1udio j\u00e1 podia estar
	 * velho \u2014 e o addTracks era ignorado em sil\u00eancio. Agora a sequ\u00eancia \u00e9
	 * relida a cada tentativa, e al\u00e9m do addTracks tamb\u00e9m procuro qualquer
	 * m\u00e9todo do QE cujo nome seja de adicionar trilha.
	 */
	function criaTrilhas(isAudio, quantas, seqName) {
		function conta() { var q = liveSeq(); return isAudio ? q.audioTracks.numTracks : q.videoTracks.numTracks; }
		function seqQE() {
			try { app.enableQE(); return seqName ? qeSeqMatches(seqName) : qe.project.getActiveSequence(); }
			catch (e) { return null; }
		}

		var antes = conta();
		var qs0 = seqQE();
		if (!qs0) { log('    QE indispon\u00edvel para criar trilhas'); return antes; }
		logaApiDaSequenciaQE(qs0);
		try { if (typeof qs0.makeCurrent === 'function') qs0.makeCurrent(); } catch (eMC) {}

		var tentativas = [], j;
		if (isAudio) {
			var tipos = [1, 0, 2, 3, 4];

			/* O log mostrou que addTracks(1,4,0,0) cria v\u00eddeo, mas nenhuma
			   forma de addTracks(0,0,N,...) cria \u00e1udio. A suspeita \u00e9 que a
			   chamada seja descartada quando o n\u00famero de trilhas de v\u00eddeo \u00e9
			   zero. Ent\u00e3o tentamos primeiro pedindo v\u00eddeo E \u00e1udio na mesma
			   chamada \u2014 a trilha de v\u00eddeo extra n\u00e3o atrapalha, e o efeito
			   pode at\u00e9 us\u00e1-la. */
			// Comprovada no log: addTracks(0,0,N,<fim>,1) \u2014 \u00edndice no fim, tipo 1.
			tentativas.push([0, 0, quantas, antes, 1]);

			var nv = liveSeq().videoTracks.numTracks;
			for (j = 0; j < tipos.length; j++) tentativas.push([1, nv, quantas, antes, tipos[j]]);
			tentativas.push([1, nv, quantas, antes]);

			for (j = 0; j < tipos.length; j++) tentativas.push([0, 0, quantas, antes, tipos[j]]);
			tentativas.push([0, 0, quantas, antes]);
			tentativas.push([0, 0, quantas, antes, 1, 0, 0, 1]);
		} else {
			tentativas = [ [quantas, antes, 0, 0], [quantas, antes, 0, 0, 1] ];
		}

		/* Assinatura da posi\u00e7\u00e3o do material ANTES de criar. O \u00edndice que o
		   addTracks aceita n\u00e3o significa a mesma coisa em toda vers\u00e3o: no log,
		   addTracks(0,0,4,3,1) com 3 trilhas inseriu no MEIO e empurrou o
		   \u00e1udio do usu\u00e1rio de A2/A3 para A6/A7. Criar trilha n\u00e3o pode mover
		   nada \u2014 se mover, desfazemos e tentamos a pr\u00f3xima varia\u00e7\u00e3o. */
		function retrato() {
			var q = liveSeq(), tr = isAudio ? q.audioTracks : q.videoTracks, r = [];
			for (var z = 0; z < tr.numTracks; z++)
				if (tr[z].clips.numItems > 0) r.push(z + '=' + digitalDaTrilha(tr[z]));
			return r.join('|');
		}

		var antesRetrato = retrato();
		var i, a, qs, agora2;

		for (i = 0; i < tentativas.length; i++) {
			a = tentativas[i];
			qs = seqQE();                       // rel\u00ea: o objeto anterior pode estar obsoleto
			if (!qs || !qs.addTracks) continue;
			try {
				if (a.length === 8)      qs.addTracks(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
				else if (a.length === 5) qs.addTracks(a[0], a[1], a[2], a[3], a[4]);
				else                     qs.addTracks(a[0], a[1], a[2], a[3]);
			} catch (e2) { continue; }

			agora2 = conta();
			if (agora2 <= antes) continue;

			if (retrato() !== antesRetrato) {
				log('    addTracks(' + a.join(',') + ') deslocou o material \u2014 desfazendo');
				try { app.enableQE(); qe.project.undo(); } catch (e3) { log('    undo do addTracks falhou: ' + e3); }
				if (retrato() !== antesRetrato)
					log('    ATEN\u00c7\u00c3O: n\u00e3o consegui desfazer o deslocamento');
				continue;
			}

			log('    criei ' + (agora2 - antes) + ' trilha(s) de ' + (isAudio ? '\u00e1udio' : 'v\u00eddeo') +
			    ' [addTracks(' + a.join(',') + ')]');
			return agora2;
		}

		// Nenhum addTracks pegou: procura no pr\u00f3prio QE um m\u00e9todo de adicionar
		// trilha (o nome muda entre vers\u00f5es) e tenta os que existirem.
		qs = seqQE();
		if (qs) {
			var candidatos = [];
			try {
				var ms = qs.reflect.methods;
				for (i = 0; i < ms.length; i++) {
					var nm = String(ms[i].name);
					if (/add/i.test(nm) && /track/i.test(nm) && nm !== 'addTracks') candidatos.push(nm);
				}
			} catch (e3) {}

			var jogos = [ [], [quantas], [quantas, antes], [quantas, antes, 1] ];
			for (i = 0; i < candidatos.length; i++) {
				var nome = candidatos[i];
				for (j = 0; j < jogos.length; j++) {
					qs = seqQE();
					if (!qs || typeof qs[nome] !== 'function') break;
					try { qs[nome].apply(qs, jogos[j]); }
					catch (e4) { continue; }
					agora2 = conta();
					if (agora2 > antes) {
						log('    criei ' + (agora2 - antes) + ' trilha(s) de ' +
						    (isAudio ? '\u00e1udio' : 'v\u00eddeo') + ' via qe.' + nome +
						    '(' + jogos[j].join(',') + ')');
						return agora2;
					}
				}
			}
		}

		log('    nenhuma forma de addTracks criou trilha de ' + (isAudio ? '\u00e1udio' : 'v\u00eddeo'));
		return antes;
	}

	/** Trilha mais alta que tem QUALQUER clipe (n\u00e3o s\u00f3 no trecho). */
	function topOcupada(tracks) {
		var top = -1;
		try {
			for (var t = 0; t < tracks.numTracks; t++)
				if (tracks[t].clips.numItems > 0) top = t;
		} catch (e) {}
		return top;
	}

	/**
	 * Bloco de `howMany` trilhas de \u00e1udio livres, SEMPRE acima da trilha mais
	 * alta que tem qualquer conte\u00fado \u2014 e criando trilhas se n\u00e3o houver espa\u00e7o.
	 *
	 * Era aqui que o \u00e1udio do projeto era sobrescrito: a busca come\u00e7ava na
	 * trilha 1 e s\u00f3 olhava o trecho do efeito (~1s), ent\u00e3o qualquer respiro no
	 * \u00e1udio principal fazia A1 parecer livre. E pedia UMA trilha enquanto o
	 * efeito traz 2 ou 3 clipes, que ca\u00edam nas trilhas seguintes por cima do
	 * que estivesse l\u00e1.
	 */
	function pickAudioTrack(from, to, howMany, seqName) {
		var s = liveSeq();
		if (!s) return 0;
		if (howMany < 1) howMany = 1;

		/* \u00c1udio n\u00e3o tem hierarquia de renderiza\u00e7\u00e3o: qualquer trilha livre
		   NESTE trecho serve, e a mais baixa \u00e9 a que evita empilhar trilha
		   nova a cada efeito. A prote\u00e7\u00e3o continua sendo o travamento de tudo
		   que tem material mais a confer\u00eancia que desfaz. */
		var inicio = 0;

		function procura() {
			var tr = liveSeq().audioTracks;
			for (var t = inicio; t + howMany <= tr.numTracks; t++) {
				var livre = true;
				for (var k = 0; k < howMany; k++)
					if (trackBusy(tr[t + k], from, to)) { livre = false; break; }
				if (livre) return t;
			}
			return -1;
		}

		var idx = procura();
		if (idx >= 0) { log('    \u00e1udio a partir de A' + (idx + 1) + ' (acima da trilha ' + inicio + ')'); return idx; }

		var antes = s.audioTracks.numTracks;
		var faltam = Math.max(howMany, inicio + howMany - antes);
		criaTrilhas(true, faltam, seqName);

		var depoisA = liveSeq().audioTracks.numTracks;
		if (depoisA > antes) {
			log('    criei ' + (depoisA - antes) + ' trilha(s) de \u00e1udio \u2014 usando A' + (antes + 1));
			return antes;
		}

		idx = procura();
		if (idx >= 0) { log('    \u00e1udio a partir de A' + (idx + 1) + ' depois de criar'); return idx; }

		/* N\u00e3o deu para criar trilha. Em vez de desistir, procura em QUALQUER
		   altura um bloco livre NO TRECHO \u2014 trilha sem clipe naquele intervalo
		   n\u00e3o tem o que ser sobrescrito. \u00c9 seguro agora porque as trilhas com
		   material s\u00e3o travadas de verdade (v3.1) e, se ainda assim a colagem
		   tocar em algo, a confer\u00eancia do passo final desfaz. */
		/* A busca alternativa come\u00e7a em `inicio` \u2014 abaixo de tudo que tem
		   material. Na v3.4 ela come\u00e7ava em 0 e podia devolver A1/A2, que \u00e9
		   exatamente onde o \u00e1udio do projeto mora. */
		var tr2 = liveSeq().audioTracks;
		for (var t2 = inicio; t2 + howMany <= tr2.numTracks; t2++) {
			var ok2 = true;
			for (var k2 = 0; k2 < howMany; k2++)
				if (trackBusy(tr2[t2 + k2], from, to)) { ok2 = false; break; }
			if (ok2) {
				log('    sem criar trilha: A' + (t2 + 1) + ' est\u00e1 livre no trecho');
				return t2;
			}
		}

		/* \u00daltimo recurso: aceita um bloco MENOR do que o efeito pede, abaixo
		   do material. Melhor entregar o efeito com menos camadas de som do
		   que travar o trabalho pedindo trilha manual \u2014 que \u00e9 justamente o
		   que o painel deveria estar evitando. */
		var tr4 = liveSeq().audioTracks;
		for (var quant = howMany - 1; quant >= 1; quant--) {
			for (var t4 = inicio; t4 + quant <= tr4.numTracks; t4++) {
				var ok4 = true;
				for (var k4 = 0; k4 < quant; k4++)
					if (trackBusy(tr4[t4 + k4], from, to)) { ok4 = false; break; }
				if (ok4) {
					log('    s\u00f3 h\u00e1 espa\u00e7o para ' + quant + ' de ' + howMany +
					    ' camada(s) de \u00e1udio \u2014 usando A' + (t4 + 1));
					return t4;
				}
			}
		}

		log('    N\u00c3O consegui criar trilha de \u00e1udio (' + antes + ' antes, ' + depoisA +
		    ' depois) e n\u00e3o h\u00e1 bloco livre no trecho');
		return -1;
	}

	/* =======================================================
	   Efeitos
	   ======================================================= */
	function findComponent(comps, matchName, dispName) {
		try {
			var i, c;
			if (matchName) for (i = 0; i < comps.numItems; i++) {
				c = comps[i];
				try { if (String(c.matchName) === matchName) return c; } catch (e) {}
			}
			if (dispName) for (i = 0; i < comps.numItems; i++) {
				c = comps[i];
				try { if (String(c.displayName) === dispName) return c; } catch (e) {}
			}
		} catch (e) {}
		return null;
	}

	function safeName(p) { try { return String(p.displayName); } catch (e) { return '?'; } }

	function copyParams(sc, dc, report) {
		var sProps, dProps, i, j, sp, dp;
		try { sProps = sc.properties; dProps = dc.properties; } catch (e) { return; }

		var n = Math.min(sProps.numItems, dProps.numItems);
		for (i = 0; i < n; i++) {
			sp = sProps[i]; dp = dProps[i];
			if (!sp || !dp) continue;

			try {
				if (String(sp.displayName) !== String(dp.displayName)) {
					var alt = null;
					for (j = 0; j < dProps.numItems; j++)
						if (String(dProps[j].displayName) === String(sp.displayName)) { alt = dProps[j]; break; }
					if (alt) dp = alt; else continue;
				}
			} catch (e) {}

			var varying = false;
			try { varying = sp.areKeyframesSupported() && sp.isTimeVarying(); } catch (e) {}

			if (varying) {
				try {
					dp.setTimeVarying(true);
					var keys = sp.getKeys() || [];

					/* Em que espa\u00e7o de tempo est\u00e3o os keyframes? A documenta\u00e7\u00e3o
					   n\u00e3o diz, e as duas hip\u00f3teses davam resultados diferentes.
					   D\u00e1 para decidir olhando os n\u00fameros: o clipe-modelo come\u00e7a
					   por volta de 12,5s dentro da sequ\u00eancia do efeito e dura
					   ~2,5s, ent\u00e3o as duas faixas n\u00e3o se sobrep\u00f5em.
					     keys dentro de [start, end]  -> tempo de sequ\u00eancia
					     keys dentro de [0, dura\u00e7\u00e3o]  -> tempo do clipe        */
					var shift = report.timeShift;
					if (keys.length) {
						var kMin = secs(keys[0]), kMax = secs(keys[0]);
						for (j = 1; j < keys.length; j++) {
							var kv = secs(keys[j]);
							if (kv < kMin) kMin = kv;
							if (kv > kMax) kMax = kv;
						}
						var relativoAoClipe = (kMax <= report.srcDuration + 0.25) &&
						                      (report.srcStart > report.srcDuration + 0.25);
						if (relativoAoClipe) shift = report.dstStart;
						if (!report.espacoLogado) {
							report.espacoLogado = true;
							log('    keyframes de ' + kMin.toFixed(3) + 's a ' + kMax.toFixed(3) +
							    's | clipe-modelo ' + report.srcStart.toFixed(3) + '-' +
							    (report.srcStart + report.srcDuration).toFixed(3) + 's -> espa\u00e7o ' +
							    (relativoAoClipe ? 'DO CLIPE (shift ' + shift.toFixed(3) + 's)'
							                     : 'DA SEQU\u00caNCIA (shift ' + shift.toFixed(3) + 's)'));
						}
					}

					for (j = 0; j < keys.length; j++) {
						var kt = keys[j];
						var ks = secs(kt) + shift;
						var val = sp.getValueAtKey(kt);
						dp.addKey(ks);
						dp.setValueAtKey(ks, val, true);
						try {
							var it = sp.getInterpolationTypeAtKey ? sp.getInterpolationTypeAtKey(kt) : null;
							if (it !== null && dp.setInterpolationTypeAtKey) dp.setInterpolationTypeAtKey(ks, it, true);
						} catch (e3) {}
					}
					report.keyframes += keys.length;
				} catch (e) { report.errors.push('keyframes ' + safeName(sp) + ': ' + e); }
			} else {
				try { dp.setValue(sp.getValue(), true); }
				catch (e) {
					try {
						var cv = sp.getColorValue();
						if (cv && cv.length === 4) dp.setColorValue(cv[0], cv[1], cv[2], cv[3], true);
					} catch (e2) { report.errors.push('setValue ' + safeName(sp) + ': ' + e); }
				}
			}
		}
	}

	function rebuildEffects(srcClip, dstClip, qeClip, report) {
		var srcComps, dstComps;
		try { srcComps = srcClip.components; dstComps = dstClip.components; }
		catch (e) { report.errors.push('components: ' + e); return; }

		for (var i = 0; i < srcComps.numItems; i++) {
			var sc = srcComps[i];
			var dispName = '', matchName = '';
			try { dispName  = String(sc.displayName); } catch (e) {}
			try { matchName = String(sc.matchName);   } catch (e) {}

			var dc = findComponent(dstComps, matchName, dispName);

			if (!dc && qeClip && dispName) {
				try {
					var fx = qe.project.getVideoEffectByName(dispName);
					if (fx) {
						qeClip.addVideoEffect(fx);
						report.added.push(dispName);
						dstComps = dstClip.components;
						dc = findComponent(dstComps, matchName, dispName);
					} else {
						report.missing.push(dispName);
						log('    efeito n\u00e3o recriado: "' + dispName + '" [' + matchName + ']');
					}
				} catch (e) { report.errors.push('addVideoEffect(' + dispName + '): ' + e); }
			}

			if (!dc) {
				if (dispName) {
					report.missing.push(dispName);
					log('    componente sem destino: "' + dispName + '" [' + matchName + ']');
				}
				continue;
			}
			copyParams(sc, dc, report);
		}
	}

	/**
	 * O QE DOM devolve o in\u00edcio do clipe como TIMECODE em texto
	 * ("00:01:32:20"), n\u00e3o como objeto Time. Eu lia cand.start.seconds,
	 * que \u00e9 undefined \u2014 ent\u00e3o nunca achava o clipe, qeClip vinha nulo e
	 * NENHUM efeito era recriado. Era esse o
	 * 'componente sem destino: "Transform"' do log.
	 */
	/**
	 * O in\u00edcio do clipe no QE DOM \u00e9 um objeto QETime \u2014 n\u00e3o um Time do
	 * ExtendScript e nem texto. Ler cand.start.seconds dava undefined, o
	 * clipe nunca era achado, qeClip vinha nulo e NENHUM efeito era criado:
	 * \u00e9 o 'componente sem destino: "Transform"' que aparecia no log, mesmo
	 * com a camada de ajuste no lugar certo.
	 * QETime exp\u00f5e secs/ticks/frames dependendo da vers\u00e3o, ent\u00e3o tentamos
	 * na ordem e registramos os nomes reais uma vez.
	 */
	var qeTimeInspecionado = false;

	function qeStartSeconds(cand) {
		var v = null;
		try { v = cand.start; } catch (e) { return null; }
		if (v === null || v === undefined) return null;

		if (!qeTimeInspecionado) {
			qeTimeInspecionado = true;
			try {
				var ps = v.reflect.properties, nomes = [];
				for (var i = 0; i < ps.length; i++) nomes.push(String(ps[i].name));
				log('    propriedades do QETime: ' + nomes.join(', '));
			} catch (e2) { log('    reflect do QETime falhou: ' + e2); }
		}

		var n;
		try { if (v.secs    !== undefined) { n = Number(v.secs);    if (!isNaN(n)) return n; } } catch (e3) {}
		try { if (v.seconds !== undefined) { n = Number(v.seconds); if (!isNaN(n)) return n; } } catch (e4) {}
		try { if (v.ticks   !== undefined) { n = Number(v.ticks);   if (!isNaN(n)) return n / 254016000000; } } catch (e5) {}

		var t = String(v);
		var m = t.match(/^(\d+):(\d+):(\d+)(?:[:;](\d+))?$/);
		if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
		n = Number(t);
		return isNaN(n) ? null : n;
	}

	function qeClipAt(seqName, trackIdx, at, domTrackClipCount) {
		try {
			var qs = qeSeqMatches(seqName);
			if (!qs) { log('    QE n\u00e3o est\u00e1 na sequ\u00eancia do usu\u00e1rio'); return null; }
			var qt = qs.getVideoTrackAt(trackIdx);
			if (!qt) { log('    QE getVideoTrackAt(' + trackIdx + ') = nulo'); return null; }

			var best = null, bestD = 1.2, primeiro = null, naoVazios = 0;
			for (var q = 0; q < 300; q++) {
				var cand = null;
				try { cand = qt.getItemAt(q); } catch (e) { break; }
				if (!cand) break;

				var tipo = '';
				try { tipo = String(cand.type); } catch (e2) {}
				if (tipo === 'Empty') continue;

				naoVazios++;
				if (!primeiro) primeiro = cand;

				var st = qeStartSeconds(cand);
				if (st === null) continue;
				var d = Math.abs(st - at);
				if (d < bestD) { bestD = d; best = cand; }
			}

			// A trilha foi escolhida justamente por estar livre no trecho.
			// Se ela tem um clipe s\u00f3, \u00e9 o nosso \u2014 n\u00e3o precisa casar tempo.
			if (!best && primeiro && naoVazios === 1) {
				log('    QE: trilha tem 1 clipe s\u00f3, usando ele');
				return primeiro;
			}
			if (!best) log('    QE n\u00e3o achou clipe perto de ' + at.toFixed(3) +
			               's (' + naoVazios + ' clipe(s) na trilha)');
			return best;
		} catch (e) { log('    qeClipAt: ' + e); }
		return null;
	}

	/* =======================================================
	   Limpeza
	   ======================================================= */
	/**
	 * N\u00c3O APAGA NADA.
	 *
	 * A v1.3 apagava as sequ\u00eancias importadas depois de aplicar \u2014 e o
	 * "FXMASTER Layer" \u00e9 justamente uma delas. Como o clipe colocado na
	 * timeline \u00e9 uma inst\u00e2ncia dessa sequ\u00eancia, apag\u00e1-la fazia o clipe
	 * sumir da timeline logo depois de ter sido inserido: era esse o
	 * "n\u00e3o importa o efeito, s\u00f3 o som" do \u00faltimo teste.
	 * Agora s\u00f3 organiza tudo dentro do bin do painel.
	 */
	function cleanup(seqs, protectID) {
		try {
			var bin = findOrCreateBin(TEMP_BIN);
			for (var i = 0; i < seqs.length; i++) {
				var s = seqs[i];
				try { if (protectID && s.sequenceID === protectID) continue; } catch (e0) {}
				try { if (s.projectItem && s.projectItem.moveBin) s.projectItem.moveBin(bin); }
				catch (e) { log('cleanup moveBin: ' + e); }
			}
		} catch (e2) { log('cleanup: ' + e2); }
	}

	/* =======================================================
	   MODOS
	   ======================================================= */
	function doImport(p) {
		log('=== importar "' + p.label + '"');
		var known = rootNames();
		var res = importEffect(p.file, p.seqIds);
		tidyRoot(known);

		if (!res.seqs.length) {
			return fail('Media imported, but Premiere did not bring the effect sequence. ' +
			            'See host.log.', { error: res.error });
		}

		var tpl = pickTemplate(res.seqs, baseName(p.file));
		var nm = tpl ? String(tpl.name) : res.seqs[0].name;
		return ok('Imported: drag "' + nm + '" from the "' + TEMP_BIN + '" bin onto your timeline');
	}

	function doApplyAudioOnly(p) {
		var seq = liveSeq();
		if (!seq) return fail('Open a sequence in Premiere before applying.');

		var item = importOne(p.file);
		if (!item) return fail('Audio imported, but I could not find it in the project.');

		var at = secs(seq.getPlayerPosition());
		var idx = 0;
		try {
			for (var t = 0; t < seq.audioTracks.numTracks; t++) {
				if (!clipCovering(seq.audioTracks[t], at)) { idx = t; break; }
				idx = t;
			}
		} catch (e) {}

		var r = placeClip(idx, at, item, true);
		if (!r.clip) return fail('Could not place the audio on the timeline.', { tried: r.tried });
		return ok('Audio added on A' + (idx + 1));
	}

	function clipCovering(track, at) {
		try {
			for (var c = 0; c < track.clips.numItems; c++) {
				var cl = track.clips[c];
				if (secs(cl.start) <= at && secs(cl.end) > at) return cl;
			}
		} catch (e) {}
		return null;
	}

	function doApplyFX(p) {
		var userSeq = liveSeq();
		if (!userSeq) return fail('Open a sequence in Premiere before applying.');

		var userSeqID   = userSeq.sequenceID;
		var userSeqName = String(userSeq.name);
		var playhead    = secs(userSeq.getPlayerPosition());

		log('=== aplicar "' + p.label + '" em "' + userSeqName + '" @ ' + playhead.toFixed(3) + 's');
		log('    arquivo: ' + p.file);
		log('    sons: ' + ((p.sounds && p.sounds.length) || 0));

		/* 1. importa o modelo */
		var knownRoot = rootNames();
		var res = importEffect(p.file, p.seqIds);
		tidyRoot(knownRoot);
		if (!res.seqs.length) {
			return fail('Premiere imported the media but not the effect sequence. ' +
			            'Veja host.log.', { error: res.error });
		}

		var tpl = pickTemplate(res.seqs, baseName(p.file));
		if (!tpl) { cleanup(res.seqs, userSeqID); return fail('That file has no valid effect sequence.'); }
		log('    modelo: "' + tpl.name + '"');

		var tplClips = readTemplateClips(tpl);
		var tplAudio = readTemplateAudio(tpl);
		log('    modelo tem ' + tplClips.length + ' clipe(s) de v\u00eddeo e ' + tplAudio.length + ' de \u00e1udio');
		if (!tplClips.length && !tplAudio.length) { cleanup(res.seqs, userSeqID); return fail('The effect sequence is empty.'); }

		var minStart = 1e9, i;
		for (i = 0; i < tplClips.length; i++) if (tplClips[i].start < minStart) minStart = tplClips[i].start;
		for (i = 0; i < tplAudio.length; i++) if (tplAudio[i].start < minStart) minStart = tplAudio[i].start;
		if (minStart === 1e9) minStart = 0;

		/* 2. volta para a sequ\u00eancia do usu\u00e1rio */
		try { app.project.openSequence(userSeqID); } catch (e) { log('openSequence: ' + e); }
		try { app.project.activeSequence = userSeq; } catch (e) { log('activeSequence=: ' + e); }

		var seqNow = liveSeq();
		if (!seqNow || seqNow.sequenceID !== userSeqID) {
			cleanup(res.seqs, userSeqID);
			return fail('Could not switch back to your sequence. Click the timeline and try again.');
		}
		log('    de volta em "' + seqNow.name + '" (V=' + seqNow.videoTracks.numTracks +
		    ' A=' + seqNow.audioTracks.numTracks + ')');

		/* 3. reserva trilhas \u2014 pelo trecho onde o efeito vai entrar */
		var spanEnd = 0;
		for (i = 0; i < tplClips.length; i++)
			spanEnd = Math.max(spanEnd, tplClips[i].end - minStart);
		for (i = 0; i < tplAudio.length; i++)
			spanEnd = Math.max(spanEnd, tplAudio[i].end - minStart);
		var from = playhead, to = playhead + Math.max(spanEnd, 0.04);
		log('    trecho alvo: ' + from.toFixed(3) + 's -> ' + to.toFixed(3) + 's');

		var firstV = pickVideoTrack(from, to, tplClips.length);
		ensureTracks(userSeqName, firstV + tplClips.length,
		             pickAudioTrack(from, to, tplAudio.length) + tplAudio.length);

		seqNow = liveSeq();
		firstV = pickVideoTrack(from, to, tplClips.length);
		if (firstV + tplClips.length > seqNow.videoTracks.numTracks)
			firstV = Math.max(0, seqNow.videoTracks.numTracks - tplClips.length);
		log('    v\u00eddeo a partir de V' + (firstV + 1) +
		    ' (sequ\u00eancia tem ' + seqNow.videoTracks.numTracks + ' trilhas de v\u00eddeo)');

		var report = { added: [], missing: [], errors: [], keyframes: 0, timeShift: 0,
		               srcStart: 0, srcDuration: 0, dstStart: 0, espacoLogado: false,
		               placed: 0, audioPlaced: 0, how: [] };

		try { app.enableQE(); } catch (e) { log('enableQE: ' + e); }

		/* 4. v\u00eddeo \u2014 CAMADA DE AJUSTE com os efeitos recriados
		 *
		 * v1.5 colocava a sequ\u00eancia do efeito: nest opaco, tela preta.
		 * v1.4 colocava a "FXMASTER Layer": tamb\u00e9m um nest, mesmo problema.
		 * O que o pack tem \u00e9 uma camada de ajuste com um Transform animado.
		 * S\u00f3 camada de ajuste deixa o v\u00eddeo de baixo passar.
		 */
		var adjItem = ensureAdjustmentLayer();
		report.semCamadaAjuste = !adjItem;

		/* Sem camada de ajuste N\u00c3O colocamos v\u00eddeo nenhum.
		   At\u00e9 a v1.6 eu ca\u00eda para o clipe do modelo \u2014 que \u00e9 a "FXMASTER
		   Layer", uma sequ\u00eancia de 1 hora com um Color Matte roxo dentro.
		   Como nest, ela \u00e9 opaca e n\u00e3o faz nada: era o "camada de cor morta"
		   que aparecia na timeline. Melhor n\u00e3o colocar nada e dizer o que
		   falta do que sujar a timeline com uma pe\u00e7a inerte. */
		for (i = 0; adjItem && i < tplClips.length; i++) {
			var tc = tplClips[i];
			var vIdx = Math.min(firstV + i, liveSeq().videoTracks.numTracks - 1);
			var at   = playhead + (tc.start - minStart);

			log('  V' + (vIdx + 1) + ' <- camada de ajuste @ ' + at.toFixed(3) + 's');
			var r = placeClip(vIdx, at, adjItem, false);
			if (!r.clip) {
				report.errors.push('V' + (vIdx + 1) + ': ' + r.tried.join(' | '));
				continue;
			}
			report.how.push(r.how);
			log('    -> colocado em ' + secs(r.clip.start).toFixed(3) +
			    's (pedido ' + at.toFixed(3) + 's, erro ' + (secs(r.clip.start) - at).toFixed(3) + 's)');

			try { if (tc.duration > 0) r.clip.end = mkTime(secs(r.clip.start) + tc.duration); }
			catch (e) { report.errors.push('dura\u00e7\u00e3o: ' + e); }

			// Recria os efeitos do modelo no clipe novo (Transform com keyframes etc.)
			report.timeShift  = secs(r.clip.start) - tc.start;
			report.srcStart    = tc.start;
			report.srcDuration = tc.duration;
			report.dstStart    = secs(r.clip.start);
			report.espacoLogado = false;
			rebuildEffects(tc.item, r.clip, qeClipAt(userSeqName, vIdx, secs(r.clip.start)), report);
			report.placed++;
		}

		/* 5. \u00e1udio do efeito */
		if (tplAudio.length) {
			var soundByName = {};
			if (p.sounds) for (i = 0; i < p.sounds.length; i++)
				soundByName[baseName(p.sounds[i]).toLowerCase()] = p.sounds[i];

			var baseA = pickAudioTrack(from, to, tplAudio.length);
			log('    \u00e1udio a partir de A' + (baseA + 1) +
			    ' (sequ\u00eancia tem ' + liveSeq().audioTracks.numTracks + ' trilhas de \u00e1udio)');

			for (i = 0; i < tplAudio.length; i++) {
				var ta = tplAudio[i];
				var localFile = soundByName[baseName(ta.name).toLowerCase()];

				/* O .wav j\u00e1 entrou no projeto junto com o .prproj \u2014 s\u00f3 que
				   OFFLINE, porque o caminho gravado \u00e9 da m\u00e1quina de origem.
				   Reimportar n\u00e3o adianta (o Premiere ignora arquivo repetido):
				   o certo \u00e9 religar o projectItem no arquivo local. */
				var aItem = ta.projectItem ? relinkIfOffline(ta.projectItem, localFile) : null;
				if (!aItem && localFile) aItem = importOne(localFile);
				if (!aItem) {
					report.errors.push('som indispon\u00edvel: ' + ta.name +
					                   (localFile ? '' : ' (n\u00e3o achei o arquivo na pasta)'));
					continue;
				}

				var aIdx = Math.min(baseA + i, liveSeq().audioTracks.numTracks - 1);
				var aAt  = playhead + (ta.start - minStart);

				log('  A' + (aIdx + 1) + ' <- "' + ta.name + '" @ ' + aAt.toFixed(3) + 's');
				var ra = placeClip(aIdx, aAt, aItem, true);
				if (!ra.clip) { report.errors.push('A' + (aIdx + 1) + ' "' + ta.name + '": ' + ra.tried.join(' | ')); continue; }

				try { if (ta.duration > 0) ra.clip.end = mkTime(secs(ra.clip.start) + ta.duration); } catch (e) {}
				log('    -> colocado em ' + secs(ra.clip.start).toFixed(3) + 's');
				report.audioPlaced++;
			}
		}

		cleanup(res.seqs, userSeqID);
		log('resultado: colocados=' + report.placed + ' audio=' + report.audioPlaced +
		    ' efeitos=' + report.added.length + ' keyframes=' + report.keyframes +
		    ' faltando=' + report.missing.length + ' erros=' + report.errors.length);
		for (i = 0; i < report.errors.length; i++) log('   erro: ' + report.errors[i]);

		if (report.semCamadaAjuste) {
			var m = 'Create an Adjustment Layer in the project (File > New > Adjustment Layer) and apply again.';
			if (report.audioPlaced) m += ' The sound is already in (' + report.audioPlaced + ').';
			return fail(m, { report: report, needAdjustmentLayer: true });
		}

		if (!report.placed && !report.audioPlaced)
			return fail('Could not place the effect on the timeline. See host.log.', { report: report });

		var msg = p.label + ' aplicado (V' + (firstV + 1) + ')';
		if (report.audioPlaced)    msg += ' + ' + report.audioPlaced + ' som(ns)';
		if (report.added.length)   msg += ' \u00b7 ' + report.added.length + ' efeito(s), ' +
		                                  report.keyframes + ' keyframes';
		if (report.missing.length) msg += ' \u2014 ' + report.missing.length + ' n\u00e3o recriado(s)';
		return ok(msg, { report: report });
	}

	/* =======================================================
	   DIAGN\u00d3STICO
	   ======================================================= */
	function diag(p) {
		var d = { steps: [] };
		function step(k, v) { d.steps.push(k + ': ' + v); log('DIAG ' + k + ': ' + v); }

		try { step('vers\u00e3o do Premiere', app.version); } catch (e) { step('vers\u00e3o', 'erro ' + e); }
		try { step('projeto', app.project.name); } catch (e) { step('projeto', 'erro ' + e); }

		var s = liveSeq();
		if (!s) { step('sequ\u00eancia ativa', 'NENHUMA'); return JSON.stringify(d); }
		step('sequ\u00eancia ativa', s.name + ' | V=' + s.videoTracks.numTracks + ' A=' + s.audioTracks.numTracks);
		step('playhead', secs(s.getPlayerPosition()).toFixed(3) + 's');

		try { step('Time dispon\u00edvel', (typeof Time !== 'undefined') ? 'sim' : 'N\u00c3O'); } catch (e) { step('Time', 'N\u00c3O'); }
		try { app.enableQE(); step('enableQE', 'ok'); } catch (e) { step('enableQE', 'erro ' + e); }
		try {
			var qs = qe.project.getActiveSequence();
			step('QE sequ\u00eancia', qs ? qs.name : 'null');
			step('QE bate com a ativa', (qs && String(qs.name) === String(s.name)) ? 'sim' : 'N\u00c3O');
			var qt = qs ? qs.getVideoTrackAt(0) : null;
			step('QE getVideoTrackAt(0)', qt ? 'ok' : 'null');
			step('QE addTracks existe', (qs && qs.addTracks) ? 'sim' : 'N\u00c3O');
			var list = qe.project.getVideoEffectList();
			step('QE lista de efeitos', list ? (list.length + ' efeitos') : 'null');
		} catch (e) { step('QE', 'erro ' + e); }

		step('importSequences existe', app.project.importSequences ? 'sim' : 'N\u00c3O');
		step('deleteSequence existe',  app.project.deleteSequence  ? 'sim' : 'N\u00c3O');

		if (p && p.file) {
			var res = importEffect(p.file, p.seqIds);
			step('import', (res.via || 'falhou') + ' | ' + res.seqs.length + ' sequ\u00eancia(s)');
			var tpl = pickTemplate(res.seqs, baseName(p.file));
			if (tpl) {
				step('modelo', tpl.name);
				var cl = readTemplateClips(tpl), au = readTemplateAudio(tpl);
				step('clipes de v\u00eddeo', cl.length);
				for (var i = 0; i < cl.length; i++)
					step('  V' + (cl[i].trackIndex + 1), cl[i].name + ' | adj=' + cl[i].isAdj +
					     ' | ' + cl[i].start.toFixed(2) + '-' + cl[i].end.toFixed(2) + 's' +
					     ' | projectItem=' + (cl[i].projectItem ? cl[i].projectItem.name : 'NULO'));
				step('clipes de \u00e1udio', au.length);
				for (i = 0; i < au.length; i++)
					step('  A' + (au[i].trackIndex + 1), au[i].name + ' | ' +
					     au[i].start.toFixed(2) + '-' + au[i].end.toFixed(2) + 's');
			}
			cleanup(res.seqs);
		}
		return JSON.stringify({ ok: true, msg: 'Diagnostics written to host.log', diag: d });
	}

	/* =======================================================
	   MODO COPIAR/COLAR  (o jeito que os packs esperam)
	   -------------------------------------------------------
	   O v\u00eddeo do plugin comercial mostra o caminho: ele ABRE a sequ\u00eancia
	   do efeito numa aba nova da timeline, seleciona os clipes dela,
	   copia, volta para a sequ\u00eancia do usu\u00e1rio e cola. \u00c9 por isso que ele
	   carrega copy.exe e paste.exe \u2014 n\u00e3o existe API de copiar/colar no
	   Premiere, ent\u00e3o os bin\u00e1rios disparam Ctrl+C e Ctrl+V.

	   Copiar e colar \u00e9 a \u00daNICA forma de trazer o clipe inteiro: a marca de
	   camada de ajuste, os efeitos e os keyframes, tudo de uma vez. \u00c9 o
	   mesmo caminho interno do Ctrl+V manual \u2014 o que nenhuma API alcan\u00e7a.

	   Aqui o fluxo \u00e9 dividido em tr\u00eas passos porque as teclas s\u00e3o enviadas
	   do lado JavaScript, entre um passo e outro:
	       pfxCopyStep   -> importa, abre a sequ\u00eancia do efeito, seleciona
	       (JS manda Ctrl+C)
	       pfxPasteStep  -> volta pra sequ\u00eancia do usu\u00e1rio, p\u00f5e o playhead,
	                        mira as trilhas
	       (JS manda Ctrl+V)
	       pfxFinishStep -> confere o que entrou e arruma o projeto
	   ======================================================= */

	function contaClipes(seq) {
		var n = 0;
		try {
			for (var t = 0; t < seq.videoTracks.numTracks; t++) n += seq.videoTracks[t].clips.numItems;
			for (var a = 0; a < seq.audioTracks.numTracks; a++) n += seq.audioTracks[a].clips.numItems;
		} catch (e) {}
		return n;
	}

	/**
	 * Alguns packs (VHS LOOKS, por exemplo) guardam junto do efeito o material
	 * de demonstra\u00e7\u00e3o de quem montou o pack \u2014 "Photographer.mov". Esse arquivo
	 * n\u00e3o existe na m\u00e1quina do usu\u00e1rio, ent\u00e3o entra OFFLINE, e se ele for
	 * junto na c\u00f3pia aparece na timeline como uma faixa vermelha de m\u00eddia
	 * ausente por baixo do efeito. Os .wav do efeito tamb\u00e9m chegam offline,
	 * mas esses s\u00e3o religados antes da c\u00f3pia (relinkIfOffline), ent\u00e3o quando
	 * esta fun\u00e7\u00e3o roda s\u00f3 continua offline o que n\u00e3o faz parte do efeito.
	 */
	function piOffline(pi) {
		if (!pi) return false;
		try { if (pi.isOffline && pi.isOffline()) return true; } catch (e) {}
		/* Cinto e suspens\u00f3rio: \u00e0s vezes o isOffline() de um subclipe responde
		   false mesmo com a m\u00eddia ausente. Se o item aponta para um arquivo e
		   esse arquivo n\u00e3o existe na m\u00e1quina, ele est\u00e1 offline do mesmo jeito.
		   Camada de ajuste, color matte e sequ\u00eancia n\u00e3o t\u00eam caminho, ent\u00e3o
		   caem fora daqui sem risco; os .wav j\u00e1 foram religados para a pasta
		   do usu\u00e1rio e existem. */
		try {
			var caminho = pi.getMediaPath ? String(pi.getMediaPath()) : '';
			if (caminho && caminho.length > 3 && !(new File(caminho)).exists) return true;
		} catch (e2) {}
		return false;
	}

	function clipeOffline(clip) {
		try { return piOffline(clip.projectItem); } catch (e) { return false; }
	}

	function itemOffline(reg) {
		try { return piOffline(reg.projectItem); } catch (e) { return false; }
	}

	function semOffline(lista) {
		var out = [];
		for (var i = 0; i < lista.length; i++) if (!itemOffline(lista[i])) out.push(lista[i]);
		return out;
	}

	function selecionaTudo(seq, ligado, pulaOffline) {
		var n = 0, fora = 0;
		try {
			var t, c, cl;
			for (t = 0; t < seq.videoTracks.numTracks; t++)
				for (c = 0; c < seq.videoTracks[t].clips.numItems; c++) {
					cl = seq.videoTracks[t].clips[c];
					if (ligado && pulaOffline && clipeOffline(cl)) {
						try { cl.setSelected(false, true); } catch (eo) {}
						fora++;
						log('    fora da c\u00f3pia (m\u00eddia offline do pack): ' + cl.name);
						continue;
					}
					try { cl.setSelected(ligado, true); n++; } catch (e) {}
				}
			for (t = 0; t < seq.audioTracks.numTracks; t++)
				for (c = 0; c < seq.audioTracks[t].clips.numItems; c++) {
					cl = seq.audioTracks[t].clips[c];
					if (ligado && pulaOffline && clipeOffline(cl)) {
						try { cl.setSelected(false, true); } catch (eo2) {}
						fora++;
						log('    fora da c\u00f3pia (m\u00eddia offline do pack): ' + cl.name);
						continue;
					}
					try { cl.setSelected(ligado, true); n++; } catch (e2) {}
				}
		} catch (e3) { log('selecionaTudo: ' + e3); }
		if (fora) log('    ' + fora + ' clipe(s) offline deixados de fora da c\u00f3pia');
		return n;
	}

	/**
	 * Mira o BLOCO inteiro, do tamanho do efeito \u2014 n\u00e3o s\u00f3 a primeira trilha.
	 * Um efeito com 2 camadas de v\u00eddeo precisa de V2 e V3 mirados; com uma
	 * trilha s\u00f3, a segunda camada n\u00e3o tinha destino.
	 */
	function miraTrilhas(seq, vIdx, vCount, aIdx, aCount) {
		var t;
		if (vCount < 1) vCount = 1;
		if (aCount < 0) aCount = 0;
		try {
			for (t = 0; t < seq.videoTracks.numTracks; t++) {
				try { seq.videoTracks[t].setTargeted(t >= vIdx && t < vIdx + vCount, true); } catch (e) {}
			}
			for (t = 0; t < seq.audioTracks.numTracks; t++) {
				try { seq.audioTracks[t].setTargeted(aCount > 0 && t >= aIdx && t < aIdx + aCount, true); } catch (e2) {}
			}
			log('    mirando V' + (vIdx + 1) + '..V' + (vIdx + vCount) +
			    (aCount > 0 ? ' e A' + (aIdx + 1) + '..A' + (aIdx + aCount) : ''));
		} catch (e3) { log('miraTrilhas: ' + e3); }
	}

	/* =======================================================
	   Travar trilhas antes de colar
	   -------------------------------------------------------
	   \u00c9 o que o plugin de refer\u00eancia faz: tranca as trilhas que j\u00e1 t\u00eam
	   conte\u00fado, cola, e destranca. Trilha travada n\u00e3o recebe nada, ent\u00e3o o
	   Ctrl+V \u2014 que sobrescreve por natureza \u2014 n\u00e3o tem como passar por cima
	   do trabalho do usu\u00e1rio, mesmo quando o efeito traz v\u00e1rias camadas de
	   v\u00eddeo e de \u00e1udio.
	   ======================================================= */
	/* -------------------------------------------------------
	   Travar trilha \u2014 de verdade desta vez.

	   A vers\u00e3o anterior era assim:

	       try { track.setLocked(valor); return true; } catch (e) {}
	       try { track.locked = valor; return true; } catch (e) {}

	   A segunda linha s\u00f3 cria uma propriedade JavaScript no objeto e
	   devolve true. Ou seja: quando setLocked n\u00e3o existia (ou n\u00e3o aceitava
	   booleano), NADA era travado e mesmo assim o log escrevia
	   "travei 2 trilha(s)". O contador mentia, e eu fui atr\u00e1s da mira das
	   trilhas quando o problema era este.

	   Agora: descobre o nome real do m\u00e9todo pelo pr\u00f3prio objeto, tenta as
	   assinaturas poss\u00edveis e CONFERE lendo de volta. Sem leitura de
	   confirma\u00e7\u00e3o, n\u00e3o conta como travado.
	   ------------------------------------------------------- */
	var apiTrilhaLogada = false;

	function logaApiDaTrilha(track) {
		if (apiTrilhaLogada) return;
		apiTrilhaLogada = true;
		try {
			var ms = track.reflect.methods, nomes = [];
			for (var i = 0; i < ms.length; i++) nomes.push(String(ms[i].name));
			nomes.sort();
			log('    m\u00e9todos de Track: ' + nomes.join(', '));
		} catch (e) { log('    reflect de Track falhou: ' + e); }
		try {
			var ps = track.reflect.properties, pn = [];
			for (var j = 0; j < ps.length; j++) pn.push(String(ps[j].name));
			pn.sort();
			log('    propriedades de Track: ' + pn.join(', '));
		} catch (e2) {}
	}

	/** L\u00ea o estado de trava. null = n\u00e3o d\u00e1 para ler. */
	function leTrava(track) {
		try { if (typeof track.isLocked === 'function') return !!track.isLocked(); } catch (e) {}
		try { if (typeof track.locked === 'boolean') return track.locked; } catch (e2) {}
		return null;
	}

	function estaTravada(track) {
		var v = leTrava(track);
		return v === null ? false : v;
	}

	/**
	 * Trava/destrava e confirma. Devolve true s\u00f3 se a leitura de volta bater.
	 * O setMute do Premiere recebe N\u00daMERO, ent\u00e3o o setLocked provavelmente
	 * tamb\u00e9m \u2014 por isso 1/0 vem antes do booleano.
	 */
	function trava(track, valor, qeTrack) {
		logaApiDaTrilha(track);

		var formas = [
			function () { track.setLocked(valor ? 1 : 0); },
			function () { track.setLocked(!!valor); },
			function () { track.locked = !!valor; }
		];

		for (var i = 0; i < formas.length; i++) {
			try { formas[i](); } catch (e) { continue; }
			var lido = leTrava(track);
			if (lido === null) continue;          // sem confirma\u00e7\u00e3o n\u00e3o vale
			if (lido === !!valor) return true;
		}

		// Plano B: o QE DOM tem trilhas pr\u00f3prias, com m\u00e9todos pr\u00f3prios.
		if (qeTrack) {
			var formasQE = [
				function () { qeTrack.setLock(valor ? 1 : 0); },
				function () { qeTrack.setLock(!!valor); },
				function () { qeTrack.setLocked(valor ? 1 : 0); },
				function () { qeTrack.lock(valor ? 1 : 0); }
			];
			for (var q = 0; q < formasQE.length; q++) {
				try { formasQE[q](); } catch (e2) { continue; }
				var lido2 = leTrava(track);
				if (lido2 === !!valor) { log('    (trava via QE)'); return true; }
			}
		}
		return false;
	}

	function qeTrilha(seqName, idx, isAudio) {
		try {
			var qs = qeSeqMatches(seqName);
			if (!qs) return null;
			return isAudio ? qs.getAudioTrackAt(idx) : qs.getVideoTrackAt(idx);
		} catch (e) { return null; }
	}

	/** Trava tudo que tem conte\u00fado, menos o bloco de destino. Devolve o estado anterior. */
	function travarTrilhasDoUsuario(seq, vFrom, vCount, aFrom, aCount, seqName) {
		var estado = { v: [], a: [], ok: false, falhou: [] }, t, alvo, tr;
		var travadas = 0, liberadas = 0, comConteudo = 0;
		try {
			app.enableQE();
			for (t = 0; t < seq.videoTracks.numTracks; t++) {
				tr = seq.videoTracks[t];
				estado.v.push(estaTravada(tr));
				alvo = (t >= vFrom && t < vFrom + vCount);
				if (alvo) { trava(tr, false, qeTrilha(seqName, t, false)); liberadas++; }
				else if (tr.clips.numItems > 0) {
					comConteudo++;
					if (trava(tr, true, qeTrilha(seqName, t, false))) travadas++;
					else estado.falhou.push('V' + (t + 1));
				}
			}
			for (t = 0; t < seq.audioTracks.numTracks; t++) {
				tr = seq.audioTracks[t];
				estado.a.push(estaTravada(tr));
				alvo = (aCount > 0 && t >= aFrom && t < aFrom + aCount);
				if (alvo) { trava(tr, false, qeTrilha(seqName, t, true)); liberadas++; }
				else if (tr.clips.numItems > 0) {
					comConteudo++;
					if (trava(tr, true, qeTrilha(seqName, t, true))) travadas++;
					else estado.falhou.push('A' + (t + 1));
				}
			}
			estado.ok = travadas > 0;
			estado.comConteudo = comConteudo;
			log('    trilhas com material: ' + comConteudo + ' \u2014 travadas ' + travadas +
			    (estado.falhou.length ? ' | N\u00c3O TRAVOU: ' + estado.falhou.join(', ')
			                          : ' (todas confirmadas)'));
		} catch (e) { log('travarTrilhasDoUsuario: ' + e); }
		return estado;
	}

	function destravarTrilhas(estado, seqName) {
		if (!estado) return;
		var seq = liveSeq();
		if (!seq) return;
		try {
			var t;
			for (t = 0; t < seq.videoTracks.numTracks && t < estado.v.length; t++)
				trava(seq.videoTracks[t], estado.v[t], qeTrilha(seqName, t, false));
			for (t = 0; t < seq.audioTracks.numTracks && t < estado.a.length; t++)
				trava(seq.audioTracks[t], estado.a[t], qeTrilha(seqName, t, true));
			log('    trilhas devolvidas ao estado original');
		} catch (e) { log('destravarTrilhas: ' + e); }
	}

	/* =======================================================
	   Rede de seguran\u00e7a
	   -------------------------------------------------------
	   A contagem total de clipes n\u00e3o serve para saber se o projeto foi
	   ferido: quando a colagem parte um clipe do usu\u00e1rio em dois, o total
	   SOBE \u2014 exatamente como sobe quando tudo d\u00e1 certo. Por isso aqui vai
	   uma impress\u00e3o digital por trilha (quantos clipes e onde come\u00e7am).
	   Se qualquer trilha que n\u00e3o era destino mudar, a colagem \u00e9 DESFEITA.
	   Prefiro n\u00e3o aplicar o efeito a cortar o material que voc\u00ea est\u00e1
	   editando.
	   ======================================================= */
	function digitalDaTrilha(track) {
		var n = 0, soma = 0;
		try {
			n = track.clips.numItems;
			for (var i = 0; i < n; i++) {
				soma += Math.round(secs(track.clips[i].start) * 1000) +
				        Math.round(secs(track.clips[i].end) * 1000);
			}
		} catch (e) {}
		return n + ':' + soma;
	}

	/* ===========================================================
	   AJUSTE DE ESCALA \u2014 efeito de 1920x1080 caindo em sequ\u00eancia
	   vertical (1080x1920), 4K ou qualquer outro tamanho.
	   -----------------------------------------------------------
	   Os packs s\u00e3o montados em 1920x1080. O Premiere N\u00c3O redimensiona
	   o que \u00e9 colado: o clipe entra no tamanho nativo dele. Numa
	   sequ\u00eancia vertical isso deixa a placa de VHS cortada nas laterais
	   e cobrindo s\u00f3 uma faixa no meio; num 4K, o efeito fica com metade
	   do tamanho do quadro.

	   A corre\u00e7\u00e3o \u00e9 a escala de MOVIMENTO (o "Motion" fixo do clipe),
	   e o fator \u00e9 o de PREENCHER, n\u00e3o o de caber: caber deixaria faixa
	   sem efeito em cima e embaixo.

	   Duas travas para n\u00e3o estragar o que j\u00e1 funciona:
	     - se a sequ\u00eancia do usu\u00e1rio tem o mesmo tamanho do template,
	       nada \u00e9 tocado (\u00e9 o caso de todo projeto 1080p de hoje);
	     - se o par\u00e2metro tem keyframes (efeito que anima a escala),
	       cada keyframe \u00e9 MULTIPLICADO pelo fator em vez de virar um
	       valor fixo \u2014 sen\u00e3o a anima\u00e7\u00e3o morreria.
	   =========================================================== */
	function tamanhoDaSequencia(seq) {
		var t = { w: 0, h: 0 };
		if (!seq) return t;
		try {
			var cfg = seq.getSettings();
			if (cfg) {
				t.w = parseInt(cfg.videoFrameWidth, 10)  || 0;
				t.h = parseInt(cfg.videoFrameHeight, 10) || 0;
			}
		} catch (e) { log('getSettings: ' + e); }
		if (!t.w || !t.h) {
			try {
				t.w = parseInt(seq.frameSizeHorizontal, 10) || 0;
				t.h = parseInt(seq.frameSizeVertical, 10)   || 0;
			} catch (e2) {}
		}
		return t;
	}

	/** Par\u00e2metro pelo nome em qualquer idioma da interface, com \u00edndice de reserva. */
	function paramPorNome(comp, nomes, indiceReserva) {
		var props;
		try { props = comp.properties; } catch (e) { return null; }
		var i, j, nome;
		for (j = 0; j < nomes.length; j++) {
			for (i = 0; i < props.numItems; i++) {
				try { nome = String(props[i].displayName).toLowerCase(); } catch (e2) { continue; }
				if (nome === nomes[j]) return props[i];
			}
		}
		try { if (indiceReserva < props.numItems) return props[indiceReserva]; } catch (e3) {}
		return null;
	}

	function multiplicaEscala(clip, fator) {
		var motion = null;
		try { motion = findComponent(clip.components, 'AE.ADBE Motion', 'Motion'); } catch (e) {}
		if (!motion) { log('      sem componente Motion em "' + clip.name + '"'); return false; }

		/* "Escala uniforme" ligado faz a Escala mandar na largura tamb\u00e9m.
		   Se estiver desligado, mexer s\u00f3 na Escala deformaria o clipe. */
		var uni = paramPorNome(motion, ['uniform scale', 'escala uniforme', 'escala proporcional'], -1);
		if (uni) { try { uni.setValue(true, true); } catch (e) {} }

		var esc = paramPorNome(motion, ['scale', 'escala'], 1);
		if (!esc) { log('      sem par\u00e2metro de escala em "' + clip.name + '"'); return false; }

		var anima = false;
		try { anima = esc.areKeyframesSupported() && esc.isTimeVarying(); } catch (e) {}

		if (anima) {
			var chaves = [];
			try { chaves = esc.getKeys() || []; } catch (e) { chaves = []; }
			var n = 0;
			for (var k = 0; k < chaves.length; k++) {
				try {
					var v = esc.getValueAtKey(chaves[k]);
					esc.setValueAtKey(chaves[k], v * fator, true);
					n++;
				} catch (e2) {}
			}
			log('      "' + clip.name + '": ' + n + ' keyframe(s) de escala x' + fator.toFixed(3));
			return n > 0;
		}

		try {
			var atual = esc.getValue();
			if (typeof atual !== 'number' || !atual) atual = 100;
			esc.setValue(atual * fator, true);
			log('      "' + clip.name + '": escala ' + atual + ' -> ' + (atual * fator).toFixed(1));
			return true;
		} catch (e3) {
			log('      escala falhou em "' + clip.name + '": ' + e3);
			return false;
		}
	}

	/**
	 * Ajusta os clipes que ACABARAM de ser colados. S\u00f3 os das trilhas de
	 * destino e s\u00f3 os que cobrem o trecho da colagem \u2014 e essas trilhas
	 * foram verificadas como livres nesse trecho antes de colar, ent\u00e3o
	 * tudo que est\u00e1 ali agora \u00e9 do efeito, nunca do usu\u00e1rio.
	 */
	/** Despeja tudo que o Premiere sabe sobre o clipe colado. Sem isso eu
	    estava deduzindo o tamanho da camada em vez de medir. */
	function raioX(clip) {
		var linhas = [];
		try { linhas.push('nome="' + clip.name + '"'); } catch (e) {}
		try {
			var pi = clip.projectItem;
			if (pi) {
				try { linhas.push('origem="' + pi.name + '"'); } catch (e1) {}
				try { linhas.push('camadaDeAjuste=' + (pi.isAdjustmentLayer ? pi.isAdjustmentLayer() : '?')); } catch (e2) {}
				try { linhas.push('sequ\u00eancia=' + (pi.isSequence ? pi.isSequence() : '?')); } catch (e3) {}
				try {
					var mp = pi.getMediaPath ? String(pi.getMediaPath()) : '';
					if (mp) linhas.push('arquivo="' + mp + '"');
				} catch (e4) {}
				try {
					var col = pi.getProjectColumnsMetadata ? '' : '';
					var w = pi.getProjectMetadata ? '' : '';
				} catch (e5) {}
			} else linhas.push('sem projectItem');
		} catch (e6) { linhas.push('projectItem: ' + e6); }
		log('      \u00b7 ' + linhas.join('  '));

		/* Todos os componentes e, no Motion, todos os par\u00e2metros com valor.
		   \u00c9 o que revela se a escala j\u00e1 vem diferente de 100 (o Premiere tem
		   uma prefer\u00eancia de "dimensionar para o tamanho do quadro" que
		   mexe nisso sozinho) e como os nomes chegam nesta interface. */
		try {
			var comps = clip.components, i, nomes = [];
			for (i = 0; i < comps.numItems; i++) {
				try { nomes.push(String(comps[i].displayName)); } catch (e7) {}
			}
			log('        efeitos: ' + nomes.join(', '));
		} catch (e8) {}

		try {
			var motion = findComponent(clip.components, 'AE.ADBE Motion', 'Motion');
			if (!motion) { log('        (sem Motion)'); return; }
			var props = motion.properties, j, txt = [];
			for (j = 0; j < props.numItems; j++) {
				var nome = '?', valor = '?', anim = '';
				try { nome = String(props[j].displayName); } catch (e9) {}
				try { valor = String(props[j].getValue()); } catch (e10) { valor = '(ileg\u00edvel)'; }
				try { if (props[j].areKeyframesSupported() && props[j].isTimeVarying()) anim = '*'; } catch (e11) {}
				txt.push(j + ':' + nome + '=' + valor + anim);
			}
			log('        Motion  ' + txt.join('  '));
		} catch (e12) { log('        raioX Motion: ' + e12); }
	}

	/* ===========================================================
	   NINHO NO TAMANHO DA SEQU\u00caNCIA DO USU\u00c1RIO
	   -----------------------------------------------------------
	   A medi\u00e7\u00e3o no PC do Daniel mostrou o que o efeito realmente \u00e9:

	     nome="FXMASTER Layer"  camadaDeAjuste=false  sequ\u00eancia=true

	   N\u00e3o \u00e9 uma camada de ajuste solta \u2014 \u00e9 uma SEQU\u00caNCIA ANINHADA de
	   1920x1080, com o clipe marcado como camada de ajuste. E um ninho
	   renderiza no tamanho dele, n\u00e3o no da sequ\u00eancia de destino. Por isso
	   4K funcionava (mesma propor\u00e7\u00e3o, s\u00f3 maior) e vertical/quadrado n\u00e3o:
	   aumentar o clipe por fora s\u00f3 estica um ret\u00e2ngulo que continua 16:9,
	   e sobra faixa sem efeito.

	   A corre\u00e7\u00e3o \u00e9 na raiz: antes de copiar, o ninho \u00e9 redimensionado para
	   o tamanho da sequ\u00eancia do usu\u00e1rio (QE setVideoFrameSize \u2014 confirmado
	   dispon\u00edvel no log da m\u00e1quina dele), e as camadas DE DENTRO dele s\u00e3o
	   escaladas para preencher o novo quadro. A\u00ed o que \u00e9 colado j\u00e1 nasce
	   do tamanho certo e n\u00e3o precisa de ajuste nenhum por fora.

	   Se o redimensionamento n\u00e3o pegar, nada \u00e9 alterado e o caminho antigo
	   (escalar o clipe por fora) continua valendo.
	   =========================================================== */
	function abreEPegaQE(seq) {
		try { app.project.openSequence(seq.sequenceID); } catch (e) { log('      openSequence(ninho): ' + e); }
		try { app.project.activeSequence = seq; } catch (e2) {}
		try { app.enableQE(); } catch (e3) { log('      enableQE: ' + e3); return null; }
		return qeSeqMatches(String(seq.name));
	}

	function redimensionaNinho(seq, largura, altura) {
		var antes = tamanhoDaSequencia(seq);
		if (!antes.w || !antes.h) { log('      ninho "' + seq.name + '": n\u00e3o li o tamanho'); return 0; }
		if (antes.w === largura && antes.h === altura) return 0;

		var qs = abreEPegaQE(seq);
		if (!qs) { log('      ninho "' + seq.name + '": QE n\u00e3o chegou nele'); return 0; }
		if (!qs.setVideoFrameSize) { log('      ninho "' + seq.name + '": sem setVideoFrameSize nesta vers\u00e3o'); return 0; }

		try { qs.setVideoFrameSize(largura, altura); }
		catch (e) { log('      setVideoFrameSize falhou: ' + e); return 0; }

		/* Confere lendo de volta \u2014 o QE mente com frequ\u00eancia sobre o que
		   conseguiu fazer, e j\u00e1 me queimei confiando no retorno dele. */
		var depois = tamanhoDaSequencia(liveSeq());
		if (depois.w !== largura || depois.h !== altura) {
			log('      ninho "' + seq.name + '": pedi ' + largura + 'x' + altura +
			    ' mas ficou ' + depois.w + 'x' + depois.h + ' \u2014 desisto deste');
			return 0;
		}
		log('      ninho "' + seq.name + '": ' + antes.w + 'x' + antes.h + ' -> ' + largura + 'x' + altura);

		/* As camadas de dentro continuam 1920x1080 e agora cobrem s\u00f3 uma
		   faixa do ninho novo \u2014 preenche cada uma. */
		var fator = Math.max(largura / antes.w, altura / antes.h);
		var dentro = liveSeq(), n = 0;
		if (dentro && Math.abs(fator - 1) > 0.005) {
			for (var t = 0; t < dentro.videoTracks.numTracks; t++) {
				var tr = dentro.videoTracks[t];
				for (var c = 0; c < tr.clips.numItems; c++)
					if (multiplicaEscala(tr.clips[c], fator)) n++;
			}
			log('      dentro do ninho: ' + n + ' camada(s) x' + fator.toFixed(3));
		}
		return 1;
	}

	/** Redimensiona todo ninho importado junto com o efeito. */
	function preparaNinhos(seqs, tpl, largura, altura) {
		if (!largura || !altura) return 0;
		var n = 0;
		for (var i = 0; i < seqs.length; i++) {
			if (tpl && seqs[i].sequenceID === tpl.sequenceID) continue;   // o modelo n\u00e3o \u00e9 ninho
			try { n += redimensionaNinho(seqs[i], largura, altura); }
			catch (e) { log('      ninho "' + seqs[i].name + '": ' + e); }
		}
		return n;
	}

	/* Onde a colagem deve COMECAR (Premiere FX 5.2.1). Ctrl+V cola a partir do
	   playhead; para a transicao ficar centralizada no corte, ela tem que comecar
	   metade da duracao antes dele. O ponto cai num quadro inteiro da sequencia
	   do usuario (timebase = ticks por quadro) e nunca antes do zero.
	   centro=false devolve o playhead (como era ate a 1.6.1). */
	function pontoDeColagem(playSecs, playTicks, dur, timebase, centro) {
		var TPS = 254016000000;
		if (!centro || !(dur > 0)) return { secs: playSecs, ticks: playTicks, desloc: 0 };
		var alvo = playSecs - dur / 2;
		if (alvo < 0) alvo = 0;
		var t = Math.round(alvo * TPS);
		var fr = Number(timebase);
		if (fr > 0) t = Math.round(t / fr) * fr;
		return { secs: t / TPS, ticks: String(t), desloc: playSecs - t / TPS };
	}

	function ajustaEscalaDoEfeito(st) {
		var seq = liveSeq();
		if (!seq) return 0;

		var base = (st.colaEm !== undefined) ? st.colaEm : st.playSecs;
		var de  = base - 0.02;
		var ate = base + (st.dur > 0 ? st.dur : 5) + 0.02;

		/* Junta os clipes que acabaram de cair antes de decidir qualquer
		   coisa \u2014 eles s\u00e3o medidos sempre, mesmo quando n\u00e3o h\u00e1 ajuste a
		   fazer, sen\u00e3o o caso do quadrado (fator exatamente 1) n\u00e3o deixa
		   rastro nenhum no log. */
		var alvos = [], t, c, cl;
		for (t = st.vIdxB; t < st.vIdxB + (st.vCount || 1) && t < seq.videoTracks.numTracks; t++) {
			for (c = 0; c < seq.videoTracks[t].clips.numItems; c++) {
				cl = seq.videoTracks[t].clips[c];
				try { if (secs(cl.end) <= de || secs(cl.start) >= ate) continue; } catch (e) { continue; }
				alvos.push(cl);
			}
		}

		var fator = (st.tplW && st.tplH && st.userW && st.userH)
			? Math.max(st.userW / st.tplW, st.userH / st.tplH) : 0;

		log('    --- medi\u00e7\u00e3o da colagem ---');
		log('      efeito ' + st.tplW + 'x' + st.tplH + '  sequ\u00eancia ' + st.userW + 'x' + st.userH +
		    '  fator ' + (fator ? fator.toFixed(3) : '?') +
		    '  clipes no trecho: ' + alvos.length);
		for (var k = 0; k < alvos.length; k++) raioX(alvos[k]);
		log('    --------------------------');

		if (st.fit === false) { log('    escala: desligado nas op\u00e7\u00f5es'); return 0; }
		if (st.ninhos) {
			/* O ninho j\u00e1 nasceu do tamanho certo; escalar por fora agora
			   daria zoom a mais. */
			log('    escala: ninho j\u00e1 ajustado na origem, nada a fazer por fora');
			return 0;
		}
		if (!fator) { log('    escala: n\u00e3o consegui ler o tamanho das sequ\u00eancias \u2014 deixando como est\u00e1'); return 0; }
		if (Math.abs(fator - 1) < 0.005) { log('    escala: fator 1, nada a fazer'); return 0; }

		var n = 0;
		for (var z = 0; z < alvos.length; z++) if (multiplicaEscala(alvos[z], fator)) n++;
		log('    escala aplicada em ' + n + ' clipe(s)');
		return n;
	}

	function digitalDaSequencia(seq) {
		var d = { v: [], a: [] };
		try {
			var t;
			for (t = 0; t < seq.videoTracks.numTracks; t++) d.v.push(digitalDaTrilha(seq.videoTracks[t]));
			for (t = 0; t < seq.audioTracks.numTracks; t++) d.a.push(digitalDaTrilha(seq.audioTracks[t]));
		} catch (e) {}
		return d;
	}

	function digitalTexto(d) {
		return 'V[' + d.v.join(' ') + '] A[' + d.a.join(' ') + ']';
	}

	/** Trilhas que mudaram e N\u00c3O eram destino. */
	/**
	 * Trilhas que perderam ou tiveram material alterado.
	 *
	 * Uma trilha que estava VAZIA e recebeu clipe n\u00e3o \u00e9 dano \u2014 \u00e9 s\u00f3 o
	 * Premiere colocando o efeito numa trilha diferente da que eu mirei.
	 * Antes eu marcava qualquer mudan\u00e7a como ferida e desfazia uma colagem
	 * perfeitamente boa: no log, A2 e A3 estavam vazias ("0:0") e receberam
	 * o \u00e1udio do efeito, e eu desfiz assim mesmo.
	 */
	function estavaVazia(digital) { return String(digital).indexOf('0:') === 0; }

	function trilhasFeridas(antes, depois, vIdx, vCount, aIdx, aCount) {
		var feridas = [], t;
		for (t = 0; t < antes.v.length && t < depois.v.length; t++) {
			if (t >= vIdx && t < vIdx + vCount) continue;
			if (estavaVazia(antes.v[t])) continue;
			if (antes.v[t] !== depois.v[t]) feridas.push('V' + (t + 1));
		}
		for (t = 0; t < antes.a.length && t < depois.a.length; t++) {
			if (aCount > 0 && t >= aIdx && t < aIdx + aCount) continue;
			if (estavaVazia(antes.a[t])) continue;
			if (antes.a[t] !== depois.a[t]) feridas.push('A' + (t + 1));
		}
		return feridas;
	}

	function desfazer() {
		try {
			app.enableQE();
			qe.project.undo();
			log('    *** colagem DESFEITA para proteger o projeto ***');
			return true;
		} catch (e) { log('    undo falhou: ' + e); return false; }
	}

	/**
	 * Confere se a mira das trilhas realmente pegou.
	 *
	 * Duas aplica\u00e7\u00f5es id\u00eanticas deram resultados diferentes: numa o \u00e1udio
	 * caiu em A2/A3 (certo), na outra em A1/A2 \u2014 um degrau abaixo, em cima
	 * do material do usu\u00e1rio. Um degrau abaixo \u00e9 exatamente o que acontece
	 * quando o Premiere ainda considera A1 como a trilha mirada, ou seja,
	 * quando o setTargeted n\u00e3o foi aplicado a tempo. Aqui a mira \u00e9 lida de
	 * volta e reaplicada se n\u00e3o bateu.
	 */
	function confereMira(seq, vIdx, vCount, aIdx, aCount) {
		var errado = [], t, alvo, real;
		try {
			for (t = 0; t < seq.videoTracks.numTracks; t++) {
				alvo = (t >= vIdx && t < vIdx + vCount);
				real = null;
				try { if (typeof seq.videoTracks[t].isTargeted === 'function') real = !!seq.videoTracks[t].isTargeted(); } catch (e) {}
				if (real !== null && real !== alvo) errado.push('V' + (t + 1));
			}
			for (t = 0; t < seq.audioTracks.numTracks; t++) {
				alvo = (aCount > 0 && t >= aIdx && t < aIdx + aCount);
				real = null;
				try { if (typeof seq.audioTracks[t].isTargeted === 'function') real = !!seq.audioTracks[t].isTargeted(); } catch (e2) {}
				if (real !== null && real !== alvo) errado.push('A' + (t + 1));
			}
		} catch (e3) { log('confereMira: ' + e3); }

		if (errado.length) {
			log('    mira n\u00e3o bateu em ' + errado.join(', ') + ' \u2014 reaplicando');
			miraTrilhas(liveSeq(), vIdx, vCount, aIdx, aCount);
		} else {
			log('    mira conferida');
		}
		return errado.length === 0;
	}

	/** Destrava todas as trilhas da sequ\u00eancia ativa \u2014 bot\u00e3o de emerg\u00eancia. */
	function destravarTudo() {
		var seq = liveSeq();
		if (!seq) return fail('Open a sequence in Premiere first.');
		var n = 0, t;
		try {
			app.enableQE();
			for (t = 0; t < seq.videoTracks.numTracks; t++)
				if (trava(seq.videoTracks[t], false, qeTrilha(String(seq.name), t, false))) n++;
			for (t = 0; t < seq.audioTracks.numTracks; t++)
				if (trava(seq.audioTracks[t], false, qeTrilha(String(seq.name), t, true))) n++;
		} catch (e) { return fail('Could not unlock: ' + e); }
		$.global.__pfxState = null;
		log('destravei ' + n + ' trilha(s) a pedido do usu\u00e1rio');
		return ok('Unlocked ' + n + ' track(s)');
	}

	function copyStep(p) {
		var userSeq = liveSeq();
		if (!userSeq) return fail('Open a sequence in Premiere before applying.');

		/* Se a execu\u00e7\u00e3o anterior foi interrompida no meio (o painel fechou, o
		   Premiere engasgou, o passo final n\u00e3o rodou), as trilhas do usu\u00e1rio
		   podem ter ficado TRAVADAS. Antes de qualquer coisa, devolve tudo ao
		   estado que estava. */
		try {
			var pendente = $.global.__pfxState;
			if (pendente && pendente.locks) {
				log('=== execu\u00e7\u00e3o anterior ficou pela metade \u2014 destravando as trilhas');
				destravarTrilhas(pendente.locks, pendente.userName);
			}
			$.global.__pfxState = null;
		} catch (eP) { log('limpeza do estado pendente: ' + eP); }

		var tamUser = tamanhoDaSequencia(userSeq);
		var st = {
			fit:      (p.fit !== false),
			userW:    tamUser.w,
			userH:    tamUser.h,
			userID:   userSeq.sequenceID,
			userName: String(userSeq.name),
			playTicks: null,
			playSecs: secs(userSeq.getPlayerPosition()),
			centro:   (p.center !== false),
			label: p.label
		};
		try { st.timebase = String(userSeq.timebase); } catch (eTb) { st.timebase = ''; }
		try { st.playTicks = String(userSeq.getPlayerPosition().ticks); } catch (e) {}

		log('=== copiar/colar "' + p.label + '" em "' + st.userName + '" @ ' + st.playSecs.toFixed(3) + 's');

		var res = importEffect(p.file, p.seqIds);
		if (!res.seqs.length)
			return fail('Could not import the effect' + (res.error ? ': ' + res.error : '.'));

		var tpl = pickTemplate(res.seqs, baseName(p.file));
		if (!tpl) return fail('That file has no valid effect sequence.');
		log('    modelo: "' + tpl.name + '"');

		// Religa os .wav ANTES de copiar \u2014 assim o que for colado j\u00e1 aponta
		// para os arquivos da pasta do usu\u00e1rio, sem m\u00eddia offline.
		var sons = {};
		if (p.sounds) for (var i = 0; i < p.sounds.length; i++)
			sons[baseName(p.sounds[i]).toLowerCase()] = p.sounds[i];
		var ta = readTemplateAudio(tpl);
		for (i = 0; i < ta.length; i++) {
			if (ta[i].projectItem) relinkIfOffline(ta[i].projectItem, sons[baseName(ta[i].name).toLowerCase()]);
		}

		/* Ninhos no tamanho da sequ\u00eancia do usu\u00e1rio ANTES de copiar. S\u00f3
		   mexe quando os tamanhos diferem, ent\u00e3o projeto 1080p passa reto. */
		var ninhos = 0;
		if (p.fit !== false && tamUser.w && tamUser.h) {
			log('    conferindo ninhos para ' + tamUser.w + 'x' + tamUser.h);
			try { ninhos = preparaNinhos(res.seqs, tpl, tamUser.w, tamUser.h); }
			catch (eN) { log('    preparaNinhos: ' + eN); }
			if (ninhos) log('    ' + ninhos + ' ninho(s) redimensionado(s)');
		}
		st.ninhos = ninhos;

		// Abre a sequ\u00eancia do efeito \u2014 \u00e9 a "nova timeline" que o pack espera
		try { app.project.openSequence(tpl.sequenceID); } catch (e2) { log('openSequence(modelo): ' + e2); }
		try { app.project.activeSequence = tpl; } catch (e3) { log('activeSequence=modelo: ' + e3); }

		var agora = liveSeq();
		if (!agora || agora.sequenceID !== tpl.sequenceID)
			return fail('Could not open the effect sequence.');

		var n = selecionaTudo(agora, true, true);
		log('    sequ\u00eancia do efeito aberta, ' + n + ' clipe(s) selecionado(s)');

		// Quantos clipes de \u00e1udio o efeito traz \u2014 a colagem precisa reservar
		// esse tanto de trilhas livres para n\u00e3o passar por cima de nada.
		var taNow = semOffline(readTemplateAudio(agora));
		var tvNow = semOffline(readTemplateClips(agora));
		st.tplID   = tpl.sequenceID;
		st.tplName = String(tpl.name);

		/* Tamanho das duas sequ\u00eancias e dura\u00e7\u00e3o do efeito \u2014 \u00e9 com isso que
		   o passo final decide se precisa ajustar a escala. Lido AGORA,
		   com a sequ\u00eancia do efeito aberta, porque depois ela \u00e9 fechada. */
		var tam = tamanhoDaSequencia(agora);
		st.tplW = tam.w; st.tplH = tam.h;
		var ini = null, fim = null, z;
		for (z = 0; z < tvNow.length; z++) {
			if (ini === null || tvNow[z].start < ini) ini = tvNow[z].start;
			if (fim === null || tvNow[z].end   > fim) fim = tvNow[z].end;
		}
		st.dur = (ini !== null && fim !== null) ? (fim - ini) : 0;
		/* Motion presets: o efeito vai no INICIO do clipe selecionado (IN) ou
		   termina no FIM dele (OUT). O playhead da colagem sai daqui. */
		if (p.anchor) {
			var at = p.anchor.out ? Math.max(p.anchor.start, p.anchor.end - st.dur) : p.anchor.start;
			st.anchor = { start: p.anchor.start, end: p.anchor.end, out: !!p.anchor.out };
			st.playSecs = at;
			try { var tA = new Time(); tA.seconds = at; st.playTicks = String(tA.ticks); } catch (eA) { st.playTicks = String(Math.round(at * 254016000000)); }
			log('    ancorado no clipe ' + p.anchor.start.toFixed(3) + '-' + p.anchor.end.toFixed(3) + 's -> ' + at.toFixed(3) + 's' + (p.anchor.out ? ' (OUT)' : ' (IN)'));
		} else {
			/* centralizar no corte: nunca nos motion presets ancorados no clipe */
			var pc = pontoDeColagem(st.playSecs, st.playTicks, st.dur, st.timebase, st.centro);
			st.colaEm = pc.secs; st.colaTicks = pc.ticks;
			log('    ' + (st.centro ? 'centralizando no corte: corte em ' + st.playSecs.toFixed(3) +
			    's, colando em ' + pc.secs.toFixed(3) + 's (' + pc.desloc.toFixed(3) + 's antes)'
			                       : 'colando a partir do playhead (centralizar desligado)'));
		}
		log('    efeito ' + st.tplW + 'x' + st.tplH + ', ' + st.dur.toFixed(2) + 's');
		st.nClips  = n;
		st.nAudio  = taNow.length;
		st.nVideo  = tvNow.length || 1;
		log('    efeito traz ' + st.nVideo + ' camada(s) de v\u00eddeo e ' + st.nAudio + ' de \u00e1udio');
		$.global.__pfxState = st;

		return ok('ready to copy', { clips: n, sequencia: st.tplName });
	}

	function pasteStep() {
		var st = $.global.__pfxState;
		if (!st) return fail('State lost between steps.');

		try { app.project.openSequence(st.userID); } catch (e) { log('openSequence(usu\u00e1rio): ' + e); }

		var seq = liveSeq();
		if (!seq || seq.sequenceID !== st.userID)
			return fail('Could not switch back to your sequence.');

		// Playhead no ponto de colagem (o corte, ou metade do efeito antes dele)
		try {
			if (st.colaTicks || st.playTicks) seq.setPlayerPosition(st.colaTicks || st.playTicks);
			log('    playhead em ' + secs(seq.getPlayerPosition()).toFixed(3) + 's');
		} catch (e2) { log('setPlayerPosition: ' + e2); }

		selecionaTudo(seq, false);

		// Cola nas primeiras trilhas livres no trecho
		var de = (st.colaEm !== undefined) ? st.colaEm : st.playSecs;
		var ate = de + Math.max(5, st.dur || 0);
		var nV = st.nVideo || 1, nA = st.nAudio || 0;
		var vIdx = pickVideoTrack(de, ate, nV, st.userName);
		var aIdx = (nA > 0) ? pickAudioTrack(de, ate, nA, st.userName) : 0;
		seq = liveSeq();

		if (vIdx < 0) {
			return fail('Could not free up a video track for the effect.');
		}

		/* Sem espa\u00e7o para o som: aplica s\u00f3 o v\u00eddeo em vez de travar o
		   trabalho. O efeito visual \u00e9 o que importa mais, e o aviso diz o que
		   faltou. */
		if (aIdx < 0) {
			log('    sem espa\u00e7o para o \u00e1udio \u2014 aplicando s\u00f3 o v\u00eddeo');
			aIdx = 0; nA = 0; st.semAudio = true;
		}

		/* Quantas trilhas consecutivas est\u00e3o REALMENTE livres a partir do
		   \u00edndice escolhido \u2014 pode ser menos do que o efeito pede. Mirar mais
		   trilhas do que existem faz o Premiere espalhar clipe por onde n\u00e3o
		   deve. */
		var livresV = 0, livresA = 0, kk;
		for (kk = 0; kk < nV && vIdx + kk < seq.videoTracks.numTracks; kk++) {
			if (trackBusy(seq.videoTracks[vIdx + kk], de, ate)) break;
			livresV++;
		}
		for (kk = 0; kk < nA && aIdx + kk < seq.audioTracks.numTracks; kk++) {
			if (trackBusy(seq.audioTracks[aIdx + kk], de, ate)) break;
			livresA++;
		}
		if (livresV < nV) log('    aviso: s\u00f3 ' + livresV + ' de ' + nV + ' trilha(s) de v\u00eddeo livres');
		if (livresA < nA) log('    aviso: s\u00f3 ' + livresA + ' de ' + nA + ' trilha(s) de \u00e1udio livres');
		nV = Math.max(1, livresV);
		nA = livresA;

		// O destino j\u00e1 vem livre no trecho \u2014 ou porque estava, ou porque as
		// trilhas foram criadas agora. Se ainda assim houver algo, isso vira
		// registro no log: quem protege o projeto \u00e9 o travamento das outras
		// trilhas, e a confer\u00eancia no fim desfaz a colagem se algo for tocado.
		var ocupadas = [], k2;
		for (k2 = 0; k2 < nV; k2++)
			if (vIdx + k2 < seq.videoTracks.numTracks && trackBusy(seq.videoTracks[vIdx + k2], de, ate))
				ocupadas.push('V' + (vIdx + k2 + 1));
		for (k2 = 0; k2 < nA; k2++)
			if (aIdx + k2 < seq.audioTracks.numTracks && trackBusy(seq.audioTracks[aIdx + k2], de, ate))
				ocupadas.push('A' + (aIdx + k2 + 1));
		if (ocupadas.length) log('    ATEN\u00c7\u00c3O: destino com conte\u00fado em ' + ocupadas.join(', '));

		miraTrilhas(seq, vIdx, nV, aIdx, nA);
		st.locks = travarTrilhasDoUsuario(seq, vIdx, nV, aIdx, nA, st.userName);

		confereMira(seq, vIdx, nV, aIdx, nA);
		/* Regra dura para projetos grandes: se UMA trilha com material n\u00e3o
		   puder ser travada, n\u00e3o colamos. Numa timeline de 20+ trilhas, uma
		   trilha desprotegida \u00e9 material perdido. */
		if (st.locks && st.locks.falhou && st.locks.falhou.length) {
			destravarTrilhas(st.locks, st.userName);
			return fail('Not applied: could not lock ' + st.locks.falhou.join(', ') +
			            ', which holds material. I will not paste unless every track with content is locked.');
		}

		st.digital = digitalDaSequencia(seq);
		st.vIdxB = vIdx; st.vCount = nV; st.aIdxB = aIdx; st.aCount = nA;
		log('    digital antes: ' + digitalTexto(st.digital));
		st.antes = contaClipes(seq);
		st.vIdx = vIdx;
		$.global.__pfxState = st;
		log('    clipes na sequ\u00eancia antes de colar: ' + st.antes);

		return ok('ready to paste');
	}

	function finishStep() {
		var st = $.global.__pfxState;
		if (!st) return fail('State lost between steps.');

		// Destravar \u00e9 a primeira coisa: nem erro nem exce\u00e7\u00e3o pode deixar as
		// trilhas do usu\u00e1rio trancadas.
		destravarTrilhas(st.locks, st.userName);

		var seq = liveSeq();
		var depois = (seq && st.antes !== undefined) ? contaClipes(seq) : 0;
		var novos = (st.antes === undefined) ? 0 : depois - st.antes;
		log('    clipes depois de colar: ' + depois + ' (entraram ' + novos + ')');

		// Alguma trilha que n\u00e3o era destino mudou? Ent\u00e3o a colagem feriu o
		// projeto \u2014 desfaz e avisa.
		if (seq && st.digital) {
			var dep = digitalDaSequencia(seq);
			log('    digital depois: ' + digitalTexto(dep));
			var feridas = trilhasFeridas(st.digital, dep, st.vIdxB, st.vCount, st.aIdxB, st.aCount);
			if (feridas.length) {
				log('    TRILHAS FERIDAS: ' + feridas.join(', '));
				var desfeito = desfazer();
				destravarTrilhas(st.locks, st.userName);

				// Primeira vez: guarda o estado e deixa o painel tentar de novo.
				// A causa \u00e9 a mira do Premiere demorar a valer, e a segunda
				// tentativa (com a mira reaplicada e mais tempo) costuma pegar.
				/* S\u00f3 repete se o desfazer realmente devolveu a sequ\u00eancia ao
				   estado anterior. Sem esta confer\u00eancia, um undo incompleto
				   fazia a segunda colagem empilhar o mesmo efeito duas vezes,
				   um por cima do outro. */
				var limpou = false;
				try {
					var atual = contaClipes(liveSeq());
					limpou = (atual === st.antes);
					log('    ap\u00f3s desfazer: ' + atual + ' clipe(s) (esperado ' + st.antes + ')');
				} catch (eU) {}

				if (!st.tentou && desfeito && limpou) {
					st.tentou = true;
					$.global.__pfxState = st;
					return fail('The paste landed on ' + feridas.join(', ') + '. Undone \u2014 retrying.',
					            { feridas: feridas, retry: true });
				}

				if (!limpou) log('    N\u00c3O repito: o desfazer n\u00e3o devolveu a sequ\u00eancia ao estado anterior');

				$.global.__pfxState = null;
				return fail('The paste kept landing on ' + feridas.join(', ') + ', which is your material. ' +
				            (desfeito ? 'Undone \u2014 nothing was lost. Click once on the timeline and try again.'
				                      : 'COULD NOT undo: press Ctrl+Z now.'),
				            { feridas: feridas });
			}
		}

		if (novos <= 0 && !st.tentou) {
			/* NADA entrou e nada foi ferido: a tecla se perdeu no caminho \u2014
			   o Premiere \u00e0s vezes fica alguns d\u00e9cimos com a janela principal
			   sem handle logo depois de trocar de sequ\u00eancia, e o Ctrl+V vai
			   para o vazio. Como n\u00e3o colou nada, repetir a colagem n\u00e3o tem
			   como duplicar o efeito. */
			st.tentou = true;
			$.global.__pfxState = st;
			log('    nada entrou e nada foi ferido \u2014 nova tentativa de colagem');
			return fail('The paste did not land \u2014 retrying.', { novos: 0, retry: true });
		}

		$.global.__pfxState = null;

		if (novos <= 0) {
			/* Deu errado: a sequ\u00eancia do efeito FICA no projeto, aberta.
			   Na v2.0 eu apagava aqui de qualquer jeito \u2014 por isso a aba
			   aparecia e sumia sem deixar nada para tr\u00e1s. Deixando ela l\u00e1,
			   d\u00e1 para arrastar para a timeline na m\u00e3o e o trabalho n\u00e3o
			   se perde. */
			return fail('The paste did not land. The sequence "' + (st.tplName || 'do efeito') +
			            '" is still open in your project \u2014 you can drag it onto the timeline. ' +
			            'If Ctrl+V did not work, click once on the Premiere timeline and try again.',
			            { novos: novos, sequencia: st.tplName });
		}

		/* Efeito montado em 1920x1080 caindo numa sequ\u00eancia vertical ou 4K:
		   preenche o quadro em vez de ficar cortado no meio. N\u00e3o faz nada
		   quando os dois tamanhos s\u00e3o iguais. */
		var ajustados = 0;
		try { ajustados = ajustaEscalaDoEfeito(st); }
		catch (eEsc) { log('    ajuste de escala falhou: ' + eEsc); }

		// Deu certo: apagar a sequ\u00eancia-modelo fecha a aba dela.
		// A "FXMASTER Layer" fica, porque o clipe colado depende dela.
		try {
			if (app.project.deleteSequence && st.tplID) {
				for (var i = 0; i < app.project.sequences.numSequences; i++) {
					var s2 = app.project.sequences[i];
					if (s2.sequenceID === st.tplID && s2.sequenceID !== st.userID) {
						app.project.deleteSequence(s2);
						log('    sequ\u00eancia do efeito fechada');
						break;
					}
				}
			}
		} catch (e) { log('deleteSequence(modelo): ' + e); }

		/* O aviso "sem o som" estava mentindo. O log mostrou o Ctrl+V criando
		   sozinho as trilhas A9 e A10 e colocando o \u00e1udio nelas, enquanto eu
		   anunciava que o som tinha ficado de fora. Agora a confer\u00eancia \u00e9
		   sobre o resultado: s\u00f3 avisa se nenhum clipe de \u00e1udio entrou mesmo. */
		var audioEntrou = false;
		try {
			var dq = digitalDaSequencia(liveSeq());
			if (dq.a.length > st.digital.a.length) audioEntrou = true;
			for (var ta = 0; ta < st.digital.a.length && ta < dq.a.length; ta++)
				if (dq.a[ta] !== st.digital.a[ta]) audioEntrou = true;
		} catch (eA) {}

		/* Motion presets: a camada colada nao passa do fim do clipe (senao a
		   animacao vazaria para o clipe seguinte). */
		if (st.anchor && seq) {
			try {
				var fr = 1 / 25; try { fr = Number(seq.timebase) / 254016000000; } catch (eFr) {}
				for (var tv = st.vIdxB; tv < st.vIdxB + (st.vCount || 1) && tv < seq.videoTracks.numTracks; tv++) {
					var trk = seq.videoTracks[tv];
					for (var ci = 0; ci < trk.clips.numItems; ci++) {
						var cc = trk.clips[ci];
						if (Math.abs(secs(cc.start) - st.playSecs) > fr * 2) continue;
						if (secs(cc.end) > st.anchor.end + fr / 2) { cc.end = mkTime(st.anchor.end); log('    camada aparada no fim do clipe (' + st.anchor.end.toFixed(3) + 's)'); }
					}
				}
			} catch (eT) { log('    aparar camada: ' + eT); }
		}
		var esperados = (st.nVideo || 0) + (st.nAudio || 0);
		var msg = st.label + ' applied on V' + (st.vIdx + 1);
		if (st.nAudio > 0 || st.semAudio) {
			if (audioEntrou) msg += ' with sound';
			else             msg += ' (no sound: no free audio track at the playhead)';
		}
		if (ajustados > 0) msg += ' \u00b7 scaled to fit ' + st.userW + 'x' + st.userH;
		if (esperados && novos < esperados)
			msg += ' \u2014 heads up: ' + novos + ' de ' + esperados + ' layer(s) landed';
		return ok(msg, { novos: novos, esperados: esperados });
	}

	/* =======================================================
	   ENTRADA
	   ======================================================= */
	function run(jsonStr) {
		logInit();
		var p;
		try { p = JSON.parse(jsonStr); }
		catch (e) { return fail('Invalid parameters: ' + e); }

		try {
			if (!app || !app.project) return fail('No project open in Premiere.');
			if (p.mode === 'unlock') return destravarTudo();
			if (p.mode === 'diag')   return diag(p);
			if (p.mode === 'import') return doImport(p);
			if (p.mode === 'copy')   return copyStep(p);
			if (p.mode === 'paste')  return pasteStep();
			if (p.mode === 'finish') return finishStep();
			if (p.kind === 'audio')  return doApplyAudioOnly(p);
			return doApplyFX(p);
		} catch (e) {
			return fail('Unexpected error: ' + e + (e.line ? ' (line ' + e.line + ')' : ''));
		}
	}

	return { run: run };
})();

FE.presetRun = function (a) {
  var r = FE.PFX.run(JSON.stringify(a || {}));
  try { return JSON.parse(r); } catch (e) { return { ok: false, msg: String(r) }; }
};
