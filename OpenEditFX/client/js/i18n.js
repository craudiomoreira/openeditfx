/* i18n — carrega /locales/<idioma>.json (pt-BR, en-US, es-ES) */
var I18N = (function () {
  var dict = {}, base = {}, lang = 'pt-BR';
  var LANGS = [{ code: 'pt-BR', short: 'PT', name: 'Português' }, { code: 'en-US', short: 'EN', name: 'English' }, { code: 'es-ES', short: 'ES', name: 'Español' }];

  function load(code) {
    var rel = '../locales/' + code + '.json';
    try {
      if (typeof require === 'function' && window.__adobe_cep__) {
        var path = require('path');
        var root = new CSInterface().getSystemPath(SystemPath.EXTENSION);
        return JSON.parse(require('fs').readFileSync(path.join(root, 'locales', code + '.json'), 'utf8'));
      }
      var x = new XMLHttpRequest();
      x.open('GET', rel, false); x.send(null);
      return JSON.parse(x.responseText);
    } catch (e) { console.error('[i18n]', code, e); return {}; }
  }
  function set(code) {
    if (!LANGS.some(function (l) { return l.code === code; })) code = 'pt-BR';
    lang = code;
    if (!base['app.name']) base = load('pt-BR');
    dict = code === 'pt-BR' ? base : load(code);
    document.documentElement.lang = code;
  }
  function t(key, vars) {
    var s = dict[key];
    if (s === undefined) s = base[key];
    if (s === undefined) return key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return s;
  }
  return { set: set, t: t, lang: function () { return lang; }, LANGS: LANGS, has: function (k) { return dict[k] !== undefined || base[k] !== undefined; } };
})();
var t = I18N.t;
