/*
 * transcribe.js — texto com tempo a partir do SRT.
 *
 * A transcrição é feita pelo próprio Premiere Pro (Texto › Transcrição, versão 23+),
 * que exporta legendas em SRT. O plugin lê esse SRT e monta:
 *   { language, words:[{w,start,end}], segments:[{text,start,end}] }
 * O tempo de cada palavra é distribuído dentro do bloco proporcionalmente ao tamanho da palavra.
 */
'use strict';

function fromBlocks(blocks, language) {
  const words = [], segments = [];
  for (const b of blocks) {
    const text = String(b.text).replace(/\s*\n\s*/g, ' ').trim();
    if (!text) continue;
    segments.push({ text, start: b.start, end: b.end });
    const toks = text.split(/\s+/);
    const weights = toks.map(t => Math.max(1, t.replace(/[^\p{L}\p{N}]/gu, '').length) + 1);
    const total = weights.reduce((a, c) => a + c, 0);
    const dur = Math.max(0.05, b.end - b.start);
    let t = b.start;
    toks.forEach((tok, i) => {
      const d = dur * weights[i] / total;
      words.push({ w: tok, start: +t.toFixed(3), end: +(t + d * 0.92).toFixed(3) });
      t += d;
    });
  }
  return { language, source: 'srt', words, segments };
}

/* Agrupa palavras em frases: pontuação, pausas > 0.6 s ou > 12 palavras */
function groupSegments(words, maxWords) {
  const segs = [];
  let cur = null;
  const limit = maxWords || 12;
  words.forEach((w, i) => {
    const prev = words[i - 1];
    const gap = prev ? w.start - prev.end : 0;
    if (!cur || gap > 0.6 || cur.n >= limit || /[.!?…]$/.test(prev ? prev.w : '')) {
      if (cur) segs.push(cur);
      cur = { text: w.w, start: w.start, end: w.end, n: 1 };
    } else { cur.text += ' ' + w.w; cur.end = w.end; cur.n++; }
  });
  if (cur) segs.push(cur);
  return segs.map(s => ({ text: s.text, start: s.start, end: s.end }));
}

module.exports = { fromBlocks, groupSegments };
