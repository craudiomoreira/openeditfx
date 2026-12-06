/*
 * mogrt.js — lê arquivos .mogrt (são ZIPs) sem dependências:
 * extrai miniatura / vídeo de preview para o cache e lê definition.json
 * (nome do template e campos de texto editáveis).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

/*
 * --- leitor ZIP mínimo, sem carregar o arquivo inteiro ---
 * MOGRTs com mídia embutida passam de centenas de MB: só lemos o diretório central
 * e as entradas pequenas que interessam (definition.json, thumb).
 * src = { size, read(pos, len) -> Buffer }
 */
function bufferSource(buf) { return { size: buf.length, read: (p, l) => buf.subarray(p, p + l) }; }
function fileSource(fd, base, size) {
  return {
    size,
    read(p, l) { const b = Buffer.alloc(Math.max(0, Math.min(l, size - p))); fs.readSync(fd, b, 0, b.length, base + p); return b; }
  };
}
function subSource(src, base, size) { return { size, read: (p, l) => src.read(base + p, Math.min(l, size - p)) }; }

function readZip(input) {
  const src = Buffer.isBuffer(input) ? bufferSource(input) : input;
  const tailLen = Math.min(src.size, 65557 + 22);
  const tailPos = src.size - tailLen;
  const tail = src.read(tailPos, tailLen);
  let e = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('ZIP inválido');
  let count = tail.readUInt16LE(e + 10);
  let cdSize = tail.readUInt32LE(e + 12);
  let cdOff = tail.readUInt32LE(e + 16);
  if (cdOff === 0xffffffff || count === 0xffff || cdSize === 0xffffffff) {
    const loc = e - 20;
    if (loc >= 0 && tail.readUInt32LE(loc) === 0x07064b50) {
      const z64 = Number(tail.readBigUInt64LE(loc + 8));
      const rec = src.read(z64, 56);
      count = Number(rec.readBigUInt64LE(32));
      cdSize = Number(rec.readBigUInt64LE(40));
      cdOff = Number(rec.readBigUInt64LE(48));
    }
  }
  const cd = src.read(cdOff, cdSize);
  const entries = [];
  let o = 0;
  for (let i = 0; i < count && o + 46 <= cd.length; i++) {
    if (cd.readUInt32LE(o) !== 0x02014b50) break;
    const method = cd.readUInt16LE(o + 10);
    let csize = cd.readUInt32LE(o + 20), usize = cd.readUInt32LE(o + 24);
    const nlen = cd.readUInt16LE(o + 28), xlen = cd.readUInt16LE(o + 30), clen = cd.readUInt16LE(o + 32);
    let lho = cd.readUInt32LE(o + 42);
    const name = cd.toString('utf8', o + 46, o + 46 + nlen);
    let x = o + 46 + nlen; const xend = x + xlen;
    while (x + 4 <= xend) {
      const id = cd.readUInt16LE(x), sz = cd.readUInt16LE(x + 2);
      if (id === 1) {
        let p = x + 4;
        if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(p)); p += 8; }
        if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(p)); p += 8; }
        if (lho === 0xffffffff) { lho = Number(cd.readBigUInt64LE(p)); }
      }
      x += 4 + sz;
    }
    entries.push({ name, method, csize, usize, lho });
    o += 46 + nlen + xlen + clen;
  }
  const dataStart = (en) => { const h = src.read(en.lho, 30); return en.lho + 30 + h.readUInt16LE(26) + h.readUInt16LE(28); };
  return {
    entries,
    read(en) {
      const raw = src.read(dataStart(en), en.csize);
      if (en.method === 0) return Buffer.from(raw);
      if (en.method === 8) return zlib.inflateRawSync(raw);
      throw new Error('Compressão ZIP não suportada: ' + en.method);
    },
    /* ZIP dentro do ZIP: se estiver "stored", lê direto do arquivo sem copiar */
    nested(en) {
      if (en.method === 0) return readZip(subSource(src, dataStart(en), en.csize));
      if (en.csize > 40 * 1024 * 1024) throw new Error('nested grande demais');
      return readZip(this.read(en));
    }
  };
}

function strOf(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (v.strDB && v.strDB.length) {
    const pt = v.strDB.find(s => /pt|en/i.test(s.localeString || '')) || v.strDB[0];
    return pt.str || '';
  }
  return '';
}


/*
 * Controles do template (os mesmos que o painel Gráficos essenciais mostra).
 * Tipos do definition.json: 1 caixa, 2 slider, 4 cor, 5 ponto, 6 texto, 9 escala, 10 grupo, 13 menu.
 */
const KIND = { 1: 'bool', 2: 'number', 3: 'number', 4: 'color', 5: 'point', 6: 'text', 8: 'label', 9: 'scale', 10: 'group', 13: 'menu' };
function parseControls(ctrls) {
  const groupOf = {};
  ctrls.forEach(c => { if (c.type === 10 && Array.isArray(c.value)) c.value.forEach(id => { groupOf[id] = strOf(c.uiName); }); });
  return ctrls.filter(c => c.type !== 10 && c.type !== 8).map(c => {
    const p = { id: c.id, name: strOf(c.uiName) || c.id, kind: KIND[c.type] || 'other', group: groupOf[c.id] || '' };
    let v = c.value;
    if (p.kind === 'text') p.value = strOf(v);
    else if (p.kind === 'color' && Array.isArray(v)) p.value = v.slice(0, 4); // [r,g,b,a] 0..1
    else if (p.kind === 'point' && v && typeof v === 'object') p.value = [v.x, v.y];
    else p.value = v;
    if (p.kind === 'number') { if (c.min !== undefined) p.min = c.min; if (c.max !== undefined) p.max = c.max; }
    if (p.kind === 'text' && c.fonteditinfo) {
      const f = c.fonteditinfo;
      p.font = f.fontEditValue; p.fontSize = f.fontSizeEditValue;
      p.fontEditable = !!f.capPropFontEdit; p.sizeEditable = !!f.capPropFontSizeEdit;
    }
    if (p.kind === 'menu') {
      const items = (c.menucontent || c.menuItems || []).map(strOf);
      if (items.length) p.items = items;
    }
    return p;
  });
}
function guessAspect(file, w, h) {
  const n = String(file).toLowerCase();
  if (/9\s*[•x:×_\- ]\s*16|portrait|vertical|reels|shorts|stories/.test(n)) return 'portrait';
  if (/1\s*[•x:×_\- ]\s*1\b|square|quadrad/.test(n)) return 'square';
  if (/16\s*[•x:×_\- ]\s*9|landscape|horizontal/.test(n)) return 'landscape';
  if (w && h) return w > h * 1.2 ? 'landscape' : h > w * 1.2 ? 'portrait' : 'square';
  return 'landscape';
}

const CAT_RULES = [
  ['tiktok', /tik ?tok|tt\b/], ['reels', /reels?|shorts?|insta/], ['youtube', /youtube|yt\b|subscribe|inscreva/],
  ['cinematic', /cinem|film|trailer|epic/], ['kinetic', /kinetic|typo|cin[eé]tic/], ['bold', /bold|impact|heavy|big|neg/],
  ['minimal', /minimal|clean|simple|basic|lower ?third/], ['modern', /modern|sleek|glass/], ['animated', /anim|pop|bounce|word|karaoke|caption|legenda|subtitle/]
];
function guessCategory(rel) {
  const s = String(rel).toLowerCase().replace(/[_\-]+/g, ' ');
  for (const [c, re] of CAT_RULES) if (re.test(s)) return c;
  return 'animated';
}

/* Extrai thumb/preview para o cache e devolve metadados */
function inspect(file, cacheDir) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const zip = readZip(fileSource(fd, 0, size));
    const info = { title: '', textFields: [], thumb: null, video: null, app: null };
    const hash = crypto.createHash('md5').update(file).digest('hex').slice(0, 12);
    fs.mkdirSync(cacheDir, { recursive: true });

    const findIn = (z, depth) => {
      for (const e of z.entries) {
        const low = e.name.toLowerCase();
        if (low.endsWith('definition.json') && !info._def && e.usize < 20 * 1024 * 1024) {
          try {
            const def = JSON.parse(z.read(e).toString('utf8').replace(/^\uFEFF/, ''));
            info._def = true;
            info.title = strOf(def.capsuleName) || strOf(def.capsuleNameLocalized) || (typeof def.capsuleName === 'string' ? def.capsuleName : '');
            info.app = def.sourceInfoLocalized ? 'ae' : (def.apiVersion ? 'pr' : null);
            const ctrls = def.clientControls || [];
            info.controls = ctrls.length;
            info.params = parseControls(ctrls);
            info.textFields = info.params.filter(c => c.kind === 'text').map(c => c.name);
            const fonts = def.usedFontsLocalized || {};
            info.fonts = fonts.en_US || fonts[Object.keys(fonts)[0]] || [];
            info.author = def.authorApp || '';
            // tamanho da composição do template (para saber quantos caracteres cabem por linha)
            const si = def.sourceInfoLocalized && (def.sourceInfoLocalized.en_US || def.sourceInfoLocalized[Object.keys(def.sourceInfoLocalized)[0]]);
            const fs2 = si && si.framesize && si.framesize.size;
            if (fs2 && fs2.x && fs2.y) { info.frameW = fs2.x; info.frameH = fs2.y; }
            info.titleSafe = ctrls.some(c => c.type === 1 && c.value === true && /title safe|fit|ajustar|caber/i.test(strOf(c.uiName)));
          } catch (err) { /* definition inválido: ignora */ }
        } else if (!info.thumb && /(^|\/)(thumb|poster|preview)[^/]*\.(png|jpe?g|gif)$/.test(low) && e.usize < 16 * 1024 * 1024) {
          const out = path.join(cacheDir, hash + path.extname(low));
          fs.writeFileSync(out, z.read(e)); info.thumb = out;
        } else if (!info.video && /\.(mp4|mov|webm)$/.test(low) && e.usize < 40 * 1024 * 1024 && /(thumb|preview|poster)/.test(low)) {
          const out = path.join(cacheDir, hash + path.extname(low));
          fs.writeFileSync(out, z.read(e)); info.video = out;
        }
      }
      if (depth < 1 && (!info.thumb || !info._def)) {
        for (const e of z.entries) {
          if (/\.(aegraphic|prgraphic|zip)$/i.test(e.name)) { try { findIn(z.nested(e), depth + 1); } catch (err) { /* ignora */ } }
        }
      }
    };
    findIn(zip, 0);
    if (!info.thumb) {
      const img = zip.entries.find(e => /\.(png|jpe?g)$/i.test(e.name) && e.usize < 8 * 1024 * 1024);
      if (img) { const out = path.join(cacheDir, hash + path.extname(img.name).toLowerCase()); fs.writeFileSync(out, zip.read(img)); info.thumb = out; }
    }
    // proporção pela miniatura (PNG IHDR) — serve para filtrar 16:9 / 9:16 / 1:1
    if (info.thumb && /\.png$/i.test(info.thumb)) {
      try {
        const h = Buffer.alloc(24); const tfd = fs.openSync(info.thumb, 'r'); fs.readSync(tfd, h, 0, 24, 0); fs.closeSync(tfd);
        const w = h.readUInt32BE(16), hh = h.readUInt32BE(20);
        info.thumbW = w; info.thumbH = hh;
      } catch (e) {}
    }
    info.aspect = guessAspect(file, info.thumbW, info.thumbH);
    delete info._def;
    return info;
  } finally { fs.closeSync(fd); }
}

module.exports = { readZip, inspect, guessCategory, parseControls, guessAspect };
