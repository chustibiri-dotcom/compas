// Abre archivos de audio sin despertar el altavoz.
import { resample } from './stretch.js';

/** @returns {Promise<{ channels: Float32Array[], sr: number }>} a la frecuencia pedida */
export async function decodeAt(bytes, sr) {
  const Offline = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext; let ctx;
  try { ctx = new Offline(1, 1, sr); } catch { ctx = new Offline(1, 1, 48000); } // hay navegadores que no bajan de 44100
  const buffer = await ctx.decodeAudioData(bytes), channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) => buffer.getChannelData(c).slice());
  if (buffer.sampleRate === sr) return { channels, sr };
  const ratio = buffer.sampleRate / sr; return { channels: channels.map((x) => resample(x, ratio, Math.round(x.length / ratio))), sr };
}

/** El audio listo para el altavoz. */
export function makeBuffer(channels, sr) {
  const buffer = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: sr });
  channels.forEach((x, c) => buffer.copyToChannel(x, c)); return buffer;
}

export async function download(path, fetch = globalThis.fetch) {
  const response = await fetch(path); if (!response.ok) throw new Error('No se ha podido descargar un sonido. Revisa la conexión.');
  return response.arrayBuffer();
}
