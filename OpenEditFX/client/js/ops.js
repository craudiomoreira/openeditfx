/*
 * ops.js — operações reutilizadas pelas ferramentas individuais E pelo Auto Edit.
 * Cada ferramenta funciona sozinha; o Auto Edit só encadeia estas funções.
 */
var Ops = (function () {
  var appPath = null, presetCache;

  function needEngine() { if (!Engine) { var e = new Error('NO_ENGINE'); e.code = 'NO_ENGINE'; throw e; } }
  function seq() {
    return Host.call('seqInfo').then(function (s) { if (!s) { var e = new Error('NO_SEQUENCE'); e.code = 'NO_SEQUENCE'; throw e; } return s; });
  }
  function guess(strict) { return Host.call('guessTracks', { exclude: S.v.syncedPaths || [], strict: !!strict }).catch(function () { return { voice: 0, music: -1 }; }); }

  /* -2 = auto (voz), -1 = mix completo, n = trilha n */
  function resolveTrack(setting) {
    if (setting === -1 || setting === '-1') return Promise.resolve(-1);
    if (setting >= 0) return Promise.resolve(Number(setting));
    return guess().then(function (g) { return g.voice >= 0 ? g.voice : -1; });
  }

  function wavPreset() {
    if (presetCache !== undefined) return Promise.resolve(presetCache);
    return Host.call('ping').then(function (p) { appPath = p.path; presetCache = Engine.wavPreset(appPath); return presetCache; });
  }

  /* Renderiza o áudio da timeline -> { file, offset } */
  function renderAudio(opts, ctl) {
    needEngine();
    ctl && ctl.msg(t('step.renderAudio'));
    ctl && ctl.pct(null);
    return seq().then(function (s) {
      return wavPreset().then(function (preset) {
        if (preset) {
          var out = Engine.tmp('mix_' + Date.now() + '.wav');
          return Host.call('exportMixdown', { out: out, preset: preset, range: opts.range || 'all', track: opts.track });
        }
        // sem preset WAV do Premiere: monta o mix pelos arquivos de origem
        return Host.call('audioClips', { track: opts.track }).then(function (clips) {
          if (!clips.length) { var e = new Error('NO_AUDIO'); e.code = 'NO_AUDIO'; throw e; }
          return Engine.mixFromClips(clips, s.duration, function (p) { ctl && ctl.pct(p); }, ctl && ctl.signal).then(function (f) { return { file: f, offset: 0 }; });
        });
      });
    });
  }

  /* Renderiza + calcula envelope */
  function analyze(opts, ctl) {
    return resolveTrack(opts.track).then(function (track) {
      return renderAudio({ range: opts.range, track: track }, ctl).then(function (r) {
        ctl && ctl.check();
        ctl && ctl.msg(t('step.analyzeAudio'));
        return Engine.analyze(r.file, function (p) { ctl && ctl.pct(p); }, ctl && ctl.signal).then(function (info) {
          return { file: r.file, offset: r.offset, info: info, track: track };
        });
      });
    });
  }

  function backupIfNeeded(ctl) {
    if (!S.v.autoBackup) return Promise.resolve(null);
    if (window.Undo && Undo.active) return Promise.resolve(null);   // o Desfazer já fez a cópia antes da ação
    ctl && ctl.msg(t('step.backup'));
    return Host.call('backupSequence').then(function (b) { toast('ok', t('msg.backupCreated'), b.name); return b; });
  }

  /* Remove trechos (silêncios) mantendo sincronia */
  function removeRanges(ranges, ctl) {
    if (!ranges.length) return Promise.resolve({ removed: 0, seconds: 0 });
    return guess(true).then(function (g) {
      var skip = S.v.protectMusic && g.music >= 0 && g.music !== g.voice ? [g.music] : [];
      ctl && ctl.msg(t('step.removeSilences') + ' (' + ranges.length + ')');
      ctl && ctl.pct(null);
      return Host.call('removeRanges', { ranges: ranges, skipAudio: skip }).then(function (r) {
        if (r.failed) toast('warn', t('sil.moveFailed', { n: r.failed }), t('sil.moveFailedSub'), 9000);
        return r;
      });
    });
  }

  /*
   * Transcrição = SRT. O Premiere (23+) transcreve nativamente em Texto › Transcrição
   * e exporta SRT; o plugin importa esse arquivo e usa o tempo de cada palavra.
   */
  function importSrt() {
    needEngine();
    return pickPath({ title: t('footer.importSrt'), types: ['srt'] }).then(function (p) {
      if (!p) return null;
      var tr = Engine.transcriptFromSrt(p);
      toast('ok', t('tx.loaded', { n: tr.segments.length, w: tr.words.length }));
      return tr;
    });
  }
  function needTranscript() {
    var tr = Engine && Engine.lastTranscript();
    if (!tr || !tr.words || !tr.words.length) { var e = new Error('NO_TRANSCRIPT'); e.code = 'NO_TRANSCRIPT'; throw e; }
    return tr;
  }

  /* Opções de texto das legendas (aba Legendas) */
  function captionOpts() {
    var c = S.v.capProc || {};
    var o = { mode: c.mode || 'original', maxChars: c.maxChars || 32, lines: c.lines || 1, maxDur: c.maxDur || 4, minPause: c.minPause != null ? c.minPause : 0.5,
      singleWord: !!c.singleWord, removePunct: !!c.removePunct, removeBreaks: !!c.removeBreaks, uppercase: !!c.uppercase };
    // não deixa passar da largura do template escolhido (texto cortado nas laterais)
    var fit = templateFit();
    if (fit && fit.charsFit) o.maxChars = Math.min(o.maxChars, fit.charsFit * o.lines);
    return o;
  }

  /*
   * Quanto texto cabe no template: largura da composição do .mogrt, tamanho da fonte
   * (x escala da camada de texto) e a largura real dos caracteres medida com a fonte dele.
   */
  var measureCtx = null;
  function fontCss(ps, px) {
    var n = String(ps || 'Arial'), fam = n.split('-')[0].replace(/(MT|PS|Std|Pro)$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    var st = (n.split('-')[1] || '').toLowerCase();
    var w = /black|heavy|ultra/.test(st) ? 900 : /extra ?bold|xbold/.test(st) ? 800 : /bold/.test(st) ? 700 : /semi|demi/.test(st) ? 600 : /medium/.test(st) ? 500 : /light/.test(st) ? 300 : 400;
    return (/italic|oblique/.test(st) ? 'italic ' : '') + w + ' ' + Math.round(px) + 'px "' + fam + '", "' + n + '", Arial, sans-serif';
  }
  function textWidth(text, font, px) {
    try {
      measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
      measureCtx.font = fontCss(font, px);
      return measureCtx.measureText(String(text)).width;
    } catch (e) { return String(text).length * px * 0.6; }
  }
  function templateFit(mogrtPath) {
    var st = captionStyle();
    mogrtPath = mogrtPath || (st.source !== 'native' ? st.mogrt : null);
    if (!mogrtPath || typeof Lib === 'undefined') return null;
    var m = Lib.mogrt.find(function (x) { return x.path === mogrtPath; });
    if (!m || !m.frameW) return null;
    var tp = (m.params || []).find(function (p) { return p.kind === 'text' && p.fontSize; });
    if (!tp) return null;
    var edits = (S.v.capEdits || {})[mogrtPath] || {};
    var sc = (m.params || []).find(function (p) { return p.kind === 'scale' && /scale|size|escala|tamanho/i.test(p.name); });
    var scale = 1;
    if (sc) { var v = edits.hasOwnProperty(sc.name) ? edits[sc.name] : sc.value; v = Array.isArray(v) ? v[0] : v; if (v > 0) scale = v / 100; }
    var font = (st.style && st.style.font) || st.font || tp.font;
    var px = tp.fontSize * scale;
    var upper = (S.v.capProc || {}).uppercase;
    var sample = upper ? 'ESSE PLUGIN ECONOMIZA HORAS DE EDICAO' : 'Esse plugin economiza horas de edição';
    var perChar = textWidth(sample, font, px) / sample.length || px * 0.6;
    var usable = m.frameW * (m.titleSafe ? 0.8 : 0.9);
    return { px: px, font: font, usable: usable, charsFit: Math.max(6, Math.floor(usable / perChar)),
      shrinkFor: function (lines) {
        var w = 0; (lines || []).forEach(function (l) { w = Math.max(w, textWidth(upper ? String(l).toUpperCase() : l, font, px)); });
        return w > usable ? Math.max(0.3, usable / w) : 1;
      } };
  }
  /* Blocos prontos a partir do texto importado (já remapeado, se for o caso) */
  function captionBlocks(transcript) { return Engine.processCaptions(transcript, captionOpts()); }

  /*
   * Estilo atual das legendas (salvo pela aba Legendas):
   * { source:'library'|'timeline'|'native', mogrt, style:{props,font}, lineProps, motion }
   */
  function captionStyle() { return S.v.captionStyle || { source: 'native' }; }

  function aspectOf(w, h) { return !w || !h ? null : w > h * 1.2 ? 'landscape' : h > w * 1.2 ? 'portrait' : 'square'; }
  function baseName(n) {
    return String(n || '').toLowerCase()
      .replace(/\b(9|16|1|4|5)\s*[•x:×_\- ]\s*(16|9|1|5|4)\b/g, ' ')
      .replace(/\b(landscape|portrait|square|vertical|horizontal|reels|stories)\b/g, ' ')
      .replace(/[^a-z0-9à-ú]+/g, ' ').trim();
  }
  /* Troca pelo "irmão" do template na proporção da sequência (ex.: 9•16 Tiktok -> 16•9 Tiktok) */
  function resolveAspect(st) {
    var seq = App.seq;
    var m = Lib.mogrt.find(function (x) { return x.path === st.mogrt; });
    if (!seq || !m || st.source !== 'library') return st.mogrt;
    var want = aspectOf(seq.width, seq.height), has = m.aspect || 'landscape';
    if (!want || want === has) return st.mogrt;
    var b = baseName(m.title || m.name);
    var sib = Lib.mogrt.find(function (x) { return x.path !== m.path && (x.aspect || 'landscape') === want && baseName(x.title || x.name) === b; });
    var label = { landscape: '16:9', portrait: '9:16', square: '1:1' };
    if (sib) { toast('', t('cap.aspectSwap', { name: sib.title || sib.name, a: label[want] })); return sib.path; }
    toast('warn', t('cap.aspectWarn', { a: label[has], b: label[want] }), t('cap.aspectWarnSub'), 9000);
    return st.mogrt;
  }
  /* Cria legendas: nativas (SRT -> trilha de legendas) ou MOGRT com estilo, em lotes com progresso */
  /*
   * Posição da legenda por proporção da sequência (Posição do Movimento, 0 = topo, 1 = base).
   * 9:16 (Reels/TikTok/Shorts) fica mais alta: a base da tela é coberta pela interface do app.
   */
  var CAP_POS = {
    landscape: { top: 0.12, center: 0.5, bottom: 0.85 },   // 16:9 normal
    portrait:  { top: 0.2,  center: 0.5, bottom: 0.7 },    // 9:16 Reels
    square:    { top: 0.14, center: 0.5, bottom: 0.82 },   // 1:1
    feed:      { top: 0.14, center: 0.5, bottom: 0.8 }     // 4:5
  };
  /* proporção para a POSIÇÃO da legenda (separa 4:5 de 9:16; igual a FE.captionAspect no host) */
  function posAspectOf(w, h) { var r = w && h ? w / h : 16 / 9; return r > 1.2 ? 'landscape' : r >= 0.9 ? 'square' : r >= 0.7 ? 'feed' : 'portrait'; }
  /* null = "Padrão do template" (a legenda fica onde o template foi feito) */
  function captionPosition() {
    var p = S.v.capPos || {};
    if (!p.mode || p.mode === 'template') return null;
    return { mode: p.mode, y: p.y, table: CAP_POS };
  }

  /*
   * Destaque de palavras de impacto (opcional, nasce desligado): null quando desligado.
   * Texto (caixa alta/emoji) vale também para a legenda nativa; cor e tamanho só no MOGRT.
   */
  function captionHighlight() {
    var p = S.v.capHl || {};
    if (!p.on) return null;
    var hex = String(p.color || '#FFC400').replace('#', ''), argb = [255, parseInt(hex.slice(0, 2), 16) || 0, parseInt(hex.slice(2, 4), 16) || 0, parseInt(hex.slice(4, 6), 16) || 0];
    return {
      amount: p.amount || 'medium', upper: !!p.upper, emoji: !!p.emoji,
      host: {
        color: p.colorOn && p.param ? { name: p.param, kind: 'color', argb: argb } : null,
        scale: p.scaleOn ? Math.max(1, Math.min(2, (Number(p.scale) || 115) / 100)) : null
      }
    };
  }

  /* Template feito no After Effects sem o After Effects instalado: o Premiere abriria um aviso por clipe */
  function aeGuard(p) {
    if (Engine && Engine.mogrtNeedsAe && Engine.mogrtNeedsAe(p)) { var e = new Error('NEEDS_AE'); e.code = 'NEEDS_AE'; throw e; }
  }

  /* Nome e cargo (lower third) na agulha */
  function createLowerThird(o) {
    if (!o || !o.mogrt) { var e = new Error('NO_LT_MOGRT'); e.code = 'NO_LT_MOGRT'; return Promise.reject(e); }
    if (!String(o.name || '').trim()) { var e2 = new Error('NO_LT_NAME'); e2.code = 'NO_LT_NAME'; return Promise.reject(e2); }
    try { aeGuard(o.mogrt); } catch (eA) { return Promise.reject(eA); }
    return Host.call('placeLowerThird', { mogrt: o.mogrt, dur: o.dur, name: o.name, role: o.role, nameField: o.nameField, roleField: o.roleField, position: o.position || 'auto', fit: S.v.capFit || 'fit' });
  }

  function createCaptions(blocks, ctl, opts) {
    opts = opts || {};
    ctl && ctl.msg(t('step.captions') + ' (' + blocks.length + ')');
    if (!blocks.length) return Promise.resolve({ placed: 0 });
    var hl = captionHighlight();
    if (hl && Engine && Engine.highlightCaptions) blocks = Engine.highlightCaptions(blocks, { amount: hl.amount, upper: hl.upper, emoji: hl.emoji });
    var st = captionStyle(), origBlocks = blocks;
    var native = function () {
      needEngine();
      var srt = Engine.writeSrt(origBlocks.map(function (b) { return { start: b.start, end: b.end, text: b.text }; }), 'captions');
      return Host.call('captionsFromSrt', { srt: srt }).then(function () { return { placed: origBlocks.length, native: true }; });
    };
    if (opts.mogrtOnly && (st.source === 'native' || !st.mogrt)) { var em = new Error('NO_CAPTION_MOGRT'); em.code = 'NO_CAPTION_MOGRT'; return Promise.reject(em); }
    if (st.source === 'native' || !st.mogrt) {
      if (st.source !== 'native' && !st.mogrt) { var e = new Error('NO_CAPTION_MOGRT'); e.code = 'NO_CAPTION_MOGRT'; return Promise.reject(e); }
      return native();
    }
    // proporção: template 9:16 numa sequência 16:9 corta o texto -> usa a versão certa do mesmo template
    var fit = templateFit(st.mogrt);
    var mogrt = resolveAspect(st);
    try { aeGuard(mogrt); } catch (eA) { return Promise.reject(eA); }
    var CH = 20, placed = 0, track = opts.track != null ? opts.track : (S.v.capTrack != null ? S.v.capTrack : -1);
    var from = blocks[0].start, to = blocks[blocks.length - 1].end;
    var chain = Promise.resolve();
    for (var i = 0; i < blocks.length; i += CH) {
      (function (part, first) {
        chain = chain.then(function () {
          ctl && ctl.check && ctl.check();
          ctl && ctl.pct && ctl.pct(placed / blocks.length);
          return Host.call('placeCaptions', {
            mogrt: mogrt, fit: S.v.capFit || 'fit', items: part.map(function (b) { return { start: b.start, end: b.end, text: b.text, lines: b.lines, words: b.words, hl: !!b.hl, shrink: fit ? fit.shrinkFor(b.lines && b.lines.length ? b.lines : [b.text]) : 1 }; }),
            track: track, checkBusy: first && opts.checkBusy !== false, overwrite: !!opts.overwrite, from: from, to: to,
            lineProps: st.lineProps || [], clearUnused: S.v.capClearUnused !== false, style: st.style || null, motion: st.motion || null,
            position: captionPosition(),
            hl: hl && (hl.host.color || hl.host.scale) ? hl.host : null
          }).then(function (r) { placed += r.placed; track = r.track; });
        });
      })(blocks.slice(i, i + CH), i === 0);
    }
    return chain.then(function () {
      ctl && ctl.pct && ctl.pct(1);
      return { placed: placed, track: track };
    });
  }

  function createTitles(transcript, ctl) {
    if (!S.v.titleMogrt) { var e = new Error('NO_TITLE_MOGRT'); e.code = 'NO_TITLE_MOGRT'; return Promise.reject(e); }
    try { aeGuard(S.v.titleMogrt); } catch (eA) { return Promise.reject(eA); }
    var items = Engine.titles(transcript, S.v.titleDensity);
    ctl && ctl.msg(t('step.titles') + ' (' + items.length + ')');
    if (!items.length) return Promise.resolve({ placed: 0, items: [] });
    return Host.call('placeMogrts', { mogrt: S.v.titleMogrt, minTrack: 2, items: items }).then(function (r) { r.items = items; return r; });
  }

  /* Eventos para o SFX automático */
  function sfxEvents(opts) {
    opts = opts || {};
    var trig = Object.assign({ cut: true, text: true, transition: true, impact: true }, S.v.sfxTriggers || {}, opts.triggers || {});
    var events = [];
    var jobs = [];
    if (trig.cut || trig.transition) jobs.push(Host.call('editPoints', {}).then(function (pts) {
      pts.forEach(function (tm) { events.push({ time: tm, type: opts.withTransitions ? 'transition' : 'cut', label: t('sfx.ev.cut') }); });
    }).catch(function () {}));
    if (trig.text && S.v.sfxSyncTitles) jobs.push(Host.call('graphicStarts').then(function (g) {
      g.forEach(function (x) {
        var n = String(x.name || '').toLowerCase();
        var type = /glitch/.test(n) ? 'textGlitch' : /impact|bold|hit|punch|big/.test(n) ? 'textImpact' : /fast|quick|whip|slide|speed/.test(n) ? 'textFast' : 'text';
        events.push({ time: x.time, type: type, label: x.name });
      });
    }).catch(function () {}));
    return Promise.all(jobs).then(function () {
      if (trig.impact && Engine) {
        var tr = opts.transcript || Engine.lastTranscript();
        if (tr) Engine.impactMoments(tr).forEach(function (m) { events.push({ time: m.time, type: 'impact', label: '“' + m.word + '”' }); });
      }
      return events.sort(function (a, b) { return a.time - b.time; });
    });
  }

  function sfxPlan(events) { needEngine(); return Engine.sfxPlan(events, { categories: S.v.sfxCategories }); }

  function placeSfx(items, ctl) {
    ctl && ctl.msg(t('step.placeSfx') + ' (' + items.length + ')');
    return Host.call('placeSfx', { items: items.map(function (i) { return { path: i.path, time: i.time, gainDb: i.gainDb }; }), trackName: S.v.sfxTrackName || 'SFX' });
  }

  function duck(voiceSegs, musicTrack, ctl) {
    ctl && ctl.msg(t('step.ducking'));
    return Host.call('duck', { track: musicTrack, segments: voiceSegs, amountDb: S.v.duckAmount, attack: S.v.duckAttack, release: S.v.duckRelease });
  }

  return { captionHighlight: captionHighlight, CAP_POS: CAP_POS, posAspectOf: posAspectOf, captionPosition: captionPosition, wavPreset: wavPreset, templateFit: templateFit, textWidth: textWidth, seq: seq, guess: guess, resolveTrack: resolveTrack, renderAudio: renderAudio, analyze: analyze, backupIfNeeded: backupIfNeeded, removeRanges: removeRanges, importSrt: importSrt, needTranscript: needTranscript, captionOpts: captionOpts, captionBlocks: captionBlocks, captionStyle: captionStyle, createCaptions: createCaptions, createTitles: createTitles, createLowerThird: createLowerThird, aeGuard: aeGuard, sfxEvents: sfxEvents, sfxPlan: sfxPlan, placeSfx: placeSfx, duck: duck, needEngine: needEngine };
})();

/* Bibliotecas (SFX / MOGRT) em memória + varredura incremental */
var Lib = {
  sfx: [], mogrt: [], scanning: { sfx: false, mogrt: false },
  load: function () { if (!Engine) return; this.sfx = Engine.sfxList(); this.mogrt = Engine.mogrtList(); },
  scan: function (kind, onProgress, quiet) {
    if (!Engine || this.scanning[kind]) return Promise.resolve(null);
    var self = this; this.scanning[kind] = true;
    var fn = kind === 'sfx' ? Engine.scanSfx : Engine.scanMogrt;
    return fn.call(Engine, onProgress).then(function (r) {
      self.load(); self.scanning[kind] = false;
      if (!quiet || r.added) toast('ok', t(kind === 'sfx' ? 'lib.sfxIndexed' : 'lib.mogrtIndexed', { n: r.total }), r.added ? t('lib.newFiles', { n: r.added }) : '');
      if (window.App) App.onLibrary(kind);
      return r;
    }).catch(function (e) { self.scanning[kind] = false; showError(e); });
  }
};
