// Copia de todo lo propio en un solo archivo, para pasarla de un dispositivo a otro.
// Formato: «COMPASES» + versión (4 bytes) + tamaño del índice (4 bytes) + índice JSON + los audios seguidos.
// No incluye nunca las claves de Venice ni de Freesound.
import { cleanSong } from './songs.js';
import { cleanSound } from './samples.js';

const MAGIC = 'COMPASES', VERSION = 1, HEAD = 16;

/** Trozos listos para new Blob(...). */
export function packBackup({ songs, sounds, audio }) {
  const files = [...audio], index = new TextEncoder().encode(JSON.stringify({ songs, sounds, audio: files.map(([id, a]) => ({ id, mime: a.mime, size: a.bytes.byteLength })) }));
  const head = new DataView(new ArrayBuffer(HEAD));
  [...MAGIC].forEach((c, i) => head.setUint8(i, c.charCodeAt(0)));
  head.setUint32(8, VERSION, true); head.setUint32(12, index.byteLength, true);
  return [head.buffer, index, ...files.map(([, a]) => a.bytes)];
}

export function readBackup(buffer) {
  const notOurs = () => new Error('Este archivo no es una copia de Compás.'), broken = () => new Error('La copia de Compás está incompleta.');
  if (buffer.byteLength < HEAD) throw notOurs();
  const head = new DataView(buffer);
  if ([...MAGIC].some((c, i) => head.getUint8(i) !== c.charCodeAt(0))) throw notOurs();
  if (head.getUint32(8, true) !== VERSION) throw new Error('Esta copia se hizo con otra versión de Compás.');
  let at = HEAD + head.getUint32(12, true), index;
  try { index = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer, HEAD, at - HEAD))); } catch { throw broken(); }
  const audio = new Map();
  for (const { id, size, mime } of index.audio) {
    if (at + size > buffer.byteLength) throw broken();
    audio.set(String(id), { bytes: buffer.slice(at, at + size), mime: String(mime) }); at += size;
  }
  return { songs: index.songs.map(cleanSong), sounds: index.sounds.map(cleanSound).filter((s) => audio.has(s.audio)), audio };
}
