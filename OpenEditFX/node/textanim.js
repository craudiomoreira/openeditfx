/*
 * textanim.js — biblioteca de animações de texto (MOGRTs com o efeito no texto).
 *
 * Reconhece sozinho, dentro de <plugin>/packs/:
 *   packs/textanim/                 (nome padrão)
 *   qualquer pasta com "text anim" / "animação de texto" no nome (ex.: "TEXT  ANIMATION")
 * Estrutura livre; a do pack do usuário é:
 *   mogrt/Decode 1.mogrt                 o que é aplicado
 *   Preview/Decode/Decode 1.webm         só para ver a animação (o nome liga os dois)
 * Categoria = pasta do preview ("Decode"), senão a pasta do .mogrt, senão o nome sem o número.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const scanner = require('./scanner');

const PREVIEW_EXT = ['.webm', '.mp4', '.mov', '.m4v', '.gif'];
const IS_TEXTANIM = /^text.?anim|text\s*animation|anima[cç][aã]o\s*de\s*texto|anima[cç][oõ]es\s*de\s*texto/i;

const key = n => path.basename(n, path.extname(n)).toLowerCase().replace(/\s+/g, ' ').trim();
const SKIP_FOLDER = /^(mogrts?|previews?|videos?|thumbs?|thumbnails?)$/i;

/** pastas de animação de texto dentro de packs/ */
function rootsIn(packsRoot) {
  const out = [];
  let list = [];
  try { list = fs.readdirSync(packsRoot, { withFileTypes: true }); } catch (e) { return out; }
  list.forEach(d => {
    if (!d.isDirectory() || d.name[0] === '.') return;
    if (d.name.toLowerCase() === 'textanim' || IS_TEXTANIM.test(d.name) || require('./packdirs').kindOf(d.name) === 'textanim') out.push(path.join(packsRoot, d.name));
  });
  return out;
}

function categoryOf(rel, previewRel) {
  const pick = r => {
    if (!r) return '';
    const parts = r.split('/').slice(0, -1).filter(p => !SKIP_FOLDER.test(p));
    return parts.length ? parts[parts.length - 1] : '';
  };
  return pick(previewRel) || pick(rel) || path.basename(rel, path.extname(rel)).replace(/[\s_-]*\d+$/, '').trim() || 'Outros';
}

/**
 * Indexa as raízes. prev: índice anterior (reaproveita quem não mudou).
 * -> { files: { path: item }, total, added, removed }
 */
async function scan(roots, prev, mogrtLib, cacheDir, opts) {
  opts = opts || {};
  const r = await scanner.scanMogrt(roots, prev || {}, mogrtLib, cacheDir, opts);
  // previews de cada raiz, pelo nome
  const previews = {};
  for (const root of roots) {
    if (!root || !fs.existsSync(root)) continue;
    const list = await scanner.walk(root, PREVIEW_EXT, opts);
    list.forEach(p => { const k = key(p); if (!previews[k]) previews[k] = { path: p, rel: path.relative(root, p).split(path.sep).join('/') }; });
  }
  Object.values(r.files).forEach(f => {
    const pv = previews[key(f.path)];
    f.preview = pv ? pv.path : null;
    f.name = path.basename(f.path, path.extname(f.path));
    f.category = categoryOf(f.rel, pv && pv.rel);
    f.textField = (f.textFields || [])[0] || '';
  });
  return r;
}

module.exports = { rootsIn, scan, categoryOf, IS_TEXTANIM };
