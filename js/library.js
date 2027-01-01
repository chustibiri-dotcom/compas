// Todo lo que tiene la persona: sus temas, sus samples y lo que ha grabado. Se guarda solo y se puede deshacer.
import { newSong, newId, cleanSong, audioOf } from './songs.js';
import { cleanSound, houseCredit } from './samples.js';
import { FAMILIES } from './loops/index.js';

const STEPS_BACK = 60;

export function createLibrary({ store, catalog, wait = 500, clock = () => Date.now(), onError = () => {} }) {
  const { songs: savedSongs = [], sounds: savedSounds = [], state: saved } = store.saved;
  const songs = new Map(savedSongs.map((raw) => { const song = cleanSong(raw); return [song.id, song]; })), own = new Map(savedSounds.map((raw) => { const sound = cleanSound(raw); return [sound.id, sound]; }));
  const house = new Map(catalog.sounds.map((sound) => [sound.id, { ...sound, credit: houseCredit(sound.credit) }])), history = new Map(), waiting = new Map();
  const state = { current: saved?.current, takes: saved?.takes ?? [], jobs: saved?.jobs ?? [] };
  const attempt = (promise) => Promise.resolve(promise).catch(onError);
  const saveState = () => attempt(store.saveState({ ...state, jobs: state.jobs.filter((job) => job.venice) })); // sin recibo no se podría recoger
  const past = (id) => { if (!history.has(id)) history.set(id, []); return history.get(id); };

  function put(song) {
    songs.set(song.id, song); clearTimeout(waiting.get(song.id));
    waiting.set(song.id, setTimeout(() => { waiting.delete(song.id); attempt(store.putSong(songs.get(song.id))); }, wait));
  }
  /** Guarda ya lo que estuviera esperando (al salir de la app). */
  function flush() { for (const [id, timer] of waiting) { clearTimeout(timer); if (songs.has(id)) attempt(store.putSong(songs.get(id))); } waiting.clear(); }

  /** «Sótano», «Sótano 2», «Sótano 3»… */
  function title(name) {
    const base = name.replace(/ \d+$/, ''), taken = new Set([...songs.values()].map((s) => s.name)); let next = base;
    for (let n = 2; taken.has(next); n++) next = `${base} ${n}`;
    return next;
  }

  /** Los temas, del más nuevo al más antiguo. */
  const list = () => [...songs.values()].sort((a, b) => (b.created ?? 0) - (a.created ?? 0)), current = () => songs.get(state.current);
  const born = () => Math.max(clock(), (list()[0]?.created ?? 0) + 1);

  if (!songs.size) for (const { id } of FAMILIES.toReversed()) put({ ...newSong(id), created: born() });
  if (!songs.has(state.current)) state.current = list()[0].id;
  function open(id) { if (!songs.has(id) || id === state.current) return current(); state.current = id; saveState(); return current(); }

  function remove(id) {
    const song = songs.get(id), order = list().map((s) => s.id), at = order.indexOf(id), before = state.current;
    if (songs.size === 1) put({ ...newSong(song.style), created: born() });
    songs.delete(id); clearTimeout(waiting.get(id)); waiting.delete(id); attempt(store.deleteSong(id));
    if (state.current === id) state.current = order[at + 1] ?? order[at - 1] ?? list()[0].id;
    saveState();
    return () => { put(song); if (before === id) state.current = id; saveState(); };
  }

  const same = (a, b) => JSON.stringify(cleanSong(a)) === JSON.stringify(cleanSong(b));

  return {
    songs: list, current, open, flush, remove,
    /** Cambia el tema abierto. `join`: los cambios seguidos con el mismo nombre (mover un deslizador) se deshacen de una vez. */
    change(song, label = 'Cambio', { join = false } = {}) {
      const steps = past(song.id), last = steps.at(-1);
      if (!(join && last?.label === label && last.join)) { steps.push({ song: songs.get(song.id), label, join }); if (steps.length > STEPS_BACK) steps.shift(); }
      put(song); return song;
    },
    /** Guarda algo que no se deshace: volúmenes y silencios se mueven a mano mientras se toca. */
    touch(song) { put(song); return song; },
    /** Termina una serie de cambios seguidos. */
    settle() { const last = past(state.current).at(-1); if (last) last.join = false; },
    canUndo: () => past(state.current).length > 0,
    undo() { const step = past(state.current).pop(); if (!step) return null; const { rows, name } = current(); put({ ...step.song, rows, name }); return step.label; },
    create(style) { const made = newSong(style), song = { ...made, name: title(made.name), created: born() }; put(song); state.current = song.id; saveState(); return song; },
    duplicate(id) { const from = songs.get(id), song = { ...from, id: newId(), name: title(from.name), created: born() }; put(song); state.current = song.id; saveState(); return song; },
    rename(id, name) { const clean = name.trim().slice(0, 40); if (clean) put({ ...songs.get(id), name: clean }); },

    sound: (id) => own.get(id) ?? house.get(id) ?? null, sounds: () => [...own.values(), ...house.values()], ownSounds: () => [...own.values()], houseSounds: () => [...house.values()],
    async addAudio(audio) { const id = `a-${newId()}`; await store.putAudio(id, audio); return id; },
    async addSound({ bytes, mime = 'audio/wav', ...fields }) {
      const audio = fields.audio ?? await this.addAudio({ bytes, mime }), sound = cleanSound({ ...fields, id: `mio-${newId()}`, audio, created: clock() });
      own.set(sound.id, sound); await store.putSound(sound); return sound;
    },
    editSound(id, patch) { const sound = cleanSound({ ...own.get(id), ...patch }); own.set(id, sound); attempt(store.putSound(sound)); return sound; },
    removeSound(id) { const sound = own.get(id); own.delete(id); attempt(store.deleteSound(id)); return () => { own.set(id, sound); attempt(store.putSound(sound)); }; },

    takes: () => state.takes, addTake(take) { state.takes = [{ id: newId(), created: clock(), ...take }, ...state.takes]; saveState(); return state.takes[0]; },
    renameTake(id, name) { state.takes = state.takes.map((t) => (t.id === id ? { ...t, name: name.trim().slice(0, 40) || t.name } : t)); saveState(); },
    removeTake(id) { const before = state.takes; state.takes = before.filter((t) => t.id !== id); saveState(); return () => { state.takes = before; saveState(); }; },
    jobs: () => state.jobs, async addJob(job) { state.jobs = [...state.jobs, job]; await saveState(); return job; }, dropJob(id) { state.jobs = state.jobs.filter((j) => j.id !== id); return saveState(); },

    /** Borra las grabaciones que ya no usa nada. Solo al abrir, para que deshacer funcione siempre. */
    sweep() { return store.sweep(new Set([...list().flatMap((s) => [...audioOf(s)]), ...[...own.values()].map((s) => s.audio), ...state.takes.map((t) => t.audio)])); },
    /** Añade lo que trae una copia. Lo que ya está igual no se repite y nada de lo que hay se pisa. */
    async merge({ songs: incoming, sounds, audio }) {
      const added = { songs: 0, sounds: 0 };
      for (const [id, sound] of audio) if (!await store.getAudio(id)) await store.putAudio(id, sound);
      for (const raw of sounds) { const sound = cleanSound(raw); if (own.has(sound.id)) continue; own.set(sound.id, sound); await store.putSound(sound); added.sounds++; }
      for (const raw of incoming) { const song = cleanSong(raw), mine = songs.get(song.id); if (mine && same(mine, song)) continue; put(mine ? { ...song, id: newId() } : song); added.songs++; }
      flush(); return added;
    },
  };
}
