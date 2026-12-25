// El micrófono. Se abre solo para grabar: mientras está abierto, el iPhone baja y empeora lo que suena.
import { listen } from './listen.js';
import { gather, cutTake, findDelay, clickTrain } from './take.js';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Espera a que el audio corra con normalidad: al abrir el micrófono, iOS lo para un instante. */
async function settle(ctx, tries = 40) {
  for (let good = 0, before = ctx.currentTime; good < 3 && tries > 0; tries--) { await pause(60); if (ctx.state !== 'running') await ctx.resume().catch(() => {}); const now = ctx.currentTime; good = now - before > 0.03 ? good + 1 : 0; before = now; }
}

export async function openMic(engine, { onLevel = () => {}, media = navigator.mediaDevices } = {}) {
  if (!media?.getUserMedia) throw new Error('Este navegador no deja usar el micrófono.');
  engine.capturing = true;
  let stream;
  try { stream = await media.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (error) {
    engine.capturing = false;
    throw new Error(error.name === 'NotAllowedError' ? 'No hay permiso para usar el micrófono. Actívalo en los ajustes del dispositivo y vuelve a probar.' : 'No encuentro ningún micrófono.');
  }
  await engine.unlock();
  const { ctx } = engine, pieces = [], source = ctx.createMediaStreamSource(stream);
  const ear = await listen(ctx, source, { channels: 1, onData({ frame, data: [data] }) { pieces.push({ frame, data }); let top = 0; for (const v of data) { const a = v < 0 ? -v : v; if (a > top) top = a; } onLevel(top); } });
  await settle(ctx);
  let open = true;
  return {
    ctx, pieces, sr: ctx.sampleRate,
    /** Se cumple cuando el micrófono ya ha oído hasta esa muestra. */
    async until(frame, given = () => false) { while (open && !given() && (pieces.at(-1)?.frame ?? 0) + (pieces.at(-1)?.data.length ?? 0) < frame) { if (ctx.state === 'closed') throw new Error('El audio se ha cortado.'); await pause(40); } },
    async close() { if (!open) return; open = false; await ear.stop(); source.disconnect(); stream.getTracks().forEach((track) => track.stop()); engine.capturing = false; },
  };
}

/** Graba una toma de `bars` compases. La música vuelve al principio con un compás de cuenta atrás. */
export async function recordTake({ engine, live, bars, delay = 0, headphones, onStart = () => {}, onLevel, signal, media }) {
  const mic = await openMic(engine, { onLevel, media });
  try {
    if (signal?.aborted) return null;
    await live.restart({ countIn: true, bpm: true }); engine.hush(!headphones); if (headphones) engine.count();
    onStart();
    const sr = mic.sr, from = Math.round(engine.timeOf(0) * sr), frames = Math.round(engine.length * sr) * bars, wait = Math.round((delay + 0.45) * sr);
    await mic.until(from + frames + wait, () => signal?.aborted || !engine.running);
    if (signal?.aborted || !engine.running) return null;
    return { data: cutTake(mic.pieces, { from, frames, sr, delay }), sr };
  } finally { await mic.close(); engine.hush(false); }
}

/** Mide lo que tarda un sonido en salir por el altavoz y volver por el micrófono, en segundos. */
export async function measureDelay({ engine, media }) {
  const mic = await openMic(engine, { media });
  try {
    const { ctx } = mic, sr = ctx.sampleRate, click = clickTrain(sr), buffer = ctx.createBuffer(1, click.length, sr), start = ctx.currentTime + 0.3, times = [0, 0.4, 0.8, 1.2, 1.6, 2]; buffer.getChannelData(0).set(click);
    for (const t of times) { const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(engine.speaker); source.start(start + t); }
    const from = Math.round(start * sr), frames = Math.round(2.6 * sr); await mic.until(from + frames);
    return findDelay(gather(mic.pieces, from, frames), times, sr);
  } finally { await mic.close(); }
}
