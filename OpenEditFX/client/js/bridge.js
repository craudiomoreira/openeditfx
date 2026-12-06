/*
 * bridge.js — ponte painel ⇄ Premiere (ExtendScript) e painel ⇄ motor Node.
 *   Host.call('fn', {args})  -> Promise(data)   (rejeita com Error{code})
 *   Engine                   -> require('../node/index.js') já inicializado
 * Fora do Premiere (abrindo index.html no navegador) entra um modo de demonstração.
 */
var CS = new CSInterface();
var IN_CEP = !!window.__adobe_cep__;

var Host = (function () {
  var queue = Promise.resolve();
  /*
   * Carrega o ExtendScript com o caminho real da extensão antes de qualquer chamada.
   * (o $.fileName do script do manifesto não é confiável no CEP)
   */
  if (IN_CEP) {
    queue = new Promise(function (resolve) {
      var hostDir = CS.getSystemPath(SystemPath.EXTENSION).replace(/\\/g, '/') + '/host';
      var script = 'try{' +
        'if (typeof FE === "undefined" || !FE.load) { $.evalFile(new File(' + JSON.stringify(hostDir + '/main.jsx') + ')); }' +
        'FE.load(' + JSON.stringify(hostDir) + ');' +
        '}catch(e){ "LOAD_ERROR: " + e + " (linha " + e.line + ")"; }';
      CS.evalScript(script, function (res) {
        Host.loadResult = res;
        try { var r = JSON.parse(res); if (!r.ok) console.error('[OpenEditFX] host load', r.failed); }
        catch (e) { console.error('[OpenEditFX] host load', res); }
        resolve();
      });
    });
  }
  function raw(fn, args) {
    return new Promise(function (resolve, reject) {
      var payload = JSON.stringify(JSON.stringify(args || {}));
      CS.evalScript('FE.call(' + JSON.stringify(fn) + ',' + payload + ')', function (res) {
        if (!res || res === 'EvalScript error.' || res === 'undefined') {
          var e = new Error('HOST_NOT_READY'); e.code = 'HOST_NOT_READY'; return reject(e);
        }
        var r;
        try { r = JSON.parse(res); } catch (err) { var e2 = new Error('HOST_ERROR'); e2.code = 'HOST_ERROR'; e2.detail = res; return reject(e2); }
        if (r.ok) resolve(r.data);
        else { var e3 = new Error(r.error); e3.code = r.error; e3.detail = r.detail; reject(e3); }
      });
    });
  }
  /* chamadas em fila: o ExtendScript é single-thread, evita corridas */
  function call(fn, args) {
    if (!IN_CEP) return DevMock.host(fn, args);
    var p = queue.then(function () { return raw(fn, args); });
    queue = p.catch(function () {});
    return p;
  }
  return { call: call };
})();

var Engine = null;
(function initEngine() {
  if (IN_CEP && typeof require === 'function') {
    try {
      var path = require('path');
      var ext = CS.getSystemPath(SystemPath.EXTENSION);
      Engine = require(path.join(ext, 'node', 'index.js')).init(ext, CS.getSystemPath(SystemPath.USER_DATA));
    } catch (e) { console.error('[OpenEditFX] Node engine', e); }
  }
})();

/* Links de data/config.json (página do projeto / reportar problema) */
var Links = {
  get: function () {
    var def = { repoUrl: 'https://github.com/craudiomoreira/openeditfx', issuesUrl: 'https://github.com/craudiomoreira/openeditfx/issues' };
    try { if (Engine && Engine.config) return Object.assign(def, Engine.config()); } catch (e) {}
    return def;
  },
  open: function (url) {
    if (!url) return;
    if (window.cep && cep.util && cep.util.openURLInDefaultBrowser) cep.util.openURLInDefaultBrowser(url);
    else window.open(url, '_blank');
  },
  repo: function () { Links.open(Links.get().repoUrl); },
  issues: function () { Links.open(Links.get().issuesUrl); }
};

/* Converte caminho local em URL file:// (para <audio>/<img>) */
function fileUrl(p) {
  if (!p) return '';
  var s = String(p).replace(/\\/g, '/');
  if (!/^\//.test(s)) s = '/' + s;
  return 'file://' + s.split('/').map(function (seg, i) { return i === 1 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg); }).join('/');
}

/* Diálogo nativo de arquivo/pasta (CEP), com fallback para o ExtendScript */
function pickPath(opts) {
  opts = opts || {};
  if (window.cep && cep.fs && cep.fs.showOpenDialogEx) {
    var r = cep.fs.showOpenDialogEx(!!opts.multiple, !!opts.folder, opts.title || '', opts.initial || '', opts.types || []);
    if (r && r.data && r.data.length) return Promise.resolve(opts.multiple ? r.data : r.data[0]);
    return Promise.resolve(null);
  }
  return Host.call(opts.folder ? 'pickFolder' : 'pickFile', { title: opts.title, ext: (opts.types || []).join('|') });
}

/* -------- modo demonstração (fora do Premiere) -------- */
var DevMock = {
  seq: { name: 'Vídeo Principal', id: 'demo', width: 1080, height: 1920, fps: 29.97, duration: 312.4, inPoint: 0, outPoint: 312.4, cti: 0,
    video: [{ index: 0, name: 'Video 1', clips: 14 }, { index: 1, name: 'Video 2', clips: 3 }],
    audio: [{ index: 0, name: 'Voz', clips: 14 }, { index: 1, name: 'Música', clips: 1 }, { index: 2, name: 'SFX', clips: 0 }] },
  host: function (fn) {
    var d = { seqInfo: DevMock.seq, guessTracks: { voice: 0, music: 1 }, ping: { app: 'demo' } };
    return new Promise(function (res, rej) {
      setTimeout(function () {
        if (fn in d) return res(d[fn]);
        var e = new Error('HOST_NOT_READY'); e.code = 'HOST_NOT_READY'; rej(e);
      }, 60);
    });
  }
};
