/* Todos / Favoritos */
var Views = window.Views = window.Views || {};
Views.home = {
  toolCard: function (x) {
    return '<div class="tool' + (x.id === 'autoedit' ? ' hero' : '') + '" role="button" tabindex="0" data-go="' + x.view + '" data-sub="' + (x.sub || '') + '">' +
      starBtn('tool', x.id) + '<div class="ti">' + icon(x.icon) + esc(t('tool.' + x.id)) + '</div><p>' + esc(t('tool.' + x.id + '.d')) + '</p></div>';
  },
  bind: function (root) {
    $$('.tool', root).forEach(function (el) {
      var go = function () { App.go(el.getAttribute('data-go'), el.getAttribute('data-sub') || null); };
      el.addEventListener('click', go);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    });
  },
  render: function (root, favOnly) {
    if (!favOnly) {
      root.innerHTML = '<p class="lead">' + esc(t('home.lead')) + '</p><div class="tools">' + TOOLS.map(this.toolCard).join('') + '</div>';
      this.bind(root);
      return;
    }
    var tools = TOOLS.filter(function (x) { return Fav.has('tool', x.id); });
    var sfx = Lib.sfx.filter(function (f) { return Fav.has('sfx', f.path); });
    var mg = Lib.mogrt.filter(function (f) { return Fav.has('mogrt', f.path); });
    var mo = (Views.dynamic.PRESETS || []).filter(function (p) { return Fav.has('motion', p[0]); });
    var html = '';
    if (tools.length) html += '<div class="section-title">' + t('search.tools') + '</div><div class="tools">' + tools.map(this.toolCard).join('') + '</div>';
    var pf = Views.presets.favCount();
    if (pf) html += '<div class="section-title">' + t('nav.presets') + '</div><div class="btns">' + Views.presets.linkCard(t('pfx.openFav', { n: pf })) + '</div>';
    if (mo.length) html += '<div class="section-title">' + t('pfx.motion') + '</div><div class="presets">' + mo.map(Views.dynamic.presetBtn).join('') + '</div>';
    if (sfx.length) html += '<div class="section-title">' + t('search.sfx') + '</div><div class="list" style="max-height:none">' + sfx.map(function (f) {
      return '<div class="li"><button class="play" data-play="' + esc(f.path) + '">' + icon('play') + '</button><span class="nm">' + esc(f.name) + '</span><span class="tag">' + esc(t('cat.' + f.category)) + '</span>' + starBtn('sfx', f.path, 'inline') + '</div>';
    }).join('') + '</div>';
    if (mg.length) html += '<div class="section-title">' + t('search.mogrt') + '</div><div class="mgrid">' + mg.map(Views.captions.mogrtCard).join('') + '</div>';
    if (!html) html = W.empty(t('fav.empty'), t('fav.emptySub'));
    root.innerHTML = html;
    this.bind(root);
    $$('[data-play]', root).forEach(function (b) { b.addEventListener('click', function () { Player.toggle(b.getAttribute('data-play'), b); }); });
    Views.dynamic.bindPresets(root);
    $$('[data-pfx-open]', root).forEach(function (b) { b.onclick = function () { Views.presets.open('', true); }; });
  }
};
