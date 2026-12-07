/*
 * retakes.js — tomadas repetidas: a pessoa erra, para e começa a frase de novo.
 *
 *   "hoje eu vou mostrar como, é… hoje eu vou mostrar como editar mais rápido"
 *    └──────── tomada 1 (sai) ──────┘└──────────── tomada 2 (fica) ───────────┘
 *
 * Pela transcrição: procura um trecho que recomeça com as mesmas palavras logo depois
 * (até ~40 palavras / 30 s adiante). Fica sempre a ÚLTIMA tomada; as anteriores saem.
 * Se as duas bordas caem no começo de um bloco do SRT, o tempo é exato ("sure");
 * dentro de um bloco o tempo da palavra é estimado e o item vem desmarcado para conferir.
 */
'use strict';

const strip = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
const HESIT = /^(a{2,}h*n*|a+h+n*|e+h+|e{2,}|h+u+m+|h+m+|m{2,}|u+h+m*|e)$/;

/* quanto da tomada 1 aparece, na mesma ordem, no começo da tomada 2 (LCS / tamanho da tomada 1) */
function cover(a, b) {
  if (!a.length || !b.length) return 0;
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
  return d[m][n] / m;
}
/* semelhança de duas listas de palavras (Dice sobre multiconjunto) */
function dice(a, b) {
  if (!a.length || !b.length) return 0;
  const m = {}; a.forEach(x => { m[x] = (m[x] || 0) + 1; });
  let c = 0; b.forEach(x => { if (m[x] > 0) { m[x]--; c++; } });
  return 2 * c / (a.length + b.length);
}

/**
 * words: [{ w, start, end }]   segments: [{ start, end, text }] (blocos do SRT)
 * opts: { minMatch: 3, maxWords: 40, maxGap: 30, minSim: 0.65, pad: 0.04 }
 * -> [{ start, end, removed, kept, words, sim, sure, on, context }]
 */
function detect(transcript, opts) {
  opts = opts || {};
  const minMatch = opts.minMatch || 3, maxWords = opts.maxWords || 40, maxGap = opts.maxGap || 30;
  const minSim = opts.minSim != null ? opts.minSim : 0.65, pad = opts.pad != null ? opts.pad : 0.04;
  const W = (transcript && transcript.words) || [];
  const segs = (transcript && transcript.segments) || [];
  if (W.length < minMatch * 2) return [];

  // palavras "de conteúdo" (sem hesitações), com o índice original
  const toks = [];
  W.forEach((w, i) => { const n = strip(w.w); if (n && !HESIT.test(n)) toks.push({ n, i }); });
  const N = toks.length;

  // começo de bloco do SRT (tempo exato) e começo de frase (pausa ou pontuação antes)
  const segStart = {};
  segs.forEach(s => { segStart[Math.round(s.start * 1000)] = s.start; });
  const blockStart = i => segStart[Math.round(W[i].start * 1000)] !== undefined;
  const phraseStart = i => i === 0 || blockStart(i) || /[.!?…,;:]$/.test(W[i - 1].w) || (W[i].start - W[i - 1].end) > 0.25;

  const out = [];
  let a = 0;
  while (a < N - minMatch) {
    let best = null;
    if (phraseStart(toks[a].i)) {
      for (let b = a + 1; b < N && b - a <= maxWords; b++) {
        if (W[toks[b].i].start - W[toks[a].i].start > maxGap) break;
        // recomeço: as mesmas palavras em b que em a
        let k = 0;
        while (b + k < N && a + k < b && toks[a + k].n === toks[b + k].n) k++;
        if (k < minMatch && !(k >= 2 && toks[a].n.length + toks[a + 1].n.length >= 9 && b - a <= 12)) continue;
        if (!phraseStart(toks[b].i) && k < minMatch + 1) continue;
        // a tomada 1 tem de parecer com o começo da tomada 2 (senão é só uma expressão repetida)
        const t1 = toks.slice(a, b).map(x => x.n);
        const t2 = toks.slice(b, Math.min(N, b + t1.length + 3)).map(x => x.n);
        const sim = cover(t1, t2);
        if (sim < minSim) continue;
        best = { b, k, sim };   // o recomeço mais próximo; os seguintes entram pela corrente abaixo
        break;
      }
    }
    if (best) {
      // várias tentativas seguidas (A… A… A completa): junta e mantém a última
      let b = best.b;
      for (let guard = 0; guard < 6; guard++) {
        let nb = -1;
        for (let c = b + 1; c < N && c - b <= maxWords; c++) {
          let k = 0; while (c + k < N && b + k < c && toks[b + k].n === toks[c + k].n) k++;
          if (k >= minMatch) { const sc = cover(toks.slice(b, c).map(x => x.n), toks.slice(c, c + (c - b) + 3).map(x => x.n)); if (sc >= minSim) { nb = c; best.sim = Math.min(best.sim, sc); break; } }
        }
        if (nb < 0) break;
        b = nb;
      }
      const i0 = toks[a].i, i1 = toks[b].i;           // sai [i0, i1): começa na tomada 1, termina onde começa a última
      const exact = blockStart(i0) && blockStart(i1);
      const start = Math.max(0, W[i0].start - (blockStart(i0) ? 0 : pad));
      const end = Math.max(start + 0.05, W[i1].start - pad);
      const keptEnd = Math.min(W.length, i1 + (i1 - i0) + 3);
      out.push({
        start: +start.toFixed(3), end: +end.toFixed(3),
        removed: W.slice(i0, i1).map(w => w.w).join(' '),
        kept: W.slice(i1, keptEnd).map(w => w.w).join(' ') + (keptEnd < W.length ? '…' : ''),
        words: i1 - i0, sim: +best.sim.toFixed(2), sure: exact, on: best.sim >= 0.75 && (exact || best.sim >= 0.9)
      });
      a = b;          // a última tomada pode ter outro recomeço mais adiante
      continue;
    }
    a++;
  }
  return out;
}

module.exports = { detect, cover, dice, strip };
