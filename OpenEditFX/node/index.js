/*
 * index.js — fachada do motor Node do OpenEdit FX.
 * O painel (client) chama só este arquivo.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { JsonDB } = require('./database');
const scanner = require('./scanner');
const wav = require('./wav');
const audio = require('./audio');
const mogrt = require('./mogrt');
const srt = require('./srt');
const captionsLib = require('./captions');
const keywords = require('./keywords');
const sfxplan = require('./sfxplan');
const transcribeLib = require('./transcribe');
const tools = require('./tools');
const presetsLib = require('./presets');
const keys = require('./keys');
const textanim = require('./textanim');
const motionpresets = require('./motionpresets');
const zoomLib = require('./zoom');
const fillersLib = require('./fillers');
const retakesLib = require('./retakes');
const brollLib = require('./broll');
const multicamLib = require('./multicam');
const packdirs = require('./packdirs');
const fontsLib = require('./fonts');
const syncLib = require('./sync');
const { CATEGORIES } = require('./classify');

const DEFAULT_SETTINGS = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'presets', 'defaults.json'), 'utf8'));

const E = {
  CATEGORIES,
  init(extRoot, userDataDir) {
    this.extRoot = extRoot;
    this.dataDir = path.join(userDataDir || path.join(os.homedir(), '.openeditfx'), 'OpenEditFX');
    this.cacheDir = path.join(this.dataDir, 'cache');
    this.tmpDir = path.join(this.dataDir, 'tmp');
    [this.dataDir, this.cacheDir, this.tmpDir].forEach(d => fs.mkdirSync(d, { recursive: true }));
    this.packsSfx = path.join(extRoot, 'packs', 'sfx');
    this.packsMogrt = path.join(extRoot, 'packs', 'mogrt');
    this.packsRoot = path.join(extRoot, 'packs');
    this.presets = new presetsLib.PresetLibrary(path.join(this.cacheDir, 'preset-refs.json'));
    this.db = new JsonDB(path.join(this.dataDir, 'library.json'), { sfx: {}, mogrt: {}, favorites: {}, scans: {} });
    this.settingsDb = new JsonDB(path.join(this.dataDir, 'settings.json'), {});
    this.cleanTmp();
    return this;
  },

  /* ---------- relatório de erros (local; o cliente envia o arquivo/texto) ---------- */
  systemInfo() {
    const p = process.platform;
    let cpu = '';
    try { cpu = ((os.cpus()[0] || {}).model || '').replace(/\s+/g, ' ').trim(); } catch (e) {}
    return {
      os: (p === 'win32' ? 'Windows' : p === 'darwin' ? 'macOS' : p) + ' ' + os.release() + ' ' + process.arch,
      node: process.version, cpu: cpu, ramGb: Math.round(os.totalmem() / 1073741824),
      version: (function () { try { return JSON.parse(fs.readFileSync(path.join(E.extRoot, 'package.json'), 'utf8')).version; } catch (e) { return ''; } })(),
    };
  },
  /* grava o relatório na Área de Trabalho (ou, se não der, na pasta de dados) e devolve o caminho */
  saveReport(text) {
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    const name = 'OpenEditFX-relatorio-' + stamp + '.txt';
    const home = os.homedir();
    const dirs = [path.join(home, 'Desktop'), path.join(home, 'OneDrive', 'Desktop'), path.join(home, 'Área de Trabalho'), path.join(home, 'Área de Trabalho'.normalize('NFD')), this.dataDir];
    for (const d of dirs) {
      try { if (!fs.existsSync(d)) continue; const f = path.join(d, name); fs.writeFileSync(f, '﻿' + text, 'utf8'); return f; } catch (e) {}
    }
    const f = path.join(this.dataDir, name); fs.writeFileSync(f, '﻿' + text, 'utf8'); return f;
  },

  /* ---------- configurações ---------- */
  settings() {
    const s = Object.assign({}, DEFAULT_SETTINGS, this.settingsDb.data);
    s.autoEdit = Object.assign({}, DEFAULT_SETTINGS.autoEdit, this.settingsDb.data.autoEdit || {});
    return s;
  },
  saveSettings(patch) { Object.assign(this.settingsDb.data, patch); this.settingsDb.save(); return this.settings(); },
  resetSettings() { this.settingsDb.data = {}; this.settingsDb.save(true); return this.settings(); },
  defaults() { return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); },

  /* ---------- pastas ---------- */
  /* pastas de packs/ por tipo, aceitando os nomes da pasta "Packs" organizada (Moght, Sound Effects...) */
  packDirs(kind) { const d = packdirs.dirsOf(this.packsRoot, kind); return d.length ? d : [kind === 'sfx' ? this.packsSfx : this.packsMogrt]; },
  sfxRoots() { const s = this.settings(); return (s.usePacksFolder ? this.packDirs('sfx') : []).concat(s.sfxFolders || []).filter(Boolean); },
  mogrtRoots() {
    const s = this.settings();
    // pasta packs do plugin (Moght/mogrt) + pastas que o usuário escolheu; as pastas nativas do Premiere não entram
    return this.packDirs('mogrt').concat(s.mogrtFolders || []).filter(Boolean);
  },
  /* Pastas onde o próprio Premiere guarda MOGRTs (Gráficos essenciais) */
  premiereMogrtFolders() {
    const out = [];
    const home = os.homedir();
    const add = p => { try { if (fs.existsSync(p) && out.indexOf(p) < 0) out.push(p); } catch (e) {} };
    if (process.platform === 'win32') {
      const common = path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Adobe', 'Common');
      add(path.join(common, 'Motion Graphics Templates'));
      add(path.join(common, 'Essential Graphics'));
      const pf = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Adobe');
      try { fs.readdirSync(pf).filter(d => /premiere pro/i.test(d)).forEach(d => add(path.join(pf, d, 'Essential Graphics'))); } catch (e) {}
    } else {
      add(path.join(home, 'Library', 'Application Support', 'Adobe', 'Common', 'Motion Graphics Templates'));
      add(path.join(home, 'Library', 'Application Support', 'Adobe', 'Common', 'Essential Graphics'));
      try {
        fs.readdirSync('/Applications').filter(d => /premiere pro/i.test(d)).forEach(d => {
          fs.readdirSync(path.join('/Applications', d)).filter(a => /\.app$/.test(a)).forEach(a => add(path.join('/Applications', d, a, 'Contents', 'Essential Graphics')));
        });
      } catch (e) {}
    }
    return out;
  },

  /* ---------- biblioteca SFX ---------- */
  async scanSfx(onProgress, signal) {
    const r = await scanner.scanSfx(this.sfxRoots(), this.db.data.sfx, { onProgress, signal });
    this.db.data.sfx = r.files; this.db.data.scans.sfx = Date.now(); this.db.save();
    return { total: r.total, added: r.added, removed: r.removed };
  },
  sfxList() {
    const fav = this.db.data.favorites;
    return Object.values(this.db.data.sfx).map(f => Object.assign({}, f, { favorite: !!fav['sfx:' + f.path] }));
  },
  setSfxCategory(p, cat) { const f = this.db.data.sfx[p]; if (f) { f.category = cat; f.manual = true; this.db.save(); } return f; },
  setDuration(p, d) { const f = this.db.data.sfx[p]; if (f && !f.duration) { f.duration = d; this.db.save(); } },

  /* ---------- MOGRT ---------- */
  /* After Effects instalado? Templates feitos nele só abrem no Premiere com ele no computador */
  /* Copia arquivos .mogrt escolhidos pelo usuário para uma pasta própria (dataDir/Templates importados/<sub>) */
  importMogrts(files, sub) {
    const dir = path.join(this.dataDir, 'Templates importados', String(sub || 'Geral').replace(/[\\/:*?"<>|]/g, '_'));
    fs.mkdirSync(dir, { recursive: true });
    const out = [];
    for (const f of [].concat(files || [])) {
      if (!f || !/\.mogrt$/i.test(f) || !fs.existsSync(f)) continue;
      const dst = path.join(dir, path.basename(f));
      if (path.resolve(dst).toLowerCase() !== path.resolve(f).toLowerCase()) fs.copyFileSync(f, dst);
      out.push(dst);
    }
    return { dir, files: out };
  },
  aeInstalled() {
    if (this._ae !== undefined) return this._ae;
    let ok = false;
    try {
      if (process.platform === 'win32') {
        const pf = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Adobe');
        ok = fs.readdirSync(pf).some(d => /^adobe after effects/i.test(d));
      } else ok = fs.readdirSync('/Applications').some(d => /^adobe after effects/i.test(d));
    } catch (e) {}
    this._ae = ok; return ok;
  },
  isAeMogrt(f) { return !!f && (/aefx|after ?effects/i.test(f.author || '') || (!f.author && f.app === 'ae')); },
  /* true quando o template precisa do After Effects e ele não está instalado */
  mogrtNeedsAe(p) {
    if (!p || this.aeInstalled()) return false;
    const key = Object.keys(this.db.data.mogrt).find(k => path.resolve(k).toLowerCase() === path.resolve(p).toLowerCase());
    return key ? this.isAeMogrt(this.db.data.mogrt[key]) : false;
  },
  async scanMogrt(onProgress, signal) {
    this._ae = undefined;   // reconfere a cada varredura (o usuário pode ter instalado o After Effects)
    const r = await scanner.scanMogrt(this.mogrtRoots(), this.db.data.mogrt, mogrt, path.join(this.cacheDir, 'mogrt'), { onProgress, signal });
    this.db.data.mogrt = r.files; this.db.data.scans.mogrt = Date.now(); this.db.save();
    return { total: r.total, added: r.added, removed: r.removed };
  },
  mogrtList() {
    const fav = this.db.data.favorites;
    const roots = this.mogrtRoots().map(r => path.resolve(r).toLowerCase());
    return Object.values(this.db.data.mogrt).filter(f => roots.indexOf(path.resolve(f.root || '').toLowerCase()) >= 0).map(f => Object.assign({}, f, { favorite: !!fav['mogrt:' + f.path], ae: this.isAeMogrt(f) }));
  },
  setMogrtCategory(p, cat) { const f = this.db.data.mogrt[p]; if (f) { f.category = cat; f.manual = true; this.db.save(); } return f; },

  /* ---------- Presets (packs de efeitos .prproj) ---------- */
  presetRoots() { return (this.settings().presetFolders || []).filter(Boolean); },
  scanPresets() { return this.presets.scan(this.packsRoot, this.presetRoots()); },
  presetPacks() { return this.presets.packs.length ? this.presets.summary() : this.scanPresets(); },
  presetCategory(packIdx, catIdx) { return this.presets.category(packIdx, catIdx); },
  presetSearch(q, limit) { return this.presets.search(q, limit); },
  presetFind(id) { if (!this.presets.packs.length) this.scanPresets(); return this.presets.find(id); },
  presetSounds(it) { return this.presets.soundsFor(it); },
  presetCover(packIdx) { return this.presets.cover(packIdx); },
  presetPayload(it, mode, opts) { return this.presets.payload(it, mode, opts); },
  /* ---------- Animação de texto (MOGRTs) ---------- */
  textAnimRoots() { return textanim.rootsIn(this.packsRoot).concat(this.settings().textAnimFolders || []).filter(Boolean); },
  async scanTextAnim(onProgress, signal) {
    const r = await textanim.scan(this.textAnimRoots(), this.db.data.textanim || {}, mogrt, path.join(this.cacheDir, 'mogrt'), { onProgress, signal });
    this.db.data.textanim = r.files; this.db.data.scans.textanim = Date.now(); this.db.save();
    return { total: r.total, added: r.added, removed: r.removed };
  },
  textAnimScanned() { return !!(this.db.data.scans && this.db.data.scans.textanim); },
  textAnimList() { return Object.values(this.db.data.textanim || {}).sort((a, b) => a.category === b.category ? a.name.localeCompare(b.name, undefined, { numeric: true }) : a.category.localeCompare(b.category)); },

  /* ---------- Motion Presets (entrada/saída no clipe) ---------- */
  motionRoots() { return motionpresets.rootsIn(this.packsRoot).concat(this.settings().motionFolders || []).filter(Boolean); },
  scanMotion() { this._motion = motionpresets.scan(this.motionRoots()); return this._motion; },
  motionList() { return this._motion || this.scanMotion(); },
  /* ---------- vícios de linguagem ---------- */
  fillerDefaults(lang) { return fillersLib.defaults(lang || this.settings().transcribeLang); },
  /* usa a transcrição (onde está o vício) + a análise de áudio atual (onde ele começa e termina) */
  fillers(transcript, opts) {
    opts = opts || {};
    const t = transcript || this.lastTranscript();
    if (!t || !t.words || !t.words.length) { const e = new Error('NO_TRANSCRIPT'); e.code = 'NO_TRANSCRIPT'; throw e; }
    return fillersLib.detect(t, this.env(), opts.offset || 0, opts);
  },

  /* ---------- tomadas repetidas (fica a última) ---------- */
  retakes(transcript, opts) {
    const t = transcript || this.lastTranscript();
    if (!t || !t.words || !t.words.length) { const e = new Error('NO_TRANSCRIPT'); e.code = 'NO_TRANSCRIPT'; throw e; }
    return retakesLib.detect(t, opts || {});
  },

  /* ---------- B-roll das pastas do usuário ---------- */
  brollScan(folders, force) {
    folders = folders || this.settings().brollFolders || [];
    const key = JSON.stringify(folders);
    if (!force && this._broll && this._broll.key === key) return this._broll.files;
    const files = brollLib.scan(folders);
    this._broll = { key, files };
    return files;
  },
  brollPlan(transcript, opts) {
    opts = opts || {};
    const t = transcript || this.lastTranscript();
    if (!t || !t.words || !t.words.length) { const e = new Error('NO_TRANSCRIPT'); e.code = 'NO_TRANSCRIPT'; throw e; }
    const files = this.brollScan(opts.folders, opts.rescan);
    return brollLib.plan(t, files, opts);
  },

  /* ---------- corte multicâmera ---------- */
  /* mics: [{ file, offset }] (áudio de cada microfone, tempo da timeline) -> plano de câmeras */
  async multicamPlan(mics, opts, onProgress, signal) {
    const envs = [];
    for (let i = 0; i < mics.length; i++) {
      const e = await wav.envelope(mics[i].file, { windowMs: 10, signal, onProgress: p => onProgress && onProgress((i + p) / mics.length) });
      envs.push({ db: e.db, windowSec: e.windowSec, offset: mics[i].offset || 0 });
    }
    return multicamLib.plan(envs, opts || {});
  },

  /* ---------- Auto Zoom ---------- */
  zoomPlan(clips, opts) { return zoomLib.plan(clips, opts); },


  /* payload do pipeline de copiar/colar (presetRun) para um preset IN/OUT ancorado no clipe */
  motionPayload(file, mode, label, anchor, opts) {
    return { mode, kind: 'fx', name: path.basename(file, '.prproj'), label, file, seqIds: this.presets.projectRefs(file).seqIds, sounds: [], fit: !opts || opts.fit !== false, anchor };
  },

  /* fontes instaladas (para trocar a fonte do template e avisar fonte que falta) */
  fonts(force) { if (!this._fonts || force) this._fonts = fontsLib.list(path.join(this.cacheDir, 'fonts.json')); return this._fonts; },
  fontInstalled(ps) {
    if (!ps) return true;
    if (!this._fontSet) {
      this._fontSet = {}; this._varSet = {};
      this.fonts().forEach(f => {
        this._fontSet[String(f.ps).toLowerCase()] = 1;
        // fonte variável (Fredoka[wdth,wght].ttf): vale para todos os pesos da família
        if (/\[/.test(path.basename(f.file || ''))) this._varSet[String(f.family).toLowerCase().replace(/[^a-z0-9]/g, '')] = 1;
      });
    }
    if (this._fontSet[String(ps).toLowerCase()]) return true;
    return !!this._varSet[String(ps).split('-')[0].toLowerCase().replace(/[^a-z0-9]/g, '')];
  },
  /* instala as fontes que faltam (pack primeiro, depois Google Fonts) e relê a lista */
  /* opts: { online, folders: [pastas do usuário], skipPacks, onProgress } */
  async installFonts(psList, mogrtPaths, online, opts) {
    opts = opts || {};
    const r = await fontsLib.installMissing(psList, mogrtPaths, { online: online !== false, tmpDir: this.tmpDir, cacheDir: this.cacheDir, folders: opts.folders || [], skipPacks: !!opts.skipPacks, onProgress: opts.onProgress });
    this._fonts = null; this._fontSet = null; this._varSet = null;
    return r;
  },
  fontLinks(mogrtPaths) { return fontsLib.fontLinks(mogrtPaths); },

  sendKey(k) { return keys.sendToPremiere(this.dataDir, k); },
  reveal(p) { keys.reveal(p); },

  /* ---------- favoritos (sfx, mogrt, tool, motion, transition) ---------- */
  toggleFavorite(kind, id) {
    const k = kind + ':' + id, f = this.db.data.favorites;
    if (f[k]) delete f[k]; else f[k] = Date.now();
    this.db.save();
    return !!f[k];
  },
  favorites() { return Object.keys(this.db.data.favorites); },

  /* ---------- análise de áudio ---------- */
  tmp(name) { return path.join(this.tmpDir, name); },
  cleanTmp() {
    try { for (const f of fs.readdirSync(this.tmpDir)) { const p = path.join(this.tmpDir, f); if (Date.now() - fs.statSync(p).mtimeMs > 6 * 3600e3) fs.unlinkSync(p); } } catch (e) {}
  },
  async analyze(wavFile, onProgress, signal) {
    const env = await wav.envelope(wavFile, { windowMs: 10, onProgress: p => onProgress && onProgress(p), signal });
    this._env = env; this._envFile = wavFile;
    return { duration: env.duration, peakDb: env.peakDb, rmsDb: env.rmsDb, levels: audio.levels(env) };
  },
  env() { if (!this._env) throw new Error('NO_ANALYSIS'); return this._env; },
  silences(opts) { return audio.detectSilences(this.env(), opts); },
  pauses(opts) { return audio.detectPauses(this.env(), opts); },
  voice(opts) { return audio.voiceSegments(this.env(), opts); },
  normalize(opts) { return audio.normalizeGain(this.env(), opts); },
  overview(cols) { return audio.overview(this.env(), cols); },
  remapTime: audio.remapTime,

  /* Monta o mix 16 kHz a partir das fontes dos clipes (quando não há preset WAV do Premiere) */
  async mixFromClips(clips, duration, onProgress, signal) {
    const ff = tools.findFfmpeg(this.settings().ffmpegPath);
    const rate = 16000;
    const mix = new Float32Array(Math.ceil(duration * rate) + rate);
    let i = 0;
    for (const c of clips) {
      if (signal && signal.cancelled) throw new Error('CANCELLED');
      const tmp = this.tmp('clip_' + (i++) + '.wav');
      const dur = c.end - c.start;
      if (ff) await tools.extractAudio(ff, c.path, c.inPoint, dur, tmp, signal);
      else if (/\.(wav|aiff?)$/i.test(c.path)) {
        const full = this.tmp('src_' + i + '.wav');
        await wav.toMono16k(c.path, full, { signal });
        wav.sliceWav16(full, tmp, c.inPoint, c.inPoint + dur); fs.unlinkSync(full);
      } else throw new Error('NO_FFMPEG');
      const off = Math.round(c.start * rate);
      await wav.streamMono(tmp, (m, n, base) => { for (let k = 0; k < n; k++) { const j = off + base + k; if (j < mix.length) mix[j] += m[k]; } });
      try { fs.unlinkSync(tmp); } catch (e) {}
      onProgress && onProgress(i / clips.length);
    }
    const out = this.tmp('mix_' + Date.now() + '.wav');
    const buf = Buffer.alloc(44 + mix.length * 2);
    wav.writeWavHeader(buf, rate, 1, 16, mix.length * 2);
    for (let k = 0; k < mix.length; k++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(mix[k] * 32767))), 44 + k * 2);
    fs.writeFileSync(out, buf);
    return out;
  },

  /* ---------- sincronização de câmeras / áudios ---------- */
  /*
   * units: [{ id, name, path, inPoint, start, end, hasVideo, wav?, wavOffset? }]
   *   wav = render da trilha pelo Premiere (sem ffmpeg); senão o áudio sai do arquivo com ffmpeg.
   * -> { ref, units: [{ id, duration, silent, error }] }
   */
  async syncAnalyze(units, onProgress, signal) {
    const ff = this.ffmpeg();
    (this._syncTmp || []).forEach(f => { try { fs.unlinkSync(f); } catch (e) {} });
    this._syncTmp = [];
    const out = [];
    for (let i = 0; i < units.length; i++) {
      const u = Object.assign({}, units[i]), dur = Math.max(0, u.end - u.start);
      if (signal && signal.cancelled) throw new Error('CANCELLED');
      const prog = p => onProgress && onProgress((i + p) / units.length);
      try {
        let file, from = 0, to = null;
        if (u.wav) { file = u.wav; from = u.start - (u.wavOffset || 0); to = from + dur; }
        else if (ff) {
          file = this.tmp('sync_' + i + '_' + Date.now() + '.wav');
          this._syncTmp.push(file);
          await tools.run(ff, ['-hide_banner', '-y', '-ss', String(u.inPoint || 0), '-t', String(dur), '-i', u.path, '-vn', '-ac', '1', '-ar', '8000', '-c:a', 'pcm_s16le', file], { signal });
        } else if (/\.(wav|aiff?)$/i.test(u.path || '')) { file = u.path; from = u.inPoint || 0; to = from + dur; }
        else { const e = new Error('NO_FFMPEG'); e.code = 'NO_FFMPEG'; throw e; }
        u.fp = await syncLib.fingerprint(file, from, to, { signal, onProgress: prog });
      } catch (e) {
        if (String(e.message) === 'CANCELLED') throw e;
        u.error = e.code || (/does not contain any stream|matches no streams|Invalid data/i.test(String(e.message)) ? 'NO_AUDIO_STREAM' : 'SYNC_READ');
      }
      out.push(u);
      prog(1);
    }
    this._sync = out;
    const ref = syncLib.pickRef(out.filter(u => u.fp));
    return { ref: ref ? ref.id : null, units: out.map(u => ({ id: u.id, duration: u.fp ? +u.fp.duration.toFixed(2) : 0, silent: !!(u.fp && u.fp.silent), error: u.error || null })) };
  },
  /* -> { ref, results: [{ id, ok, level, delta, newStart, via, reason }] } */
  syncSolve(refId) {
    if (!this._sync) throw new Error('NO_ANALYSIS');
    const list = this._sync.filter(u => u.fp);
    if (!list.length) { const e = new Error('SYNC_NO_AUDIO'); e.code = 'SYNC_NO_AUDIO'; throw e; }
    const r = syncLib.solve(list, refId);
    this._sync.filter(u => !u.fp).forEach(u => r.results.push({ id: u.id, ok: false, level: 'low', reason: u.error || 'SYNC_READ', delta: 0, newStart: u.start }));
    return r;
  },

  /* ---------- transcrição ---------- */
  /*
   * Transcrição vem do SRT exportado pelo Premiere (Texto › Transcrição › Exportar SRT)
   * ou de qualquer SRT. Vira palavras com tempo para títulos, cortes por frase e SFX.
   */
  transcriptFromSrt(file) {
    const s = this.settings();
    const blocks = srt.parseAny(fs.readFileSync(file, 'utf8'), path.extname(file), this._fps);
    if (!blocks.length) { const e = new Error('SRT_INVALID'); e.code = 'SRT_INVALID'; throw e; }
    const r = transcribeLib.fromBlocks(blocks, s.transcribeLang);
    r.file = file;
    r.words = keywords.highlights(r.words, s.transcribeLang);
    this.setTranscript(r);
    return r;
  },
  setFps(f) { this._fps = f; },
  /*
   * Pós-processamento das legendas (igual para Auto Edit e aba Legendas).
   * opts: mode 'original'|'reflow', maxChars, lines, maxDur, minPause, singleWord,
   *       removePunct, removeBreaks, uppercase
   * Cada bloco sai com words[] (tempo de cada palavra) para o karaokê.
   */
  processCaptions(t, opts) { return captionsLib.processCaptions(t, opts); },
  clearTranscript() { this._transcript = null; try { fs.unlinkSync(path.join(this.dataDir, 'last-transcript.json')); } catch (e) {} },
  lastTranscript() {
    if (this._transcript) return this._transcript;
    try { return (this._transcript = JSON.parse(fs.readFileSync(path.join(this.dataDir, 'last-transcript.json'), 'utf8'))); } catch (e) { return null; }
  },
  setTranscript(t) { this._transcript = t; fs.writeFileSync(path.join(this.dataDir, 'last-transcript.json'), JSON.stringify(t)); },
  /* desloca a transcrição depois de remover silêncios */
  remapTranscript(t, removed) {
    if (!t || !removed || !removed.length) return t;
    const words = [];
    for (const w of t.words) {
      let a = audio.remapTime(w.start, removed), b = audio.remapTime(w.end, removed);
      if (a == null && b == null) continue;
      if (a == null) a = b - Math.min(0.2, w.end - w.start);
      if (b == null) b = a + Math.min(0.2, w.end - w.start);
      words.push(Object.assign({}, w, { start: +a.toFixed(3), end: +b.toFixed(3) }));
    }
    return Object.assign({}, t, { words, segments: transcribeLib.groupSegments(words) });
  },

  /* ---------- legendas / SRT / títulos ---------- */
  parseSrt(file) { return srt.parse(fs.readFileSync(file, 'utf8')); },
  buildSrt(blocks) { return srt.build(blocks); },
  writeSrt(blocks, name) { const p = this.tmp((name || 'captions') + '_' + Date.now() + '.srt'); fs.writeFileSync(p, '﻿' + srt.build(blocks), 'utf8'); return p; },
  captionBlocks(words, opts) { return srt.blocksFromWords(words, opts); },
  highlightCaptions(blocks, opts) { return captionsLib.highlightBlocks(blocks, Object.assign({ lang: this.settings().transcribeLang }, opts || {})); },
  titles(t, density) { return keywords.titles(t.segments, t.words, this.settings().transcribeLang, density); },
  impactMoments(t) { return keywords.impactMoments(t.words, this.settings().transcribeLang); },

  /* ---------- SFX automático ---------- */
  sfxPlan(events, opts) {
    const s = this.settings();
    return sfxplan.plan({ events, library: this.sfxList(), categories: opts && opts.categories || s.sfxCategories, minSpacing: opts && opts.minSpacing != null ? opts.minSpacing : s.sfxMinSpacing, gainDb: s.sfxGainDb, preferFavorites: true });
  },

  /* ---------- links do painel (data/config.json) ---------- */
  config() {
    const def = { repoUrl: 'https://github.com/craudiomoreira/openeditfx', issuesUrl: 'https://github.com/craudiomoreira/openeditfx/issues', supportEmail: '', whatsapp: '' };
    let c = {};
    try { c = JSON.parse(fs.readFileSync(path.join(this.extRoot, 'data', 'config.json'), 'utf8')); } catch (e) {}
    const out = Object.assign({}, def);
    Object.keys(def).forEach(k => {
      let v = typeof c[k] === 'string' ? c[k].trim() : '';
      if (/Url$/.test(k) && v && !/^https?:\/\//i.test(v)) v = '';
      if (k === 'whatsapp') v = v.replace(/\D/g, '');
      if (v || k === 'supportEmail' || k === 'whatsapp') out[k] = v || def[k];
    });
    return out;
  },

  /* ---------- ferramentas ---------- */
  wavPreset(appPath) { return tools.findWavPreset(appPath, this.extRoot); },
  ffmpeg() { return tools.findFfmpeg(this.settings().ffmpegPath); },
  async sceneCuts(clips, threshold, signal, onProgress) {
    const ff = this.ffmpeg();
    if (!ff) throw new Error('NO_FFMPEG');
    const out = [];
    let i = 0;
    for (const c of clips) {
      const ts = await tools.sceneChanges(ff, c.path, c.inPoint, c.inPoint + (c.end - c.start), threshold, signal);
      ts.forEach(t => out.push({ time: +(c.start + (t - c.inPoint)).toFixed(3), reason: 'scene' }));
      onProgress && onProgress(++i / clips.length);
    }
    return out;
  }
};

module.exports = E;
