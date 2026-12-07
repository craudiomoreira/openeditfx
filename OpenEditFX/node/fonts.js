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


/* ======================= instalar fontes que faltam ======================= */
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* pasta de fontes do usuário (sem administrador) */
function userFontDir() {
  if (process.platform === 'win32') return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Microsoft', 'Windows', 'Fonts');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Fonts');
  return path.join(os.homedir(), '.local', 'share', 'fonts');
}

/* a fonte "ps" está neste arquivo? (nome PostScript, ou família+estilo, ou fonte variável da mesma família) */
function fileHas(names, ps, file) {
  const k = norm(ps), fam = norm(String(ps).split('-')[0]);
  const variable = /\[/.test(path.basename(file || ''));
  return names.some(n => norm(n.ps) === k || norm(n.family + n.style) === k || norm(n.full) === k ||
    (variable && norm(n.family) === fam) || (norm(n.family) === k));
}

/* procura arquivos de fonte perto dos templates (pasta do template e até 3 pastas acima) */
function findInPacks(psList, nearPaths) {
  const dirs = [], seen = {};
  (nearPaths || []).forEach(p => {
    let d = path.dirname(p);
    const stop = [os.homedir(), path.dirname(os.homedir())].map(x => x.toLowerCase());
    for (let i = 0; i < 3 && d && !seen[d]; i++) {
      if (stop.includes(d.toLowerCase()) || path.dirname(d) === d) break;
      seen[d] = 1; dirs.push(d); d = path.dirname(d);
    }
  });
  const files = [];
  const walkF = (dir, depth) => {
    let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of list) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth < 3 && !/^(node_modules|\.git)$/i.test(e.name)) walkF(p, depth + 1); }
      else if (EXT.includes(path.extname(e.name).toLowerCase())) files.push(p);
      if (files.length > 2000) return;
    }
  };
  // a pasta de Downloads inteira é grande demais: nela olha só 1 nível
  dirs.forEach(d => walkF(d, /[\\/](downloads|desktop|documents|área de trabalho|documentos)$/i.test(d) ? 2 : 0));
  const out = {};
  const uniq = [...new Set(files)];
  for (const f of uniq) {
    const names = readFontFile(f);
    psList.forEach(ps => { if (!out[ps] && fileHas(names, ps, f)) out[ps] = f; });
  }
  return out;
}

/* links de fontes em "Font links.txt", "readme.txt"... da pasta do template */
function fontLinks(nearPaths) {
  const out = [], seen = {};
  (nearPaths || []).forEach(p => {
    let d = path.dirname(p);
    for (let i = 0; i < 3; i++) {
      let list = []; try { list = fs.readdirSync(d); } catch (e) { break; }
      list.filter(n => /\.(txt|url|md)$/i.test(n) && /font|fonte|read ?me|leia/i.test(n)).forEach(n => {
        let txt = ''; try { txt = fs.readFileSync(path.join(d, n), 'utf8').slice(0, 20000); } catch (e) { return; }
        txt.split(/\r?\n/).forEach(line => {
          const m = line.match(/https?:\/\/[^\s"'<>]+/); if (!m || seen[m[0]]) return;
          seen[m[0]] = 1;
          const name = line.slice(0, m.index).replace(/[-:=|\t]+\s*$/, '').trim() || m[0];
          out.push({ name: name.slice(0, 60), url: m[0], file: path.join(d, n) });
        });
      });
      const up = path.dirname(d); if (up === d) break; d = up;
    }
  });
  return out.slice(0, 40);
}

/* instala um arquivo de fonte só para o usuário */
function installFile(file) {
  const dir = userFontDir();
  fs.mkdirSync(dir, { recursive: true });
  const dst = path.join(dir, path.basename(file));
  if (path.resolve(dst).toLowerCase() !== path.resolve(file).toLowerCase()) fs.copyFileSync(file, dst);
  if (process.platform === 'win32') {
    const n = readFontFile(dst)[0];
    const label = (n ? (n.full || (n.family + ' ' + n.style)) : path.basename(dst, path.extname(dst))) + (/\.otf$/i.test(dst) ? ' (OpenType)' : ' (TrueType)');
    require('child_process').execFileSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts', '/v', label, '/t', 'REG_SZ', '/d', dst, '/f'], { windowsHide: true, stdio: 'ignore' });
    // avisa os programas abertos (o Premiere só vê depois de reiniciar)
    try {
      require('child_process').execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command',
        "Add-Type -Namespace W -Name F -MemberDefinition '[DllImport(\"gdi32.dll\")] public static extern int AddFontResource(string f);'; [W.F]::AddFontResource('" + dst.replace(/'/g, "''") + "') | Out-Null"], { windowsHide: true }, () => {});
    } catch (e) {}
  }
  return dst;
}

/* ---- Google Fonts (repositório oficial google/fonts no GitHub) ---- */
function getUrl(url, asBuffer, hops) {
  const https = require('https');
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'OpenEditFX', 'Accept': asBuffer ? '*/*' : 'application/vnd.github+json' }, timeout: 20000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && (hops || 0) < 5) { res.resume(); return resolve(getUrl(res.headers.location, asBuffer, (hops || 0) + 1)); }
      const chunks = []; res.on('data', c => chunks.push(c));
      res.on('end', () => { const b = Buffer.concat(chunks); res.statusCode === 200 ? resolve(asBuffer ? b : JSON.parse(b.toString('utf8'))) : reject(Object.assign(new Error('HTTP ' + res.statusCode), { status: res.statusCode })); });
    });
    req.on('timeout', () => req.destroy(new Error('TIMEOUT')));
    req.on('error', reject);
  });
}
/* "IBMPlexMono-Regular" -> ["IBM Plex Mono"]; "TitanOne" -> ["Titan One"] */
function googleNames(ps) {
  const base = String(ps).split('-')[0];
  const sp = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/([a-zA-Z])(\d)/g, '$1 $2').trim();
  const strip = base.replace(/(Regular|Bold|Black|Light|Thin|Medium|SemiBold|ExtraBold|Italic|MT|Std|Pro)+$/i, '') || base;
  return [...new Set([sp(base), sp(strip)])].filter(Boolean);
}
/* peso e itálico pelo nome PostScript ("Fredoka-Bold" -> 700) */
function styleOf(ps) {
  const st = String(ps).split('-')[1] || String(ps);
  const W = [['extralight|ultralight', 200], ['semibold|demibold', 600], ['extrabold|ultrabold', 800], ['thin|hairline', 100], ['light', 300], ['medium', 500], ['black|heavy', 900], ['bold', 700]];
  let w = 400;
  for (const [re, v] of W) if (new RegExp(re, 'i').test(st)) { w = v; break; }
  return { w, italic: /italic|oblique/i.test(st) };
}
/*
 * Google Fonts pela API pública de CSS (sem limite de consultas): devolve arquivos .ttf
 * do peso pedido + Regular e Bold da família. Fonte desconhecida -> [].
 */
async function fromGoogle(ps, tmpDir) {
  const { w, italic } = styleOf(ps);
  const want = [...new Set([w + (italic ? 'italic' : ''), '400', '700'])].join(',');
  for (const fam of googleNames(ps)) {
    let css;
    try { css = (await getUrl('https://fonts.googleapis.com/css?family=' + encodeURIComponent(fam).replace(/%20/g, '+') + ':' + want, true)).toString('utf8'); }
    catch (e) { if (e.status === 400 || e.status === 404) continue; throw e; }
    const faces = [];
    css.replace(/@font-face\s*{([^}]*)}/g, (m, body) => {
      const u = body.match(/url\((https:[^)]+)\)/), wt = body.match(/font-weight:\s*(\d+)/), it = /font-style:\s*italic/.test(body);
      if (u) faces.push({ url: u[1], w: wt ? wt[1] : '400', it });
      return m;
    });
    if (!faces.length) continue;
    const out = path.join(tmpDir, 'gfonts');
    fs.mkdirSync(out, { recursive: true });
    const got = [];
    for (const f of faces) {
      const ext = /\.otf(\?|$)/i.test(f.url) ? '.otf' : '.ttf';
      const p = path.join(out, fam.replace(/\s+/g, '') + '-' + f.w + (f.it ? 'italic' : '') + ext);
      fs.writeFileSync(p, await getUrl(f.url, true));
      got.push(p);
    }
    return got;
  }
  return [];
}


/*
 * Pastas de fontes do usuário (ex.: um HD externo só de fontes).
 * Índice por pasta (arquivo -> nomes) guardado em cache: a primeira busca lê tudo,
 * as próximas só leem arquivos novos ou alterados. Assíncrono para não travar o painel.
 */
async function indexFolder(dir, cacheDir, onProgress) {
  const key = norm(dir).slice(-80) + '-' + require('crypto').createHash('md5').update(String(dir).toLowerCase()).digest('hex').slice(0, 8);
  const cacheFile = path.join(cacheDir, 'font-index-' + key + '.json');
  let old = {};
  try { old = JSON.parse(fs.readFileSync(cacheFile, 'utf8')).files || {}; } catch (e) {}
  const files = [];
  const stack = [[dir, 0]];
  let seenDirs = 0;
  while (stack.length) {
    const [d, depth] = stack.pop();
    let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; }
    if (++seenDirs % 200 === 0) { onProgress && onProgress({ phase: 'list', n: files.length }); await new Promise(r => setImmediate(r)); }
    for (const e of list) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 12 && !/^(\$recycle\.bin|system volume information|node_modules|\.git)$/i.test(e.name)) stack.push([p, depth + 1]); }
      else if (EXT.includes(path.extname(e.name).toLowerCase())) files.push(p);
    }
    if (files.length > 300000) break;
  }
  const idx = {};
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    let st; try { st = fs.statSync(f); } catch (e) { continue; }
    const sig = st.size + ':' + Math.round(st.mtimeMs);
    const o = old[f];
    idx[f] = o && o.sig === sig ? o : { sig, names: readFontFile(f).map(n => ({ ps: n.ps, family: n.family, style: n.style, full: n.full })) };
    if (i % 300 === 0) { onProgress && onProgress({ phase: 'read', i, n: files.length }); await new Promise(r => setImmediate(r)); }
  }
  try { fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify({ dir, at: Date.now(), files: idx })); } catch (e) {}
  return idx;
}
/* procura cada fonte nas pastas do usuário -> { ps: arquivo } */
async function findInFolders(psList, folders, cacheDir, onProgress) {
  const out = {};
  for (const dir of folders || []) {
    if (!dir || !psList.some(ps => !out[ps])) break;
    try { if (!fs.statSync(dir).isDirectory()) continue; } catch (e) { continue; }   // HD desconectado
    const idx = await indexFolder(dir, cacheDir, onProgress);
    // prefere arquivo estático com o nome exato; fonte variável só se não houver outro
    for (const pass of [false, true]) {
      for (const [f, v] of Object.entries(idx)) {
        const variable = /\[/.test(path.basename(f));
        if (variable !== pass) continue;
        psList.forEach(ps => { if (!out[ps] && fileHas(v.names, ps, f)) out[ps] = f; });
      }
    }
  }
  return out;
}

/*
 * Instala as fontes que faltam. Para cada nome PostScript:
 *   1) arquivo de fonte no pack (perto do template)  2) Google Fonts (se online)
 * -> { results: [{ ps, how: 'pack'|'google'|null, files }], links, installed }
 */
async function installMissing(psList, nearPaths, opts) {
  opts = opts || {};
  const results = [], todo = [...new Set((psList || []).filter(Boolean))];
  const local = opts.skipPacks ? {} : findInPacks(todo, nearPaths);
  const mine = (opts.folders || []).length ? await findInFolders(todo.filter(ps => !local[ps]), opts.folders, opts.cacheDir || os.tmpdir(), opts.onProgress) : {};
  const done = {};
  for (const ps of todo) {
    const hit = local[ps] || mine[ps];
    if (hit) {
      try { if (!done[hit]) done[hit] = installFile(hit); results.push({ ps, how: local[ps] ? 'pack' : 'folder', files: [done[hit]] }); continue; }
      catch (e) { results.push({ ps, how: null, error: String(e.message || e) }); continue; }
    }
    if (opts.online) {
      try {
        const files = await fromGoogle(ps, opts.tmpDir || os.tmpdir());
        if (files.length) { const inst = files.map(installFile); results.push({ ps, how: 'google', files: inst }); continue; }
      } catch (e) { results.push({ ps, how: null, error: String(e.message || e) }); continue; }
    }
    results.push({ ps, how: null });
  }
  return { results, links: fontLinks(nearPaths), installed: results.filter(r => r.how).length };
}

module.exports = { indexFolder, findInFolders, fromGoogle, googleNames, styleOf, list, readFontFile, fontDirs, installMissing, findInPacks, fontLinks, installFile, userFontDir };
