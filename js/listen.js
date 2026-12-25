// Poner un oído en un punto del audio: la mezcla que sale o el micrófono.
const added = new WeakMap(), TAP = new URL('./tap.js', import.meta.url);

/** Lo deja todo listo para escuchar. Conviene hacerlo antes de que suene nada: la primera vez el sonido puede dar un tropezón. */
export function prepareEar(ctx, url = TAP) {
  if (!ctx.audioWorklet || !globalThis.AudioWorkletNode) return Promise.reject(new Error('sin AudioWorklet'));
  if (!added.has(ctx)) { const ready = ctx.audioWorklet.addModule(url); ready.catch(() => added.delete(ctx)); added.set(ctx, ready); }
  return added.get(ctx);
}

/**
 * @param onData ({ frame, data: [canal…] }): `frame` es la muestra del reloj de audio en la que empieza el trozo
 * @returns {Promise<{ stop(): Promise<void> }>}
 */
export async function listen(ctx, node, { channels = 2, onData, url = TAP }) {
  const quiet = ctx.createGain(); quiet.gain.value = 0; quiet.connect(ctx.destination); // sin salida, algunos navegadores no lo ponen en marcha
  {
    try {
      await prepareEar(ctx, url);
      const tap = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: channels, channelCountMode: 'explicit', processorOptions: { channels } });
      let ended; const end = new Promise((resolve) => { ended = resolve; });
      tap.port.onmessage = ({ data }) => { if (data.end) ended(); else onData(data); };
      node.connect(tap); tap.connect(quiet);
      return { async stop() { tap.port.postMessage('fin'); await Promise.race([end, new Promise((r) => setTimeout(r, 400))]); node.disconnect(tap); tap.disconnect(); quiet.disconnect(); } };
    } catch { /* se intenta de la otra manera */ }
  }
  const old = ctx.createScriptProcessor(4096, channels, 1); let next = null;
  old.onaudioprocess = ({ inputBuffer, playbackTime }) => {
    const said = Math.round((playbackTime ?? ctx.currentTime) * ctx.sampleRate) - inputBuffer.length; if (next === null || Math.abs(said - next) > 9000) next = Math.max(0, said);
    onData({ frame: next, data: Array.from({ length: channels }, (_, c) => inputBuffer.getChannelData(Math.min(c, inputBuffer.numberOfChannels - 1)).slice()) }); next += inputBuffer.length;
  };
  node.connect(old); old.connect(quiet);
  return { async stop() { node.disconnect(old); old.disconnect(); quiet.disconnect(); } };
}
