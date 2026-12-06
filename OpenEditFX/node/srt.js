/*
 * srt.js — parse/geração de SRT e montagem de blocos de legenda a partir de palavras.
 */
'use strict';

function tc(sec) {
  sec = Math.max(0, sec);
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, r = ms % 1000;
  const p = (n, l) => String(n).padStart(l, '0');
  return `${p(h, 2)}:${p(m, 2)}:${p(s, 2)},${p(r, 3)}`;
}
function parseTc(s) {
  const m = String(s).trim().match(/(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})/);
  if (!m) return null;
  return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000;
}

function parse(text) {
  const blocks = [];
  const src = String(text).replace(/^﻿/, '').replace(/\r/g, '');
  for (const chunk of src.split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter(l => l.trim() !== '');
    const i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) continue;
    const [a, b] = lines[i].split('-->');
    const start = parseTc(a), end = parseTc(b);
    if (start == null || end == null) continue;
    const txt = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').replace(/\{\\[^}]+\}/g, '').trim();
    if (txt) blocks.push({ start, end, text: txt });
  }
  return blocks.sort((x, y) => x.start - y.start);
}

function build(blocks) {
  return blocks.map((b, i) => `${i + 1}\n${tc(b.start)} --> ${tc(b.end)}\n${b.text}\n`).join('\n');
}

/*
 * Blocos de legenda a partir das palavras.
 * opts: maxChars (por linha), maxLines, maxWords, minDur, maxDur, uppercase
 */
function blocksFromWords(words, opts = {}) {
  const maxChars = opts.maxChars || 32, maxLines = opts.maxLines || 1;
  const maxWords = opts.maxWords || 6, maxDur = opts.maxDur || 3.5, minDur = opts.minDur || 0.5;
  const total = maxChars * maxLines;
  const out = [];
  let cur = null;
  const flush = () => { if (cur && cur.words.length) out.push(cur); cur = null; };
  words.forEach((w, i) => {
    const prev = words[i - 1];
    const gap = prev ? w.start - prev.end : 0;
    const txtLen = cur ? cur.words.map(x => x.w).join(' ').length + 1 + w.w.length : w.w.length;
    if (cur && (gap > (opts.minPause != null ? opts.minPause : 0.5) || txtLen > total || cur.words.length >= maxWords || w.end - cur.start > maxDur || (opts.splitSentences !== false && /[.!?…]$/.test(prev.w)))) flush();
    if (!cur) cur = { start: w.start, end: w.end, words: [] };
    cur.words.push(w); cur.end = w.end;
  });
  flush();
  // quebra em linhas + duração mínima sem sobrepor o próximo
  return out.map((b, i) => {
    let text = wrap(b.words.map(x => x.w).join(' '), maxChars, maxLines);
    if (opts.uppercase) text = text.toUpperCase();
    const next = out[i + 1];
    let end = Math.max(b.end, b.start + minDur);
    if (next && end > next.start) end = next.start;
    return { start: +b.start.toFixed(3), end: +end.toFixed(3), text, words: b.words };
  });
}

function wrap(text, maxChars, maxLines) {
  if (maxLines <= 1 || text.length <= maxChars) return text;
  const words = text.split(' '); const lines = [''];
  for (const w of words) {
    const l = lines[lines.length - 1];
    if ((l + ' ' + w).trim().length > maxChars && lines.length < maxLines) lines.push(w);
    else lines[lines.length - 1] = (l + ' ' + w).trim();
  }
  return lines.join('\n');
}


/* WebVTT: aceita "mm:ss.mmm" e "hh:mm:ss.mmm", ignora cabeçalho, NOTE, STYLE e tags */
function parseVtt(text) {
  const src = String(text).replace(/^\uFEFF/, '').replace(/\r/g, '');
  const toSec = (t) => {
    const m = String(t).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/);
    return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0') / 1000 : null;
  };
  const out = [];
  for (const chunk of src.split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter(l => l.trim() !== '');
    const i = lines.findIndex(l => l.includes('-->'));
    if (i < 0 || /^(NOTE|STYLE|REGION)/.test(lines[0])) continue;
    const [a, b] = lines[i].split('-->');
    const start = toSec(a), end = toSec(b);
    const txt = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (start != null && end != null && txt) out.push({ start, end, text: txt });
  }
  return out.sort((x, y) => x.start - y.start);
}

/* CSV: colunas início, fim, texto (com ou sem cabeçalho). Tempos em segundos, hh:mm:ss.mmm ou timecode hh:mm:ss:ff */
function parseCsv(text, fps) {
  const rows = [];
  const src = String(text).replace(/^\uFEFF/, '').replace(/\r/g, '');
  const sep = (src.split('\n')[0].match(/;/g) || []).length > (src.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  // parser simples com aspas
  let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const f = fps || 30;
  const toSec = (v) => {
    v = String(v || '').trim();
    let m;
    if ((m = v.match(/^(\d+):(\d{1,2}):(\d{1,2})[:;](\d{1,3})$/))) return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / f;
    if ((m = v.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/))) return (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + (m[4] ? +m[4].padEnd(3, '0') / 1000 : 0);
    if (/^\d+([.,]\d+)?$/.test(v)) return Number(v.replace(',', '.'));
    return null;
  };
  const out = [];
  for (const r of rows) {
    if (r.length < 3) continue;
    // acha as duas primeiras colunas que são tempo e a primeira que é texto
    const times = [], texts = [];
    r.forEach(c => { const s = toSec(c); if (s != null && times.length < 2) times.push(s); else if (String(c).trim()) texts.push(String(c).trim()); });
    if (times.length < 2 || !texts.length) continue; // cabeçalho
    out.push({ start: times[0], end: times[1], text: texts.join(' ') });
  }
  return out.sort((x, y) => x.start - y.start);
}

function parseAny(text, ext, fps) {
  const e = String(ext || '').toLowerCase().replace('.', '');
  if (e === 'vtt' || /^\uFEFF?WEBVTT/.test(text)) return parseVtt(text);
  if (e === 'csv') return parseCsv(text, fps);
  return parse(text);
}

module.exports = { parse, parseVtt, parseCsv, parseAny, build, blocksFromWords, tc, parseTc };
