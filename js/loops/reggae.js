// Reggae: el primer tiempo se deja vacío, la guitarra contesta y el bajo canta.
export default {
  id: 'reggae', name: 'Reggae', song: { name: 'Domingo', bpm: 74, key: 7, mood: 'playa', swing: 0.14 },
  bateria: [
    { name: 'One drop', kind: 'drums', kit: 'raiz', fx: { room: 0.15 }, parts: { bombo: '....X.......X...', aro: '....X.......X... ....X.......X.o.', charles: 'x.xox.x.x.xox.x. x.x.x.xox.x.x.x.' } },
    { name: 'Steppers', kind: 'drums', kit: 'raiz', fx: { room: 0.15 }, parts: { bombo: 'X...X...X...X...', aro: '....x.......x... ....x.......x..o', charles: 'o.x.o.xoo.x.o.x.' } },
    { name: 'Rockers', kind: 'drums', kit: 'raiz', fx: { room: 0.12 }, parts: { bombo: 'X.x...x.X.x...x.', caja: '....X.......X...', charles: 'x.x.x.x.x.x.x.x.', abierto: '................ ..............x.' } },
    { name: 'Redoble', kind: 'drums', kit: 'raiz', bars: 2, fx: { room: 0.2, echo: { steps: 3, feedback: 0.3, mix: 0.15 } }, parts: { bombo: '....X.......X... ....X...........', aro: '....X.......X... ....X...........', charles: 'x.xox.x.x.xox.x. x.xox...........', tomalto: '................ ........xx.xx...', tombajo: '................ .............x.x', plato: 'x............... ................' } },
  ],
  percusion: [
    { name: 'Tambores', kind: 'drums', kit: 'percu', fx: { room: 0.2 }, parts: { tambor: 'x.o.....x.o.....', tamboragudo: '....x.xo....x.x. ....x.xo..x.x.xo' } },
    { name: 'Sacudidor', kind: 'drums', kit: 'percu', gain: -1, parts: { shaker: 'o.x.o.x.o.x.o.xo' } },
    { name: 'Caja china', kind: 'drums', kit: 'percu', fx: { room: 0.3, echo: { steps: 3, feedback: 0.4, mix: 0.25 } }, parts: { cajachina: 'x..x..x.........', agogo: '................ ........x...x...' } },
    { name: 'Güiro', kind: 'drums', kit: 'percu', parts: { guiro: 'x.......x.......', guirocorto: '....x.x.....x.x.' } },
  ],
  bajo: [
    { name: 'Raíz', kind: 'bass', sound: 'bajo', fx: { high: 900 }, line: '1-..1-3-5---.... 1-..1-3-5-3-1-..' },
    { name: 'Caído', kind: 'bass', sound: 'bajo', fx: { high: 800 }, line: '..1-1---..5-3-1- ..1-1---5-3-1---' },
    { name: 'Marcha', kind: 'bass', sound: 'bajo', gate: 0.8, fx: { high: 900 }, line: '1.1.3.3.5.5.3.1. 1.1.3.3.5.5.6.5.' },
    { name: 'Grave', kind: 'bass', sound: 'sub', line: '1---....1-5-.... 1---....l-1-....' },
  ],
  acordes: [
    { name: 'Rasgueo', kind: 'chords', sound: 'guitarra', color: 0, voices: 3, center: 66, gate: 0.45, strum: 0.005, fx: { low: 320, room: 0.12 }, line: '..X...x...X...x.' },
    { name: 'Burbuja', kind: 'chords', sound: 'organo', color: 0, voices: 3, center: 62, gate: 0.6, fx: { low: 180 }, line: '.oxo.oxo.oxo.oxo' },
    { name: 'Piano', kind: 'chords', sound: 'piano', color: 0, voices: 4, center: 62, gate: 0.5, fx: { low: 200, room: 0.15 }, line: '..x...x...x...x.' },
    { name: 'Metales', kind: 'chords', sound: 'metales', color: 0, voices: 3, center: 65, gate: 0.85, fx: { room: 0.3, echo: { steps: 3, feedback: 0.35, mix: 0.2 } }, line: '....x-x---...... ................ ....x-x-x---.... ................' },
  ],
  melodia: [
    { name: 'Melódica', kind: 'melody', sound: 'armonica', center: 72, fx: { echo: { steps: 3, feedback: 0.5, mix: 0.35, tone: 2200 }, room: 0.3 }, line: '..3-4-5---4-3--- ....2-3-4---3--- ..4-5-7---5-4--- ....3-2-0-------' },
    { name: 'Vientos', kind: 'melody', sound: 'metales', center: 64, gate: 0.85, harmony: [2], fx: { room: 0.3, echo: { steps: 3, feedback: 0.35, mix: 0.2 } }, line: '....5-5-4-3-.... ................ ....3-3-4-5-.... ................' },
    { name: 'Punteo', kind: 'melody', sound: 'guitarra', center: 64, gate: 0.6, fx: { room: 0.2, echo: { steps: 6, mix: 0.2 } }, line: '0.0.2.3...3.2.0. 0.0.2.3...4.3.2.' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 76, fx: { room: 0.4, echo: { steps: 6, feedback: 0.35, mix: 0.25 } }, line: '5-------4-5-3--- ........2-3-4--- 5-------7-5-4--- 3-----2-0-------' },
  ],
  voz: [
    { name: 'Ooh', kind: 'chords', sound: 'coroo', color: 0, voices: 3, center: 66, fx: { room: 0.4 }, line: 'x---------x-x-.. x---------------' },
    { name: 'Aah', kind: 'melody', sound: 'coroa', center: 67, harmony: [2, 4], fx: { room: 0.35, echo: { steps: 3, feedback: 0.35, mix: 0.2 } }, line: '....5---4-3-.... ................ ....3---4-5-.... ................' },
    { name: 'Tarareo', kind: 'melody', sound: 'corou', center: 66, fx: { room: 0.4 }, line: '..3---4-5---.... ..5---4-3---.... ..4---5-7---5--- 4---3-----------' },
  ],
};
