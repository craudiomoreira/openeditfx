/*
 * sfxplan.js — decide ONDE e QUAL SFX entra (preview antes de aplicar).
 *
 * Gatilhos (triggers):
 *   cut        -> mudança de clipe         -> whoosh / swoosh
 *   transition -> ponto com transição      -> transition / whoosh
 *   text       -> entrada de texto/legenda -> click / pop
 *   textImpact -> título com impacto       -> hit / impact
 *   textFast   -> texto rápido             -> whoosh / swoosh
 *   textGlitch -> texto glitch             -> glitch
 *   impact     -> palavra forte na fala    -> hit / impact / bassdrop
 *   rise       -> antes de um momento forte -> rise (termina no ponto)
 */
'use strict';

const MAP = {
  cut: ['whoosh', 'swoosh'],
  transition: ['transition', 'whoosh', 'swoosh'],
  text: ['click', 'pop', 'ui'],
  textImpact: ['hit', 'impact'],
  textFast: ['whoosh', 'swoosh'],
  textGlitch: ['glitch'],
  impact: ['hit', 'impact', 'bassdrop'],
  rise: ['rise'],
  speed: ['whoosh', 'swoosh'],
  drop: ['bassdrop', 'impact']
};

/* Escolhe arquivos alternando (não repete o mesmo som em sequência) */
function picker(library) {
  const byCat = {};
  for (const f of library) (byCat[f.category] = byCat[f.category] || []).push(f);
  // embaralha determinístico (mesmo resultado no preview e no apply)
  let seed = 1337;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const k in byCat) byCat[k].sort((a, b) => a.path < b.path ? -1 : 1).sort(() => rnd() - 0.5);
  const idx = {};
  return function pick(cats, preferFav) {
    for (const c of cats) {
      const list = byCat[c];
      if (!list || !list.length) continue;
      let pool = list;
      if (preferFav) { const fav = list.filter(f => f.favorite); if (fav.length) pool = fav; }
      idx[c] = ((idx[c] == null ? -1 : idx[c]) + 1) % pool.length;
      return pool[idx[c]];
    }
    return null;
  };
}

/*
 * plan({ events:[{time,type,label}], library:[entries], categories:[...], minSpacing, gainDb, preferFavorites })
 */
function plan(input) {
  const cats = new Set(input.categories && input.categories.length ? input.categories : Object.keys(MAP).reduce((a, k) => a.concat(MAP[k]), []));
  const lib = (input.library || []).filter(f => cats.has(f.category));
  const pick = picker(lib);
  const minSpacing = input.minSpacing != null ? Number(input.minSpacing) : 0.6;
  const events = (input.events || []).slice().sort((a, b) => a.time - b.time);
  const out = [];
  const missing = new Set();
  let last = -1e9;
  for (const ev of events) {
    const want = (MAP[ev.type] || ['whoosh']).filter(c => cats.has(c));
    if (!want.length) continue;
    if (ev.time - last < minSpacing && ev.type !== 'textImpact' && ev.type !== 'impact') continue;
    const f = pick(want, input.preferFavorites);
    if (!f) { want.forEach(c => missing.add(c)); continue; }
    const d = f.duration || 1;
    let t = ev.time;
    // whoosh começa um pouco antes do corte (o "pico" cai no corte)
    if (f.category === 'whoosh' || f.category === 'swoosh' || f.category === 'transition') t = ev.time - Math.min(0.35, d * 0.4);
    // riser termina no ponto
    if (f.category === 'rise') t = ev.time - Math.min(d, 3);
    t = Math.max(0, t);
    out.push({ time: +t.toFixed(3), at: +ev.time.toFixed(3), path: f.path, name: f.name, category: f.category, reason: ev.type, label: ev.label || '', gainDb: input.gainDb != null ? Number(input.gainDb) : -6, duration: f.duration });
    last = ev.time;
  }
  return { items: out, missing: Array.from(missing) };
}

module.exports = { plan, MAP };
