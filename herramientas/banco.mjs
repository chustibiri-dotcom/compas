// Abre los instrumentos fuera del navegador (hace falta ffmpeg). Lo usan las comprobaciones de los loops.
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { bankFrom } from '../js/instruments.js';

const folder = new URL('../instrumentos/', import.meta.url);

export async function openBank() {
  const index = JSON.parse(await readFile(new URL('indice.json', folder)));
  const decode = (name, sr) => { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL(`${name}.flac`, folder).pathname, '-f', 'f32le', '-ac', '1', '-ar', String(sr), '-'], { maxBuffer: 1 << 28 }); return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); };
  return bankFrom(index, Object.fromEntries(Object.entries({ ...index.notas, ...index.baterias }).map(([name, { sr }]) => [name, decode(name, sr)])));
}
