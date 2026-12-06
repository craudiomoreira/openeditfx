/*
 * zoom.js — plano do Auto Zoom (quais takes recebem zoom e de que jeito).
 *
 * Regras para não ficar repetitivo:
 *  - só em parte dos takes (quantidade: poucos ≈ 1 em 4, médio ≈ 1 em 3, muitos ≈ 1 em 2);
 *  - nunca em dois takes seguidos e sempre com um intervalo mínimo desde o último zoom;
 *  - takes curtos demais ficam de fora (o zoom não teria tempo de aparecer);
 *  - alterna aproximar/afastar e varia um pouco a intensidade.
 * Velocidade: 'fast' (punch rápido), 'medium' (rampa curta), 'smooth' (empurra devagar o take inteiro).
 * O resultado é determinístico (mesma timeline = mesmo plano).
 */
'use strict';

const SPEEDS = {
  fast:   { ramp: 0.22, amount: [0.12, 0.18], minDur: 1.0, gap: 3.5 },
  medium: { ramp: 0.7,  amount: [0.08, 0.13], minDur: 1.6, gap: 5 },
  smooth: { ramp: 0,    amount: [0.05, 0.09], minDur: 2.2, gap: 6 }
};
const DENSITY = { low: 0.25, medium: 0.34, high: 0.5 };
const GAP = { low: 1.7, medium: 1, high: 0.55 };   // poucos = mais espaço entre zooms

function rng(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
}

/**
 * clips: [{ start, end }] de UMA trilha. opts: { speed, density, track }
 * -> [{ track, start, type, amount, ramp }]
 */
function plan(clips, opts) {
  opts = opts || {};
  const sp = SPEEDS[opts.speed] || SPEEDS.medium, dens = DENSITY[opts.density] || DENSITY.medium;
  const list = (clips || []).slice().sort((a, b) => a.start - b.start);
  const r = rng(Math.round(list.reduce((s, c) => s + c.start * 7 + c.end * 13, 0) * 1000) || 1);
  const out = [];
  let lastIdx = -10, lastEnd = -1e9, credit = dens * 0.6, outs = 0;
  list.forEach((c, i) => {
    const dur = c.end - c.start;
    credit += dens;                                  // "vontade" de dar zoom cresce a cada take
    if (dur < sp.minDur) return;
    if (i - lastIdx < 2) return;                     // nunca em takes seguidos
    if (c.start - lastEnd < sp.gap * (GAP[opts.density] || 1)) return;   // espaço mínimo desde o último zoom
    if (credit < 1 && r() > credit * 0.5) return;
    credit = Math.max(0, credit - 1);
    // afastar em ~1/3 dos zooms, sem dois "afastar" seguidos
    const type = outs === 0 && r() < 0.34 && out.length ? 'out' : 'in';
    outs = type === 'out' ? 1 : 0;
    const amount = +(sp.amount[0] + (sp.amount[1] - sp.amount[0]) * r()).toFixed(3);
    out.push({ track: opts.track || 0, start: c.start, type, amount, ramp: sp.ramp });
    lastIdx = i; lastEnd = c.end;
  });
  return out;
}

module.exports = { plan, SPEEDS, DENSITY };
