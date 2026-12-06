/*
 * sync.js — sincronização de câmeras e áudios pela forma de onda (estilo PluralEyes / "Sincronizar" do Premiere).
 *
 * 1) Cada fonte (câmera, gravador externo, celular...) vira uma "impressão" de ataques sonoros:
 *    energia a cada 1 ms (com pré-ênfase), depois a subida do log da energia (onset).
 *    O log torna a comparação independente do volume e do microfone.
 * 2) Correlação cruzada por FFT nas impressões de 10 ms → atraso aproximado em qualquer distância.
 * 3) Refinamento a 1 ms em ±20 ms ao redor do pico.
 * 4) Confiança = quanto o pico se destaca do segundo melhor pico e do ruído da correlação.
 * Fontes que não se sobrepõem à referência são sincronizadas em cadeia (por outra fonte já sincronizada).
 */
'use strict';
const fs = require('fs');
const wav = require('./wav');

const FINE_HZ = 1000;     // impressão fina: 1 ms
const COARSE = 10;        // impressão grossa: 10 ms (10 blocos finos)
const MAX_SECS = 3 * 3600;

/* ---------- impressão de áudio ---------- */
/**
 * Lê o WAV (qualquer taxa) do segundo "from" até "to" e devolve a energia por ms.
 * -> { fine: Float32Array (energia por ms), duration }
 */
async function energyOf(file, from, to, opts = {}) {
  const h = wav.parseHeader(file);
  const rate = h.sampleRate;
  const a = Math.max(0, Math.floor((from || 0) * rate));
  const b = to != null ? Math.min(h.frames, Math.ceil(to * rate)) : h.frames;
  const lim = Math.min(b, a + MAX_SECS * rate);
  const block = rate / FINE_HZ;                 // amostras por ms (pode ser fracionário: 44.1)
  const n = Math.max(0, Math.floor((lim - a) / block));
  const fine = new Float32Array(n), raw = new Float32Array(n);
  let prev = 0;
  await wav.streamMono(file, (m, cnt, base) => {
    for (let k = 0; k < cnt; k++) {
      const pos = base + k;
      if (pos < a || pos >= lim) continue;
      const x = m[k], y = x - 0.97 * prev; prev = x;   // pré-ênfase: tira o ronco grave que muda de mic para mic
      const i = Math.floor((pos - a) / block);
      if (i < n) { fine[i] += y * y; raw[i] += x * x; }
    }
  }, { signal: opts.signal, onProgress: opts.onProgress });
  return { fine, raw, duration: n / FINE_HZ, src: { file, from: a / rate, rate } };
}

/* onset: subida do log da energia, normalizado (média 0, desvio 1) */
function onset(energy, group) {
  const n = Math.floor(energy.length / group), e = new Float64Array(n);
  let max = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < group; k++) s += energy[i * group + k]; e[i] = s; if (s > max) max = s; }
  const eps = max * 1e-7 + 1e-12;
  const o = new Float32Array(n);
  let lp = n ? Math.log(e[0] + eps) : 0;   // sem pico falso no 1º quadro
  for (let i = 0; i < n; i++) { const l = Math.log(e[i] + eps); o[i] = Math.max(0, l - lp); lp = l; }
  return zscore(o);
}

function zscore(v) {
  const n = v.length; if (!n) return v;
  let m = 0; for (let i = 0; i < n; i++) m += v[i]; m /= n;
  let s = 0; for (let i = 0; i < n; i++) { v[i] -= m; s += v[i] * v[i]; }
  s = Math.sqrt(s / n) || 1;
  for (let i = 0; i < n; i++) v[i] /= s;
  return v;
}

/** impressão completa de uma fonte */
async function fingerprint(file, from, to, opts) {
  const { fine, raw, duration, src } = await energyOf(file, from, to, opts);
  let loud = 0; for (let i = 0; i < raw.length; i++) loud += raw[i];
  // grossa: agudos (pré-ênfase) + faixa cheia; cada uma pega o que a outra perde (celular, lapela, câmera longe)
  const c1 = onset(fine, COARSE), c2 = onset(raw, COARSE);
  for (let i = 0; i < c1.length; i++) c1[i] += c2[i];
  return { fine: onset(fine, 1), coarse: zscore(c1), duration, src, silent: !(loud > 1e-6 * Math.max(1, raw.length)) };
}

/* ---------- FFT ---------- */
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

/**
 * Correlação cruzada c[L] = Σ ref[j+L]·oth[j], L de -(No-1) a (Nr-1).
 * -> { c: Float64Array, zero: índice de L=0 }
 */
function xcorr(ref, oth) {
  const nr = ref.length, no = oth.length;
  let N = 1; while (N < nr + no) N <<= 1;
  const ar = new Float64Array(N), ai = new Float64Array(N), br = new Float64Array(N), bi = new Float64Array(N);
  ar.set(ref); br.set(oth);
  fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < N; i++) {           // A · conj(B)
    const r = ar[i] * br[i] + ai[i] * bi[i], im = ai[i] * br[i] - ar[i] * bi[i];
    ar[i] = r; ai[i] = im;
  }
  fft(ar, ai, true);
  const c = new Float64Array(nr + no - 1);
  for (let L = -(no - 1); L <= nr - 1; L++) c[L + no - 1] = ar[(L + N) % N];
  return { c, zero: no - 1 };
}

/* correlação direta num lag (impressão fina), normalizada pela sobreposição */
function corrAt(ref, oth, L) {
  const j0 = Math.max(0, -L), j1 = Math.min(oth.length, ref.length - L);
  if (j1 - j0 < 50) return -Infinity;
  let s = 0;
  for (let j = j0; j < j1; j++) s += ref[j + L] * oth[j];
  return s / (j1 - j0);
}


/* ---------- refinamento pela forma de onda ---------- */
const WAVE_HZ = 8000;
/* trecho do arquivo (tempo local da fonte), reamostrado para 8 kHz por média, com pré-ênfase */
function readSeg(src, t0, dur) {
  const out = new Float32Array(Math.round(dur * WAVE_HZ));
  if (!src || !src.file) return out;
  const h = wav.parseHeader(src.file), read = wav.sampleReader(h), ratio = h.sampleRate / WAVE_HZ;
  const a = Math.floor((src.from + t0) * h.sampleRate), cnt = Math.ceil(dur * h.sampleRate);
  const s0 = Math.max(0, a), s1 = Math.min(h.frames, a + cnt);
  if (s1 <= s0) return out;
  const buf = Buffer.alloc((s1 - s0) * h.blockAlign);
  const fd = fs.openSync(src.file, 'r');
  try { fs.readSync(fd, buf, 0, buf.length, h.dataOffset + s0 * h.blockAlign); } finally { fs.closeSync(fd); }
  const num = new Float32Array(out.length);
  for (let k = 0; k < s1 - s0; k++) {
    let v = 0, o = k * h.blockAlign;
    for (let c = 0; c < h.channels; c++) { v += read(buf, o); o += h.bytesPerSample; }
    const i = Math.floor((k + s0 - a) / ratio);
    if (i >= 0 && i < out.length) { out[i] += v / h.channels; num[i]++; }
  }
  let prev = 0;
  for (let i = 0; i < out.length; i++) { const x = num[i] ? out[i] / num[i] : 0; out[i] = x - 0.95 * prev; prev = x; }
  return out;
}

/*
 * Ajusta o atraso L0 (s) em ±M segundos correlacionando a forma de onda em vários trechos
 * de 4 s com mais som na área em comum. -> { lag, sharp } ou null
 */
function refineWave(ref, oth, L0, M) {
  const W = 4, A = ref.coarse, B = oth.coarse, fr = COARSE / FINE_HZ;
  const s = Math.max(0, L0) + M, e = Math.min(ref.duration, L0 + oth.duration) - W - M;
  if (e <= s) return null;
  const cand = [];
  for (let r0 = s; r0 <= e; r0 += W) {
    let act = 0;
    const i0 = Math.floor(r0 / fr), i1 = Math.floor((r0 + W) / fr), j0 = Math.floor((r0 - L0) / fr);
    for (let i = i0, j = j0; i < i1; i++, j++) act += Math.max(0, A[i] || 0) * Math.max(0, B[j] || 0);
    cand.push({ r0, act });
  }
  cand.sort((x, y) => y.act - x.act);
  const use = cand.slice(0, 8).filter(c => c.act > 0);
  if (!use.length) return null;
  const span = Math.round(2 * M * WAVE_HZ) + 1, S = new Float64Array(span);
  for (const c of use) {
    const rs = readSeg(ref.src, c.r0, W), os = readSeg(oth.src, c.r0 - L0 - M, W + 2 * M);
    let er = 0, eo = 0;
    for (let i = 0; i < rs.length; i++) er += rs[i] * rs[i];
    for (let i = 0; i < os.length; i++) eo += os[i] * os[i];
    if (!(er > 0 && eo > 0)) continue;
    const { c: cc, zero } = xcorr(rs, os), norm = Math.sqrt(er * eo);
    // L' = (L - L0 - M)·8k, de -2M·8k a 0
    for (let k = 0; k < span; k++) { const Lp = k - (span - 1); S[k] += cc[Lp + zero] / norm; }
  }
  let bi = 0, bv = 0;
  for (let k = 0; k < span; k++) if (Math.abs(S[k]) > Math.abs(bv)) { bv = S[k]; bi = k; }
  if (!bv) return null;
  // nitidez: pico contra a média do |S| (forma de onda que não bate fica "plana")
  let m = 0; for (let k = 0; k < span; k++) m += Math.abs(S[k]); m /= span;
  const sharp = Math.abs(bv) / (m || 1e-9);
  let frac = 0;
  if (bi > 0 && bi < span - 1) {
    const sg = bv < 0 ? -1 : 1, y0 = sg * S[bi - 1], y1 = sg * S[bi], y2 = sg * S[bi + 1], d = y0 - 2 * y1 + y2;
    if (d < 0) frac = Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / d));
  }
  const Lp = bi + frac - (span - 1);
  return { lag: L0 + M + Lp / WAVE_HZ, sharp: +sharp.toFixed(2), corr: +(Math.abs(bv) / use.length).toFixed(3), inverted: bv < 0 };
}

/**
 * Atraso de "oth" em relação a "ref" (segundos): o início de oth cai em ref no tempo lag.
 * -> { lag, score, ratio, z, overlap, ok, level: 'high'|'medium'|'low' }
 */
function align(ref, oth, opts = {}) {
  const minOverlap = opts.minOverlap || 2;            // segundos de sobreposição mínima
  const A = ref.coarse, B = oth.coarse;
  if (A.length < 20 || B.length < 20) return { lag: 0, ok: false, level: 'low', ratio: 0, z: 0, overlap: 0, reason: 'short' };
  const { c, zero } = xcorr(A, B);
  const minOv = Math.round(minOverlap * FINE_HZ / COARSE);
  // normaliza pela sobreposição (lags com pouca sobreposição não ganham por acaso)
  const nc = new Float64Array(c.length);
  let best = -1, bv = -Infinity;
  for (let i = 0; i < c.length; i++) {
    const L = i - zero, ov = Math.min(A.length, L + B.length) - Math.max(0, L);
    if (ov < minOv) { nc[i] = NaN; continue; }
    nc[i] = c[i] / Math.sqrt(ov);   // estatística tipo z: o ruído cresce com √sobreposição
    if (nc[i] > bv) { bv = nc[i]; best = i; }
  }
  if (best < 0) return { lag: 0, ok: false, level: 'low', ratio: 0, z: 0, overlap: 0, reason: 'overlap' };
  // segundo melhor pico fora de ±150 ms, média e desvio da correlação
  let second = -Infinity, sum = 0, sq = 0, cnt = 0;
  for (let i = 0; i < nc.length; i++) {
    const v = nc[i]; if (v !== v) continue;
    sum += v; sq += v * v; cnt++;
    if (Math.abs(i - best) > 15 && v > second) second = v;
  }
  const mean = sum / cnt, sd = Math.sqrt(Math.max(1e-12, sq / cnt - mean * mean));
  const z = (bv - mean) / sd;
  const ratio = second > 0 ? bv / second : (bv > 0 ? 9 : 0);
  // refinamento a 1 ms
  const L0 = (best - zero) * COARSE;
  let fl = L0, fv = -Infinity;
  const vals = {};
  for (let L = L0 - 20; L <= L0 + 20; L++) { const v = corrAt(ref.fine, oth.fine, L); vals[L] = v; if (v > fv) { fv = v; fl = L; } }
  let frac = 0;
  if (vals[fl - 1] > -Infinity && vals[fl + 1] > -Infinity) {
    const y0 = vals[fl - 1], y1 = vals[fl], y2 = vals[fl + 1], d = y0 - 2 * y1 + y2;
    if (d < 0) frac = Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / d));
  }
  let lag = fv > -Infinity ? (fl + frac) / FINE_HZ : L0 / FINE_HZ, wave = null;
  try { if (opts.wave !== false && ref.src && oth.src) wave = refineWave(ref, oth, L0 / FINE_HZ, 0.15); } catch (e) { wave = null; }
  if (wave && wave.sharp >= 4) lag = wave.lag;
  const ovSec = (Math.min(A.length, (best - zero) + B.length) - Math.max(0, best - zero)) * COARSE / FINE_HZ;
  const level = ratio >= 1.6 && z >= 10 ? 'high' : ratio >= 1.2 && z >= 6 ? 'medium' : 'low';
  return { lag: +lag.toFixed(4), score: +bv.toFixed(4), ratio: +ratio.toFixed(2), z: +z.toFixed(1), overlap: +ovSec.toFixed(1), ok: level !== 'low', level, wave: wave ? wave.sharp : 0 };
}

/**
 * Resolve todas as fontes em relação à referência (com cadeia quando não há sobreposição).
 * units: [{ id, start, end, fp }]   (start = posição atual na timeline)
 * -> { ref, results: [{ id, newStart, delta, via, level, ratio, z, overlap, ok }] }
 */
function solve(units, refId, opts = {}) {
  const byId = {}; units.forEach(u => { byId[u.id] = u; });
  const ref = byId[refId] || units[0];
  const placed = {}; placed[ref.id] = { newStart: ref.start, delta: 0, via: null, level: 'ref', ok: true };
  const cache = {};
  const pair = (a, b) => { const k = a.id + '>' + b.id; return cache[k] || (cache[k] = align(a.fp, b.fp, opts)); };
  let progress = true;
  const todo = units.filter(u => u.id !== ref.id && u.fp && !u.fp.silent);
  while (progress) {
    progress = false;
    for (const u of todo) {
      if (placed[u.id]) continue;
      let best = null;
      // primeiro contra a referência, depois contra quem já foi sincronizado
      const anchors = [ref].concat(Object.keys(placed).filter(id => id !== ref.id).map(id => byId[id]));
      for (const a of anchors) {
        const r = pair(a, u);
        if (!r.ok) continue;
        const rank = (r.level === 'high' ? 2 : 1) * 1000 + r.z;
        if (!best || rank > best.rank) best = { r, a, rank };
        if (a === ref && r.level === 'high') break;
      }
      if (!best) continue;
      const ns = placed[best.a.id].newStart + best.r.lag;
      placed[u.id] = { newStart: ns, delta: ns - u.start, via: best.a === ref ? null : best.a.id, level: best.r.level, ratio: best.r.ratio, z: best.r.z, overlap: best.r.overlap, ok: true };
      progress = true;
    }
  }
  const results = units.map(u => {
    if (placed[u.id]) return Object.assign({ id: u.id }, placed[u.id], { newStart: +placed[u.id].newStart.toFixed(4), delta: +placed[u.id].delta.toFixed(4) });
    const r = u.fp && !u.fp.silent ? pair(ref, u) : { level: 'low', ratio: 0, z: 0, overlap: 0 };
    return { id: u.id, ok: false, level: 'low', reason: u.fp && u.fp.silent ? 'silent' : (r.reason || 'nomatch'), ratio: r.ratio, z: r.z, newStart: u.start, delta: 0 };
  });
  return { ref: ref.id, results };
}

/** referência padrão: o gravador externo (só áudio) mais longo; senão a fonte mais longa */
function pickRef(units) {
  const ok = units.filter(u => u.fp && !u.fp.silent);
  const list = ok.length ? ok : units;
  const ext = list.filter(u => !u.hasVideo);
  const pool = ext.length ? ext : list;
  return pool.slice().sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
}

module.exports = { energyOf, onset, fingerprint, xcorr, align, solve, pickRef, fft, FINE_HZ };
