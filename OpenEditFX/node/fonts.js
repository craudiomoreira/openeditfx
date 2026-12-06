/*
 * fonts.js — fontes instaladas no computador (para trocar a fonte do template e
 * avisar quando a fonte do template não está instalada).
 * Lê só a tabela "name" de cada .ttf/.otf/.ttc: família, estilo e o nome PostScript
 * (é o nome PostScript que o Premiere usa no fontEditValue do MOGRT).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const EXT = ['.ttf', '.otf', '.ttc', '.otc'];

function fontDirs() {
  const h = os.homedir(), out = [];
  if (process.platform === 'win32') {
    const win = process.env.WINDIR || 'C:\\Windows';
    out.push(path.join(win, 'Fonts'));
    if (process.env.LOCALAPPDATA) out.push(path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts'));
    if (process.env.APPDATA) out.push(path.join(process.env.APPDATA, 'Adobe', 'CoreSync', 'plugins', 'livetype', 'r'));   // Adobe Fonts ativadas
  } else if (process.platform === 'darwin') {
    out.push('/Library/Fonts', '/System/Library/Fonts', '/System/Library/Fonts/Supplemental', path.join(h, 'Library', 'Fonts'),
      path.join(h, 'Library', 'Application Support', 'Adobe', 'CoreSync', 'plugins', 'livetype', '.r'));
  } else {
    out.push('/usr/share/fonts', '/usr/local/share/fonts', path.join(h, '.fonts'), path.join(h, '.local', 'share', 'fonts'));
  }
  return out.filter(d => { try { return fs.statSync(d).isDirectory(); } catch (e) { return false; } });
}

function readAt(fd, pos, len) { const b = Buffer.alloc(len); const n = fs.readSync(fd, b, 0, len, pos); return b.subarray(0, n); }

function decode(buf, platform) {
  if (platform === 3 || platform === 0) { let s = ''; for (let i = 0; i + 1 < buf.length; i += 2) s += String.fromCharCode(buf.readUInt16BE(i)); return s; }
  return buf.toString('latin1');
}

/* nomes de UMA fonte começando em "base" (offset table) */
function namesAt(fd, base) {
  const head = readAt(fd, base, 12);
  if (head.length < 12) return null;
  const n = head.readUInt16BE(4);
  const recs = readAt(fd, base + 12, n * 16);
  let nameOff = -1, nameLen = 0;
  for (let i = 0; i < n; i++) if (recs.toString('latin1', i * 16, i * 16 + 4) === 'name') { nameOff = recs.readUInt32BE(i * 16 + 8); nameLen = recs.readUInt32BE(i * 16 + 12); }
  if (nameOff < 0) return null;
  const nt = readAt(fd, nameOff, Math.min(nameLen, 256 * 1024));
  const count = nt.readUInt16BE(2), strOff = nt.readUInt16BE(4);
  const best = {};
  for (let i = 0; i < count; i++) {
    const r = 6 + i * 12; if (r + 12 > nt.length) break;
    const pid = nt.readUInt16BE(r), lang = nt.readUInt16BE(r + 4), id = nt.readUInt16BE(r + 6), len = nt.readUInt16BE(r + 8), off = nt.readUInt16BE(r + 10);
    if ([1, 2, 4, 6, 16, 17].indexOf(id) < 0) continue;
    const score = (pid === 3 ? 2 : pid === 0 ? 1.5 : 1) + (pid === 3 && lang === 0x409 ? 1 : 0) + (pid === 1 && lang === 0 ? 0.5 : 0);
    if (best[id] && best[id].score >= score) continue;
    const s = strOff + off; if (s + len > nt.length) continue;
    best[id] = { score, v: decode(nt.subarray(s, s + len), pid).replace(/\0/g, '').trim() };
  }
  const g = id => (best[id] ? best[id].v : '');
  const ps = g(6), family = g(16) || g(1), style = g(17) || g(2) || 'Regular';
  if (!ps && !family) return null;
  return { ps: ps || (family + '-' + style).replace(/\s+/g, ''), family: family || ps, style, full: g(4) };
}

function readFontFile(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const tag = readAt(fd, 0, 12);
    if (tag.toString('latin1', 0, 4) === 'ttcf') {
      const num = tag.readUInt32BE(8), offs = readAt(fd, 12, Math.min(num, 64) * 4), out = [];
      for (let i = 0; i < offs.length / 4; i++) { const n = namesAt(fd, offs.readUInt32BE(i * 4)); if (n) out.push(n); }
      return out;
    }
    const n = namesAt(fd, 0);
    return n ? [n] : [];
  } catch (e) { return []; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch (e) {} }
}

function walk(dir, depth, out) {
  let list = [];
  try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const d of list) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) { if (depth < 4) walk(p, depth + 1, out); }
    else if (EXT.includes(path.extname(d.name).toLowerCase()) || /livetype/i.test(dir)) out.push(p);
  }
  return out;
}

/** -> [{ ps, family, style, file }] (cache por pasta + data de modificação) */
function list(cacheFile) {
  const dirs = fontDirs();
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch (e) {}
  const key = dirs.map(d => { try { return d + ':' + fs.statSync(d).mtimeMs; } catch (e) { return d; } }).join('|');
  if (cache.key === key && Array.isArray(cache.fonts)) return cache.fonts;
  const prev = {};
  (cache.files || []).forEach(f => { prev[f.file + '|' + f.size] = f.fonts; });
  const files = [], fonts = [], seen = {};
  dirs.forEach(d => walk(d, 0, []).forEach(file => {
    let size = 0; try { size = fs.statSync(file).size; } catch (e) { return; }
    const fl = prev[file + '|' + size] || readFontFile(file);
    files.push({ file, size, fonts: fl });
    fl.forEach(f => { if (!seen[f.ps]) { seen[f.ps] = 1; fonts.push({ ps: f.ps, family: f.family, style: f.style, file }); } });
  }));
  fonts.sort((a, b) => a.family.localeCompare(b.family) || a.style.localeCompare(b.style));
  try { fs.mkdirSync(path.dirname(cacheFile), { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify({ key, fonts, files })); } catch (e) {}
  return fonts;
}

module.exports = { list, readFontFile, fontDirs };
