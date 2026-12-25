// Los instrumentos: se bajan cuando hacen falta y se le llevan al cocinero. Las piezas sueltas de batería se pueden tocar también aquí.
export function createParts({ index, desk, download, decode, makeBuffer, sr }) {
  const kits = new Map(), info = (name) => index.notas[name] ?? index.baterias[name], fetchPart = (name) => download(`instrumentos/${name}.flac`);

  async function bring(name) { const { channels } = await decode(await fetchPart(name), info(name).sr); desk.setPart(name, channels[0]); }

  return {
    load: (names) => Promise.all(names.map(bring)),
    /** Un golpe suelto de una batería, para oírlo al tocar su nombre: { buffer, from, seconds }. */
    async piece(kit, piece) {
      const data = index.baterias[kit], at = data?.piezas[piece]; if (!at) return null;
      if (!kits.has(kit)) kits.set(kit, fetchPart(kit).then((bytes) => decode(bytes, sr)).then(({ channels }) => makeBuffer(channels, sr)).catch((error) => { kits.delete(kit); throw error; }));
      return { buffer: await kits.get(kit), from: at[0] / data.sr, seconds: at[1] / data.sr };
    },
  };
}
