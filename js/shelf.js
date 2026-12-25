// La estantería: los samples de los pads, abiertos y a mano para que suenen en cuanto se tocan.
export function createShelf({ library, store, decode, download, makeBuffer, sr }) {
  const ready = new Map(), loading = new Map();

  async function bytesOf(sound) {
    if (sound.file) return download(sound.file);
    const audio = await store.getAudio(sound.audio); if (!audio) throw new Error(`«${sound.name}» ya no está en este dispositivo.`);
    return audio.bytes.slice(0);
  }

  /** El sample abierto: { channels, sr, buffer }. */
  function get(id) {
    if (ready.has(id)) return Promise.resolve(ready.get(id));
    if (!loading.has(id)) loading.set(id, (async () => {
      const sound = library.sound(id); if (!sound) throw new Error('Este sample ya no existe.');
      const { channels } = await decode(await bytesOf(sound), sr), item = { channels, sr, buffer: makeBuffer(channels, sr) }; ready.set(id, item); return item;
    })().finally(() => loading.delete(id)));
    return loading.get(id);
  }

  return { get, peek: (id) => ready.get(id) ?? null, warm: (ids) => Promise.allSettled(ids.map(get)), forget: (id) => ready.delete(id) };
}
