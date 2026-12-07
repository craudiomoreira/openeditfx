/*
 * main.jsx \u2014 ponto de entrada ExtendScript do OpenEdit FX.
 * ExtendScript = ES3: sem let/const, arrow functions, forEach, JSON nativo etc.
 *
 * O painel chama: FE.call("nomeDaFuncao", "<json com argumentos>")
 * e recebe sempre uma string JSON: {"ok":true,"data":...} ou {"ok":false,"error":"CODIGO","detail":"..."}
 */
var FE = FE || {};

(function () {
  /* ---------- JSON m\u00ednimo (ExtendScript n\u00e3o tem JSON nativo em todas as vers\u00f5es) ---------- */
  if (typeof JSON === 'undefined' || !JSON.stringify) {
    JSON = {};
    var esc = function (s) {
      return '"' + String(s).replace(/[\\"\u0000-\u001f\u2028\u2029]/g, function (c) {
        var m = { '"': '\\"', '\\': '\\\\', '\b': '\\b', '\f': '\\f', '\n': '\\n', '\r': '\\r', '\t': '\\t' };
        if (m[c]) return m[c];
        var h = c.charCodeAt(0).toString(16);
        return '\\u' + ('0000' + h).slice(-4);
      }) + '"';
    };
    JSON.stringify = function (v) {
      if (v === null || v === undefined) return 'null';
      var t = typeof v;
      if (t === 'number') return isFinite(v) ? String(v) : 'null';
      if (t === 'boolean') return String(v);
      if (t === 'string') return esc(v);
      if (v instanceof Array || Object.prototype.toString.call(v) === '[object Array]') {
        var a = [];
        for (var i = 0; i < v.length; i++) a.push(JSON.stringify(v[i]));
        return '[' + a.join(',') + ']';
      }
      if (t === 'object') {
        var o = [];
        for (var k in v) if (v.hasOwnProperty(k) && typeof v[k] !== 'function' && v[k] !== undefined) o.push(esc(k) + ':' + JSON.stringify(v[k]));
        return '{' + o.join(',') + '}';
      }
      return 'null';
    };
    JSON.parse = function (s) {
      // dados v\u00eam do pr\u00f3prio painel; valida caracteres antes do eval
      var clean = String(s).replace(/"(\\.|[^"\\])*"/g, '');
      if (/[^,:{}\[\]0-9.\-+Eaeflnr-u \n\r\t]/.test(clean)) throw new Error('JSON inv\u00e1lido');
      return eval('(' + s + ')');
    };
  }

  FE.TICKS = 254016000000;
  FE.MODULES = ['sequence.jsx', 'timeline.jsx', 'audio.jsx', 'sfx.jsx', 'captions.jsx', 'mogrt.jsx', 'textanim.jsx', 'motion.jsx', 'undo.jsx', 'presets.jsx', 'sync.jsx', 'color.jsx', 'multicam.jsx', 'broll.jsx'];

  /*
   * Carrega os m\u00f3dulos a partir da pasta host.
   * No CEP o $.fileName do script do manifesto nem sempre aponta para o arquivo real,
   * por isso o painel chama FE.load("<extens\u00e3o>/host") ao abrir, com o caminho certo.
   */
  FE.load = function (hostDir) {
    var dir = new Folder(hostDir), loaded = [], failed = [];
    for (var i = 0; i < FE.MODULES.length; i++) {
      var f = new File(dir.fsName + '/' + FE.MODULES[i]);
      try {
        if (!f.exists) throw new Error('arquivo n\u00e3o encontrado: ' + f.fsName);
        $.evalFile(f);
        loaded.push(FE.MODULES[i]);
      } catch (e) { failed.push(FE.MODULES[i] + ': ' + e); }
    }
    FE.root = dir;
    FE.loaded = failed.length === 0;
    return JSON.stringify({ ok: failed.length === 0, loaded: loaded, failed: failed });
  };

  // tentativa autom\u00e1tica (funciona quando $.fileName \u00e9 v\u00e1lido)
  try {
    var selfFile = new File($.fileName);
    if (selfFile.exists && new File(selfFile.parent.fsName + '/sequence.jsx').exists) FE.load(selfFile.parent.fsName);
  } catch (eLoad) {}

  FE.ok = function (data) { return JSON.stringify({ ok: true, data: data === undefined ? null : data }); };
  FE.fail = function (code, detail) { return JSON.stringify({ ok: false, error: code, detail: detail ? String(detail) : '' }); };

  /* Erro "amig\u00e1vel": lan\u00e7a com c\u00f3digo conhecido pelo painel */
  FE.Err = function (code, detail) { var e = new Error(code); e.feCode = code; e.feDetail = detail || ''; return e; };

  FE.call = function (fn, argsJson) {
    try {
      if (!FE[fn] || typeof FE[fn] !== 'function') return FE.fail(FE.loaded ? 'UNKNOWN_FUNCTION' : 'HOST_NOT_LOADED', fn);
      var args = argsJson ? JSON.parse(argsJson) : {};
      return FE.ok(FE[fn](args));
    } catch (e) {
      if (e.feCode) return FE.fail(e.feCode, e.feDetail);
      return FE.fail('HOST_ERROR', (e.message || e) + (e.line ? ' (linha ' + e.line + ')' : ''));
    }
  };

  FE.ping = function () { return { app: app.version, path: app.path, os: $.os, qe: FE.qe() !== null }; };

  /* ---------- utilidades comuns ---------- */
  FE.seq = function () {
    if (!app.project) throw FE.Err('NO_PROJECT');
    var s = app.project.activeSequence;
    if (!s) throw FE.Err('NO_SEQUENCE');
    return s;
  };
  FE.qe = function () {
    try { app.enableQE(); return qe; } catch (e) { return null; }
  };
  FE.qeSeq = function () {
    var q = FE.qe();
    if (!q) throw FE.Err('QE_UNAVAILABLE');
    var s = q.project.getActiveSequence();
    if (!s) throw FE.Err('NO_SEQUENCE');
    return s;
  };
  FE.time = function (sec) { var t = new Time(); t.seconds = sec; return t; };
  FE.ticksOf = function (sec) { return String(Math.round(sec * FE.TICKS)); };
  FE.frameDur = function (seq) { return Number(seq.timebase) / FE.TICKS; }; // segundos por frame
  FE.snap = function (seq, sec) { var f = FE.frameDur(seq); return Math.round(sec / f) * f; };
  FE.tc = function (seq, sec) {
    var t = FE.time(FE.snap(seq, sec) + 0.0001);
    var st = seq.getSettings();
    return t.getFormatted(st.videoFrameRate, st.videoDisplayFormat);
  };
  FE.trackLocked = function (track) {
    try { if (typeof track.isLocked === 'function') return !!track.isLocked(); } catch (e) {}
    return false;
  };
  FE.trackMuted = function (track) {
    try { if (typeof track.isMuted === 'function') return !!track.isMuted(); } catch (e) {}
    return false;
  };
  FE.each = function (coll, fn) { for (var i = 0; i < coll.numItems; i++) fn(coll[i], i); };
  FE.findComponent = function (clip, matchNames, displayNames) {
    var comps = clip.components;
    for (var i = 0; i < comps.numItems; i++) {
      var c = comps[i];
      for (var a = 0; a < matchNames.length; a++) if (c.matchName === matchNames[a]) return c;
    }
    for (i = 0; i < comps.numItems; i++) {
      for (var b = 0; b < displayNames.length; b++) if (comps[i].displayName === displayNames[b]) return comps[i];
    }
    return null;
  };
  FE.findProp = function (comp, names, fallbackIdx) {
    if (!comp) return null;
    for (var i = 0; i < comp.properties.numItems; i++) {
      var p = comp.properties[i];
      for (var n = 0; n < names.length; n++) if (p.displayName === names[n]) return p;
    }
    return fallbackIdx !== undefined && fallbackIdx < comp.properties.numItems ? comp.properties[fallbackIdx] : null;
  };
  /* Volume: valor interno -> dB (Premiere usa: dB = 20*log10(v) + 15) */
  FE.valToDb = function (v) { return 20 * Math.log(Math.max(v, 1e-6)) / Math.LN10 + 15; };
  FE.dbToVal = function (db) { return Math.pow(10, (db - 15) / 20); };
  FE.volumeLevel = function (clip) {
    var comp = FE.findComponent(clip, ['Internal Volume Stereo', 'Internal Volume Mono', 'Internal Volume 51', 'Volume'], ['Volume']);
    return FE.findProp(comp, ['Level', 'N\u00edvel', 'Nivel', 'Niveau', 'Pegel'], 1);
  };
})();
