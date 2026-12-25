// Lo-fi: acordes de jazz, batería polvorienta y caja un pelín tarde.
const late = { caja: 14, palmas: 10, aro: 8 };
export default {
  id: 'lofi', name: 'Lo-fi', song: { name: 'Noche lenta', bpm: 82, key: 3, mood: 'suave', swing: 0.2 },
  bateria: [
    { name: 'Boom bap', kind: 'drums', kit: 'polvo', late, fx: { room: 0.12 }, parts: { bombo: 'X......x..x..... X......x..x...o.', caja: '....X.......X... ....X.......X..o', charles: 'x.o.x.o.x.o.x.oo x.o.x.o.x.oox.o.' } },
    { name: 'Lenta', kind: 'drums', kit: 'polvo', late, fx: { room: 0.18 }, parts: { bombo: 'X.........x..... X.....x...x.....', caja: '........X....... ........X......o', charles: 'x...o...x...o... x...o...x...o.o.', aro: '....o.......o...' } },
    { name: 'Escobillas', kind: 'drums', kit: 'polvo', late, fx: { room: 0.22 }, parts: { bombo: 'x.........o..... x......o..o.....', caja: 'o.oo..o.o.oo..o.', aro: '....x.......x...', ride: 'x...x.o.x...x.o.' } },
    { name: 'Rota', kind: 'drums', kit: 'polvo', late, fx: { room: 0.1 }, parts: { bombo: 'X..x.....xx..... X..x......x..x..', caja: '....X..o.o..X... ....X..o.o..X.oo', charles: 'x.xoo.x.x.xoo.x. x.xoo.x.x.xoo...', abierto: '................ ..............x.' } },
  ],
  percusion: [
    { name: 'Sacudidor', kind: 'drums', kit: 'percu', gain: -2, parts: { shaker: 'xoooxoooxoooxooo' } },
    { name: 'Dedos', kind: 'drums', kit: 'percu', fx: { room: 0.35 }, parts: { dedos: '....X.......X...', cajachina: '..........o..o.. ................' } },
    { name: 'Congas', kind: 'drums', kit: 'percu', fx: { room: 0.25 }, parts: { tumba: 'x.........o.....', conga: '......x.......x. ......x...x...x.', congatapada: '..o.o...o...o...' } },
    { name: 'Vinilo', kind: 'crackle', bars: 4, gain: -7 },
  ],
  bajo: [
    { name: 'Redondo', kind: 'bass', sound: 'contrabajo', line: '1-----..5-..1-.. 1-----..5-..7-a-' },
    { name: 'Saltarín', kind: 'bass', sound: 'bajo', fx: { high: 1400 }, line: '1--1..8-..5-..a- 1--1..8-5-..5-a-' },
    { name: 'Grave', kind: 'bass', sound: 'sub', line: '1-------..1-5--- 1-------..5-8---' },
    { name: 'Paseo', kind: 'bass', sound: 'contrabajo', line: '1---3---5---a--- 1---5---3-1-a---' },
  ],
  acordes: [
    { name: 'Eléctrico', kind: 'chords', sound: 'rhodes', color: 2, center: 61, strum: 0.012, fx: { wobble: 6, pan: 0.2, high: 5200, room: 0.2 }, line: 'x-------..o----- x-----..x-..o---' },
    { name: 'Piano viejo', kind: 'chords', sound: 'pianoviejo', color: 1, center: 60, fx: { crush: { rate: 24000, bits: 12 }, high: 4200, wobble: 9, room: 0.25 }, line: 'x---..o-....x--- x---..o-..x---..' },
    { name: 'Guitarra', kind: 'chords', sound: 'nylon', color: 2, center: 59, pedal: true, fx: { wobble: 5, high: 5200, room: 0.35 }, line: '1-2-3-4-5-4-3-2-' },
    { name: 'Nube', kind: 'chords', sound: 'colchon', color: 2, center: 60, fx: { high: 2600, room: 0.5, pump: 0.3 }, line: 'x---------------' },
  ],
  melodia: [
    { name: 'Vibráfono', kind: 'melody', sound: 'vibrafono', center: 72, ring: 0.6, fx: { wobble: 5, room: 0.4 }, line: '..4-3-2-....3--- ..3-2-1-....2--- ..4-5-4-3---2--- 1---........0-1-' },
    { name: 'Silbido', kind: 'melody', sound: 'silbido', center: 72, fx: { echo: { steps: 6, mix: 0.25 }, room: 0.4, high: 5000 }, line: '5---4-3-2------- ........3-4-5--- 7-----5-4-3----- ................' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 72, fx: { room: 0.5, high: 6000 }, line: '3-------4---5--- 4-------3------- 2-----3-4---3--- 2---1---0-------' },
    { name: 'Kalimba', kind: 'melody', sound: 'kalimba', center: 66, ring: 0.4, fx: { wobble: 6, room: 0.35 }, line: '2.3.5.3.4.3.2.3. 2.3.5.3.4.3.1.0.' },
  ],
  voz: [
    { name: 'Aaah', kind: 'chords', sound: 'coroa', color: 1, voices: 3, center: 64, fx: { high: 3800, room: 0.6 }, line: 'x-----------....' },
    { name: 'Tarareo', kind: 'melody', sound: 'corou', center: 66, fx: { wobble: 5, room: 0.5 }, line: '........4-3-2--- ........3-2-1--- ........4-5-4--- 3-----2-1-------' },
    { name: 'Ooh', kind: 'chords', sound: 'coroo', color: 1, voices: 3, center: 63, fx: { high: 3000, echo: { steps: 6, mix: 0.3 }, room: 0.5 }, line: '......x---......' },
  ],
};
