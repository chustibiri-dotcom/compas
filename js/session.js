// Graba lo que se toca y lo deja en un MP3. Se comprime sobre la marcha, en otro hilo, para no llenar la memoria.
import { listen } from './listen.js';

/** En qué muestra de un trozo empieza a oírse algo, o -1. */
export function startsAt(data) { let first = -1; for (const x of data) for (let i = 0; i < x.length; i++) if (x[i] > 2e-4 || x[i] < -2e-4) { if (first < 0 || i < first) first = i; break; } return first; }

export async function startSession(engine, { url = new URL('./press-worker.js', import.meta.url), patience = 3000 } = {}) {
  const { ctx } = engine, sr = ctx.sampleRate; let worker = null, frames = 0, first = null; const kept = [];
  try { worker = new Worker(url, { type: 'module' }); await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('sin respuesta')), patience); worker.onerror = reject; worker.onmessage = () => { clearTimeout(timer); resolve(); }; worker.postMessage({ sr }); }); } catch { worker?.terminate(); worker = null; }
  const ear = await listen(ctx, engine.output, { channels: 2, onData({ frame, data }) {
    if (first === null) { const at = startsAt(data); if (at < 0) return; first = frame + at; data = data.map((x) => x.slice(at)); } // el silencio de antes de empezar no se guarda
    frames += data[0].length; if (worker) worker.postMessage({ data }, data.map((x) => x.buffer)); else kept.push(data.map((x) => Int16Array.from(x, (v) => Math.max(-1, Math.min(1, v)) * 32767)));
  } });
  return {
    get seconds() { return frames / sr; },
    /** @returns {Promise<{ bytes: ArrayBuffer, mime: string, seconds: number }>} */
    async stop() {
      await ear.stop(); const seconds = frames / sr;
      if (!worker) { const { encodeMp3 } = await import('./mp3.js'); return { bytes: await encodeMp3(kept, sr), mime: 'audio/mpeg', seconds }; }
      const bytes = await new Promise((resolve, reject) => { worker.onmessage = ({ data }) => resolve(data.bytes); worker.onerror = () => reject(new Error('No se ha podido preparar el audio.')); worker.postMessage({ end: true }); });
      worker.terminate(); return { bytes, mime: 'audio/mpeg', seconds };
    },
    async cancel() { await ear.stop(); worker?.terminate(); },
  };
}
