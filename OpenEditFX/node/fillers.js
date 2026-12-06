/*
 * fillers.js — vícios de linguagem ("ãh", "é...", "tipo", "né", palavras repetidas).
 *
 * A transcrição (SRT do Premiere) só tem o tempo de cada frase: o tempo de cada palavra é
 * estimado. Por isso a transcrição serve para ACHAR o vício e o áudio para achar onde ele
 * começa e termina de verdade: o corte vai de pausa a pausa em volta da palavra.
 * Sem pausa clara dos dois lados, o item vem marcado como "incerto" (desmarcado na lista).
 */
'use strict';

const strip = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');

/* hesitações puras: ah, ahn, aah, eh, ehh, hum, hmm, mm, uh, uhm.
   NÃO entram: "a", "e", "um" (artigo/conjunção em português), "há" (verbo) — esses só pela lista do idioma. */
const HESIT = /^(a{2,}h*n*|a+h+n*|e+h+|e{2,}|h+u+m+|h+m+|m{2,}|u+h+m*)$/;

const DEFAULTS = {
  'pt-BR': ['tipo', 'né', 'ahn', 'ãh', 'hum', 'é…'],
  'en-US': ['um', 'uh', 'like', 'you know', 'hmm'],
  'es-ES': ['eh', 'este', 'o sea', 'pues', 'mmm']
};

/** palavras padrão do idioma (o usuário liga/desliga e acrescenta outras) */
function defaults(lang) { return (DEFAULTS[lang] || DEFAULTS[String(lang || '').slice(0, 2) === 'en' ? 'en-US' : String(lang || '').slice(0, 2) === 'es' ? 'es-ES' : 'pt-BR']).slice(); }

/* "é…" / "eee" no texto do SRT viram hesitação */
function isHesitation(tok) {
  const raw = String(tok).toLowerCase();
  const t = strip(raw);
  if (!t) return /^[.…]+$/.test(raw) ? false : false;
  if (HESIT.test(t)) return true;
  if (/^e+$/.test(t) && (/(e|é){2,}|…|\.\.\./.test(raw))) return true;   // "é…", "éé", "e..."
  return false;
}

/**
 * Candidatos pela transcrição.
 * words: [{ w, start, end }]   opts: { words: ['tipo', 'né', 'you know'...], hesitations: true, repeats: true }
 * -> [{ i0, i1, start, end, word, kind: 'filler'|'hesitation'|'repeat' }]
 */
function candidates(words, opts) {
  opts = opts || {};
  const list = (opts.words || []).map(w => String(w).toLowerCase().split(/\s+/).map(strip).filter(Boolean)).filter(a => a.length);
  const norm = words.map(w => strip(w.w));
  const out = [], used = {};
  for (let i = 0; i < words.length; i++) {
    if (used[i]) continue;
    // expressões da lista (1 ou mais palavras)
    let hit = null;
    for (const seq of list) {
      if (seq.every((s, k) => norm[i + k] === s)) { hit = seq; break; }
    }
    // "é…" escrito com reticências na lista
    if (!hit && opts.hesitations !== false && isHesitation(words[i].w)) hit = [norm[i]];
    if (hit) {
      const i1 = i + hit.length - 1;
      out.push({ i0: i, i1, start: words[i].start, end: words[i1].end, word: words.slice(i, i1 + 1).map(w => w.w).join(' '), kind: isHesitation(words[i].w) ? 'hesitation' : 'filler' });
      for (let k = i; k <= i1; k++) used[k] = 1;
      continue;
    }
    // palavra repetida: "eu eu", "que que" -> sai a primeira
    if (opts.repeats !== false && i + 1 < words.length && norm[i] && norm[i] === norm[i + 1] && !/^\d+$/.test(norm[i])) {
      out.push({ i0: i, i1: i, start: words[i].start, end: words[i].end, word: words[i].w + ' ' + words[i + 1].w, kind: 'repeat' });
      used[i] = 1;
    }
  }
  return out;
}

/* nível de fala e de silêncio do envelope (percentis) */
function levels(db) {
  const a = Array.from(db).filter(v => v > -119).sort((x, y) => x - y);
  if (!a.length) return { floor: -90, speech: -20 };
  const p = q => a[Math.min(a.length - 1, Math.floor(q * a.length))];
  return { floor: p(0.1), speech: p(0.9) };
}

/**
 * Ajusta cada candidato ao áudio: começo e fim nas pausas em volta da palavra.
 * env: { db, windowSec }, offset: tempo da timeline do 1º quadro do envelope.
 * -> [{ start, end, word, kind, context, sure }]
 */
function refine(cands, words, env, offset, opts) {
  opts = opts || {};
  const win = env.windowSec, db = env.db, n = db.length, lv = levels(db);
  const thr = lv.floor + 0.35 * (lv.speech - lv.floor);
  const idx = t => Math.max(0, Math.min(n - 1, Math.round((t - offset) / win)));
  const tm = i => offset + i * win;
  const quiet = i => db[i] < thr;
  const minGap = Math.max(1, Math.round(0.07 / win));        // pausa mínima de 70 ms (o "p" de "tipo" não conta como pausa)
  const reach = Math.round((opts.reach || 0.35) / win);       // quanto procurar além do tempo estimado
  const pad = opts.pad != null ? opts.pad : 0.02;
  // procura a borda de uma pausa a partir de i, andando em dir; devolve o índice da fala colada na pausa
  const edge = (i, dir, limit) => {
    let run = 0;
    for (let k = i, steps = 0; k >= 0 && k < n && steps <= limit; k += dir, steps++) {
      if (quiet(k)) { run++; if (run >= minGap) return k - dir * (run - 1) - dir; } else run = 0;
    }
    return -1;
  };
  const out = [];
  cands.forEach(c => {
    const a0 = idx(c.start), a1 = idx(c.end), mid = Math.round((a0 + a1) / 2);
    // fala dentro da palavra: começa da parte mais alta do trecho estimado
    let peak = a0, pv = -1e9;
    for (let k = a0; k <= Math.max(a0, a1); k++) if (db[k] > pv) { pv = db[k]; peak = k; }
    const hasVoice = pv >= thr;
    const sIdx = hasVoice ? edge(peak, -1, peak - a0 + reach) : -1;
    const eIdx = hasVoice ? edge(peak, 1, a1 - peak + reach) : -1;
    let start, end, sure;
    if (sIdx >= 0 && eIdx >= 0) {
      start = tm(sIdx) - pad; end = tm(eIdx) + win + pad; sure = true;
    } else {
      start = c.start; end = c.end; sure = false;
    }
    const d = end - start;
    if (d < 0.06 || d > (c.i1 > c.i0 ? 2.2 : 1.4)) { start = c.start; end = c.end; sure = false; }
    // repetição: só tira com certeza se houver pausa (senão corta metade da palavra seguinte)
    const ctx = words.slice(Math.max(0, c.i0 - 4), c.i0).map(w => w.w).join(' ') + ' [' + c.word + '] ' + words.slice(c.i1 + 1, c.i1 + 5).map(w => w.w).join(' ');
    out.push({ start: +Math.max(0, start).toFixed(3), end: +end.toFixed(3), word: c.word, kind: c.kind, context: ctx.trim(), sure, on: sure });
    void mid;
  });
  // sem sobreposição: junta itens que se encostam
  out.sort((a, b) => a.start - b.start);
  const merged = [];
  out.forEach(r => {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end + 0.01) { last.end = Math.max(last.end, r.end); last.word += ' + ' + r.word; last.sure = last.sure && r.sure; last.on = last.sure; }
    else merged.push(Object.assign({}, r));
  });
  return merged;
}

/** tudo de uma vez */
function detect(transcript, env, offset, opts) {
  const words = (transcript && transcript.words) || [];
  return refine(candidates(words, opts), words, env, offset || 0, opts);
}

module.exports = { detect, candidates, refine, defaults, isHesitation, strip };
