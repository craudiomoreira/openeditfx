/*
 * broll.js — B-roll (imagens de apoio) a partir das pastas do usuário.
 *
 * Cada arquivo vira uma lista de palavras-chave tiradas do NOME do arquivo e das PASTAS
 * ("Viagem/praia-por-do-sol.mp4" -> viagem, praia, por, sol). Quando a fala diz uma dessas
 * palavras, o clipe entra por cima do vídeo naquele momento.
 * Plural e acentos não atrapalham: "praias" acha "praia.mp4", "aviões" acha "aviao.mov".
 */
'use strict';
const fs = require('fs');
const path = require('path');

const VIDEO = ['.mp4', '.mov', '.m4v', '.avi', '.mkv', '.mxf', '.webm', '.wmv', '.mts'];
const IMAGE = ['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.bmp', '.psd'];

const STOP = new Set((
  // pt
  'para pelo pela pelos pelas com sem que quem qual quais como quando onde porque pois mas mais menos muito muita muitos muitas pouco ' +
  'esse essa esses essas este esta estes estas isso isto aquilo aquele aquela aqui ali entao depois antes agora ainda sempre nunca tambem ' +
  'voce voces ele ela eles elas nos nosso nossa meu minha seu sua dele dela tudo todo toda todos todas nada algo alguem cada outro outra ' +
  'ser estar ter fazer vai vou foi era sao esta estou tem tinha vamos pode posso coisa coisas gente tipo bem sim nao uma uns umas dos das nas nos num numa ' +
  'hoje ontem amanha dia vez vezes ano anos aqui la lado parte forma jeito exemplo ate sobre entre desde contra apos sob perante ' +
  // en
  'the and for with without that this these those what which who when where why how but more less very much many some any just also ' +
  'you your yours they them their our ours his her its have has had was were are is am be been being will would can could should ' +
  'from into onto about over under then than now here there today thing things really like okay yeah ' +
  // es
  'para por con sin que quien cual como cuando donde porque pero mas menos muy mucho mucha muchos muchas este esta estos estas eso esto ' +
  'aqui alli entonces despues antes ahora todavia siempre nunca tambien usted ustedes ellos ellas nosotros todo toda todos todas nada ' +
  'algo alguien cada otro otra ser estar tener hacer voy fue era son estoy tiene vamos puede cosa cosas hoy'
).split(/\s+/));

const deaccent = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/* plural -> singular (pt, es, en), o suficiente para casar nome de arquivo com a fala */
function stem(w) {
  let s = deaccent(w).replace(/[^a-z0-9]/g, '');
  if (s.length < 4) return s;
  if (/oes$|aes$/.test(s)) return s.slice(0, -3) + 'ao';     // avioes -> aviao, paes -> pao
  if (/ns$/.test(s)) return s.slice(0, -2) + 'm';            // viagens -> viagem
  if (/ais$/.test(s) && s.length > 5) return s.slice(0, -3) + 'al';   // animais -> animal
  if (/ies$/.test(s)) return s.slice(0, -3) + 'y';           // cities -> city
  if (/(ses|zes|res|les)$/.test(s) && s.length > 5) return s.slice(0, -2);   // luzes -> luz, flores -> flor
  if (/s$/.test(s) && !/ss$/.test(s)) return s.slice(0, -1);  // praias -> praia
  return s;
}
/* "PraiaPorDoSol_4K-02" -> ['praia','por','do','sol'] */
function tokens(str) {
  return String(str).replace(/([a-z])([A-Z])/g, '$1 $2').split(/[^A-Za-zÀ-ÿ0-9]+/)
    .map(x => deaccent(x)).filter(x => x && !/^\d+$/.test(x) && !/^(4k|8k|hd|uhd|fhd|\d+p|\d+fps|stock|footage|video|clip|broll|b|roll|final|edit|copy|copia)$/.test(x));
}
function keywords(str) {
  return [...new Set(tokens(str).filter(x => x.length >= 3 && !STOP.has(x)).map(stem))];
}

/** lê as pastas -> [{ path, name, kind, kw }] */
function scan(folders, limit) {
  const out = [], seen = {};
  const max = limit || 20000;
  (folders || []).forEach(root => {
    if (!root) return;
    try { if (!fs.statSync(root).isDirectory()) return; } catch (e) { return; }
    const stack = [[root, 0]];
    while (stack.length && out.length < max) {
      const [d, depth] = stack.pop();
      let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; }
      for (const e of list) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (depth < 6 && !/^[.$]/.test(e.name)) stack.push([p, depth + 1]); continue; }
        const ext = path.extname(e.name).toLowerCase();
        const kind = VIDEO.includes(ext) ? 'video' : IMAGE.includes(ext) ? 'image' : null;
        if (!kind || seen[p.toLowerCase()]) continue;
        seen[p.toLowerCase()] = 1;
        const rel = path.relative(root, p);
        const base = path.basename(e.name, ext);
        const folderKw = keywords(path.dirname(rel) === '.' ? '' : path.dirname(rel));
        out.push({ path: p, name: base, kind, kw: keywords(base), fkw: folderKw });
      }
    }
  });
  return out;
}

/**
 * Onde entra B-roll.
 * transcript: { words:[{w,start,end}] }   files: scan()
 * opts: { dur: 3, minGap: 8, max: 40, lead: 0.15 }
 * -> [{ start, dur, word, context, path, alts:[path], score }]
 */
function plan(transcript, files, opts) {
  opts = opts || {};
  const dur = Math.max(1, Number(opts.dur) || 3), minGap = Math.max(0, opts.minGap != null ? Number(opts.minGap) : 8);
  const max = opts.max || 40, lead = opts.lead != null ? opts.lead : 0.15;
  const W = (transcript && transcript.words) || [];
  if (!W.length || !files.length) return [];
  // índice palavra -> arquivos (nome vale 2, pasta vale 1)
  const idx = {};
  files.forEach((f, fi) => {
    f.kw.forEach(k => { (idx[k] = idx[k] || []).push({ fi, w: 2 }); });
    f.fkw.forEach(k => { if (!f.kw.includes(k)) (idx[k] = idx[k] || []).push({ fi, w: 1 }); });
  });
  const used = {}, out = [];
  let lastEnd = -1e9;
  for (let i = 0; i < W.length && out.length < max; i++) {
    const raw = deaccent(W[i].w).replace(/[^a-z0-9]/g, '');
    if (raw.length < 3 || STOP.has(raw)) continue;
    const k = stem(raw);
    const hits = idx[k];
    if (!hits) continue;
    const start = Math.max(0, W[i].start - lead);
    if (start < lastEnd + minGap) continue;
    // pontuação: nome > pasta; palavra seguinte também no arquivo (+2); menos usado primeiro
    const next = W[i + 1] ? stem(deaccent(W[i + 1].w).replace(/[^a-z0-9]/g, '')) : '';
    const score = {};
    hits.forEach(h => { score[h.fi] = (score[h.fi] || 0) + h.w; });
    if (next && idx[next]) idx[next].forEach(h => { if (score[h.fi] !== undefined) score[h.fi] += 2; });
    const ranked = Object.keys(score).map(Number).sort((a, b) => (score[b] - score[a]) || ((used[a] || 0) - (used[b] || 0)) || (a - b));
    // entre os de mesma pontuação, o menos usado
    const top = score[ranked[0]];
    // só pela pasta (fraco): se logo adiante (3 s) vier uma palavra que está no NOME de um arquivo, espera por ela
    if (top < 2) {
      let better = false;
      for (let j = i + 1; j < W.length && W[j].start - W[i].start <= 3; j++) {
        const hj = idx[stem(deaccent(W[j].w).replace(/[^a-z0-9]/g, ''))];
        if (hj && hj.some(h => h.w >= 2)) { better = true; break; }
      }
      if (better) continue;
    }
    const pick = ranked.filter(fi => score[fi] === top).sort((a, b) => (used[a] || 0) - (used[b] || 0))[0];
    used[pick] = (used[pick] || 0) + 1;
    const ctx = W.slice(Math.max(0, i - 5), i).map(w => w.w).join(' ') + ' [' + W[i].w + '] ' + W.slice(i + 1, i + 6).map(w => w.w).join(' ');
    out.push({ start: +start.toFixed(3), dur, word: W[i].w.replace(/[.,!?;:…]+$/, ''), context: ctx.trim(), path: files[pick].path, kind: files[pick].kind,
      alts: ranked.slice(0, 8).map(fi => files[fi].path), score: top, on: true });
    lastEnd = start + dur;
  }
  return out;
}

module.exports = { scan, plan, keywords, stem, tokens, VIDEO, IMAGE };
