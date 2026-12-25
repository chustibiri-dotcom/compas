// La cinta: graba lo que se toca y lo guarda en un MP3 para escucharlo o compartirlo.
import { startSession } from '../session.js';
import { h, glyph, clock, press } from './dom.js';
import { toast } from './toast.js';

export function createTape(app, button) {
  const label = button.querySelector('span'), use = button.querySelector('use'); let session = null, busy = false;
  const draw = (text) => { label.textContent = text; use.setAttribute('href', session ? '#g-stop' : '#g-record'); button.classList.toggle('on', Boolean(session)); press(button, session); button.setAttribute('aria-label', session ? 'Terminar la grabación' : 'Grabar lo que toque'); };

  async function begin() {
    if (busy || session) return; busy = true;
    try { await app.engine.unlock(); session = await startSession(app.engine); draw('0:00'); app.visor.recording(true); app.wake(); } catch { session = null; toast('No he podido empezar a grabar. Prueba otra vez.'); } finally { busy = false; }
  }
  async function end() {
    if (busy || !session) return; busy = true; const mine = session; session = null; draw('Un momento…'); app.visor.recording(false);
    try {
      const { bytes, mime, seconds } = await mine.stop(); if (seconds < 0.3) { toast('No ha sonado nada, así que no hay grabación.'); return; }
      const song = app.song(), n = app.library.takes().filter((t) => t.name.startsWith(`${song.name}, toma`)).length + 1, audio = await app.library.addAudio({ bytes, mime }), take = app.library.addTake({ name: `${song.name}, toma ${n}`, audio, seconds }); app.saved();
      toast(`«${take.name}» guardada (${clock(seconds)}). Está en Temas.`, { action: 'Compartir', onaction: () => share(take), ms: 9000 });
    } catch (error) { toast(error.message); } finally { busy = false; draw('Grabar'); }
  }

  async function share(take) {
    if (!app.external) { toast('En esta vista previa no se puede compartir. En la app se abre el menú de compartir del iPhone.'); return; }
    const audio = await app.store.getAudio(take.audio); if (!audio) { toast('Esta grabación ya no está en el dispositivo.'); return; }
    const file = new File([audio.bytes], `${take.name.replace(/[/\\:]/g, '-')}.mp3`, { type: audio.mime });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: take.name }); else { const url = URL.createObjectURL(file); h('a', { href: url, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000); } } catch (error) { if (error.name !== 'AbortError') toast('No he podido compartirla. Prueba otra vez.'); }
  }

  button.addEventListener('click', () => (session ? end() : begin())); draw('Grabar');
  return { get on() { return Boolean(session); }, frame() { if (!session) return; const s = Math.floor(session.seconds), text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (label.textContent !== text) label.textContent = text; }, share, /** Se ha cortado el audio: se guarda lo que haya. */ cut: end };
}
