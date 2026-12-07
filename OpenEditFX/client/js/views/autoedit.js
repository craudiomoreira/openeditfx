/* AUTO EDIT — encadeia as ferramentas na ordem certa. Cada etapa também existe sozinha. */
var Views = window.Views = window.Views || {};
var Self;
Views.autoedit = Self = {
  /* junta trechos que se sobrepõem/encostam */
  mergeRanges: function (rs) {
    var a = rs.slice().sort(function (x, y) { return x.start - y.start; }), out = [];
    a.forEach(function (r) { var l = out[out.length - 1]; if (l && r.start <= l.end + 0.01) l.end = Math.max(l.end, r.end); else out.push({ start: r.start, end: r.end }); });
    return out;
  },
  STEPS: ['sync', 'silences', 'fillers', 'retakes', 'cuts', 'multicam', 'zoom', 'captions', 'titles', 'ducking', 'normalize'],
  /*
   * Fluxos salvos (opcional — nasce desligado): guardam as escolhas de todas as etapas
   * e aplicam/rodam com um clique. Ficam de fora as coisas de UMA sequência (trilhas escolhidas,
   * câmeras da multicâmera, textos editados à mão), que não fazem sentido em outro vídeo.
   */
  FLOW_KEYS: ['autoEdit', 'transcribeLang', 'titleDensity', 'titleMogrt',
    'captionStyle', 'capUi', 'capProc', 'capFit', 'capPos', 'capHl', 'capClearUnused', 'capAskOverwrite',
    'zoomSpeed', 'zoomDensity',
    'thresholdDb', 'sensitivity', 'padBefore', 'padAfter', 'minSilence', 'minPause', 'minClip', 'cutSensitivity',
    'fillerHes', 'fillerOff', 'fillerRepeats', 'fillerWords', 'retakeLevel',
    'normalizeTarget', 'duckAmount', 'duckAttack', 'duckRelease', 'protectMusic'],
  snapshot: function () {
    var o = {};
    this.FLOW_KEYS.forEach(function (k) { if (S.v[k] !== undefined) o[k] = JSON.parse(JSON.stringify(S.v[k])); });
    return o;
  },
  flowSummary: function (f) {
    var ae = (f.data && f.data.autoEdit) || {}, n = this.STEPS.filter(function (k) { return ae[k]; }).length;
    return t(n === 1 ? 'ae.flows.step1' : 'ae.flows.steps', { n: n });
  },
  renderFlows: function (root) {
    var el = $('#aeFlows', root), self = this;
    if (!el) return;
    var on = !!S.v.aeFlowsOn, flows = S.v.aeFlows || [];
    var html = W.toggle('aeFlowsOn', on, t('ae.flows.on'), t('ae.flows.sub'));
    if (on) {
      html += '<div class="ae-flows">' +
        (flows.length ? '<div class="ae-flist">' + flows.map(function (f, i) {
          return '<div class="ae-flow"><span class="nm"><b>' + esc(f.name) + '</b><small>' + esc(self.flowSummary(f)) + '</small></span>' +
            '<button class="btn" data-fa="apply" data-fi="' + i + '" data-tip-key="ae.flows.apply.tip">' + esc(t('ae.flows.apply')) + '</button>' +
            '<button class="btn primary" data-fa="run" data-fi="' + i + '" data-busy-lock data-tip-key="ae.flows.run.tip">' + icon('play') + esc(t('ae.flows.run')) + '</button>' +
            '<button class="icon-btn" data-fa="del" data-fi="' + i + '" data-tip-key="ae.flows.del">×</button></div>';
        }).join('') + '</div>' : '<div class="hint">' + esc(t('ae.flows.empty')) + '</div>') +
        '<div class="ae-fsave"><input class="input" id="aeFlowName" maxlength="40" placeholder="' + esc(t('ae.flows.namePh')) + '"><button class="btn" id="aeFlowSave">' + icon('plus') + esc(t('ae.flows.save')) + '</button></div>' +
        '<div class="hint">' + esc(t('ae.flows.hint')) + '</div>' +
      '</div>';
    }
    el.innerHTML = '<section class="card">' + html + '</section>';
    $('#aeFlowsOn', el).onchange = function () { S.set({ aeFlowsOn: this.checked }); self.renderFlows(root); };
    var save = $('#aeFlowSave', el), name = $('#aeFlowName', el);
    if (save) {
      var doSave = function () {
        var n = name.value.trim();
        if (!n) { toast('warn', t('ae.flows.noName')); name.focus(); return; }
        var list = (S.v.aeFlows || []).slice(), at = -1;
        list.forEach(function (f, i) { if (f.name.toLowerCase() === n.toLowerCase()) at = i; });
        var item = { name: n, data: self.snapshot(), at: Date.now() };
        if (at >= 0) list[at] = item; else list.push(item);
        S.set({ aeFlows: list });
        toast('ok', t(at >= 0 ? 'ae.flows.updated' : 'ae.flows.saved', { name: n }));
        self.renderFlows(root);
      };
      save.onclick = doSave;
      name.onkeydown = function (e) { if (e.key === 'Enter') doSave(); };
    }
    $$('[data-fa]', el).forEach(function (b) {
      b.onclick = function () {
        var i = Number(b.getAttribute('data-fi')), f = (S.v.aeFlows || [])[i], a = b.getAttribute('data-fa');
        if (!f) return;
        if (a === 'del') {
          confirmBox(t('ae.flows.delTitle'), t('ae.flows.delMsg', { name: f.name }), t('ae.flows.del')).then(function (ok) {
            if (!ok) return;
            var list = (S.v.aeFlows || []).filter(function (x) { return x !== f && x.name !== f.name; });
            S.set({ aeFlows: list }); self.renderFlows(root);
          });
          return;
        }
        if (a === 'run' && Busy.on) { toast('warn', t('msg.busy')); return; }
        self.applyFlow(f);
        self.render(root);
        toast('ok', t('ae.flows.applied', { name: f.name }));
        if (a === 'run') self.run(root);
      };
    });
  },
  applyFlow: function (f) {
    var patch = {}, self = this;
    Object.keys(f.data || {}).forEach(function (k) { if (self.FLOW_KEYS.indexOf(k) >= 0) patch[k] = JSON.parse(JSON.stringify(f.data[k])); });
    S.set(patch);
  },
  last: null,
  capLabel: function () {
    var cs = S.v.captionStyle || {};
    if (cs.source === 'native' || !cs.mogrt) return t('ae.capPick');
    var m = Lib.mogrt.find(function (x) { return x.path === cs.mogrt; });
    return (m ? (m.title || m.name) : String(cs.mogrt).split(/[\\/]/).pop()) + (cs.source === 'timeline' ? ' · ' + t('cap.src.timeline') : '');
  },

  render: function (root) {
    var ae = S.v.autoEdit || {}, self = this;
    var rows = this.STEPS.map(function (k, i) {
      return '<label class="line"><span class="n">' + (i + 1) + '</span><span class="t">' + esc(t('ae.' + k)) + W.q('ae.' + k + '.tip') + '</span><span class="toggle"><input type="checkbox" data-step="' + k + '"' + (ae[k] ? ' checked' : '') + '><span></span></span></label>';
    }).join('');
    var langOpts = I18N.LANGS.map(function (l) { return [l.code, l.name]; });
    root.innerHTML =
      '<p class="lead">' + esc(t('ae.lead')) + '</p>' +
      '<div id="aeFlows"></div>' +
      W.card('bolt', t('ae.steps'), rows, esc(t('ae.order'))) +
      '<div class="grid2" style="margin-bottom:10px">' +
        '<section class="card">' + W.field(t('tx.language'), W.select('aeLang', langOpts, S.v.transcribeLang)) + W.field(t('ae.titleDensity'), W.select('aeDensity', [['low', t('density.low')], ['medium', t('density.medium')], ['high', t('density.high')]], S.v.titleDensity)) + '</section>' +
        '<section class="card">' + W.field(t('cap.s3'), '<button class="btn block" id="aeCapStyle">' + icon('captions') + '<span class="ell">' + esc(Views.autoedit.capLabel()) + '</span></button>') + '</section>' +
      '</div>' +
      '<div style="margin-bottom:10px">' +
        '<section class="card">' + W.field(t('ae.zoomSpeed'), '<div class="chips" id="aeZoomSpeed">' + ['fast', 'medium', 'smooth'].map(function (k) { return '<button class="chip' + ((S.v.zoomSpeed || 'medium') === k ? ' on' : '') + '" data-v="' + k + '">' + esc(t('zoom.' + k)) + '</button>'; }).join('') + '</div>', null, 'ae.zoomSpeed.tip') +
          W.field(t('ae.zoomDensity'), '<div class="chips" id="aeZoomDens">' + ['low', 'medium', 'high'].map(function (k) { return '<button class="chip' + ((S.v.zoomDensity || 'medium') === k ? ' on' : '') + '" data-v="' + k + '">' + esc(t('density.' + k)) + '</button>'; }).join('') + '</div>') + '</section>' +
      '</div>' +
      '<div id="aeFillCfg"></div><div id="aeMcCfg"></div>' +
      '<div id="aeWarn"></div>' +
      '<button class="btn primary lg block" id="aeRun" data-busy-lock>' + icon('play') + esc(t('ae.run')) + '</button>' +
      '<div class="ae-run hidden card" id="aeBox"><div class="tl" id="aeTl"></div><div class="status"><span class="msg" id="aeMsg"></span><span class="pct" id="aePct">0%</span></div>' +
        '<div class="progress" id="aeBar"><div></div></div><div class="btns" style="margin-top:8px"><button class="btn ghost" id="aeCancel">' + esc(t('btn.cancel')) + '</button></div></div>' +
      '<div id="aeSummary"></div>';

    $$('[data-step]', root).forEach(function (cb) {
      cb.addEventListener('change', function () {
        var o = Object.assign({}, S.v.autoEdit); o[cb.getAttribute('data-step')] = cb.checked; S.set({ autoEdit: o }); self.warnings(root); self.cfgBoxes(root);
      });
    });
    $('#aeLang', root).onchange = function () { S.set({ transcribeLang: this.value }); };
    $('#aeDensity', root).onchange = function () { S.set({ titleDensity: this.value }); };
    $('#aeCapStyle', root).onclick = function () { App.go('captions'); };
    $$('#aeZoomSpeed .chip', root).forEach(function (b) { b.onclick = function () { S.set({ zoomSpeed: b.getAttribute('data-v') }); $$('#aeZoomSpeed .chip', root).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $$('#aeZoomDens .chip', root).forEach(function (b) { b.onclick = function () { S.set({ zoomDensity: b.getAttribute('data-v') }); $$('#aeZoomDens .chip', root).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $('#aeRun', root).onclick = function () { self.run(root); };
    this.renderFlows(root);
    this.warnings(root);
    this.cfgBoxes(root);
    if (this.last) this.summary(root, this.last);
  },

  /* configurações das etapas Vícios e Multicâmera: aparecem só com a etapa ligada */
  cfgBoxes: function (root) {
    var ae = S.v.autoEdit || {}, f = $('#aeFillCfg', root), m = $('#aeMcCfg', root);
    if (!S.v.multicam) Views.multicam._tracks = null;   // timeline pode ter mudado
    if (f) { if (ae.fillers) Views.fillers.mount(f); else f.innerHTML = ''; }
    if (m) { if (ae.multicam) Views.multicam.mount(m); else m.innerHTML = ''; }
  },

  /* Avisos de configuração antes de rodar (sem bloquear) */
  warnings: function (root) {
    var ae = S.v.autoEdit, w = [];
    var tr = Engine && Engine.lastTranscript();
    if ((ae.captions || ae.titles) && !tr) w.push(t('ae.warn.srt'));
    if (ae.titles && !S.v.titleMogrt) w.push(t('ae.warn.titleMogrt'));
    var cs = S.v.captionStyle || {};
    if (ae.captions && (cs.source === 'native' || !cs.mogrt)) w.push(t('ae.warn.captionMogrt'));
    $('#aeWarn', root).innerHTML = w.map(function (x) { return '<div class="note warn">' + icon('info') + '<span>' + esc(x) + '</span></div>'; }).join('');
  },

  run: function (root) {
    var self = this, ae = Object.assign({}, S.v.autoEdit);
    var active = this.STEPS.filter(function (k) { return ae[k]; });
    if (!active.length) { toast('warn', t('ae.noSteps')); return; }
    if (Busy.on) { toast('warn', t('msg.busy')); return; }
    try { Ops.needEngine(); } catch (e) { showError(e); return; }

    // linha do tempo visual: análise + etapas ativas + final
    var needTx = ae.captions || ae.titles || ae.fillers || ae.retakes;
    var needAudio = ae.silences || ae.cuts || ae.ducking || ae.normalize || needTx;
    // antes da análise: sincronizar
    var PRE = ['sync'];
    var plan = [].concat(active.filter(function (k) { return PRE.indexOf(k) >= 0; }), needAudio ? ['analyze'] : [], active.filter(function (k) { return PRE.indexOf(k) < 0; }), ['finalize']);

    confirmModify().then(function (go) {
      if (!go) return;
      $('#aeSummary', root).innerHTML = '';
      var box = $('#aeBox', root); box.classList.remove('hidden');
      var tl = $('#aeTl', root);
      tl.innerHTML = plan.map(function (k, i) { return '<div class="clip" data-k="' + k + '" title="' + esc(t('ae.s.' + k)) + '"><i>' + (i + 1) + '</i></div>'; }).join('');
      var clipEl = function (k) { return $('.clip[data-k="' + k + '"]', tl); };
      var stepIdx = 0;
      var setPct = function (local) {
        var p = (stepIdx + (local == null ? 0.5 : local)) / plan.length;
        $('#aePct', root).textContent = Math.round(p * 100) + '%';
        $('#aeBar', root).firstElementChild.style.width = Math.round(p * 100) + '%';
        var c = clipEl(plan[stepIdx]); if (c) c.style.setProperty('--w', Math.round((local == null ? 0.5 : local) * 100) + '%');
      };
      var ctx = { transcript: Engine.lastTranscript(), counts: { synced: 0, zoomed: 0, fillers: 0, retakes: 0, mcCuts: 0, clips: 0, silences: 0, silenceSec: 0, cuts: 0, captions: 0, titles: 0, ducked: 0 }, removed: [], warnings: [], backup: false };

      task(root, 'aeBox', function (ctl) {
        // usa a barra própria do Auto Edit
        ctl.msg = function (s) { $('#aeMsg', root).textContent = s; };
        ctl.pct = setPct;
        $('#aeCancel', root).onclick = function () { ctl.signal.cancelled = true; if (ctl.signal.onCancel) ctl.signal.onCancel(); ctl.msg(t('msg.cancelling')); };

        /*
         * FASE 1 — sincronizar vídeos e áudios, igualzinho à aba Sincronizar (mesmo código, Desfazer próprio)
         * e só quando termina começa o Auto Edit (que copia a sequência JÁ sincronizada).
         */
        var syncPhase = function () {
          if (!ae.sync) return Promise.resolve();
          stepIdx = 0;
          var c = clipEl('sync'); if (c) c.classList.add('run');
          ctl.msg(t('ae.s.sync')); setPct(0.1);
          return Undo.wrap('sync', function () { return Views.sync.auto(ctl); }, { label: t('undo.sync') }).then(function (r) {
            ctx.counts.synced = r.synced || 0;
            if (r.skipped === 'nomatch') ctx.warnings.push(t('ae.sync.nomatch'));
            if (r.low) ctx.warnings.push(t('ae.sync.low', { n: r.low }));
            if (r.failed) ctx.warnings.push(t('sy.partial', { n: r.synced, f: r.failed }));
          }, function (e) {
            if (e && (e.code === 'CANCELLED' || e.message === 'CANCELLED')) throw e;
            if (c) c.classList.add('err');
            ctx.warnings.push(t('ae.s.sync') + ': ' + errText(e));
          }).then(function () {
            if (c) { c.classList.remove('run'); if (!c.classList.contains('err')) c.classList.add('done'); }
            return new Promise(function (res) { setTimeout(res, 400); });   // o Premiere assenta a timeline
          });
        };

        return syncPhase().then(function () { return Undo.wrap('autoedit', function () {

        var backup = function () {
          if (ctx.backup) return Promise.resolve();
          ctx.backup = true;
          return Ops.backupIfNeeded(ctl);
        };
        var R = {
          // câmeras e áudios alinhados ANTES de analisar o áudio (os silêncios e cortes já saem certos)
          sync: function () { return Promise.resolve(); },   // já feito na fase 1
          zoom: function () {
            ctl.msg(t('ae.s.zoom'));
            return Host.call('zoomClips', {}).then(function (z) {
              if (z.track < 0 || !z.clips.length) return;
              var pl = Engine.zoomPlan(z.clips, { speed: S.v.zoomSpeed || 'medium', density: S.v.zoomDensity || 'medium', track: z.track });
              if (!pl.length) return;
              return backup().then(function () { return Host.call('autoZoom', { plan: pl }); }).then(function (r) { ctx.counts.zoomed = r.zoomed; });
            });
          },
          analyze: function () {
            return Ops.seq().then(function (s) {
              s.video.forEach(function (v) { ctx.counts.clips += v.clips; });
              return Ops.analyze({ range: 'all', track: S.v.silenceTrack }, ctl);
            }).then(function (a) {
              ctx.audio = a;
              ctl.msg(t('step.detectSpeech'));
              ctx.voice = Engine.voice({ offset: a.offset }).segments;
              ctx.pauses = Engine.pauses({ sensitivity: S.v.cutSensitivity, minPause: S.v.minPause, minClip: S.v.minClip, offset: a.offset }).cuts;
              ctx.norm = Engine.normalize({ targetRms: S.v.normalizeTarget });
              ctx.silences = Engine.silences({ sensitivity: S.v.sensitivity, minSilence: S.v.minSilence, thresholdDb: S.v.thresholdDb, padBefore: S.v.padBefore, padAfter: S.v.padAfter, offset: a.offset }).ranges;
              // vícios de linguagem: só os que têm pausa clara (os incertos ficam para a aba Silêncios)
              ctx.fillers = [];
              if (ae.fillers && ctx.transcript) { try { ctx.fillers = Engine.fillers(ctx.transcript, Views.fillers.opts(a.offset)).filter(function (x) { return x.on; }); } catch (eF) { ctx.fillers = []; } }
              // tomadas repetidas: só as marcadas com certeza (as outras ficam para conferir na aba Tomadas)
              ctx.retakes = [];
              if (ae.retakes && ctx.transcript) { try { ctx.retakes = Engine.retakes(ctx.transcript, Views.retakes.opts()).filter(function (x) { return x.on; }); } catch (eR) { ctx.retakes = []; } }
                          });
          },
          silences: function () {
            ctl.msg(t('step.detectSilences'));
            // silêncios + vícios num corte só (os tempos dos dois são da mesma timeline)
            var fil = ae.fillers ? (ctx.fillers || []) : [], rtk = ae.retakes ? (ctx.retakes || []) : [], ranges = Self.mergeRanges(ctx.silences.concat(fil, rtk));
            ctx.fillersDone = true; ctx.counts.fillers = fil.length; ctx.retakesDone = true; ctx.counts.retakes = rtk.length;
            if (!ranges.length) return Promise.resolve();
            return backup().then(function () { return Ops.removeRanges(ranges, ctl); }).then(function (r) {
              ctx.removed = ranges; ctx.counts.silences = Math.max(0, r.removed - fil.length - rtk.length); ctx.counts.silenceSec = r.seconds;
            });
          },
          fillers: function () {
            if (ctx.fillersDone) return Promise.resolve();
            if (!ctx.transcript) { ctx.warnings.push(t('ae.skip.fillers')); return Promise.resolve(); }
            var fil = ctx.fillers || [];
            ctx.counts.fillers = fil.length;
            var rtk2 = ae.retakes ? (ctx.retakes || []) : [], all = Self.mergeRanges(fil.concat(rtk2));
            ctx.retakesDone = true; ctx.counts.retakes = rtk2.length;
            if (!all.length) return Promise.resolve();
            return backup().then(function () { return Ops.removeRanges(all, ctl); }).then(function () { ctx.removed = all; });
          },
          retakes: function () {
            if (ctx.retakesDone) return Promise.resolve();
            if (!ctx.transcript) { ctx.warnings.push(t('ae.skip.retakes')); return Promise.resolve(); }
            var rtk = ctx.retakes || [];
            ctx.counts.retakes = rtk.length;
            if (!rtk.length) return Promise.resolve();
            var rr = Self.mergeRanges(rtk);
            return backup().then(function () { return Ops.removeRanges(rr, ctl); }).then(function () { ctx.removed = rr; });
          },
          multicam: function () {
            var ready = Views.multicam._tracks || S.v.multicam ? Promise.resolve() : Host.call('mcTracks').then(function (r) { Views.multicam._tracks = r; });
            return ready.then(function () { return Views.multicam.compute(Views.multicam.cfg(), ctl); }).then(function (p) {
              var c = Views.multicam.cfg();
              if (!p.cuts) return;
              ctl.msg(t('mc.cutting'));
              return backup().then(function () { return Host.call('multicamApply', { cams: Views.multicam.camsOf(c), segments: p.segments }); }).then(function (r) { ctx.counts.mcCuts = r.cuts; });
            });
          },
          cuts: function () {
            ctl.msg(t('step.detectCuts'));
            var times = (ctx.pauses || []).map(function (p) { return Engine.remapTime(p.time, ctx.removed); }).filter(function (x) { return x != null; });
            if (!times.length) return Promise.resolve();
            return backup().then(function () { return Host.call('razorAt', { times: times, skipAudio: [] }); }).then(function (r) { ctx.counts.cuts = r.cuts; });
          },
          captions: function () {
            if (!ctx.transcript) { ctx.warnings.push(t('ae.skip.captions')); return Promise.resolve(); }
            ctx.tr2 = ctx.tr2 || Engine.remapTranscript(ctx.transcript, ctx.removed);
            var blocks = Ops.captionBlocks(ctx.tr2);
            return backup().then(function () { return Ops.createCaptions(blocks, ctl, { overwrite: true, mogrtOnly: true }); }).then(function (r) { ctx.counts.captions = r.placed; });
          },
          titles: function () {
            if (!ctx.transcript) { ctx.warnings.push(t('ae.skip.titles')); return Promise.resolve(); }
            ctx.tr2 = ctx.tr2 || Engine.remapTranscript(ctx.transcript, ctx.removed);
            return backup().then(function () { return Ops.createTitles(ctx.tr2, ctl); }).then(function (r) { ctx.counts.titles = r.placed; })
              .catch(function (e) { if (e.code === 'NO_TITLE_MOGRT') { ctx.warnings.push(errText(e)); return; } throw e; });
          },
          ducking: function () {
            return Ops.guess(true).then(function (g) {
              if (g.music < 0 || g.music === ctx.audio.track) { ctx.warnings.push(t('err.NO_MUSIC_TRACK')); return; }
              var segs = (ctx.voice || []).map(function (s) {
                var a = Engine.remapTime(s.start, ctx.removed), b = Engine.remapTime(s.end, ctx.removed);
                if (a == null && b == null) return null;
                return { start: a == null ? b - 0.2 : a, end: b == null ? a + 0.2 : b };
              }).filter(Boolean);
              return backup().then(function () { return Ops.duck(segs, g.music, ctl); }).then(function () { ctx.counts.ducked = 1; });
            });
          },
          normalize: function () {
            ctl.msg(t('step.normalize'));
            if (!ctx.norm || ctx.audio.track < 0 || Math.abs(ctx.norm.gainDb) < 0.5) return Promise.resolve();
            return backup().then(function () { return Host.call('trackGain', { track: ctx.audio.track, gainDb: ctx.norm.gainDb }); });
          },
          finalize: function () {
            ctl.msg(t('step.finalize'));
            return Host.call('setCTI', { time: 0 }).catch(function () {});
          }
        };

        var chain = Promise.resolve();
        plan.forEach(function (k, i) {
          if (k === 'sync') return;
          chain = chain.then(function () {
            ctl.check();
            stepIdx = i;
            var c = clipEl(k); c.classList.add('run');
            ctl.msg(t('ae.s.' + k)); setPct(0.1);
            var soft = ['sync', 'fillers', 'retakes', 'multicam', 'zoom', 'captions', 'titles', 'ducking', 'normalize', 'cuts'].indexOf(k) >= 0;
            return R[k]().catch(function (e) {
              // etapas "de acabamento" não derrubam o Auto Edit inteiro: avisam e seguem
              if (!soft || e.code === 'CANCELLED' || e.message === 'CANCELLED') throw e;
              c.classList.add('err');
              ctx.warnings.push(t('ae.s.' + k) + ': ' + errText(e));
            }).then(function () { c.classList.remove('run'); if (!c.classList.contains('err')) c.classList.add('done'); });
          });
        });
        return chain.then(function () {
          stepIdx = plan.length; setPct(0);
          self.last = ctx;
          box.classList.add('hidden');
          self.summary(root, ctx);
        }).catch(function (e) {
          var cur = clipEl(plan[stepIdx]); if (cur) { cur.classList.remove('run'); cur.classList.add('err'); }
          throw e;
        });
      }, { label: t('nav.autoedit') }); });
      });
    });
  },

  summary: function (root, ctx) {
    var c = ctx.counts;
    var item = function (n, k) { return '<div><b>' + n + '</b><span>' + esc(t(k)) + '</span></div>'; };
    $('#aeSummary', root).innerHTML = '<section class="card" style="margin-top:10px"><div class="done-title">' + icon('check') + esc(t('ae.done')) + '</div>' +
      '<div class="summary">' + (c.synced ? item(c.synced, 'sum.synced') : '') + (c.fillers ? item(c.fillers, 'sum.fillers') : '') + (c.retakes ? item(c.retakes, 'sum.retakes') : '') + (c.mcCuts ? item(c.mcCuts, 'sum.mcCuts') : '') + item(c.clips, 'sum.clips') + item(c.silences, 'sum.silences') + item(c.cuts, 'sum.cuts') +
      item(c.captions, 'sum.captions') + item(c.titles, 'sum.titles') + item(c.ducked, 'sum.ducked') + (c.zoomed ? item(c.zoomed, 'sum.zoomed') : '') + '</div>' +
      (c.silenceSec ? '<p class="hint">' + esc(t('sum.saved', { s: fmtDur(c.silenceSec) })) + '</p>' : '') +
      ctx.warnings.map(function (w) { return '<div class="note">' + icon('info') + '<span>' + esc(w) + '</span></div>'; }).join('') +
      '<p class="hint">' + esc(t('ae.undoHint')) + '</p>' +
      '<div class="btns"><button class="btn outline" id="aeView">' + icon('eye') + esc(t('ae.viewResult')) + '</button></div></section>';
    $('#aeView', root).onclick = function () { Host.call('setCTI', { time: 0 }).catch(showError); };
  }
};
