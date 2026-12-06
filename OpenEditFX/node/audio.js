/*
 * audio.js — análise do envelope de áudio:
 * silêncios, pausas (pontos de corte), presença de voz (ducking) e loudness.
 * Tudo trabalha sobre o envelope RMS (dBFS por janela) gerado por wav.envelope().
 */
'use strict';

function percentile(arr, p) {
  const a = Array.from(arr).filter(v => v > -119).sort((x, y) => x - y);
  if (!a.length) return -120;
  return a[Math.min(a.length - 1, Math.max(0, Math.floor(p * (a.length - 1))))];
}

/* Estima piso de ruído e nível de fala */
function levels(env) {
  return { floor: percentile(env.db, 0.10), speech: percentile(env.db, 0.90), peak: env.peakDb, rms: env.rmsDb };
}

/*
 * Threshold automático: sensibilidade 1..10.
 * 1 = só corta silêncio profundo, 10 = corta até respiros e ruído de fundo.
 */
function autoThreshold(env, sensitivity) {
  const { floor, speech } = levels(env);
  const s = Math.max(1, Math.min(10, sensitivity || 5));
  const k = 0.08 + (s - 1) * (0.42 / 9); // 0.08 .. 0.50 do caminho entre piso e fala
  let thr = floor + (speech - floor) * k;
  if (speech - floor < 6) thr = floor + 3; // áudio muito comprimido / sem dinâmica
  return Math.max(-70, Math.min(-12, thr));
}

/* Suaviza com janela móvel (evita que estalos curtos "quebrem" um silêncio) */
function smooth(db, radius) {
  if (radius < 1) return db;
  const out = new Float32Array(db.length);
  // média em potência
  const pw = new Float64Array(db.length + 1);
  for (let i = 0; i < db.length; i++) pw[i + 1] = pw[i] + Math.pow(10, db[i] / 10);
  for (let i = 0; i < db.length; i++) {
    const a = Math.max(0, i - radius), b = Math.min(db.length, i + radius + 1);
    out[i] = 10 * Math.log10(Math.max(1e-12, (pw[b] - pw[a]) / (b - a)));
  }
  return out;
}

/* Trechos abaixo do threshold com duração >= minDur (segundos) */
function quietRuns(env, thr, minDur, holdSec) {
  const w = env.windowSec;
  const db = smooth(env.db, Math.round((holdSec || 0.03) / w));
  const runs = [];
  let start = -1;
  for (let i = 0; i <= db.length; i++) {
    const quiet = i < db.length && db[i] < thr;
    if (quiet && start < 0) start = i;
    else if (!quiet && start >= 0) {
      const a = start * w, b = i * w;
      if (b - a >= minDur) runs.push([a, b]);
      start = -1;
    }
  }
  return runs;
}

/*
 * detectSilences
 * opts: sensitivity(1-10), thresholdDb (null=auto), minSilence (s),
 *       padBefore (ms, antes da fala recomeçar), padAfter (ms, depois que a fala termina),
 *       offset (s, soma no resultado), keepEdges (bool)
 */
function detectSilences(env, opts = {}) {
  const thr = (opts.thresholdDb == null || opts.thresholdDb === 'auto') ? autoThreshold(env, opts.sensitivity) : Number(opts.thresholdDb);
  const minS = Math.max(0.05, Number(opts.minSilence) || 0.5);
  const pb = (Number(opts.padBefore) || 0) / 1000, pa = (Number(opts.padAfter) || 0) / 1000;
  const runs = quietRuns(env, thr, minS, 0.02);
  const out = [];
  const dur = env.duration;
  for (const [a0, b0] of runs) {
    // início do arquivo: não precisa de padding antes da 1ª fala além de pb; fim idem
    const a = a0 <= 0.001 ? 0 : a0 + pa;
    const b = b0 >= dur - 0.001 ? dur : b0 - pb;
    if (b - a >= Math.min(0.1, minS)) out.push({ start: a, end: b });
  }
  const off = Number(opts.offset) || 0;
  const ranges = out.map(r => ({ start: +(r.start + off).toFixed(4), end: +(r.end + off).toFixed(4), dur: +(r.end - r.start).toFixed(4) }));
  return { thresholdDb: +thr.toFixed(1), ranges, total: +ranges.reduce((s, r) => s + r.dur, 0).toFixed(3), levels: levels(env) };
}

/*
 * detectPauses — pontos de corte naturais (pausas curtas entre frases).
 * Retorna o meio de cada pausa >= minPause.
 */
function detectPauses(env, opts = {}) {
  const thr = (opts.thresholdDb == null || opts.thresholdDb === 'auto') ? autoThreshold(env, opts.sensitivity) : Number(opts.thresholdDb);
  const minP = Math.max(0.05, Number(opts.minPause) || 0.25);
  const minGap = Number(opts.minClip) || 1.0; // não criar clipes menores que isso
  const runs = quietRuns(env, thr, minP, 0.015);
  const off = Number(opts.offset) || 0;
  const pts = [];
  let last = -1e9;
  for (const [a, b] of runs) {
    if (a <= 0.001 || b >= env.duration - 0.001) continue;
    const t = (a + b) / 2;
    if (t - last < minGap) continue;
    pts.push({ time: +(t + off).toFixed(4), pause: +(b - a).toFixed(3), reason: 'pause' });
    last = t;
  }
  return { thresholdDb: +thr.toFixed(1), cuts: pts };
}

/*
 * voiceSegments — onde existe voz (para ducking). Une trechos próximos
 * (gap < mergeGap) para não "bombear" a música entre palavras.
 */
function voiceSegments(env, opts = {}) {
  const thr = (opts.thresholdDb == null || opts.thresholdDb === 'auto') ? autoThreshold(env, opts.sensitivity || 4) : Number(opts.thresholdDb);
  const mergeGap = Number(opts.mergeGap) || 0.6;
  const minVoice = Number(opts.minVoice) || 0.25;
  const w = env.windowSec;
  const db = smooth(env.db, Math.round(0.05 / w));
  const segs = [];
  let s = -1;
  for (let i = 0; i <= db.length; i++) {
    const loud = i < db.length && db[i] >= thr;
    if (loud && s < 0) s = i;
    else if (!loud && s >= 0) { segs.push([s * w, i * w]); s = -1; }
  }
  const merged = [];
  for (const g of segs) {
    const last = merged[merged.length - 1];
    if (last && g[0] - last[1] < mergeGap) last[1] = g[1];
    else merged.push([g[0], g[1]]);
  }
  const off = Number(opts.offset) || 0;
  const out = merged.filter(g => g[1] - g[0] >= minVoice).map(g => ({ start: +(g[0] + off).toFixed(3), end: +(g[1] + off).toFixed(3) }));
  return { thresholdDb: +thr.toFixed(1), segments: out, coverage: env.duration ? out.reduce((a, g) => a + g.end - g.start, 0) / env.duration : 0 };
}

/* Ganho sugerido para normalizar (alvo em dBFS RMS, limitado pelo pico) */
function normalizeGain(env, opts = {}) {
  const target = opts.targetRms != null ? Number(opts.targetRms) : -18;
  const ceiling = opts.peakCeiling != null ? Number(opts.peakCeiling) : -1;
  // RMS só dos trechos com som (ignora silêncios)
  const thr = autoThreshold(env, 3);
  let p = 0, n = 0;
  for (const v of env.db) if (v >= thr) { p += Math.pow(10, v / 10); n++; }
  const activeRms = n ? 10 * Math.log10(p / n) : env.rmsDb;
  let gain = target - activeRms;
  if (env.peakDb + gain > ceiling) gain = ceiling - env.peakDb;
  return { gainDb: +gain.toFixed(2), activeRmsDb: +activeRms.toFixed(2), peakDb: +env.peakDb.toFixed(2) };
}

/* Reduz o envelope para desenhar a forma de onda no painel (N colunas) */
function overview(env, columns) {
  const n = Math.max(1, columns || 600);
  const out = new Array(n);
  const step = env.db.length / n;
  for (let i = 0; i < n; i++) {
    let m = -120;
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    for (let j = a; j < b && j < env.db.length; j++) if (env.db[j] > m) m = env.db[j];
    out[i] = +m.toFixed(1);
  }
  return out;
}

/*
 * Remapeia tempos depois de remover trechos (ex.: palavras da transcrição).
 * Retorna null se o tempo caiu dentro de um trecho removido.
 */
function remapTime(t, removed) {
  let shift = 0;
  for (const r of removed) {
    if (t >= r.end) shift += r.end - r.start;
    else if (t > r.start) return null;
    else break;
  }
  return t - shift;
}

module.exports = { levels, autoThreshold, detectSilences, detectPauses, voiceSegments, normalizeGain, overview, remapTime, percentile };
