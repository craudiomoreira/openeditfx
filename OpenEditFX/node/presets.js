/*
 * presets.js — biblioteca de presets (packs de efeitos do Premiere FX).
 *
 * Estrutura reconhecida (igual à dos packs):
 *   <raiz>/<Pack>/<Categoria>/NOME.prproj + NOME.jpg + NOME.mp4 (+ .wav do som)
 *   <raiz>/<Pack>/*.wav                    (pack só de áudio: cada .wav é um item)
 * Um pack sem subpastas vira uma categoria única.
 *
 * Raízes procuradas automaticamente:
 *   - <extensão>/packs/presets/
 *   - qualquer outra pasta dentro de <extensão>/packs/ que não seja sfx/mogrt/presets
 *     (então colar "01. MEU PACK" direto em packs/ também funciona)
 *   - pastas extras das configurações (presetFolders)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const packdirs = require('./packdirs');

const IMG_EXT = ['.jpg', '.jpeg', '.png'];
const VID_EXT = ['.mp4', '.mov', '.m4v', '.webm'];
const PROJ_EXT = ['.prproj'];
const AUDIO_EXT = ['.wav', '.mp3', '.aiff', '.aif'];
const RESERVED = ['sfx', 'mogrt', 'presets', 'textanim', 'motion'];
const TEXTANIM = /^text.?anim|text\s*animation|anima[cç][aã]o\s*de\s*texto|^motion$|motion\s*presets?/i;

const ext = n => { const i = n.lastIndexOf('.'); return i < 0 ? '' : n.slice(i).toLowerCase(); };
const stem = n => { const i = n.lastIndexOf('.'); return i < 0 ? n : n.slice(0, i); };
const listDir = p => { try { return fs.readdirSync(p); } catch (e) { return []; } };
const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } };
const isFile = p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } };
const naturalCmp = (a, b) => String(a).localeCompare(String(b), 'pt', { numeric: true, sensitivity: 'base' });
const hidden = n => n.charAt(0) === '.' || n.charAt(0) === '_';

/** "12._CAMERA SHAKE - Random Rotation" -> "Camera Shake - Random Rotation" */
function prettyName(s) {
  s = String(s).replace(/^\s*\d+\s*[._-]+\s*/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return '(sem nome)';
  return s.replace(/\b([A-ZÀ-Ú])([A-ZÀ-Ú]{3,})\b/g, (m, a, b) => a + b.toLowerCase());
}

/** A pasta tem algo aplicável (.prproj ou áudio) até 2 níveis abaixo? */
function looksLikePack(dir) {
  const has = d => listDir(d).some(f => { const e = ext(f); return PROJ_EXT.includes(e) || AUDIO_EXT.includes(e); });
  if (has(dir)) return true;
  return listDir(dir).some(c => !hidden(c) && isDir(path.join(dir, c)) && has(path.join(dir, c)));
}

class PresetLibrary {
  constructor(cacheFile) {
    this.cacheFile = cacheFile;
    this.refs = null;
    this.dirty = false;
    this.packs = [];
    this.packIndex = {};
  }

  /** Raízes: devolve as pastas de pack encontradas (cada uma = 1 pack). */
  packDirs(packsRoot, extraRoots) {
    const out = [];
    const add = d => { if (out.indexOf(d) < 0) out.push(d); };
    packdirs.dirsOf(packsRoot, 'presets').forEach(presetsRoot => {
      listDir(presetsRoot).sort(naturalCmp).forEach(n => { const d = path.join(presetsRoot, n); if (!hidden(n) && isDir(d)) add(d); });
    });
    listDir(packsRoot).sort(naturalCmp).forEach(n => {
      if (hidden(n) || RESERVED.includes(n.toLowerCase()) || TEXTANIM.test(n) || packdirs.kindOf(n)) return;   // pastas de outro tipo (Moght, Sound Effects...) nunca viram pack
      const d = path.join(packsRoot, n);
      if (isDir(d) && looksLikePack(d)) add(d);
    });
    (extraRoots || []).forEach(root => {
      if (!root || !isDir(root)) return;
      // a pasta extra pode ser um pack ou uma pasta de packs
      const subs = listDir(root).filter(n => !hidden(n) && isDir(path.join(root, n)));
      const direct = listDir(root).some(f => PROJ_EXT.includes(ext(f)));
      const subHasProj = subs.some(n => listDir(path.join(root, n)).some(f => PROJ_EXT.includes(ext(f))));
      if (direct || subHasProj) add(root);
      else subs.sort(naturalCmp).forEach(n => { const d = path.join(root, n); if (looksLikePack(d)) add(d); });
    });
    return out;
  }

  /** Monta packs -> categorias (itens carregados sob demanda). */
  scan(packsRoot, extraRoots) {
    this.packIndex = {};
    this.packs = this.packDirs(packsRoot, extraRoots).map((dir, pi) => {
      const name = path.basename(dir);
      const cats = [];
      listDir(dir).sort(naturalCmp).forEach(c => {
        const cdir = path.join(dir, c);
        if (!hidden(c) && isDir(cdir)) cats.push({ name: c, label: prettyName(c), dir: cdir, items: null });
      });
      // arquivos soltos na raiz do pack também contam como categoria
      if (!cats.length || listDir(dir).some(f => PROJ_EXT.includes(ext(f)) || AUDIO_EXT.includes(ext(f))))
        cats.unshift({ name: name, label: prettyName(name), dir: dir, items: null, root: true });
      return { id: 'p' + pi, name, label: prettyName(name), dir, cats };
    });
    return this.summary();
  }

  summary() {
    return this.packs.map(p => ({ id: p.id, name: p.name, label: p.label, dir: p.dir, cats: p.cats.map((c, i) => ({ idx: i, name: c.name, label: c.label })) }));
  }

  /** Itens de uma categoria (agrupados pelo nome do arquivo). */
  category(packIdx, catIdx) {
    const pack = this.packs[packIdx];
    const cat = pack && pack.cats[catIdx];
    if (!cat) return [];
    if (cat.items) return cat.items;

    const byStem = {};
    listDir(cat.dir).forEach(fname => {
      if (hidden(fname)) return;
      const full = path.join(cat.dir, fname);
      const e = ext(fname);
      const kind = IMG_EXT.includes(e) ? 'thumb' : VID_EXT.includes(e) ? 'video' : PROJ_EXT.includes(e) ? 'proj' : AUDIO_EXT.includes(e) ? 'audio' : null;
      if (!kind || !isFile(full)) return;
      const key = stem(fname);
      const rec = byStem[key] || (byStem[key] = { key, thumb: null, video: null, proj: null, audio: null });
      rec[kind] = rec[kind] || full;
    });

    // variantes ("NOME_1") herdam thumb/preview do item base
    Object.keys(byStem).forEach(k => {
      const r = byStem[k];
      if (r.thumb && r.video) return;
      const base = k.replace(/[_\-\s]+\d+$/, '');
      if (base === k || !byStem[base]) return;
      r.thumb = r.thumb || byStem[base].thumb;
      r.video = r.video || byStem[base].video;
    });

    const files = {};
    Object.values(byStem).forEach(r => ['thumb', 'video', 'proj', 'audio'].forEach(f => { if (r[f]) files[path.basename(r[f]).toLowerCase()] = r[f]; }));
    cat.files = files;

    // com projetos na pasta, os .wav soltos são o som desses efeitos, não itens
    const hasProjects = Object.values(byStem).some(r => r.proj);
    const items = [];
    Object.keys(byStem).sort(naturalCmp).forEach(k => {
      const r = byStem[k];
      if (!r.proj && !r.audio) return;
      if (!r.proj && hasProjects) return;
      items.push({
        id: r.proj || r.audio,
        key: r.key,
        label: prettyName(r.key),
        thumb: r.thumb, video: r.video, proj: r.proj, audio: r.audio,
        kind: r.proj ? 'fx' : 'audio',
        pack: pack.label, packIdx, cat: cat.label, catIdx
      });
    });
    cat.items = items;
    return items;
  }

  /** Capa do pack (igual ao Premiere FX): cover.jpg/capa.jpg na pasta do pack;
   *  senão, a primeira miniatura da primeira categoria. '' se não houver. */
  cover(packIdx) {
    const p = this.packs[packIdx];
    if (!p) return '';
    if (p.cover !== undefined) return p.cover;
    p.cover = '';
    const own = listDir(p.dir).find(n => /^(cover|capa)\.(jpe?g|png)$/i.test(n));
    if (own) return (p.cover = path.join(p.dir, own));
    for (const c of p.cats) {
      const img = listDir(c.dir).filter(n => !hidden(n) && IMG_EXT.includes(ext(n))).sort(naturalCmp)[0];
      if (img) return (p.cover = path.join(c.dir, img));
    }
    return p.cover;
  }

  /** Todos os itens (para a busca global). Carrega as categorias que faltam. */
  all() {
    const out = [];
    this.packs.forEach((p, pi) => p.cats.forEach((c, ci) => this.category(pi, ci).forEach(it => out.push(it))));
    return out;
  }

  search(q, limit) {
    q = String(q || '').toLowerCase().trim();
    if (!q) return [];
    const words = q.split(/\s+/);
    return this.all().filter(it => { const h = (it.label + ' ' + it.cat + ' ' + it.pack).toLowerCase(); return words.every(w => h.indexOf(w) >= 0); }).slice(0, limit || 400);
  }

  find(id) {
    for (let pi = 0; pi < this.packs.length; pi++) {
      if (id.indexOf(this.packs[pi].dir) !== 0) continue;
      const p = this.packs[pi];
      for (let ci = 0; ci < p.cats.length; ci++) {
        if (path.dirname(id) !== p.cats[ci].dir) continue;
        const it = this.category(pi, ci).find(x => x.id === id);
        if (it) return it;
      }
    }
    return null;
  }

  /* ---------- .prproj: UIDs das sequências e .wav usados ---------- */
  loadRefs() {
    if (!this.refs) { try { this.refs = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8')); } catch (e) { this.refs = {}; } }
    return this.refs;
  }
  saveRefs() {
    if (!this.dirty) return;
    this.dirty = false;
    try { fs.mkdirSync(path.dirname(this.cacheFile), { recursive: true }); fs.writeFileSync(this.cacheFile, JSON.stringify(this.refs)); } catch (e) {}
  }

  projectRefs(prproj) {
    let st;
    try { st = fs.statSync(prproj); } catch (e) { return { seqIds: [], wavs: [] }; }
    const key = prproj + '|' + st.size + '|' + Math.round(st.mtimeMs || 0);
    const cache = this.loadRefs();
    if (cache[key]) return cache[key];
    const out = readProjectRefs(prproj);
    cache[key] = out;
    this.dirty = true;
    return out;
  }

  /** Caminhos locais dos .wav do efeito (na categoria; senão em todo o pack). */
  soundsFor(it) {
    if (!it || it.kind !== 'fx' || !it.proj) return [];
    if (it.sounds) return it.sounds;
    const refs = this.projectRefs(it.proj);
    const pack = this.packs[it.packIdx], cat = pack && pack.cats[it.catIdx];
    const idx = (cat && cat.files) || {};
    const found = [];
    refs.wavs.forEach(name => {
      const hit = idx[name.toLowerCase()] || this.findInPack(pack, name);
      if (hit && found.indexOf(hit) < 0) found.push(hit);
    });
    it.sounds = found;
    this.saveRefs();
    return found;
  }

  findInPack(pack, name) {
    if (!pack) return null;
    let idx = this.packIndex[pack.dir];
    if (!idx) {
      idx = this.packIndex[pack.dir] = {};
      const walk = (d, depth) => listDir(d).forEach(f => {
        const p = path.join(d, f);
        if (isDir(p)) { if (depth < 2) walk(p, depth + 1); } else idx[f.toLowerCase()] = p;
      });
      walk(pack.dir, 0);
    }
    return idx[name.toLowerCase()] || null;
  }

  /** Payload para o host (presetRun). */
  payload(it, mode, opts) {
    opts = opts || {};
    return {
      mode: mode,
      kind: it.kind,
      name: it.key,
      label: it.label,
      file: it.proj || it.audio,
      seqIds: it.proj ? this.projectRefs(it.proj).seqIds : [],
      sounds: it.kind === 'fx' ? this.soundsFor(it) : [],
      fit: opts.fit !== false,
      center: opts.center !== false   // centralizar no corte (o host ignora em motion presets ancorados)
    };
  }
}

/**
 * .prproj = XML (geralmente gzip). Tira os ObjectUID das sequências e os nomes
 * dos .wav (os caminhos gravados são da máquina de quem criou o pack).
 */
function readProjectRefs(prproj) {
  const out = { seqIds: [], wavs: [] };
  try {
    const buf = fs.readFileSync(prproj);
    const xml = (buf[0] === 0x1f && buf[1] === 0x8b) ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
    const re = /<Sequence\s+ObjectUID="([0-9a-fA-F-]{36})"/g;
    let m;
    while ((m = re.exec(xml)) !== null) if (out.seqIds.indexOf(m[1]) < 0) out.seqIds.push(m[1]);
    const low = xml.toLowerCase();
    let i = 0;
    for (;;) {
      const j = low.indexOf('.wav', i);
      if (j < 0) break;
      const seg = xml.slice(Math.max(0, j - 300), j + 4);
      const nxt = xml.charAt(j + 4);
      const cut = (nxt === '' || nxt === '<' || nxt === '"' || nxt === "'" || nxt === '\n') ? Math.max(seg.lastIndexOf('/'), seg.lastIndexOf('\\')) : -1;
      if (cut >= 0) {
        const name = seg.slice(cut + 1);
        if (name.length < 200 && name.indexOf('<') < 0 && name.indexOf('>') < 0 && out.wavs.indexOf(name) < 0) out.wavs.push(name);
      }
      i = j + 4;
    }
  } catch (e) {}
  return out;
}

module.exports = { PresetLibrary, readProjectRefs, prettyName };
