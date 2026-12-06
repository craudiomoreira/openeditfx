/*
 * scanner.js — varre pastas de SFX e MOGRT de forma assíncrona e incremental.
 * - Primeira vez: indexa tudo.
 * - Depois: só lê cabeçalho de arquivos novos/alterados (compara tamanho+mtime).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const wav = require('./wav');
const { classify, prettyName } = require('./classify');

const AUDIO_EXT = ['.wav', '.mp3', '.aif', '.aiff', '.m4a'];
const MOGRT_EXT = ['.mogrt'];
const tick = () => new Promise(r => setImmediate(r));

/* Lista recursiva assíncrona; ignora pastas ocultas / de sistema */
async function walk(root, exts, opts = {}) {
  const out = [];
  const stack = [root];
  let n = 0;
  while (stack.length) {
    if (opts.signal && opts.signal.cancelled) throw new Error('CANCELLED');
    const dir = stack.pop();
    let entries;
    try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch (e) { continue; }
    for (const d of entries) {
      if (d.name[0] === '.' || d.name === '__MACOSX' || d.name === '$RECYCLE.BIN') continue;
      const p = path.join(dir, d.name);
      if (d.isDirectory()) stack.push(p);
      else if (exts.includes(path.extname(d.name).toLowerCase())) out.push(p);
    }
    if (++n % 40 === 0) { if (opts.onProgress) opts.onProgress({ phase: 'list', found: out.length }); await tick(); }
  }
  return out;
}

/* Duração de MP3 (CBR/VBR com cabeçalho Xing) — estimativa rápida pelo 1º frame */
function mp3Duration(file, size) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(Math.min(size, 64 * 1024));
    fs.readSync(fd, buf, 0, buf.length, 0);
    let o = 0;
    if (buf.toString('ascii', 0, 3) === 'ID3') o = 10 + ((buf[6] & 0x7f) << 21 | (buf[7] & 0x7f) << 14 | (buf[8] & 0x7f) << 7 | (buf[9] & 0x7f));
    for (; o < buf.length - 4; o++) if (buf[o] === 0xff && (buf[o + 1] & 0xe0) === 0xe0) break;
    if (o >= buf.length - 4) return null;
    const ver = (buf[o + 1] >> 3) & 3, layer = (buf[o + 1] >> 1) & 3, bi = buf[o + 2] >> 4, si = (buf[o + 2] >> 2) & 3;
    const BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
    const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
    if (layer !== 1 || !SR[ver]) return null;
    const sr = SR[ver][si], br = (ver === 3 ? BR1 : BR2)[bi] * 1000;
    const spf = ver === 3 ? 1152 : 576;
    const xing = buf.indexOf('Xing', o) > 0 ? buf.indexOf('Xing', o) : buf.indexOf('Info', o);
    if (xing > 0 && xing < o + 64 && (buf.readUInt32BE(xing + 4) & 1)) return buf.readUInt32BE(xing + 8) * spf / sr;
    return br ? (size - o) * 8 / br : null;
  } catch (e) { return null; } finally { fs.closeSync(fd); }
}

/* Duração de M4A pelo átomo mvhd (procura no início e no fim do arquivo) */
function m4aDuration(file, size) {
  const fd = fs.openSync(file, 'r');
  try {
    const len = Math.min(size, 512 * 1024);
    for (const pos of [0, Math.max(0, size - len)]) {
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, pos);
      const i = buf.indexOf('mvhd');
      if (i > 0) {
        const v = buf[i + 4];
        if (v === 1) return Number(buf.readBigUInt64BE(i + 24)) / buf.readUInt32BE(i + 20);
        return buf.readUInt32BE(i + 20) / buf.readUInt32BE(i + 16);
      }
    }
    return null;
  } catch (e) { return null; } finally { fs.closeSync(fd); }
}

function audioDuration(file, size) {
  const ext = path.extname(file).toLowerCase();
  try {
    if (ext === '.wav' || ext === '.aif' || ext === '.aiff') return wav.parseHeader(file).duration;
    if (ext === '.mp3') return mp3Duration(file, size);
    if (ext === '.m4a') return m4aDuration(file, size);
  } catch (e) { /* arquivo estranho: sem duração */ }
  return null;
}

/*
 * scanSfx(roots, prevIndex) -> { files: {path: entry}, added, removed, total }
 * prevIndex: índice anterior (reaproveita entradas não alteradas + classificação manual)
 */
async function scanSfx(roots, prevIndex, opts = {}) {
  const prev = prevIndex || {};
  const files = {};
  let added = 0, n = 0;
  for (const root of roots) {
    if (!root || !fs.existsSync(root)) continue;
    const list = await walk(root, AUDIO_EXT, opts);
    for (const p of list) {
      if (opts.signal && opts.signal.cancelled) throw new Error('CANCELLED');
      let st;
      try { st = await fs.promises.stat(p); } catch (e) { continue; }
      const old = prev[p];
      if (old && old.size === st.size && old.mtime === st.mtimeMs) { files[p] = old; }
      else {
        const rel = path.relative(root, p).split(path.sep).join('/');
        const c = classify(rel);
        files[p] = {
          path: p, root, rel,
          name: prettyName(path.basename(p)),
          folder: path.dirname(rel) === '.' ? '' : path.dirname(rel),
          format: path.extname(p).slice(1).toLowerCase(),
          size: st.size, mtime: st.mtimeMs,
          duration: audioDuration(p, st.size),
          category: old && old.manual ? old.category : c.category,
          manual: !!(old && old.manual),
          tags: c.tags
        };
        added++;
      }
      if (++n % 200 === 0) { if (opts.onProgress) opts.onProgress({ phase: 'index', done: n, total: list.length }); await tick(); }
    }
  }
  const removed = Object.keys(prev).filter(k => !files[k]).length;
  return { files, added, removed, total: Object.keys(files).length };
}

async function scanMogrt(roots, prevIndex, mogrtLib, cacheDir, opts = {}) {
  dirCache.clear();
  const prev = prevIndex || {};
  const files = {};
  let added = 0, n = 0;
  for (const root of roots) {
    if (!root || !fs.existsSync(root)) continue;
    const list = await walk(root, MOGRT_EXT, opts);
    for (const p of list) {
      let st;
      try { st = await fs.promises.stat(p); } catch (e) { continue; }
      const old = prev[p];
      if (old && old.size === st.size && old.mtime === st.mtimeMs && (old.frameW || old.error || old.v2)) { files[p] = old; }
      else {
        const rel = path.relative(root, p).split(path.sep).join('/');
        let info = {};
        try { info = mogrtLib.inspect(p, cacheDir); } catch (e) { info = { error: String(e.message || e) }; }
        files[p] = Object.assign({
          v2: true,
          path: p, root, rel,
          name: prettyName(path.basename(p)),
          folder: path.dirname(rel) === '.' ? '' : path.dirname(rel),
          size: st.size, mtime: st.mtimeMs,
          category: old && old.manual ? old.category : mogrtLib.guessCategory(rel),
          manual: !!(old && old.manual)
        }, info);
        added++;
      }
      if (++n % 20 === 0) { if (opts.onProgress) opts.onProgress({ phase: 'index', done: n, total: list.length }); await tick(); }
    }
  }
  // prévia ao lado do .mogrt com o mesmo nome (ex.: "Aurora 01 [A].mogrt" + "Aurora 01 [A].mp4"),
  // ou numa subpasta Preview/Previews. Tem prioridade sobre a prévia embutida no template.
  for (const p of Object.keys(files)) {
    const f = files[p], side = sidePreview(p);
    if (side.video) { f.video = side.video; f.sideVideo = true; } else if (f.sideVideo) { delete f.video; delete f.sideVideo; }
    if (side.image && !f.thumb) f.thumb = side.image;
  }
  const removed = Object.keys(prev).filter(k => !files[k]).length;
  return { files, added, removed, total: Object.keys(files).length };
}

const SIDE_VIDEO = ['.mp4', '.webm', '.mov', '.m4v', '.gif'];
const SIDE_IMAGE = ['.jpg', '.jpeg', '.png'];
const dirCache = new Map();
function listLower(dir) {
  if (!dirCache.has(dir)) {
    let m = {};
    try { fs.readdirSync(dir).forEach(n => { m[n.toLowerCase()] = path.join(dir, n); }); } catch (e) { m = {}; }
    dirCache.set(dir, m);
    if (dirCache.size > 2000) dirCache.delete(dirCache.keys().next().value);
  }
  return dirCache.get(dir);
}
function sidePreview(file) {
  const dir = path.dirname(file), stem = path.basename(file, path.extname(file)).toLowerCase();
  const out = { video: null, image: null };
  const look = d => {
    const m = listLower(d);
    for (const e of SIDE_VIDEO) if (!out.video && m[stem + e]) out.video = m[stem + e];
    for (const e of SIDE_IMAGE) if (!out.image && m[stem + e]) out.image = m[stem + e];
  };
  look(dir);
  ['preview', 'previews', 'preview videos', 'videos'].forEach(sub => { const m = listLower(dir); if (m[sub]) look(m[sub]); });
  return out;
}

module.exports = { walk, scanSfx, scanMogrt, audioDuration, AUDIO_EXT, MOGRT_EXT };
