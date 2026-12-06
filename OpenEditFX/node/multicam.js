/*
 * multicam.js — corte multicâmera automático por quem está falando.
 *
 * Cada pessoa tem o seu microfone (trilha de áudio) e a sua câmera (trilha de vídeo).
 * A cada 10 ms vê qual microfone está com voz:
 *   - limiar próprio de cada microfone (entre o chiado e a fala dele);
 *   - o microfone de quem fala capta os outros mais baixo (vazamento): só conta como
 *     "os dois falando" se a diferença for menor que a margem (padrão 6 dB).
 * Regras de edição:
 *   - plano mínimo (padrão 2 s): nada de trocar de câmera a cada palavra;
 *   - corta um pouco ANTES de a pessoa começar a falar (padrão 0,2 s), como um editor faria;
 *   - os dois falando / risada / conversa cruzada -> câmera geral (se houver);
 *   - silêncio -> mantém a câmera atual;
 *   - plano muito longo (opcional) -> alterna para a geral por alguns segundos.
 */
'use strict';

function pct(arr, q) {
  const a = Array.from(arr).filter(v => v > -119).sort((x, y) => x - y);
  if (!a.length) return -120;
  return a[Math.min(a.length - 1, Math.floor(q * a.length))];
}

/* média móvel (dB) de ~smoothSec */
function smooth(db, k) {
  const n = db.length, out = new Float32Array(n);
  let s = 0;
  const q = [];
  for (let i = 0; i < n; i++) {
    const v = Math.max(-120, db[i]); q.push(v); s += v;
    if (q.length > k) s -= q.shift();
    out[i] = s / q.length;
  }
  // centraliza (atraso de k/2)
  const h = Math.floor(k / 2), c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = out[Math.min(n - 1, i + h)];
  return c;
}

/**
 * mics: [{ db: Float32Array|number[], windowSec, offset }]  (envelope de cada microfone, tempo da timeline)
 * opts: { cams: [trilha por pessoa], wide: trilha geral | -1, minShot, lead, margin, maxShot, wideShot, duration }
 * -> { segments: [{ start, end, cam, who }], stats }
 */
function plan(mics, opts) {
  opts = opts || {};
  const minShot = opts.minShot != null ? opts.minShot : 2;
  const lead = opts.lead != null ? opts.lead : 0.2;
  const margin = opts.margin != null ? opts.margin : 6;
  const wide = opts.wide != null ? opts.wide : -1;
  const maxShot = opts.maxShot || 0;
  const wideShot = opts.wideShot || 2.5;
  const cams = opts.cams || mics.map((m, i) => i);
  const win = mics[0].windowSec;
  // eixo comum de tempo
  const t0 = Math.min.apply(null, mics.map(m => m.offset || 0));
  const t1 = Math.max.apply(null, mics.map(m => (m.offset || 0) + m.db.length * m.windowSec));
  const N = Math.ceil((t1 - t0) / win);
  const k = Math.max(1, Math.round(0.25 / win));
  const S = mics.map(m => {
    const sm = smooth(m.db, k), floor = pct(sm, 0.05), speech = pct(sm, 0.95);
    return { sm, off: Math.round(((m.offset || 0) - t0) / win), thr: floor + 0.45 * (speech - floor), floor, speech };
  });
  const level = (s, i) => { const j = i - s.off; return j >= 0 && j < s.sm.length ? s.sm[j] : -120; };
  // quem fala em cada quadro: índice da pessoa, 'both' (-2) ou ninguém (-1)
  const who = new Int8Array(N);
  for (let i = 0; i < N; i++) {
    let best = -1, bv = -1e9, second = -1e9, active = 0;
    for (let m = 0; m < S.length; m++) {
      const v = level(S[m], i), above = v - S[m].thr;
      if (above > 0) active++;
      // nível relativo à fala do próprio microfone: quem fala fica perto de 0 dB, o vazamento bem abaixo
      // (funciona com microfones de ganhos diferentes)
      const score = v - S[m].speech;
      if (above > 0 && score > bv) { second = bv; bv = score; best = m; } else if (above > 0 && score > second) second = score;
    }
    who[i] = active === 0 ? -1 : (active > 1 && bv - second < margin ? -2 : best);
  }
  // votação numa janela de ~0,5 s: a decisão não oscila a cada sílaba
  const vk = Math.max(1, Math.round((opts.vote || 0.5) / win / 2)), voted = new Int8Array(N);
  const cnt = {};
  const add = (w, d) => { cnt[w] = (cnt[w] || 0) + d; };
  for (let i = 0; i < Math.min(N, vk); i++) add(who[i], 1);
  for (let i = 0; i < N; i++) {
    if (i + vk < N) add(who[i + vk], 1);
    if (i - vk - 1 >= 0) add(who[i - vk - 1], -1);
    let bw = who[i], bc = -1;
    for (const key in cnt) if (cnt[key] > bc || (cnt[key] === bc && +key === who[i])) { bc = cnt[key]; bw = +key; }
    voted[i] = bw;
  }
  // corridas
  let runs = [];
  for (let i = 0; i < N;) {
    let j = i; while (j < N && voted[j] === voted[i]) j++;
    runs.push({ a: i, b: j, w: voted[i] }); i = j;
  }
  const minF = Math.round(minShot / win), minSpeechF = Math.round((opts.minSpeech != null ? opts.minSpeech : 1.2) / win);
  const mergeSame = rs => { const o = []; rs.forEach(r => { const l = o[o.length - 1]; if (l && l.w === r.w) l.b = r.b; else o.push(Object.assign({}, r)); }); return o; };
  // fala curta ("sim", "uhum", risadinha) não troca câmera: fica com quem falava antes
  let lastSpeaker = null;
  runs.forEach(r => {
    if (r.w === -1) return;
    if (r.b - r.a < minSpeechF && lastSpeaker !== null && r.w !== lastSpeaker) r.w = lastSpeaker;
    lastSpeaker = r.w;
  });
  // silêncio não troca câmera: vira continuação de quem vinha falando
  runs.forEach((r, i) => { if (r.w === -1) r.w = i > 0 ? runs[i - 1].w : -1; });
  runs = mergeSame(runs);
  // trechos curtos demais somem (ficam com o plano anterior), repetindo até estabilizar
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (let i = 0; i < runs.length; i++) {
      if (runs[i].b - runs[i].a >= minF || runs.length === 1) continue;
      const prev = runs[i - 1], next = runs[i + 1];
      runs[i].w = prev ? prev.w : next ? next.w : runs[i].w; changed = true;
    }
    runs = mergeSame(runs);
    if (!changed) break;
  }
  // começo sem ninguém falando ainda: usa a primeira pessoa que falar
  if (runs.length && runs[0].w === -1) runs[0].w = runs[1] ? runs[1].w : -2;
  // corte um pouco antes da fala
  const leadF = Math.round(lead / win);
  for (let i = 1; i < runs.length; i++) {
    const cut = Math.max(runs[i - 1].a + 1, runs[i].a - leadF);
    runs[i - 1].b = cut; runs[i].a = cut;
  }
  const camOf = w => (w === -2 ? (wide >= 0 ? wide : null) : w >= 0 ? cams[w] : null);
  let segs = [];
  runs.forEach(r => {
    let cam = camOf(r.w);
    if (cam == null) cam = segs.length ? segs[segs.length - 1].cam : (wide >= 0 ? wide : cams[0]);
    segs.push({ start: t0 + r.a * win, end: t0 + r.b * win, cam, who: r.w });
  });
  // plano longo demais: geral no meio (variação)
  if (maxShot > 0 && wide >= 0) {
    const out = [];
    segs.forEach(s => {
      if (s.cam !== wide && s.end - s.start > maxShot + wideShot + minShot) {
        let t = s.start;
        while (s.end - t > maxShot + wideShot + minShot) {
          out.push({ start: t, end: t + maxShot, cam: s.cam, who: s.who });
          out.push({ start: t + maxShot, end: t + maxShot + wideShot, cam: wide, who: -3 });
          t += maxShot + wideShot;
        }
        out.push({ start: t, end: s.end, cam: s.cam, who: s.who });
      } else out.push(s);
    });
    segs = out;
  }
  // junta vizinhos da mesma câmera
  const fin = [];
  segs.forEach(s => { const l = fin[fin.length - 1]; if (l && l.cam === s.cam) l.end = s.end; else fin.push(Object.assign({}, s)); });
  fin.forEach(s => { s.start = +s.start.toFixed(3); s.end = +s.end.toFixed(3); });
  const stats = {};
  fin.forEach(s => { stats[s.cam] = (stats[s.cam] || 0) + (s.end - s.start); });
  return { segments: fin, cuts: Math.max(0, fin.length - 1), stats, levels: S.map(s => ({ floor: +s.floor.toFixed(1), speech: +s.speech.toFixed(1) })) };
}

module.exports = { plan, smooth };
