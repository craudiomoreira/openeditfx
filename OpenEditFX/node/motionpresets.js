/*
 * motionpresets.js — biblioteca de Motion Presets (animações de entrada/saída no clipe).
 *
 * Cada preset é uma sequência .prproj com uma camada de ajuste animada (escala, rotação,
 * blur, glitch...) + um .gif de preview com o mesmo nome. Variantes de entrada e saída
 * pelo sufixo _IN / _OUT:
 *   <raiz>/Blur/Blur 01/Blur 01_IN.prproj  + Blur 01_IN.gif
 *   <raiz>/Blur/Blur 01/Blur 01_OUT.prproj + Blur 01_OUT.gif
 * Categoria = primeira pasta abaixo da raiz. Um card por preset, com IN e/ou OUT.
 *
 * Raízes reconhecidas sozinhas dentro de <plugin>/packs/:
 *   packs/motion/  e qualquer pasta com "motion preset" no nome (ex.: "Motion Presets").
 */
'use strict';
const fs = require('fs');
const path = require('path');

const PREVIEW_EXT = ['.gif', '.webm', '.mp4', '.mov', '.png', '.jpg', '.jpeg'];
const IS_MOTION = /^motion$|motion\s*presets?|presets?\s*de\s*movimento/i;
const SKIP_DIR = /^(motion graphics template media|adobe premiere pro auto-save|\.|__macosx)/i;

function rootsIn(packsRoot) {
  let list = [];
  try { list = fs.readdirSync(packsRoot, { withFileTypes: true }); } catch (e) { return []; }
  return list.filter(d => d.isDirectory() && (IS_MOTION.test(d.name) || require('./packdirs').kindOf(d.name) === 'motion')).map(d => path.join(packsRoot, d.name));
}

function walk(dir, depth, out) {
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  list.forEach(d => {
    if (SKIP_DIR.test(d.name)) return;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { if (depth < 6) walk(p, depth + 1, out); }
    else out.push(p);
  });
  return out;
}

/** -> [{ id, name, category, root, in: {file, preview}, out: {file, preview}, other: [...] }] */
function scan(roots) {
  const items = {};
  (roots || []).forEach(root => {
    if (!root || !fs.existsSync(root)) return;
    const files = walk(root, 0, []);
    const previews = {};
    files.forEach(f => { const e = path.extname(f).toLowerCase(); if (PREVIEW_EXT.includes(e)) { const k = f.slice(0, -e.length).toLowerCase(); if (!previews[k] || e === '.gif' || e === '.webm' || e === '.mp4') previews[k] = f; } });
    files.filter(f => path.extname(f).toLowerCase() === '.prproj').forEach(f => {
      const stem = path.basename(f, path.extname(f));
      const m = /^(.*?)[\s_\-]+(in|out)$/i.exec(stem);
      const base = (m ? m[1] : stem).trim();
      const kind = m ? m[2].toLowerCase() : 'in';
      const rel = path.relative(root, f).split(path.sep);
      const category = rel.length > 1 ? rel[0] : 'Outros';
      const pv = previews[f.slice(0, -'.prproj'.length).toLowerCase()] || null;
      if (!m && !pv) return;   // projeto solto sem preview (ex.: Untitled.prproj de trabalho)
      const id = path.join(path.dirname(f), base).toLowerCase();
      const it = items[id] || (items[id] = { id: path.join(path.dirname(f), base), name: base, category, root });
      if (it[kind]) return;
      it[kind] = { file: f, preview: pv };
    });
  });
  return Object.values(items).sort((a, b) => a.category === b.category
    ? a.name.localeCompare(b.name, undefined, { numeric: true })
    : a.category.localeCompare(b.category, undefined, { numeric: true }));
}

module.exports = { rootsIn, scan, IS_MOTION };
