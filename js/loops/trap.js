// Trap: el grave de la 808 hace de bombo y de bajo, los platillos corren al doble y la melodía flota.
const TOP = { echo: { steps: 3, feedback: 0.3, mix: 0.2 }, room: 0.35 };
export default {
  id: 'trap', family: 'hiphop', type: 'Trap', name: 'Trap', about: 'Graves enormes y platillos a toda prisa', song: { name: 'Neón', bpm: 140, key: 5, mood: 'oscuro', swing: 0 },
  bateria: [
    { name: 'Flotando', kind: 'drums', kit: 'trap', parts: { bombo: 'X.........x..... X..x......x.....', palmas: '........X.......', caja: '........x.......', charles: 'x.x.x.r.x.x.x.R. x.x.xrx.x.x.t.RR' } },
    { name: 'Rápida', kind: 'drums', kit: 'trap', parts: { bombo: 'X.....x...x..... X.....x...x..x..', palmas: '........X.......', caja: '........x......o', charles: 'x.xxx.xxx.xrx.xx x.xxx.xxR.xxt.t.', abierto: '................ ......x.........' } },
    { name: 'Tresillos', kind: 'drums', kit: 'trap', parts: { bombo: 'X..x......x..x.. X..x......x.....', palmas: '........X.......', caja: '........x....... ........x...o.oo', charles: 't.t.x.x.t.t.x.x. t.t.x.xrt.t.RRx.' } },
    { name: 'Vacía', kind: 'drums', kit: 'trap', fx: { room: 0.12 }, parts: { bombo: 'X............... X.........x.....', aro: '........X.......', charles: 'x.o.x.o.x.o.x.r. x.o.x.o.x.o.t.x.' } },
  ],
  percusion: [
    { name: 'Chasquidos', kind: 'drums', kit: 'percu', fx: { room: 0.35 }, parts: { dedos: '........X....... ........X.....x.', shaker: 'o.o.x.o.o.o.x.o.' } },
    { name: 'Tictac', kind: 'drums', kit: 'percu', fx: { room: 0.25 }, parts: { claves: '..x..x....x..x.. ..x..x....t.x...', shaker: 'o.o.o.o.o.o.o.o.' } },
    { name: 'Redobles', kind: 'drums', kit: 'trap', fx: { room: 0.15 }, parts: { caja: '................ ............rrRR', aro: '..x..x......x... ..x..x..........' } },
    { name: 'Gran plato', kind: 'drums', kit: 'trap', bars: 4, fx: { room: 0.4 }, parts: { plato: 'X............... ................ ................ ................', abierto: '................ ..............o. ................ ..........o...o.' } },
  ],
  bajo: [
    { name: '808 largo', kind: 'bass', sound: 'bajolargo', line: '1---------1----- 1--1------1---5-' },
    { name: 'Rebote', kind: 'bass', sound: 'bajolargo', line: '1-----1---1----- 1-----1---5-8-5-' },
    { name: 'Resbala', kind: 'bass', sound: 'bajolargo', line: '1--1------5/-8-- 1--1------8//5--' },
    { name: 'Profundo', kind: 'bass', sound: 'bajolargo', line: '1--------------- 1---------5-----' },
  ],
  acordes: [
    { name: 'Arpa', kind: 'chords', sound: 'arpa', gain: -1.5, color: 0, voices: 4, center: 66, pedal: true, fx: { room: 0.4 }, line: '1.3.2.3.4.3.2.3.' },
    { name: 'Nube oscura', kind: 'chords', sound: 'colchon', gain: -1.5, color: 1, voices: 4, center: 57, fx: { high: 1900, room: 0.4 }, line: 'x---------------' },
    { name: 'Cuerdas', kind: 'chords', sound: 'cuerdas', gain: -1.5, color: 0, voices: 3, center: 65, gate: 0.45, fx: { room: 0.3 }, line: 'x..x..x.x..x..x.' },
    { name: 'Piano', kind: 'chords', sound: 'pianoviejo', gain: -1.5, color: 1, voices: 4, center: 58, fx: { high: 3800, room: 0.45 }, line: 'x-------x---....' },
  ],
  melodia: [
    { name: 'Campana', kind: 'melody', sound: 'campana', center: 78, scale: 7, fx: TOP, line: '7.4.5.4.2---..12 5.4.2.4.0---..12 7.5.3.5.3---..23 6.4.1.4.1---....' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 69, scale: 7, fx: TOP, line: '7---5-4-2---4--- 7---4-2-0------- 3---5-7-8---7--- 6---4---1-------' },
    { name: 'Pulsado', kind: 'melody', sound: 'pluck', center: 74, scale: 7, gate: 0.6, fx: TOP, line: '0.2.4.2.7.4.2.4. 5.7.2.7.5.4.2.0. 3.5.7.5.8.7.5.3. 6.4.1.4.6.8.6.4.' },
    { name: 'Silbido', kind: 'melody', sound: 'silbido', center: 79, scale: 7, fx: TOP, line: '4-------5---4--- 2-------........ 3-------5---3--- 4-------........' },
  ],
  voz: [
    { name: 'Coro', kind: 'chords', sound: 'coro', color: 0, voices: 4, center: 60, fx: { room: 0.5 }, line: 'x---------------' },
    { name: 'Trocitos', kind: 'melody', sound: 'coroviejo', center: 67, gate: 0.8, gain: -2.5, fx: { high: 3600, ...TOP }, line: '..4.4.5-....4-3- ................ ..4.4.5-....7-5- ................' },
    { name: '¡Ey!', kind: 'taps', bars: 4, gain: -2, fx: { room: 0.25 }, hits: [{ step: 20, sample: 'ey', pan: 0.3 }, { step: 44, sample: 'uh', level: 0.6, pan: -0.3 }, { step: 52, sample: 'yeah', level: 0.8 }] },
  ],
};
