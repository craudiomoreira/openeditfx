/*
 * database.js — índice local em JSON (sem dependências nativas).
 * Guarda: arquivos de SFX / MOGRT indexados, favoritos, classificação manual.
 * Gravação com debounce + escrita atômica (arquivo .tmp -> rename).
 */
'use strict';
const fs = require('fs');
const path = require('path');

class JsonDB {
  constructor(file, defaults) {
    this.file = file;
    this.data = Object.assign({}, defaults || {});
    this._timer = null;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      if (fs.existsSync(file)) Object.assign(this.data, JSON.parse(fs.readFileSync(file, 'utf8')));
    } catch (e) {
      // índice corrompido: guarda cópia e começa do zero (nunca trava o painel)
      try { fs.renameSync(file, file + '.broken-' + Date.now()); } catch (_) {}
    }
  }
  get(k, d) { return this.data[k] === undefined ? d : this.data[k]; }
  set(k, v) { this.data[k] = v; this.save(); return v; }
  save(now) {
    clearTimeout(this._timer);
    const write = () => {
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data));
      fs.renameSync(tmp, this.file);
    };
    if (now) return write();
    this._timer = setTimeout(() => { try { write(); } catch (e) { console.error('[OpenEditFX] db save', e); } }, 400);
  }
}

module.exports = { JsonDB };
