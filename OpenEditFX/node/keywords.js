/*
 * keywords.js — palavras importantes e frases para títulos animados (PT / EN / ES).
 * Heurística leve e previsível: sem IA externa, roda instantâneo.
 */
'use strict';

const STOP = {
  pt: 'a o e é de da do das dos em no na nos nas um uma uns umas que se por para pra pro com sem ao à às aos ou mas mais muito muita isso esse essa este esta aquele aquela aqui ali lá eu tu ele ela nós vós eles elas você vocês me te lhe nos vos meu minha seu sua teu tua nosso nossa tá tô né então aí já não sim como quando onde porque porquê qual quais quem foi ser ter tem tinha vai vou fazer faz está estão era são há só também até sobre entre depois antes ainda bem tipo coisa gente pode',
  en: 'a an the and or but of to in on at for with without from by as is are was were be been being it its this that these those i you he she we they me him her us them my your his our their do does did have has had not no yes so if then than just very really can will would should could there here what which who when where why how about into over also only get got like',
  es: 'a o y e de del la el los las en un una unos unas que se por para con sin al lo le les mi tu su sus mis tus nuestro nuestra es son era fue ser estar está están hay ha he muy más pero como cuando donde porque qué cuál quién yo tú él ella nosotros ellos usted ustedes me te nos este esta ese esa esto eso ya no sí también solo hasta sobre entre después antes todavía bien cosa puede'
};
const BOOST = {
  pt: 'nunca sempre todos ninguém grátis segredo agora hoje urgente melhor pior incrível absurdo erro dinheiro horas minutos segundos rápido fácil simples novo única único primeiro último atenção cuidado importante resultado milhões mil dobro metade',
  en: 'never always everyone nobody free secret now today urgent best worst amazing insane mistake money hours minutes seconds fast easy simple new only first last attention careful important result million thousand double half',
  es: 'nunca siempre todos nadie gratis secreto ahora hoy urgente mejor peor increíble error dinero horas minutos segundos rápido fácil simple nuevo único primero último atención cuidado importante resultado millones mil doble mitad'
};
const sets = {};
function lang(l) { const k = String(l || 'pt').slice(0, 2); return STOP[k] ? k : 'pt'; }
function stopSet(l) { const k = lang(l); return sets['s' + k] || (sets['s' + k] = new Set(STOP[k].split(' '))); }
function boostSet(l) { const k = lang(l); return sets['b' + k] || (sets['b' + k] = new Set(BOOST[k].split(' '))); }
const clean = w => String(w).toLowerCase().replace(/[^\p{L}\p{N}%$]+/gu, '');

function scoreWord(w, l) {
  const c = clean(w);
  if (!c || stopSet(l).has(c)) return 0;
  let s = Math.min(3, c.length / 3);
  if (boostSet(l).has(c)) s += 4;
  if (/\d/.test(c)) s += 3;
  if (/!$/.test(w)) s += 2;
  if (/^[A-ZÀ-Ú]{2,}$/.test(String(w).replace(/[^\p{L}]/gu, ''))) s += 2; // já veio em CAIXA ALTA
  return s;
}

/* Marca palavras de destaque (para legendas com highlight) */
function highlights(words, l, ratio) {
  const scored = words.map((w, i) => ({ i, s: scoreWord(w.w, l) }));
  const n = Math.max(1, Math.round(words.length * (ratio || 0.12)));
  const top = new Set(scored.filter(x => x.s >= 3).sort((a, b) => b.s - a.s).slice(0, n).map(x => x.i));
  return words.map((w, i) => Object.assign({}, w, { hl: top.has(i) }));
}

/*
 * Frases para títulos animados.
 * density: low | medium | high  (≈ 1 título a cada 30 s / 15 s / 8 s no máximo)
 */
function titles(segments, words, l, density) {
  const gap = { low: 30, medium: 15, high: 8 }[density] || 15;
  const cands = [];
  for (const seg of segments) {
    const ws = words.filter(w => w.start >= seg.start - 0.01 && w.end <= seg.end + 0.01);
    if (!ws.length) continue;
    const sc = ws.map(w => scoreWord(w.w, l));
    // melhor janela de 2-4 palavras com conteúdo
    let best = null;
    for (let i = 0; i < ws.length; i++) {
      for (let len = 2; len <= 4 && i + len <= ws.length; len++) {
        const slice = sc.slice(i, i + len);
        if (sc[i] === 0 && len > 2) continue;
        const v = slice.reduce((a, b) => a + b, 0) / Math.sqrt(len);
        if (!best || v > best.v) best = { v, i, len };
      }
    }
    if (!best || best.v < 4) continue;
    const pick = ws.slice(best.i, best.i + best.len);
    const text = pick.map(w => w.w.replace(/[,.;:!?…"]+$/g, '')).join(' ').toUpperCase();
    cands.push({ text, start: pick[0].start, end: Math.max(pick[pick.length - 1].end, pick[0].start + 1.2), score: +best.v.toFixed(2) });
  }
  cands.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of cands) if (!chosen.some(x => Math.abs(x.start - c.start) < gap)) chosen.push(c);
  return chosen.sort((a, b) => a.start - b.start);
}

/* Palavras que pedem som de impacto (hit/impact) */
function impactMoments(words, l) {
  return words.filter(w => scoreWord(w.w, l) >= 6).map(w => ({ time: w.start, word: w.w }));
}

module.exports = { highlights, titles, impactMoments, scoreWord };
