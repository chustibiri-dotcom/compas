// Hip hop flamenco: compás de tangos sobre un ritmo de calle. Cajón, palmas, guitarra española y los cuatro acordes de siempre.
const TABLAO = { room: 0.3 };
export default {
  id: 'flamenco', family: 'hiphop', type: 'Flamenco', name: 'Hip hop flamenco', about: 'Guitarra española, cajón y palmas', song: { name: 'Tablao', bpm: 96, key: 9, mood: 'andaluz', swing: 0.06 },
  bateria: [
    { name: 'Cajón', kind: 'drums', kit: 'flamenco', fx: { room: 0.06 }, parts: { bombo: 'X..x....x.x..... X..x....x.x...x.', caja: '....X..o....X.oo ....X..o.o..X.oo', charles: 'x.o.x.o.x.o.x.oo' } },
    { name: 'De la calle', kind: 'drums', kit: 'calle', parts: { bombo: 'X..x...x..x..... X..x...x..xx....', caja: '....X.......X... ....X.......X..o', charles: 'x.xox.xox.xox.xo' } },
    { name: 'Por rumba', kind: 'drums', kit: 'flamenco', fx: { room: 0.06 }, parts: { bombo: 'X..x..x.X..x..x.', caja: '..o.X.o...o.X.xx ..o.X.o...xxX.xx', aro: 'o.oo.oo.o.oo.oo.' } },
    { name: 'Zapateado', kind: 'drums', kit: 'flamenco', bars: 2, fx: { room: 0.12 }, parts: { bombo: 'X.......X....... X.......X.......', tacon: 'x.oox.oox.oox.xx x.oox.ooxxxxXXXX', palmas: '....X.......X... ....X...........' } },
  ],
  percusion: [
    { name: 'Palmas', kind: 'drums', kit: 'flamenco', fx: { room: 0.1 }, parts: { palmas: '....X...x...X...', palmasorda: '..x...x...x...x.' } },
    { name: 'Castañuelas', kind: 'drums', kit: 'flamenco', fx: { room: 0.15 }, parts: { castanuela: 'x..x....x..x..x. x..x....x...x...', castanuelas: '................ ........x.......' } },
    { name: 'A contra', kind: 'drums', kit: 'flamenco', fx: { room: 0.1 }, parts: { palmas: '..x.X.x...x.X.xx', palmasorda: 'o..o...oo..o...o' } },
    { name: 'Tacones', kind: 'drums', kit: 'flamenco', fx: { room: 0.15 }, parts: { tacon: 'X..ox..ox.o.x... X..ox..ox.x.xxxx', palmasorda: '....x.......x...' } },
  ],
  bajo: [
    { name: 'De la casa', kind: 'bass', sound: 'bajo', gate: 0.9, line: '1--1....5-8-..a. 1--1....5-3-..a.' },
    { name: '808 largo', kind: 'bass', sound: 'bajolargo', line: '1--1------5---// 1--1------8//5--' },
    { name: 'Por rumba', kind: 'bass', sound: 'contrabajo', line: '1--1--5-1--1--5- 1--1--5-8--5--a-' },
    { name: 'Grave', kind: 'bass', sound: 'sub', line: '1-------1-----5- 1-------1---5---' },
  ],
  acordes: [
    { name: 'Rasgueo', kind: 'chords', sound: 'espanola', color: 0, voices: 4, center: 58, gate: 1, fx: TABLAO, line: 'X-----x-X-x-x-xo X-----x-X---r---' },
    { name: 'Arpegio', kind: 'chords', sound: 'espanola', color: 0, voices: 4, center: 60, pedal: true, fx: TABLAO, line: '1.2.3.4.3.2.3.2. 1.2.3.4.5.4.3.2.' },
    { name: 'Por rumba', kind: 'chords', sound: 'espanola', color: 0, voices: 4, center: 59, gate: 0.95, fx: TABLAO, line: 'X-xokoxoX-xokoxo X-xokoxoX-x-r---' },
    { name: 'Cuerdas', kind: 'chords', sound: 'cuerdas', color: 0, voices: 4, center: 66, fx: { room: 0.45 }, line: 'x---------------' },
  ],
  melodia: [
    { name: 'Falseta', kind: 'melody', sound: 'espanola', center: 69, scale: 7, exact: true, ring: 0.2, fx: TABLAO, line: '7-6-5-4---454-2- 6-5-4-3---343-1- 5-4-3-2---232-0- 4-3-2-1---e-1-4-' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 74, scale: 7, exact: true, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.16 }, room: 0.35 }, line: '4-----5-4-3-4--- 3-----4-3-1-3--- 2-----3-2-1-2--- 1---2-1-e-------' },
    { name: 'Picado', kind: 'melody', sound: 'espanola', center: 69, scale: 7, exact: true, gate: 0.8, fx: TABLAO, line: '4.4.5.4.7.6.5.4. 3.3.4.3.6.5.4.3. 2.2.3.2.5.4.3.2. 1.2.3.4.5.4.3.1.' },
    { name: 'Trompeta', kind: 'melody', sound: 'sordina', center: 69, scale: 7, exact: true, fx: { room: 0.45 }, line: '....4---5-4-7--- ....3---4-3-1--- ..2-3-2-0-----.. 1---2-1-e-------' },
  ],
  voz: [
    { name: '¡Olé!', kind: 'taps', bars: 4, gain: -1.5, fx: { room: 0.25 }, hits: [{ step: 28, sample: 'esoes', level: 0.7, pan: -0.25 }, { step: 60, sample: 'ole' }] },
    { name: 'Quejío', kind: 'melody', sound: 'coro', center: 66, scale: 7, exact: true, gain: -2, fx: { high: 3000, room: 0.55 }, line: '2-------3-2-1-2- 1-------2-1-0-1- 0-------2-0-e-0- e---------------' },
    { name: 'Coro', kind: 'chords', sound: 'coro', color: 0, voices: 4, center: 62, fx: { high: 3200, room: 0.45 }, line: 'x-------x-------' },
  ],
};
