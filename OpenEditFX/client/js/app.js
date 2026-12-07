/* app.js — navegação, busca global, rodapé, inicialização */
var Views = window.Views || {};

var TOOLS = [
  { id: 'autoedit', icon: 'bolt', view: 'autoedit', kw: 'auto edit automático automatico editar tudo' },
  { id: 'silence', icon: 'silence', view: 'silence', kw: 'silêncio silencio silence pausa respiro remove' },
  { id: 'retakes', icon: 'repeat', view: 'retakes', kw: 'tomada tomadas repetida repetidas repetição retake retakes erro errei recomeçar frase repetida take' },
  { id: 'broll', icon: 'image', view: 'broll', kw: 'b-roll broll imagens de apoio imagem apoio cobertura insert inserir vídeo video pasta stock cutaway' },
  { id: 'cuts', icon: 'scissors', view: 'cuts', kw: 'corte cortes cut auto cut cena scene frase' },
  { id: 'sfxlib', icon: 'music', view: 'sfx', kw: 'sfx efeitos sonoros sound biblioteca library whoosh hit impact glitch' },
  { id: 'sfxauto', icon: 'bolt', view: 'sfx', sub: 'auto', kw: 'sfx auto sincronizar sync automático' },
  { id: 'captions', icon: 'captions', view: 'captions', kw: 'legenda legendas caption captions subtitle animated' },
  { id: 'srt', icon: 'upload', view: 'captions', sub: 'srt', kw: 'srt importar import caption legenda' },
  { id: 'mogrtlib', icon: 'mogrt', view: 'captions', sub: 'mogrt', kw: 'mogrt template gráfico motion graphics título title library caption' },
  { id: 'transcribe', icon: 'mic', view: 'transcribe', kw: 'transcrever transcrição transcribe srt texto caption premiere' },
  { id: 'ducking', icon: 'duck', view: 'audio', kw: 'ducking música musica voz volume abaixar' },
  { id: 'normalize', icon: 'level', view: 'audio', sub: 'normalize', kw: 'normalizar normalize volume ganho loudness' },
  { id: 'sync', icon: 'sync', view: 'sync', kw: 'sincronizar sincronização sync multicam multicâmera multicamera câmeras cameras áudio externo gravador forma de onda waveform pluraleyes alinhar' },
  { id: 'motion', icon: 'motion', view: 'motion', kw: 'motion presets animação entrada saída in out zoom rotação rotation blur glitch shake flicker escala posição clipe' },
  { id: 'textanim', icon: 'title', view: 'textanim', kw: 'animação de texto animacao text animation texto animado mogrt decode fade position scale skew tracking título titulo' },
  { id: 'presets', icon: 'transition', view: 'presets', sub: 'library', kw: 'presets efeitos effects pack transição transition glitch shake vhs zoom look color grade fx' },
  { id: 'dynamic', icon: 'motion', view: 'presets', sub: 'motion', kw: 'zoom punch shake pan rotação speed blur dinâmica motion movimento' },
  { id: 'clone', icon: 'clone', view: 'presets', sub: 'clone', kw: 'clonar copiar colar estilo clone copy paste style' }
];

var NAV = [
  ['all', 'grid'], ['favorites', 'star'], ['autoedit', 'bolt'], ['silence', 'silence'], ['retakes', 'repeat'], ['cuts', 'scissors'], ['broll', 'image'], ['sfx', 'music'],
  ['captions', 'captions'], ['transcribe', 'mic'], ['audio', 'wave'], ['sync', 'sync'], ['motion', 'motion'], ['textanim', 'title'], ['presets', 'transition'], ['settings', 'gear']
];

var App = {
  view: 'autoedit', sub: null, query: '', seq: null,

  init: function () {
    S.init(); Fav.init();
    I18N.set(S.v.language || 'pt-BR');
    document.documentElement.setAttribute('data-theme', S.v.theme || 'dark');
    $('#brandMark').innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M13.5 2 5 13.5h6.2L10 22l9-12.2h-6.4z" fill="#FFAA00"/></svg>';
    $('#searchIcon').innerHTML = icon('search');
    $('#settingsBtn').innerHTML = icon('gear');
    $('#storeBtn').innerHTML = icon('external');
    Lib.load();
    // lista de fontes instaladas em segundo plano (troca de fonte e aviso de fonte que falta)
    setTimeout(function () { try { if (Engine && Engine.fonts) Engine.fonts(); } catch (e) {} }, 2500);
    this.chrome();
    var self = this;
    $('#search').addEventListener('input', debounce(function () { self.query = this.value.trim(); self.render(); }, 140));
    $('#search').addEventListener('keydown', function (e) { if (e.key === 'Escape') { this.value = ''; self.query = ''; self.render(); } });
    $('#langBtn').addEventListener('click', function () {
      var i = I18N.LANGS.findIndex(function (l) { return l.code === I18N.lang(); });
      var next = I18N.LANGS[(i + 1) % I18N.LANGS.length].code;
      S.set({ language: next }); I18N.set(next); self.chrome(); self.render();
    });
    $('#settingsBtn').addEventListener('click', function () { self.go('settings'); });
    $('#storeBtn').addEventListener('click', function () { Links.repo(); });
    $('#fTranscribe').addEventListener('click', function () { self.go('transcribe', 'start'); });
    $('#fSrt').addEventListener('click', function () { self.go('captions', 'srt'); });
    $('#fCaptions').addEventListener('click', function () { self.go('captions'); });
    $('#trackPill').addEventListener('click', function () { self.go('sfx', 'auto'); });
    $('#vPill').addEventListener('click', function () { self.refreshSeq(); });
    if (!IN_CEP) toast('warn', t('msg.demo'), t('msg.demoSub'), 8000);
    else if (!Engine) toast('err', t('err.NO_ENGINE'));
    this.render();
    this.refreshSeq();
    setInterval(function () { if (!document.hidden && !Busy.on) self.refreshSeq(); }, 3000);
    // indexação incremental em segundo plano (só arquivos novos)
    setTimeout(function () { Lib.scan('sfx', null, true).then(function () { return Lib.scan('mogrt', null, true); }); }, 600);
  },

  chrome: function () {
    var self = this;
    $('#search').placeholder = t('search.placeholder');
    $('#langBtn').textContent = (I18N.LANGS.find(function (l) { return l.code === I18N.lang(); }) || {}).short || 'PT';
    $('#fTranscribe').innerHTML = icon('mic') + esc(t('footer.transcribe'));
    $('#fSrt').innerHTML = icon('upload') + esc(t('footer.importSrt'));
    $('#fCaptions').innerHTML = icon('captions') + esc(t('footer.captions'));
    var nav = $('#nav');
    nav.innerHTML = NAV.map(function (n) { var l = t('nav.' + n[0]); return '<button class="tab" data-v="' + n[0] + '" aria-label="' + esc(l) + '" data-tip="' + esc(l) + '">' + icon(n[1]) + '<span class="tl">' + esc(l) + '</span></button>'; }).join('');
    $$('.tab', nav).forEach(function (b) { b.addEventListener('click', function () { self.go(b.getAttribute('data-v')); }); });
    this.markNav();
  },
  markNav: function () {
    var v = this.view;
    $$('.tab', $('#nav')).forEach(function (b) { b.classList.toggle('on', !App.query && b.getAttribute('data-v') === v); });
    var on = $('.tab.on', $('#nav')); if (on && on.scrollIntoViewIfNeeded) on.scrollIntoViewIfNeeded(false);
  },

  go: function (view, sub) {
    if (Busy.on && view !== this.view) { toast('warn', t('msg.busy')); return; }
    Player.stop();
    this.view = view; this.sub = sub || null;
    if (this.query) { this.query = ''; $('#search').value = ''; }
    this.render();
  },

  render: function () {
    var main = $('#main');
    if (Busy.on && main.firstElementChild && main.firstElementChild.getAttribute('data-view') === this.view && !this.query) return;
    Player.stop();
    var root = document.createElement('div');
    root.className = 'view';
    root.setAttribute('data-view', this.query ? 'search' : this.view);
    main.innerHTML = '';
    main.appendChild(root);
    main.scrollTop = 0;
    try {
      if (this.query) Views.search.render(root, this.query);
      else if (this.view === 'all' || this.view === 'favorites') Views.home.render(root, this.view === 'favorites');
      else Views[this.view].render(root, this.sub);
    } catch (e) { console.error(e); root.innerHTML = W.empty(t('err.UNKNOWN'), String(e.message || e)); }
    this.sub = null;
    this.markNav();
    if (window.Undo) Undo.paint();
  },

  onLibrary: function (kind) {
    var v = Views[this.view];
    if (v && v.onLibrary && !Busy.on) v.onLibrary(kind);
  },

  refreshSeq: function () {
    var self = this;
    return Host.call('seqInfo').then(function (s) {
      self.seq = s;
      var el = $('#seqInfo');
      if (!s) { el.innerHTML = esc(t('footer.noSeq')); }
      else el.innerHTML = '<b>' + esc(s.name) + '</b> · ' + s.width + '×' + s.height + ' · ' + s.fps + ' fps · ' + fmtDur(s.duration);
      el.title = el.textContent;
      var sfx = s ? s.audio.filter(function (a) { return String(a.name).toLowerCase() === String(S.v.sfxTrackName || 'SFX').toLowerCase(); })[0] : null;
      $('#trackPill').textContent = sfx ? 'A' + (sfx.index + 1) + ' ' + (S.v.sfxTrackName || 'SFX') : 'TRACK';
      $('#vPill').textContent = s ? 'V' + s.video.length : 'V–';
      return s;
    }).catch(function () { $('#seqInfo').textContent = IN_CEP ? t('footer.noSeq') : t('msg.demo'); });
  }
};

/* ---------- busca global ---------- */
Views.search = {
  render: function (root, q) {
    var nq = q.toLowerCase();
    var tools = TOOLS.filter(function (x) { return (t('tool.' + x.id) + ' ' + t('tool.' + x.id + '.d') + ' ' + x.kw).toLowerCase().indexOf(nq) >= 0; });
    var sfx = Lib.sfx.filter(function (f) { return (f.name + ' ' + f.category + ' ' + (f.tags || []).join(' ')).toLowerCase().indexOf(nq) >= 0; }).slice(0, 40);
    var mg = Lib.mogrt.filter(function (f) { return (f.name + ' ' + (f.title || '') + ' ' + f.category).toLowerCase().indexOf(nq) >= 0; }).slice(0, 12);
    var html = '';
    var pc = Views.presets.searchCount(q);
    if (tools.length) html += '<div class="section-title">' + t('search.tools') + '</div><div class="tools">' + tools.map(Views.home.toolCard).join('') + '</div>';
    if (sfx.length) html += '<div class="section-title">' + t('search.sfx') + ' (' + sfx.length + ')</div><div class="list" style="max-height:none">' + sfx.map(function (f) {
      return '<div class="li"><button class="play" data-play="' + esc(f.path) + '">' + icon('play') + '</button><span class="nm">' + esc(f.name) + '</span><span class="tag">' + esc(t('cat.' + f.category)) + '</span><button class="x" data-add="' + esc(f.path) + '" data-tip-key="sfx.addTimeline">' + icon('plus') + '</button></div>';
    }).join('') + '</div>';
    if (mg.length) html += '<div class="section-title">' + t('search.mogrt') + '</div><div class="mgrid">' + mg.map(Views.captions.mogrtCard).join('') + '</div>';
    if (pc) html += '<div class="section-title">' + t('nav.presets') + ' (' + pc + ')</div><div class="btns">' + Views.presets.linkCard(t('pfx.openSearch', { n: pc, q: q })) + '</div>';
    if (!html) html = W.empty(t('search.none', { q: q }), t('search.noneSub'));
    root.innerHTML = html;
    Views.home.bind(root);
    $$('[data-pfx-open]', root).forEach(function (b) { b.onclick = function () { Views.presets.open(q, false); }; });
    $$('[data-play]', root).forEach(function (b) { b.addEventListener('click', function () { Player.toggle(b.getAttribute('data-play'), b); }); });
    $$('[data-add]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var f = Lib.sfx.find(function (x) { return x.path === b.getAttribute('data-add'); });
        Host.call('placeAtPlayhead', { paths: [{ path: f.path, duration: f.duration }], gainDb: S.v.sfxGainDb, trackName: S.v.sfxTrackName }).then(function (r) { toast('ok', t('sfx.added', { n: r.placed })); App.refreshSeq(); }).catch(showError);
      });
    });
    $$('.mg', root).forEach(function (el) {
      el.addEventListener('dblclick', function () { Host.call('mogrtAtPlayhead', { mogrt: el.getAttribute('data-path') }).then(function () { toast('ok', t('mogrt.applied')); }).catch(showError); });
    });
  }
};

document.addEventListener('DOMContentLoaded', function () { App.init(); });
