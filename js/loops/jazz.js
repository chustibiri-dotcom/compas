// Hip hop jazz: un trío de club metido en un sampler. El plato lleva el pulso, el contrabajo camina y el saxo contesta.
const late = { caja: 7 };
export default {
  id: 'jazz', family: 'hiphop', type: 'Jazz', name: 'Hip hop jazz', about: 'Contrabajo que camina, saxo y escobillas', song: { name: 'Humo azul', bpm: 90, key: 2, mood: 'nocturno', swing: 0.24 },
  bateria: [
    { name: 'Campana', kind: 'drums', kit: 'jazz', late, fx: { room: 0.08 }, parts: { bombo: 'X..x......x..... X..x..x...x.....', caja: '....X..o....X... ....X..o.o..X..o', ride: 'x...x..xx...x..x', charles: '....o.......o...' } },
    { name: 'Golpe seco', kind: 'drums', kit: 'jazz', late, parts: { bombo: 'X.x....x..x..x.. X.x.......x..x..', caja: '....X.......X..o ....X..o....X.o.', charles: 'x.xox.xox.xox.xo', abierto: '................ ..............x.' } },
    { name: 'Escobillas', kind: 'drums', kit: 'jazz', late, fx: { room: 0.12 }, parts: { bombo: 'x.....x...x.....', caja: 'o.o.X.ooo.o.X.oo', ride: 'x...x..xx...x..x' } },
    { name: 'Solo', kind: 'drums', kit: 'jazz', bars: 4, late, fx: { room: 0.12 }, parts: { bombo: 'X..x......x..... X..x..x...x..... X..x......x..... X.....x.........', caja: '....X..o.o..X..o ....X..o.o..X.oo ....X..o.o..X..o ....X.oox.xx....', ride: 'x...x..xx...x..x x...x..xx...x..x x...x..xx...x..x x...x...........', tomalto: '................ ................ ................ ............xx..', tombajo: '................ ................ ................ ..............xx', plato: 'x............... ................ ................ ................' } },
  ],
  percusion: [
    { name: 'Chasquidos', kind: 'drums', kit: 'percu', fx: { room: 0.2 }, parts: { dedos: '....X.......X...', shaker: 'o.xoo.xoo.xoo.xo' } },
    { name: 'Congas', kind: 'drums', kit: 'percu', parts: { congatapada: 'o..o....o..o....', conga: '....x.......x.x.', tumba: '......xx......x. ......xx........' } },
    { name: 'Vinilo', kind: 'crackle', bars: 4, gain: -6 },
    { name: 'Pandereta', kind: 'drums', kit: 'percu', fx: { room: 0.15 }, parts: { pandereta: '....x.......x..o', cabasa: 'o.xoo.xoo.xoo.xo' } },
  ],
  bajo: [
    { name: 'Caminando', kind: 'bass', sound: 'contrabajo', line: '1---3---5---a--- 1--5--6-5---A--- 1---3---5---a--- 1--3--5-7---a---' },
    { name: 'Al golpe', kind: 'bass', sound: 'contrabajo', line: '1-1....5--8--5a- 1-1....5--7--3a-' },
    { name: 'Dos tiempos', kind: 'bass', sound: 'contrabajo', line: '1-------5-----a- 1-------5---3-a-' },
    { name: 'Por arriba', kind: 'bass', sound: 'contrabajo', line: '1-3-5-7-8---7-5- 1-3-5-7-9-8-5-a-' },
  ],
  acordes: [
    { name: 'Eléctrico', kind: 'chords', sound: 'rhodes', color: 2, voices: 4, center: 60, fx: { wobble: 4, room: 0.2 }, line: 'x--..x--......x- x--..x--..x-....' },
    { name: 'Piano', kind: 'chords', sound: 'piano', color: 2, voices: 4, center: 62, gate: 0.85, fx: { high: 6500, room: 0.25 }, line: '..x..x-...x..... ..x..x-...x..x..' },
    { name: 'Nube', kind: 'chords', sound: 'vibrafono', color: 2, voices: 4, center: 66, fx: { pan: 0.35, room: 0.45 }, line: 'x---------------' },
    { name: 'Guitarra', kind: 'chords', sound: 'guitarra', color: 1, voices: 4, center: 56, gate: 0.5, strum: 0.007, fx: { high: 3800, room: 0.15 }, line: 'x---x--ox---x--o' },
  ],
  melodia: [
    { name: 'Saxo', kind: 'melody', sound: 'saxo', center: 60, scale: 7, gain: -1.5, fx: { crush: { rate: 24000, bits: 12 }, high: 4800, room: 0.35 }, line: '..c-e-0-2-----1- 0-----d-..b-d-0- 1-----0-d-b-.... ..c-e-1-0-e-c---' },
    { name: 'Trompeta', kind: 'melody', sound: 'sordina', center: 66, scale: 7, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.16 }, room: 0.4 }, line: '....4-7-6------- 5---4-3---...... ....3-5-4------- 6---5-4-3-1-....' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 74, scale: 7, fx: { room: 0.35 }, line: '0.2.3.4.6---4-2- ..7-9-8-7-3---.. 1.3.5.7.8---7-5- 6-4-3-1-4---....' },
    { name: 'Vibráfono', kind: 'melody', sound: 'vibrafono', center: 66, scale: 7, ring: 0.5, fx: { room: 0.35 }, line: '2-4-6-8-9-8-6-4- 3-5-7-9-A-9-7-5- 1-3-5-7-8-7-5-3- 4-6-8-A-B-A-8-6-' },
  ],
  voz: [
    { name: 'Uuh', kind: 'chords', sound: 'coro', color: 2, voices: 3, center: 65, gain: -2, fx: { high: 1500, room: 0.5 }, line: 'x-------........ ......x-x-......' },
    { name: 'Pa-pa', kind: 'melody', sound: 'coro', center: 66, scale: 7, gate: 0.6, gain: -2, fx: { high: 3000, room: 0.35 }, line: '..0.2.4-....4.2. ................ ..1.3.5-....5.3. ................' },
    { name: 'Yes, yes', kind: 'taps', bars: 4, gain: -2, fx: { room: 0.15 }, hits: [{ step: 8, sample: 'yesyes' }, { step: 40, sample: 'dontstop' }] },
  ],
};
