// Mezcla loops en un WAV para poder oírlos sin abrir la app:  node herramientas/oir.mjs salida.wav lofi-bateria-1 lofi-bajo-1 … [vueltas=2]
import { writeFile } from 'node:fs/promises';
import { openBank } from './banco.mjs';
import { renderLoop, barFrames } from '../js/render.js';
import { LOOPS, STYLES } from '../js/loops/index.js';
import { softLimit } from '../js/dsp.js';

export const SR = 44100;

export function wav([left, right], sr) {
  const data = Buffer.alloc(44 + left.length * 4);
  data.write('RIFF', 0); data.writeUInt32LE(36 + left.length * 4, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(sr, 24); data.writeUInt32LE(sr * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i++) { data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), 44 + i * 4); data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), 46 + i * 4); }
  return data;
}

/** Mezcla en 4 compases × vueltas. */
export function mix(bank, loops, song, turns = 1, sr = SR) {
  const n = 4 * barFrames(song.bpm, sr) * turns, out = [new Float32Array(n), new Float32Array(n)];
  for (const loop of loops) { const { channels } = renderLoop(loop, song, bank, sr); channels.forEach((x, c) => { for (let i = 0; i < n; i++) out[c][i] += x[i % x.length] * 0.8; }); }
  softLimit(out, 0.75);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, ...ids] = process.argv.slice(2), turns = Number(ids.find((i) => i.startsWith('vueltas='))?.split('=')[1] ?? 2), loops = ids.filter((i) => LOOPS[i]).map((i) => LOOPS[i]);
  const song = STYLES.find((s) => s.id === loops[0].style).song;
  await writeFile(file, wav(mix(await openBank(), loops, song, turns), SR));
}
