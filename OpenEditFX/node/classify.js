/*
 * classify.js — classifica SFX em categorias pelo nome do arquivo e das pastas.
 * As regras são em ordem: a primeira que bater define a categoria principal;
 * todas as que baterem viram tags (ajuda na busca).
 */
'use strict';

const CATEGORIES = ['whoosh', 'hit', 'impact', 'rise', 'transition', 'bassdrop', 'click', 'glitch', 'pop', 'swoosh', 'ui', 'cinematic'];

// [categoria, regex] — testado contra "pasta/subpasta/nome" normalizado
const RULES = [
  ['bassdrop', /\b(bass ?drop|drop|sub ?drop|808|bass impact|bass hit|bass_)/],
  ['glitch', /(glitch|digital havoc|havoc|chaos|static|tv channel|channel|distort|bitcrush|data|malfunction|stutter|error)/],
  ['rise', /(riser|rise|rising|sweller|swell|uplifter|upper|build ?up|reverse|tension)/],
  ['impact', /(impact|explosion|explode|boom|slam|thud|rumble|quake|braam|crash)/],
  ['hit', /(\bhit|hits\b|punch|kick|smack|knock|strike|swish hit|stab)/],
  ['pop', /(\bpop|bubble|pluck|blip|flash pop|camera flash)/],
  ['click', /(click|snap|tick|tap|button|mouse|switch|camera snap|shutter|slide change|gate)/],
  ['ui', /(\bui\b|interface|notification|beep|scrub|dial|rewind|forward|tape|tuning|spindle|laser|scan|computer|type|keyboard)/],
  ['swoosh', /(swoosh|swish|swipe|whip|spin)/],
  ['whoosh', /(whoosh|woosh|fly ?by|flyby|pass ?by|zoom|air|wind)/],
  ['transition', /(transition|sweep|wobble|twirl|warp|morph|shift|down|film ?gate|projector|transform)/],
  ['cinematic', /(cinematic|trailer|epic|drone|atmos|ambient|hit cine|horn|deep|heavenly|magical|chant)/]
];

function norm(s) {
  return String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/* relPath: caminho relativo à raiz da biblioteca, com "/" */
function classify(relPath) {
  const parts = String(relPath).split(/[\\/]/);
  const file = parts.pop();
  const folder = parts.join(' / ');
  const nf = norm(file), nd = norm(folder);
  const tags = new Set();
  let cat = null;
  // 1º tenta pelo nome do arquivo, 2º pelas pastas
  for (const src of [nf, nd]) {
    for (const [c, re] of RULES) {
      if (re.test(src)) { tags.add(c); if (!cat) cat = c; }
    }
    if (cat && src === nf) {
      // arquivo com nome genérico (ex.: "Chaos_1") deixa a pasta confirmar
      break;
    }
  }
  // pasta tem prioridade quando o arquivo é só "nome_numero"
  if (/^[a-z ]+ ?\d*$/.test(nf) && nd) {
    for (const [c, re] of RULES) if (re.test(nd)) { cat = c; break; }
  }
  // tokens extras para busca
  nf.split(' ').concat(nd.split(/[ /]+/)).forEach(t => { if (t && t.length > 2 && !/^\d+$/.test(t)) tags.add(t); });
  return { category: cat || 'cinematic', tags: Array.from(tags).slice(0, 16), guessed: !cat };
}

/* Nome amigável: "Swish_Hit_12.wav" -> "Swish Hit 12" */
function prettyName(file) {
  return String(file).replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

module.exports = { CATEGORIES, classify, prettyName, norm };
