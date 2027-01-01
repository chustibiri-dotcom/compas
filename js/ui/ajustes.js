// Ajustes: sonido, voz, claves, copia, pantalla y ayuda.
import { packBackup, readBackup } from '../backup.js';
import { measureDelay } from '../mic.js';
import { countSaved } from '../offline.js';
import { audioOf, ownLoops } from '../songs.js';
import { h, glyph, toggle } from './dom.js';
import { openSheet } from './sheet.js';
import { toast } from './toast.js';
import { veniceForm, freesoundForm } from './keys.js';

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text), group = (title, ...content) => h('section', { class: 'group' }, h('h3', null, title), ...content);
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/';

export function openSettings(app, focus) {
  const { settings, engine, external } = app, sheet = openSheet({ title: 'Ajustes', tall: true, done: 'Listo' }), set = (key) => (value) => { settings.set(key, value); app.apply(key); };
  const sections = [
    group('Sonido', toggle('Cuadrar los samples con el ritmo', settings.get('snap'), set('snap'), 'Cada sample espera a la siguiente casilla, para caer siempre a compás.'),
      toggle('Mezclar con otras apps', settings.get('mix'), set('mix'), 'Deja sonar tu música de fondo. A cambio, el iPhone en silencio también calla esta app.')),
    group('Voz', toggle('Llevo auriculares', settings.get('headphones'), set('headphones'), 'Para oír la música mientras grabas.'), ...(external ? [delayField(app)] : [])),
  ];
  if (external) {
    const venice = veniceForm(app), freesound = freesoundForm(app); venice.verify();
    sections.push(group('Crear con IA', h('p', { class: 'hint' }, 'Con tu clave de Venice describes un loop, un sonido o una frase y se crea al momento. El modelo de IA se elige al crear, abajo del todo.'), venice.el, venice.help),
      group('Buscar en Freesound', h('p', { class: 'hint' }, 'El mayor banco de sonidos y loops. Es gratis para uso personal y necesita una clave tuya.'), freesound.el, freesound.help));
    if (focus) requestAnimationFrame(() => document.getElementById(`${focus}-key`)?.scrollIntoView({ block: 'center' }));
  }
  sections.push(group('Pantalla', toggle('No apagar la pantalla', settings.get('awake'), set('awake'), 'Mientras la app esté a la vista.')),
    group('Copia de todo lo tuyo', h('p', { class: 'hint' }, 'Un archivo con tus temas, tus loops, tu voz y tus samples. Sirve para guardarlos o para pasarlos del iPhone al iPad por AirDrop. No incluye las claves ni las grabaciones de Temas, que se comparten una a una.'), backupButtons(app, sheet)));

  const offline = h('p', { class: 'hint' });
  if (app.offlineFiles.length) countSaved(app.offlineFiles).then((n) => { offline.textContent = n >= app.offlineFiles.length ? 'Todo está guardado: la app funciona sin conexión.' : `Guardados ${n} de ${app.offlineFiles.length} archivos de sonido para usar sin conexión. Se completa solo.`; }, () => {});
  sections.push(h('div', null,
    h('details', { id: 'help' }, h('summary', null, '¿No se oye?'), h('ol', null,
      h('li', null, 'Sube el volumen con los botones laterales mientras suena algo.'),
      h('li', null, 'Mira si el sonido está saliendo por unos auriculares o un altavoz Bluetooth.'),
      h('li', null, 'Mira en «Volumen» que las filas no estén bajas o silenciadas.'),
      h('li', null, 'Reinicia el sonido con el botón de abajo. Con iOS 26.0 y 26.1 hay fallos conocidos: conviene actualizar.')),
      h('button', { type: 'button', class: 'key full', onclick: () => { app.stopMusic(); engine.reset(); engine.unlock(); app.launchPad(0); } }, 'Reiniciar el sonido y probar')),
    h('details', null, h('summary', null, 'Trucos'), h('ul', null,
      h('li', null, 'El botón ▸ de cada columna lanza todos sus loops a la vez y calla las filas vacías: así se pasa de una parte del tema a otra.'),
      h('li', null, 'Mantén pulsado un cuadro o un sample para cambiarlo. El lápiz de arriba a la izquierda hace lo mismo con todos.'),
      h('li', null, 'Toca el dibujo de una fila para silenciarla y devolverla sin perder el compás.'),
      h('li', null, 'Los efectos duran mientras los aprietas: «Subida» justo antes de cambiar de columna queda muy bien.'),
      h('li', null, 'Si cantas y te queda alto o bajo, cambia el tono: todo lo demás se mueve contigo.'))),
    credits(app), offline));
  sheet.body.append(...sections);
}

/** Lo que tarda el sonido en dar la vuelta. Se mide sola, y se puede retocar. */
function delayField(app) {
  const { engine } = app, value = h('span', { role: 'status' }), hint = h('p', { class: 'hint' }, 'Si tu voz queda siempre un poco tarde o pronto, ajústalo aquí. Para medirlo, quítate los auriculares, sube el volumen y toca «Medir»: sonarán unos clics.');
  const draw = () => { const ms = Math.round(app.voiceDelay() * 1000); value.textContent = `${ms} milésimas`; }, step = (by) => h('button', { type: 'button', class: 'key', 'aria-label': by < 0 ? 'Menos retraso' : 'Más retraso', onclick: () => { app.learnDelay(by * 5); draw(); } }, glyph(by < 0 ? 'minus' : 'plus'));
  const measure = h('button', { type: 'button', class: 'key', onclick: async () => {
    measure.disabled = true; app.stopMusic(); hint.className = 'hint'; hint.textContent = 'Escuchando…';
    try { const found = await measureDelay({ engine }); if (found?.sure) { app.settings.set('delay', Math.round(found.seconds * 1000)); draw(); hint.className = 'ok'; hint.textContent = 'Medido. Tus próximas tomas entrarán a su hora.'; } else throw new Error('No he oído bien los clics. Sube el volumen, quítate los auriculares y prueba en un sitio tranquilo.'); } catch (error) { hint.className = 'error'; hint.textContent = error.message; } finally { measure.disabled = false; }
  } }, 'Medir');
  draw(); return h('div', { class: 'field' }, h('span', null, 'Retraso del micrófono'), h('div', { class: 'stepper' }, step(-1), value, step(1)), measure, hint);
}

function backupButtons(app, sheet) {
  const { library, store } = app;
  async function save(button) {
    button.disabled = true;
    try {
      library.flush(); const songs = library.songs().map((s) => ({ ...s, loops: Object.fromEntries(ownLoops(s).map((l) => [l.id, l])) })), sounds = library.ownSounds(), audio = new Map();
      for (const id of new Set([...songs.flatMap((s) => [...audioOf(s)]), ...sounds.map((s) => s.audio)])) { const a = await store.getAudio(id); if (a) audio.set(id, a); }
      const name = `Compás ${new Date().toLocaleDateString('sv')}.compas`, file = new File(packBackup({ songs, sounds, audio }), name, { type: 'application/octet-stream' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { const url = URL.createObjectURL(file); h('a', { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    } catch (error) { if (error.name !== 'AbortError') toast(error.message); } finally { button.disabled = false; }
  }
  async function load(file) {
    try {
      const { songs, sounds } = await library.merge(readBackup(await file.arrayBuffer())), say = (n, one, many) => (n ? `${n} ${n === 1 ? one : many}` : ''), what = [say(songs, 'tema', 'temas'), say(sounds, 'sample', 'samples')].filter(Boolean).join(' y ');
      app.refresh(); toast(what ? `Añadido: ${what}. Están en Temas.` : 'Ya tenías todo lo de esta copia'); if (what) sheet.close();
    } catch (error) { toast(error.message); }
  }
  const input = h('input', { type: 'file', id: 'backup-file', class: 'hidden', onchange: () => { const [file] = input.files; input.value = ''; if (file) load(file); } });
  return h('div', { class: 'wrap' }, input, app.external && h('button', { type: 'button', class: 'key', onclick: (e) => save(e.currentTarget) }, glyph('share'), 'Guardar copia'), h('label', { class: 'key', for: 'backup-file' }, glyph('folder'), 'Cargar copia'));
}

function credits({ library }) {
  const list = h('ul'), site = (path) => `https://github.com/${path}`;
  function fill() {
    const loops = library.songs().flatMap((s) => ownLoops(s)), all = [...loops, ...library.sounds()].filter((x) => x.credit).map((x) => ({ name: x.name, ...x.credit }));
    list.replaceChildren(...all.map((c) => h('li', null, `${c.name}: ${c.title ? `«${c.title}», de ` : ''}${c.author}, `, c.page ? link(c.page, c.bank || 'origen') : c.bank, ' (', c.license?.url ? link(c.license.url, c.license.label) : c.license?.label, ')')));
  }
  return h('details', { ontoggle: (e) => { if (e.target.open && !list.children.length) fill(); } }, h('summary', null, 'Créditos y licencias'),
    h('p', { class: 'hint' }, 'Los loops están escritos para esta app y son libres. Los tocan instrumentos grabados por otras personas:'),
    h('ul', null,
      h('li', null, 'Piano eléctrico: «samples are from (or based on) ', link(site('sfzinstruments/jlearman.jRhodes3d'), 'jRhodes3d'), '», de Jeffrey Learman (', link(CC_BY, 'CC BY 4.0'), '), recortado e igualado.'),
      h('li', null, 'Bajo, contrabajo, guitarras y varias percusiones: ', link('https://www.karoryfer.com/karoryfer-samples', 'Karoryfer Samples'), ' (CC0).'),
      h('li', null, 'Guitarra española: ', link(site('freepats/spanish-classical-guitar'), 'Spanish Classical Guitar'), ', de FreePats (CC0).'),
      h('li', null, 'Pianos, arpa, saxo, armónica, kalimba, vibráfono, marimba, cajón, campanas y percusión: ', link(site('sgossner/VCSL'), 'Versilian Community Sample Library'), ' (CC0).'),
      h('li', null, 'Cuerdas, metales, trompeta con sordina y flauta: ', link(site('sgossner/VSCO-2-CE'), 'VSCO 2 Community Edition'), ' (CC0).'),
      h('li', null, 'Baterías: ', link(site('sfzinstruments/virtuosity_drums'), 'Virtuosity Drums'), ', ', link(site('sfzinstruments/karoryfer.big-rusty-drums'), 'Big Rusty Drums'), ' y samples de ', link(site('sonic-pi-net/sonic-pi'), 'Sonic Pi'), ' (CC0); el resto, sintetizadas para esta app.'),
      h('li', null, 'Coros, golpe de orquesta, castañuelas, vibraslap y scratch: ', link('https://packages.ubuntu.com/source/noble/fluid-soundfont', 'Fluid R3'), ', © Frank Wen y Toby Smithe (', link(site('chustibiri-dotcom/compas/blob/main/instrumentos/LICENSE-fluid-r3.txt'), 'MIT'), '). Las notas de los coros y de la orquesta vienen de ', link(site('gleitz/midi-js-soundfonts'), 'midi-js-soundfonts'), ', de Benjamin Gleitzman (', link('https://creativecommons.org/licenses/by/3.0/', 'CC BY 3.0'), '). Están recortadas, tratadas e igualadas.'),
      h('li', null, 'Voces de los samples: ', link(site('hexgrad/kokoro'), 'Kokoro'), ' (Apache 2.0), hechas con inteligencia artificial.')),
    h('p', { class: 'hint' }, 'Lo que creas con Venice es para tu uso, y cada modelo tiene sus condiciones: los sonidos de ElevenLabs, por ejemplo, no se pueden repartir sueltos ni en colecciones.'),
    h('p', { class: 'hint' }, 'Dibujos: Fluent Emoji High Contrast © Microsoft (MIT). Letra: Sofia Sans (OFL). Los MP3 se hacen con ', link(site('shijinyu/lamejs'), 'lamejs'), ', basado en LAME (LGPL).'),
    h('h3', null, 'Samples sueltos'), h('p', { class: 'hint' }, 'Los de la app están recortados e igualados de volumen. Los que no salen aquí se han hecho para ella.'), list);
}
