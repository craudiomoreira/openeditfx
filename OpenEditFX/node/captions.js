/*
 * captions.js — pós-processamento das legendas (puro, sem fs): usado pelo motor e pelos testes.
 * opts: mode 'original'|'reflow', maxChars, lines, maxDur, minPause, singleWord,
 *       removePunct, removeBreaks, uppercase
 * Cada bloco sai com lines[] e words[] (tempo de cada palavra) para o karaokê.
 */
'use strict';
const srt = require('./srt');
const keywords = require('./keywords');

function processCaptions(t, opts = {}) {
  if (!t) return [];
  const clean = (s) => {
    let x = String(s);
    if (opts.removePunct) x = x.replace(/[.,;:!?¡¿…"“”«»()\[\]]/g, '').replace(/\s+-\s+/g, ' ');
    if (opts.removeBreaks) x = x.replace(/\s*\n\s*/g, ' ');
    if (opts.uppercase) x = x.toUpperCase();
    return x.replace(/[ \t]+/g, ' ').trim();
  };
  let blocks;
  if (opts.mode === 'original') {
    blocks = t.segments.map(sg => ({ start: sg.start, end: sg.end, text: sg.text, words: t.words.filter(w => w.start >= sg.start - 0.01 && w.end <= sg.end + 0.01) }));
  } else {
    const maxChars = Math.max(4, Number(opts.maxChars) || 32), lines = Math.max(1, Number(opts.lines) || 1);
    blocks = srt.blocksFromWords(t.words, {
      maxChars: Math.ceil(maxChars / lines), maxLines: lines, maxWords: opts.singleWord ? 1 : 99,
      maxDur: Number(opts.maxDur) || 4, minDur: opts.singleWord ? 0.12 : 0.5, minPause: opts.minPause != null ? Number(opts.minPause) : 0.5,
      splitSentences: true
    });
  }
  const out = blocks.map(b => {
    const text = clean(b.text);
    const lines = text.split('\n');
    return { start: +b.start.toFixed(3), end: +b.end.toFixed(3), text, lines, words: (b.words || []).map(w => ({ w: clean(w.w), start: w.start, end: w.end })).filter(w => w.w) };
  }).filter(b => b.text);
  // nenhuma linha passa do limite (também no modo "original": o SRT do Premiere tem linhas longas
  // que estouram a largura do template e o texto sai cortado nas laterais)
  const perLine = Math.max(4, Math.ceil((Number(opts.maxChars) || 32) / Math.max(1, Number(opts.lines) || 1)));
  return fitWidth(out, perLine, Math.max(1, Number(opts.lines) || 1));
}

/* quebra o texto em linhas de até perLine caracteres (por palavra) */
function wrap(text, perLine) {
  const words = String(text).replace(/\s*\n\s*/g, ' ').split(/\s+/).filter(Boolean), lines = [];
  let cur = '';
  words.forEach(w => {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= perLine) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  });
  if (cur) lines.push(cur);
  return lines;
}

/*
 * Garante: cada linha <= perLine caracteres e no máximo maxLines linhas por bloco.
 * Bloco grande demais vira vários blocos, com o tempo das palavras (ou proporcional ao texto).
 */
function fitWidth(blocks, perLine, maxLines) {
  const out = [];
  blocks.forEach(b => {
    const orig = b.lines.length ? b.lines : [b.text];
    if (orig.length <= maxLines && orig.every(l => l.length <= perLine)) { out.push(b); return; }
    const lines = wrap(b.text, perLine);
    if (lines.length <= maxLines) { out.push(Object.assign({}, b, { lines, text: lines.join('\n') })); return; }
    const groups = [];
    for (let i = 0; i < lines.length; i += maxLines) groups.push(lines.slice(i, i + maxLines));
    const total = lines.join(' ').length, dur = b.end - b.start;
    let wi = 0, acc = 0;
    groups.forEach((g, gi) => {
      const text = g.join('\n'), n = g.join(' ').split(/\s+/).length;
      const ws = b.words && b.words.length ? b.words.slice(wi, wi + n) : [];
      wi += n;
      let start, end;
      if (ws.length) { start = gi === 0 ? b.start : ws[0].start; end = gi === groups.length - 1 ? b.end : ws[ws.length - 1].end; }
      else { start = b.start + dur * acc / total; acc += g.join(' ').length + 1; end = gi === groups.length - 1 ? b.end : b.start + dur * Math.min(1, acc / total); }
      if (end - start < 0.2) end = Math.min(b.end, start + 0.2);
      out.push({ start: +start.toFixed(3), end: +end.toFixed(3), text, lines: g, words: ws });
    });
  });
  // sem sobreposição entre blocos vizinhos
  for (let i = 1; i < out.length; i++) if (out[i].start < out[i - 1].end) out[i - 1].end = out[i].start;
  return out.filter(b => b.end > b.start);
}

/*
 * Destaque de palavras de impacto (1.6.8, opcional — nasce desligado).
 * Marca os blocos que têm uma palavra de impacto (mesma pontuação dos títulos animados: números,
 * "nunca", "grátis", "incrível"…) e, se pedido, deixa essa palavra em CAIXA ALTA e põe um emoji.
 * Cor e tamanho do destaque são aplicados no Premiere (host), só nos blocos com hl = true.
 *   o: { amount: 'low'|'medium'|'high', upper, emoji, lang }
 */
const EMOJI = [
  [/^(dinheiro|money|dinero|reais|real|reales|d[oó]lar(es)?|dollars?|lucro|profit|gr[aá]tis|free|mil|milh[oõ]es|millones|million|thousand|\$.*|.*%)$/, '💰'],
  [/^(incr[ií]vel|increible|amazing|insane|absurdo|surreal|top|melhor|mejor|best)$/, '🔥'],
  [/^(horas?|hours?|minutos?|minutes?|segundos?|seconds?|r[aá]pido|fast|agora|now|ahora|hoje|today|hoy|urgente|urgent)$/, '⏱️'],
  [/^(aten[cç][aã]o|atenci[oó]n|attention|cuidado|careful|erro|error|mistake|nunca|never|pior|peor|worst)$/, '⚠️'],
  [/^(segredo|secreto|secret)$/, '🤫'],
  [/^(novo|nueva?|nuevo|new|primeiro|primero|first|[uú]nic[oa]|only)$/, '🚀'],
  [/^(resultado|result|dobro|doble|double)$/, '📈']
];
const norm = w => String(w).toLowerCase().replace(/[^\p{L}\p{N}%$]+/gu, '');
function emojiFor(w) {
  const c = norm(w);
  if (!c) return '';
  if (/^\d/.test(c) && !/%$/.test(c)) return '';
  for (const [re, e] of EMOJI) if (re.test(c)) return e;
  return '';
}

function highlightBlocks(blocks, o) {
  o = o || {};
  const ratio = { low: 0.06, medium: 0.12, high: 0.2 }[o.amount] || 0.12;
  const flat = [];
  blocks.forEach((b, bi) => {
    const ws = b.words && b.words.length ? b.words.map(w => w.w) : String(b.text).split(/\s+/).filter(Boolean);
    ws.forEach(w => flat.push({ w, bi }));
  });
  const marked = keywords.highlights(flat.map(x => ({ w: x.w })), o.lang, ratio);
  const hot = {};
  marked.forEach((m, i) => { if (m.hl) (hot[flat[i].bi] = hot[flat[i].bi] || []).push(flat[i].w); });
  return blocks.map((b, bi) => {
    const ws = hot[bi];
    if (!ws) return Object.assign({}, b, { hl: false });
    const set = new Set(ws.map(norm));
    let text = String(b.text), words = (b.words || []).map(w => Object.assign({}, w));
    if (o.upper) {
      text = text.replace(/[\p{L}\p{N}$%]+/gu, tok => set.has(norm(tok)) ? tok.toUpperCase() : tok);
      words.forEach(w => { if (set.has(norm(w.w))) w.w = w.w.toUpperCase(); });
    }
    let emoji = '';
    if (o.emoji) for (const w of ws) { emoji = emojiFor(w); if (emoji) break; }
    let lines = text.split('\n');
    if (emoji) { lines[lines.length - 1] += ' ' + emoji; text = lines.join('\n'); }
    return Object.assign({}, b, { text, lines, words, hl: true, hlWords: ws });
  });
}

module.exports = { processCaptions, fitWidth, wrap, highlightBlocks, emojiFor };
