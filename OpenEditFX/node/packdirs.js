/*
 * packdirs.js — nomes aceitos para as pastas dentro de <plugin>/packs/.
 * O usuário pode colar a pasta "Packs" organizada do jeito dele:
 *   Moght / Mogrt / Motion Graphics Templates   -> biblioteca MOGRT (legendas, títulos)
 *   Sound Effects / SFX / Efeitos Sonoros        -> biblioteca de SFX
 *   Presets                                      -> packs de efeitos (.prproj)
 *   Text Animation / textanim                    -> animações de texto
 *   Motion Presets / motion                      -> motion presets
 *   LUTs Color / LUTs                            -> ignorada (não vira pack de Presets)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const norm = n => String(n).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s_\-.]+/g, ' ').trim();
const KINDS = {
  mogrt: /^(mogrts?|moghts?|mogths?|motion graphics templates?|templates? mogrt|graficos essenciais|essential graphics)$/,
  sfx: /^(sfx|sound ?fx|sound effects?|sounds?|efeitos sonoros|sons|audio fx)$/,
  presets: /^(presets?|effect presets?|packs de efeitos|efeitos)$/,
  textanim: /^(textanim|text ?anim(ation)?s?|animacao de texto|animacoes de texto)$/,
  motion: /^(motion|motion presets?|presets de movimento)$/,
  lut: /^(luts?|luts? colou?rs?|colou?r luts?|luts? de cor|luts? cor|lut packs?|color grading luts?)$/
};

function kindOf(name) {
  const n = norm(name);
  for (const k of Object.keys(KINDS)) if (KINDS[k].test(n)) return k;
  return null;
}

/** pastas de packs/ do tipo pedido (pode haver mais de uma: "sfx" e "Sound Effects") */
function dirsOf(packsRoot, kind) {
  let list = [];
  try { list = fs.readdirSync(packsRoot, { withFileTypes: true }); } catch (e) { return []; }
  return list.filter(d => d.isDirectory() && d.name[0] !== '.' && kindOf(d.name) === kind).map(d => path.join(packsRoot, d.name));
}

module.exports = { kindOf, dirsOf, norm };
