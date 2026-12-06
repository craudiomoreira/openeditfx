/*
 * tools.js — localiza recursos externos:
 *   - preset .epr de WAV do próprio Premiere (para renderizar o mix da timeline)
 *   - ffmpeg (opcional: detecção de cenas e fallback de áudio)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

/* Procura "Waveform Audio *.epr" / pasta 57415645 ("WAVE") dentro do Premiere */
function findWavPreset(appPath, extRoot) {
  const roots = [];
  // preset que acompanha o plugin (se o usuário colocar um em data/presets)
  if (extRoot) roots.push(path.join(extRoot, 'data', 'presets'));
  if (appPath) {
    let base = appPath;
    // macOS: .../Adobe Premiere Pro 2024.app  -> Contents
    if (/\.app$/i.test(base)) base = path.join(base, 'Contents');
    roots.push(path.join(base, 'MediaIO', 'systempresets'), path.join(base, 'Settings', 'EncoderPresets'), base);
  }
  // instalações padrão (caso app.path venha vazio)
  if (process.platform === 'win32') {
    const pf = process.env.ProgramFiles || 'C:\\Program Files';
    try { fs.readdirSync(path.join(pf, 'Adobe')).filter(d => /premiere|media encoder/i.test(d)).forEach(d => roots.push(path.join(pf, 'Adobe', d, 'MediaIO', 'systempresets'))); } catch (e) {}
  } else {
    try { fs.readdirSync('/Applications').filter(d => /premiere|media encoder/i.test(d)).forEach(d => fs.readdirSync(path.join('/Applications', d)).filter(a => /\.app$/.test(a)).forEach(a => roots.push(path.join('/Applications', d, a, 'Contents', 'MediaIO', 'systempresets')))); } catch (e) {}
  }
  const found = [];
  const visit = (dir, depth) => {
    if (depth > 4 || found.length > 20) return;
    let list; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const d of list) {
      const p = path.join(dir, d.name);
      if (d.isDirectory()) visit(p, depth + 1);
      else if (/\.epr$/i.test(d.name) && (/57415645/.test(dir) || /wave|wav/i.test(d.name))) found.push(p);
    }
  };
  for (const r of roots) if (fs.existsSync(r)) { visit(r, 0); if (found.length) break; }
  // prefere 48 kHz 16-bit
  found.sort((a, b) => score(b) - score(a));
  return found[0] || null;
  function score(p) { const n = path.basename(p); return (/48/.test(n) ? 2 : 0) + (/16/.test(n) ? 1 : 0); }
}

function findFfmpeg(custom) {
  const cands = [];
  if (custom) cands.push(custom);
  const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  (process.env.PATH || '').split(path.delimiter).forEach(d => d && cands.push(path.join(d, exe)));
  if (process.platform === 'win32') cands.push('C:\\ffmpeg\\bin\\ffmpeg.exe', path.join(process.env.ProgramFiles || 'C:\\Program Files', 'ffmpeg', 'bin', 'ffmpeg.exe'));
  else cands.push('/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg');
  for (const c of cands) { try { if (fs.existsSync(c) && fs.statSync(c).isFile()) return c; } catch (e) {} }
  return null;
}

function run(exe, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(exe, args, { windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d; if (out.length > 2e6) out = out.slice(-1e6); });
    p.stderr.on('data', d => { err += d; if (err.length > 4e6) err = err.slice(-2e6); if (opts.onData) opts.onData(String(d)); });
    if (opts.signal) opts.signal.onCancel = () => { try { p.kill(); } catch (e) {} };
    p.on('error', reject);
    p.on('close', code => code === 0 ? resolve({ out, err }) : reject(new Error('ffmpeg ' + code + ': ' + err.slice(-300))));
  });
}

/* Detecção de mudança de cena num arquivo (segundos do arquivo de origem) */
async function sceneChanges(ffmpeg, file, from, to, threshold, signal) {
  const args = ['-hide_banner', '-nostats', '-ss', String(from), '-to', String(to), '-i', file, '-an', '-vf', `scale=320:-2,select='gt(scene,${threshold || 0.35})',showinfo`, '-f', 'null', '-'];
  const { err } = await run(ffmpeg, args, { signal });
  const times = [];
  err.replace(/pts_time:([\d.]+)/g, (m, t) => { times.push(from + Number(t)); return m; });
  return times;
}

/* Fallback: extrai um trecho de áudio de qualquer mídia para WAV 16 kHz mono */
function extractAudio(ffmpeg, file, from, dur, out, signal) {
  return run(ffmpeg, ['-hide_banner', '-y', '-ss', String(from), '-t', String(dur), '-i', file, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', out], { signal });
}

module.exports = { findWavPreset, findFfmpeg, sceneChanges, extractAudio, run };
