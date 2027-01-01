// Drill: la caja se cambia de sitio en cada compás, los platillos van cojos y el grave resbala de una nota a otra.
const PARED = { room: 0.4 };
export default {
  id: 'drill', family: 'hiphop', type: 'Drill', name: 'Drill', about: 'Graves que resbalan y ritmo entrecortado', song: { name: 'Sombra', bpm: 142, key: 6, mood: 'peligro', swing: 0 },
  bateria: [
    { name: 'Cojera', kind: 'drums', kit: 'drill', parts: { bombo: 'X.....x.......x. ..x...x...x.....', caja: '.......oX....... .....o......X...', charles: 'x..x..x.x..x..x. x..x..x.x..x..r.' } },
    { name: 'Contragolpe', kind: 'drums', kit: 'drill', parts: { bombo: 'X..x......x..... X.....x..x......', caja: '........X....o.. .......o....X..o', aro: '..x..x......x... ..x.......x.....', charles: 'x..x..x.x..x..xx x..R..x.x..x..r.' } },
    { name: 'Toques', kind: 'drums', kit: 'drill', parts: { bombo: 'X.....x...x..... X..x......x.....', palmas: '........X....... ............X...', caja: '........x....... ............x.oo', ride: '...x..x....x..x. ...x..x...x.x...', charles: 'x..x..x.x..x..x. x..x..t.x..x..r.' } },
    { name: 'Al acecho', kind: 'drums', kit: 'drill', fx: { room: 0.12 }, parts: { bombo: 'X............... ..x.......x.....', aro: '........X....... ............X...', charles: 'x..x..x.x..x..x.' } },
  ],
  percusion: [
    { name: 'Madera', kind: 'drums', kit: 'drill', fx: { echo: { steps: 3, feedback: 0.25, mix: 0.25 }, room: 0.2 }, parts: { ride: '...x......x..... ......x......x..' } },
    { name: 'Sacudidor', kind: 'drums', kit: 'percu', parts: { shaker: 'x.oxo.x.x.oxo.x.' } },
    { name: 'Reloj', kind: 'drums', kit: 'percu', fx: { room: 0.3 }, parts: { claves: 'x...o...o...o...', triangulo: '................ ........o.......' } },
    { name: 'Gran plato', kind: 'drums', kit: 'drill', bars: 4, fx: { room: 0.4 }, parts: { plato: 'X............... ................ ................ ................', abierto: '................ ..............o. ................ ......o.......o.' } },
  ],
  bajo: [
    { name: 'Resbalones', kind: 'bass', sound: 'bajolargo', line: '1-----1-------5/ 8---1-----3--/-- 1-----1-------3/ 1-8---1---5--///' },
    { name: 'A saltos', kind: 'bass', sound: 'bajolargo', line: '1--1------1----- 1-----1--8//5--- 1--1------1----- 1-----5--8//1---' },
    { name: 'Roto', kind: 'bass', sound: 'bajoroto', line: '1-----1---3----/ 1--1------5--8// 1-----1---3----/ 1--1------5--8//' },
    { name: 'Al acecho', kind: 'bass', sound: 'bajolargo', line: '1-------------// 5-8-------1-----' },
  ],
  acordes: [
    { name: 'Piano', kind: 'chords', sound: 'piano', gain: -1.5, color: 0, voices: 3, center: 63, gate: 0.9, fx: { high: 5200, ...PARED }, line: '1..2..3.1..2..3.' },
    { name: 'Violines', kind: 'chords', sound: 'cuerdas', gain: -1.5, color: 0, voices: 3, center: 67, gate: 0.4, fx: PARED, line: 'x..x..x.x..x..x. x..x..x.x.x.x.x.' },
    { name: 'Nube', kind: 'chords', sound: 'colchon', gain: -1.5, color: 0, voices: 4, center: 60, fx: { high: 2200, ...PARED }, line: 'x---------------' },
    { name: 'Arpa', kind: 'chords', sound: 'arpa', gain: -1.5, color: 0, voices: 3, center: 68, pedal: true, fx: PARED, line: '1..2..3.4..3..2.' },
  ],
  melodia: [
    { name: 'Piano agudo', kind: 'melody', sound: 'piano', center: 78, scale: 7, exact: true, fx: PARED, line: '4--5--4-2-----1- 4--5--7-5---4--- 5--4--3-1------- 6--5--4-1-------' },
    { name: 'Violín', kind: 'melody', sound: 'cuerdas', center: 78, scale: 7, exact: true, fx: PARED, line: '0-----1-2---1--- 0-------c------- 1-----3-5---3--- 4-------e-------' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 74, scale: 7, exact: true, fx: { echo: { steps: 3, feedback: 0.3, mix: 0.2 }, ...PARED }, line: '4-----2-1---0--- ......4-5---4--- 5-----3-1---3--- 4---------......' },
    { name: 'Campana', kind: 'melody', sound: 'campana', center: 72, scale: 7, exact: true, gain: -1, fx: { high: 3200, echo: { steps: 3, feedback: 0.35, mix: 0.3 }, ...PARED }, line: '4..2..0.....2... 4..2..0.....5.4. 5..3..1.....3... 6..4..1.........' },
  ],
  voz: [
    { name: 'Coro', kind: 'chords', sound: 'coro', color: 0, voices: 4, center: 62, fx: { room: 0.5 }, line: 'x---------------' },
    { name: 'Lejos', kind: 'melody', sound: 'coroviejo', center: 66, scale: 7, exact: true, fx: { high: 3800, room: 0.6 }, line: '4-------5---4--- 2-------........ 5-------3---1--- 4-------........' },
    { name: '¡Ho!', kind: 'taps', bars: 4, gain: -2.5, fx: { room: 0.3 }, hits: [{ step: 8, sample: 'ho' }, { step: 28, sample: 'ho' }, { step: 40, sample: 'ho' }, { step: 54, sample: 'ey', level: 0.7, pan: 0.3 }, { step: 60, sample: 'ho' }] },
  ],
};
