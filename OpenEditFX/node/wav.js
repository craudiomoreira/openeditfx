/*
 * wav.js — leitura de WAV / AIFF sem dependências.
 * - parseHeader(): formato, taxa, canais, duração (lê só o cabeçalho)
 * - envelope(): lê o arquivo em blocos (assíncrono, não trava o painel) e
 *   devolve o nível RMS em dBFS para cada janela de N ms.
 * - toMono16k(): gera um WAV 16 kHz mono 16-bit (para transcrição).
 */
'use strict';
const fs = require('fs');

const CHUNK = 1 << 20; // 1 MB por leitura

function readHead(file, bytes) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size;
    const len = Math.min(bytes, size);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, 0);
    return { buf, size };
  } finally { fs.closeSync(fd); }
}

/* Converte float 80-bit IEEE (AIFF sampleRate) */
function readExtended(buf, off) {
  const exp = ((buf[off] & 0x7f) << 8) | buf[off + 1];
  let hi = buf.readUInt32BE(off + 2), lo = buf.readUInt32BE(off + 6);
  if (exp === 0 && hi === 0 && lo === 0) return 0;
  const sign = buf[off] & 0x80 ? -1 : 1;
  return sign * (hi * Math.pow(2, exp - 16383 - 31) + lo * Math.pow(2, exp - 16383 - 63));
}

function parseHeader(file) {
  const { buf, size } = readHead(file, 256 * 1024);
  const id = buf.toString('ascii', 0, 4);
  if (id === 'RIFF' || id === 'RF64') {
    const h = { container: 'wav', fileSize: size };
    let off = 12, ds64Size = null;
    while (off + 8 <= buf.length) {
      const cid = buf.toString('ascii', off, off + 4);
      let csz = buf.readUInt32LE(off + 4);
      if (cid === 'ds64') ds64Size = Number(buf.readBigUInt64LE(off + 16));
      if (cid === 'fmt ') {
        h.format = buf.readUInt16LE(off + 8);
        h.channels = buf.readUInt16LE(off + 10);
        h.sampleRate = buf.readUInt32LE(off + 12);
        h.bitsPerSample = buf.readUInt16LE(off + 22);
        if (h.format === 0xfffe && csz >= 40) h.format = buf.readUInt16LE(off + 32); // WAVE_FORMAT_EXTENSIBLE
      } else if (cid === 'data') {
        h.dataOffset = off + 8;
        if (csz === 0xffffffff && ds64Size) csz = ds64Size;
        h.dataSize = Math.min(csz, size - h.dataOffset);
        break;
      }
      off += 8 + csz + (csz & 1);
    }
    if (!h.sampleRate || h.dataOffset == null) throw new Error('AUDIO_FORMAT: WAV inválido ' + file);
    h.bigEndian = false;
    finish(h);
    return h;
  }
  if (id === 'FORM') {
    const kind = buf.toString('ascii', 8, 12); // AIFF / AIFC
    const h = { container: 'aiff', fileSize: size, bigEndian: true, format: 1 };
    let off = 12;
    while (off + 8 <= buf.length) {
      const cid = buf.toString('ascii', off, off + 4);
      const csz = buf.readUInt32BE(off + 4);
      if (cid === 'COMM') {
        h.channels = buf.readUInt16BE(off + 8);
        h.bitsPerSample = buf.readUInt16BE(off + 14);
        h.sampleRate = readExtended(buf, off + 16);
        if (kind === 'AIFC') {
          const comp = buf.toString('ascii', off + 26, off + 30);
          if (comp === 'sowt') h.bigEndian = false;
          else if (comp === 'fl32' || comp === 'FL32') h.format = 3;
          else if (comp !== 'NONE') h.unsupported = comp;
        }
      } else if (cid === 'SSND') {
        const offset = buf.readUInt32BE(off + 8);
        h.dataOffset = off + 16 + offset;
        h.dataSize = Math.min(csz - 8 - offset, size - h.dataOffset);
        break;
      }
      off += 8 + csz + (csz & 1);
    }
    if (!h.sampleRate || h.dataOffset == null) throw new Error('AUDIO_FORMAT: AIFF inválido ' + file);
    finish(h);
    return h;
  }
  throw new Error('AUDIO_FORMAT: esperado WAV/AIFF ' + file);
}

function finish(h) {
  h.bytesPerSample = h.bitsPerSample / 8;
  h.blockAlign = h.bytesPerSample * h.channels;
  h.frames = Math.floor(h.dataSize / h.blockAlign);
  h.duration = h.frames / h.sampleRate;
}

/* Cria um leitor de amostra (-1..1) para o formato */
function sampleReader(h) {
  const be = h.bigEndian, b = h.bitsPerSample, fl = h.format === 3;
  if (fl && b === 32) return be ? (buf, o) => buf.readFloatBE(o) : (buf, o) => buf.readFloatLE(o);
  if (fl && b === 64) return be ? (buf, o) => buf.readDoubleBE(o) : (buf, o) => buf.readDoubleLE(o);
  if (b === 16) return be ? (buf, o) => buf.readInt16BE(o) / 32768 : (buf, o) => buf.readInt16LE(o) / 32768;
  if (b === 24) return be ? (buf, o) => buf.readIntBE(o, 3) / 8388608 : (buf, o) => buf.readIntLE(o, 3) / 8388608;
  if (b === 32) return be ? (buf, o) => buf.readInt32BE(o) / 2147483648 : (buf, o) => buf.readInt32LE(o) / 2147483648;
  if (b === 8) return (buf, o) => (buf[o] - 128) / 128; // WAV 8-bit é unsigned
  throw new Error('AUDIO_FORMAT: bits ' + b);
}

const tick = () => new Promise(r => setImmediate ? setImmediate(r) : setTimeout(r, 0));

/*
 * Lê o arquivo inteiro em blocos e chama onFrames(sample[], count) para cada bloco
 * (amostras já em mono, média dos canais). Assíncrono e cancelável.
 */
async function streamMono(file, onBlock, opts = {}) {
  const h = parseHeader(file);
  if (h.unsupported) throw new Error('AUDIO_FORMAT: AIFC ' + h.unsupported);
  const read = sampleReader(h);
  const fd = await fs.promises.open(file, 'r');
  const framesPerChunk = Math.max(1, Math.floor(CHUNK / h.blockAlign));
  const buf = Buffer.alloc(framesPerChunk * h.blockAlign);
  const mono = new Float32Array(framesPerChunk);
  let pos = 0;
  try {
    while (pos < h.frames) {
      if (opts.signal && opts.signal.cancelled) throw new Error('CANCELLED');
      const n = Math.min(framesPerChunk, h.frames - pos);
      const { bytesRead } = await fd.read(buf, 0, n * h.blockAlign, h.dataOffset + pos * h.blockAlign);
      const got = Math.floor(bytesRead / h.blockAlign);
      if (!got) break;
      for (let i = 0; i < got; i++) {
        let s = 0, o = i * h.blockAlign;
        for (let c = 0; c < h.channels; c++) { s += read(buf, o); o += h.bytesPerSample; }
        mono[i] = s / h.channels;
      }
      onBlock(mono, got, pos);
      pos += got;
      if (opts.onProgress) opts.onProgress(pos / h.frames);
      await tick();
    }
  } finally { await fd.close(); }
  return h;
}

/* Envelope RMS em dBFS por janela (padrão 10 ms) + pico global */
async function envelope(file, opts = {}) {
  const winMs = opts.windowMs || 10;
  const h = parseHeader(file);
  const win = Math.max(1, Math.round(h.sampleRate * winMs / 1000));
  const total = Math.ceil(h.frames / win);
  const db = new Float32Array(total);
  let acc = 0, cnt = 0, idx = 0, peak = 0, sumSq = 0;
  await streamMono(file, (mono, n) => {
    for (let i = 0; i < n; i++) {
      const v = mono[i], sq = v * v;
      acc += sq; sumSq += sq; cnt++;
      const a = v < 0 ? -v : v; if (a > peak) peak = a;
      if (cnt === win) {
        db[idx++] = acc > 0 ? 10 * Math.log10(acc / cnt) : -120;
        acc = 0; cnt = 0;
      }
    }
  }, opts);
  if (cnt > 0 && idx < total) db[idx++] = acc > 0 ? 10 * Math.log10(acc / cnt) : -120;
  for (let i = 0; i < db.length; i++) if (db[i] < -120) db[i] = -120;
  return {
    db: idx === total ? db : db.subarray(0, idx),
    windowSec: win / h.sampleRate,
    duration: h.duration,
    sampleRate: h.sampleRate,
    peakDb: peak > 0 ? 20 * Math.log10(peak) : -120,
    rmsDb: h.frames ? 10 * Math.log10(Math.max(1e-12, sumSq / h.frames)) : -120
  };
}

/* Gera WAV 16 kHz mono 16-bit (filtro passa-baixa simples + reamostragem linear) */
async function toMono16k(src, dst, opts = {}) {
  const h = parseHeader(src);
  const target = opts.rate || 16000;
  const ratio = h.sampleRate / target;
  const outFrames = Math.floor(h.frames / ratio);
  const out = Buffer.alloc(44 + outFrames * 2);
  writeWavHeader(out, target, 1, 16, outFrames * 2);
  let outIdx = 0, srcPos = 0, prev = 0, lp = 0;
  const alpha = Math.min(1, (2 * Math.PI * (target * 0.45)) / h.sampleRate); // passa-baixa 1 polo
  let nextT = 0; // posição (em amostras de origem) da próxima amostra de saída
  await streamMono(src, (mono, n, base) => {
    for (let i = 0; i < n; i++) {
      lp += alpha * (mono[i] - lp);
      const g = base + i;
      while (nextT <= g && outIdx < outFrames) {
        const frac = 1 - (g - nextT);
        const v = prev + (lp - prev) * Math.max(0, Math.min(1, frac));
        out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), 44 + outIdx * 2);
        outIdx++; nextT = outIdx * ratio;
      }
      prev = lp;
    }
    srcPos = base + n;
  }, opts);
  await fs.promises.writeFile(dst, out.subarray(0, 44 + outIdx * 2));
  if (outIdx !== outFrames) { const b = await fs.promises.readFile(dst); writeWavHeader(b, target, 1, 16, outIdx * 2); await fs.promises.writeFile(dst, b); }
  return { file: dst, duration: outIdx / target, bytes: 44 + outIdx * 2 };
}

/* Recorta [start,end) segundos de um WAV 16 kHz mono para outro arquivo (chunks p/ API) */
function sliceWav16(src, dst, start, end) {
  const h = parseHeader(src);
  const a = Math.max(0, Math.floor(start * h.sampleRate)), b = Math.min(h.frames, Math.floor(end * h.sampleRate));
  const fd = fs.openSync(src, 'r');
  const data = Buffer.alloc((b - a) * h.blockAlign);
  fs.readSync(fd, data, 0, data.length, h.dataOffset + a * h.blockAlign);
  fs.closeSync(fd);
  const out = Buffer.alloc(44 + data.length);
  writeWavHeader(out, h.sampleRate, h.channels, h.bitsPerSample, data.length);
  data.copy(out, 44);
  fs.writeFileSync(dst, out);
  return dst;
}

function writeWavHeader(buf, rate, ch, bits, dataLen) {
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(ch, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * ch * bits / 8, 28); buf.writeUInt16LE(ch * bits / 8, 32);
  buf.writeUInt16LE(bits, 34); buf.write('data', 36); buf.writeUInt32LE(dataLen, 40);
}

module.exports = { parseHeader, envelope, streamMono, toMono16k, sliceWav16, writeWavHeader, sampleReader };
