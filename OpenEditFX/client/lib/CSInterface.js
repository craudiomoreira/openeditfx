/*
 * CSInterface mínimo (subconjunto da biblioteca oficial da Adobe usado pelo OpenEdit FX).
 * Se preferir, substitua pelo CSInterface.js oficial (github.com/Adobe-CEP/CEP-Resources) — a API é compatível.
 */
(function (g) {
  var SystemPath = { USER_DATA: 'userData', COMMON_FILES: 'commonFiles', MY_DOCUMENTS: 'myDocuments', APPLICATION: 'application', EXTENSION: 'extension', HOST_APPLICATION: 'hostApplication' };
  function CSInterface() {}
  CSInterface.prototype.evalScript = function (script, cb) {
    if (g.__adobe_cep__) g.__adobe_cep__.evalScript(script, cb || function () {});
    else if (cb) setTimeout(function () { cb('EvalScript error.'); }, 0);
  };
  CSInterface.prototype.getSystemPath = function (type) {
    if (!g.__adobe_cep__) return '';
    var p = decodeURI(g.__adobe_cep__.getSystemPath(type));
    var win = navigator.platform.indexOf('Win') >= 0;
    if (win) p = p.replace('file:///', ''); else p = p.replace('file://', '');
    return p;
  };
  CSInterface.prototype.getHostEnvironment = function () { return g.__adobe_cep__ ? JSON.parse(g.__adobe_cep__.getHostEnvironment()) : null; };
  CSInterface.prototype.addEventListener = function (type, listener) { if (g.__adobe_cep__) g.__adobe_cep__.addEventListener(type, listener); };
  CSInterface.prototype.openURLInDefaultBrowser = function (url) { if (g.cep && g.cep.util) g.cep.util.openURLInDefaultBrowser(url); else g.open(url); };
  CSInterface.prototype.requestOpenExtension = function (id, params) { if (g.__adobe_cep__) g.__adobe_cep__.requestOpenExtension(id, params || ''); };
  g.CSInterface = CSInterface;
  g.SystemPath = SystemPath;
})(window);
