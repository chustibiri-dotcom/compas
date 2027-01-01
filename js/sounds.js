// Los sonidos con los que se tocan los loops: cómo se llaman, dónde se usan y cómo se comportan.
import { SYNTHS } from './synths.js';

/** use: en qué filas tiene sentido. release: cuánto tarda en callar al soltar. dull: lo que se apaga al tocar flojo. hand: tocado a mano, sin dos golpes iguales. */
export const SOUNDS = {
  contrabajo: { name: 'Contrabajo', use: ['bajo'], release: 0.12, dull: 0.6, loose: 0.004, weight: 0.3 },
  bajo: { name: 'Bajo eléctrico', use: ['bajo'], release: 0.05, dull: 0.6, loose: 0.003, weight: 0.5 },
  sub: { name: 'Grave puro', use: ['bajo'] },
  bajo808: { name: '808', use: ['bajo'] },
  bajolargo: { name: '808 largo', use: ['bajo'] },
  bajoroto: { name: '808 roto', use: ['bajo'] },
  bajogordo: { name: 'Bajo gordo', use: ['bajo'] },
  bajosinte: { name: 'Bajo de sinte', use: ['bajo'] },
  acido: { name: 'Ácido', use: ['bajo'] },
  rhodes: { name: 'Piano eléctrico', use: ['acordes', 'melodia'], release: 0.16, dull: 0.7, loose: 0.005, pan: 0.3 },
  piano: { name: 'Piano', use: ['acordes', 'melodia'], release: 0.2, dull: 0.6, loose: 0.003 },
  pianoviejo: { name: 'Piano viejo', use: ['acordes', 'melodia'], release: 0.2, dull: 0.6, loose: 0.006 },
  organo: { name: 'Órgano', use: ['acordes', 'melodia'] },
  organohouse: { name: 'Órgano house', use: ['acordes', 'bajo'] },
  guitarra: { name: 'Guitarra eléctrica', use: ['acordes', 'melodia'], release: 0.06, dull: 0.6, loose: 0.003, strum: 0.009 },
  nylon: { name: 'Guitarra de nailon', use: ['acordes', 'melodia'], loose: 0.004, strum: 0.014 },
  espanola: { name: 'Guitarra española', use: ['acordes', 'melodia'], release: 0.16, dull: 0.6, loose: 0.007, strum: 0.013, hand: true },
  clavi: { name: 'Clavinete', use: ['acordes', 'melodia'] },
  colchon: { name: 'Nube', use: ['acordes'] },
  arpa: { name: 'Arpa', use: ['melodia', 'acordes'], release: 0.45, dull: 0.5, loose: 0.004, strum: 0.02 },
  cuerdas: { name: 'Cuerdas', use: ['acordes', 'melodia'], release: 0.3, attack: 0.03 },
  metales: { name: 'Metales', use: ['acordes', 'melodia'], release: 0.06, dull: 0.4, loose: 0.003 },
  stab: { name: 'Ráfaga', use: ['acordes', 'melodia'] },
  orquesta: { name: 'Golpe de orquesta', use: ['melodia', 'acordes'], release: 0.12, dull: 0.3 },
  vibrafono: { name: 'Vibráfono', use: ['melodia', 'acordes'], release: 0.35, dull: 0.6, loose: 0.005 },
  kalimba: { name: 'Kalimba', use: ['melodia'], release: 0.4, dull: 0.4, loose: 0.004 },
  marimba: { name: 'Marimba', use: ['melodia'], release: 0.4, dull: 0.5, loose: 0.003 },
  flauta: { name: 'Flauta', use: ['melodia'], release: 0.1, dull: 0.3, loose: 0.005 },
  saxo: { name: 'Saxo', use: ['melodia'], release: 0.09, dull: 0.4, loose: 0.005 },
  sordina: { name: 'Trompeta con sordina', use: ['melodia'], release: 0.1, dull: 0.3, loose: 0.006 },
  armonica: { name: 'Melódica', use: ['melodia'], release: 0.06, dull: 0.3, loose: 0.005 },
  campana: { name: 'Campanas', use: ['melodia'] },
  pluck: { name: 'Pulsado', use: ['melodia', 'acordes'] },
  solista: { name: 'Sinte solista', use: ['melodia'] },
  silbido: { name: 'Silbido', use: ['melodia'] },
  gusano: { name: 'Sinte Costa Oeste', use: ['melodia'] },
  cencerro: { name: 'Cencerro afinado', use: ['melodia'] },
  robot: { name: 'Voz de robot', use: ['voz', 'melodia', 'acordes'] },
  coro: { name: 'Coro de verdad', use: ['voz', 'acordes', 'melodia'], release: 0.25, attack: 0.02, dull: 0.2, loose: 0.004 },
  coroviejo: { name: 'Coro de vinilo', use: ['voz', 'melodia'], release: 0.05, dull: 0.2, loose: 0.004 },
  coroa: { name: 'Coro «aah»', use: ['voz', 'acordes'] },
  coroo: { name: 'Coro «ooh»', use: ['voz', 'acordes'] },
  corou: { name: 'Coro «uuh»', use: ['voz', 'acordes'] },
};
export const isSynth = (id) => id in SYNTHS;
export const soundsFor = (row) => Object.keys(SOUNDS).filter((id) => SOUNDS[id].use.includes(row));

/** Baterías. loose: lo que se mueve una mano de verdad (en segundos). own: piezas que solo tiene esa. */
export const KITS = {
  polvo: { name: 'Lo-fi', loose: 0.004 }, club: { name: 'House', loose: 0 }, dembow: { name: 'Reguetón', loose: 0 },
  funk: { name: 'Funk', loose: 0.003 }, raiz: { name: 'Reggae', loose: 0.004 }, calle: { name: 'Hip hop', loose: 0.002 },
  trap: { name: 'Trap', loose: 0 }, ocho: { name: '808', loose: 0 }, drill: { name: 'Drill', loose: 0 }, phonk: { name: 'Phonk', loose: 0 },
  soul: { name: 'Soul', loose: 0.003 }, jazz: { name: 'Jazz', loose: 0.005 }, costa: { name: 'Costa Oeste', loose: 0.001 }, flamenco: { name: 'Flamenco', loose: 0.003, own: ['palmasorda', 'tacon', 'castanuela', 'castanuelas'] }, percu: { name: 'Percusión', loose: 0.004 },
};

/** Piezas de una batería, con su nombre y su sitio de izquierda (-1) a derecha (1). */
export const PIECES = {
  bombo: ['Bombo', 0], caja: ['Caja', 0], cajasuave: ['Caja suave', 0], aro: ['Aro', -0.12], palmas: ['Palmas', 0.05], charles: ['Platillo', 0.2], charles2: ['Platillo flojo', 0.2], abierto: ['Abierto', 0.22],
  ride: ['Campana', -0.3], plato: ['Plato', 0.3], tomalto: ['Tom', -0.25], tombajo: ['Tom grave', 0.25],
  shaker: ['Sacudidor', -0.4], shaker2: ['Sacudidor flojo', -0.4], pandereta: ['Pandereta', 0.4], cabasa: ['Cabasa', 0.45], conga: ['Conga', 0.28], congatapada: ['Conga tapada', 0.28], tumba: ['Tumba', 0.1],
  bongo: ['Bongó', -0.3], bongograve: ['Bongó grave', -0.15], timbal: ['Timbal', 0.35], timbalgrave: ['Timbal grave', 0.2], guiro: ['Güiro', -0.45], guirocorto: ['Güiro corto', -0.45], cencerro: ['Cencerro', 0.3], claves: ['Claves', -0.35],
  cajachina: ['Caja china', 0.35], agogo: ['Agogó', -0.3], agogograve: ['Agogó grave', -0.2], palmada: ['Palmada', -0.1], palmasorda: ['Palma sorda', -0.3], tacon: ['Tacón', -0.15], castanuela: ['Castañuela', 0.35], castanuelas: ['Castañuelas', 0.35], dedos: ['Dedos', 0.15], cajon: ['Cajón', 0], cajonagudo: ['Cajón agudo', 0.1], tambor: ['Tambor', -0.1], tamboragudo: ['Tambor agudo', 0.2], triangulo: ['Triángulo', 0.5], rayado: ['Rayado', 0.1], rayado2: ['Rayado atrás', 0.1],
};
export const DRUM_PIECES = ['bombo', 'caja', 'aro', 'palmas', 'charles', 'abierto', 'ride', 'plato', 'tomalto', 'tombajo'];
export const PERCUSSION_PIECES = ['shaker', 'pandereta', 'cabasa', 'conga', 'congatapada', 'tumba', 'bongo', 'bongograve', 'timbal', 'timbalgrave', 'guiro', 'guirocorto', 'cencerro', 'claves', 'cajachina', 'agogo', 'agogograve', 'palmada', 'dedos', 'cajon', 'cajonagudo', 'tambor', 'tamboragudo', 'rayado', 'rayado2', 'triangulo'];
/** Las piezas que enseña cada batería, y la que suena en lugar de otra cuando la batería nueva no la tiene. */
export const piecesOf = (kit) => (kit === 'percu' ? PERCUSSION_PIECES : [...DRUM_PIECES, ...(KITS[kit]?.own ?? [])]);
export const STAND_IN = { palmasorda: 'palmas', tacon: 'tombajo', castanuela: 'aro', castanuelas: 'aro' };
