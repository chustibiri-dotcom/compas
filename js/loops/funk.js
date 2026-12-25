// Funk: todo empieza en el uno, y entre golpe y golpe hay notas fantasma.
export default {
  id: 'funk', name: 'Funk', song: { name: 'Sótano', bpm: 104, key: 4, mood: 'fiesta', swing: 0.1 },
  bateria: [
    { name: 'Gorda', kind: 'drums', kit: 'funk', fx: { room: 0.08 }, parts: { bombo: 'X.x....x..x..... X.x....x..x..x..', caja: '....X..o.o..X..o ....X..o.o..X.o.', charles: 'x.x.x.x.x.x.x.x.' } },
    { name: 'Fantasma', kind: 'drums', kit: 'funk', fx: { room: 0.08 }, parts: { bombo: 'X..x..x...xx.... X..x..x...x..x..', caja: '.o..X..o.o.oX..o .o..X..o.o.oX.oo', charles: 'xoxoxoxoxoxoxoxo xoxoxoxoxoxoxo..', abierto: '................ ..............x.' } },
    { name: 'Directa', kind: 'drums', kit: 'funk', fx: { room: 0.1 }, parts: { bombo: 'X...X...X...X... X...X...X...X.x.', caja: '....X.......X...', charles: 'x..ox..ox..ox..o', abierto: '..x...x...x...x.' } },
    { name: 'Rompe', kind: 'drums', kit: 'funk', bars: 2, fx: { room: 0.1 }, parts: { bombo: 'X.x...x...x..x.. X.x.....x...x...', caja: '....X..o.X.oX... ....X.o.o.xxX.xx', charles: 'x.x.x.x.x.x.x.x. x.x.x...........', tomalto: '................ ........xx......', tombajo: '................ .............x..', plato: 'x............... ................' } },
  ],
  percusion: [
    { name: 'Pandereta', kind: 'drums', kit: 'percu', parts: { pandereta: 'ooooXoooooooXooo' } },
    { name: 'Congas', kind: 'drums', kit: 'percu', parts: { congatapada: 'o.o.X.o.o.o.....', conga: '............x.x.', tumba: '................ ......xx........' } },
    { name: 'Cencerro', kind: 'drums', kit: 'percu', gain: -1, parts: { cencerro: 'x...o.x...x.o... x...o.x.x...o.o.' } },
    { name: 'Palmadas', kind: 'drums', kit: 'percu', fx: { room: 0.25 }, parts: { palmada: '....X.......X... ....X.......X.xx', cabasa: 'o.xoo.xoo.xoo.xo' } },
  ],
  bajo: [
    { name: 'Al uno', kind: 'bass', sound: 'bajo', gate: 0.8, line: '1-..m.1..m7.8.m. 1-..m.1..m5.7.m.' },
    { name: 'Octavas', kind: 'bass', sound: 'bajo', gate: 0.7, line: '1.m81.m81.m81.m8 1.m81.m85.m87.m8' },
    { name: 'Andarín', kind: 'bass', sound: 'bajo', gate: 0.85, line: '1--.7.8.5.7.1.m. 1--.3.4.5.7.8.m.' },
    { name: 'De sinte', kind: 'bass', sound: 'bajosinte', gate: 0.8, line: '1---..1.7-8-..m. 1---..1.5-7-8---' },
  ],
  acordes: [
    { name: 'Rascada', kind: 'chords', sound: 'guitarra', color: 2, voices: 4, center: 64, gate: 0.6, strum: 0.004, fx: { low: 260 }, line: 'xkk.xkkxk.x.kkxk xkk.xkkxk.xkx.k.' },
    { name: 'Clavinete', kind: 'chords', sound: 'clavi', color: 1, voices: 4, center: 58, gate: 0.6, fx: { low: 120 }, line: '1..12.3..2.13..2 1..12.3..4.32..1' },
    { name: 'Órgano', kind: 'chords', sound: 'organo', color: 1, voices: 4, center: 62, line: 'x---------..x.x. x---------......' },
    { name: 'Metales', kind: 'chords', sound: 'metales', color: 2, voices: 4, center: 65, gate: 0.8, fx: { room: 0.2 }, line: 'X...........x.X. ................ X...........x.X. ....x.x.X.......' },
  ],
  melodia: [
    { name: 'Vientos', kind: 'melody', sound: 'metales', center: 64, gate: 0.8, harmony: [2], fx: { room: 0.2 }, line: '..5.5.7.5...4.3. ................ ..5.5.7.8...7.5. ........3.4.5...' },
    { name: 'Saxo', kind: 'melody', sound: 'saxo', center: 64, fx: { room: 0.3 }, line: '....5-4-5-7-5--- ........3-4-3-1- 0-------..3-4-5- 7---5-4-3-------' },
    { name: 'Solista', kind: 'melody', sound: 'solista', center: 67, fx: { high: 4200, echo: { steps: 3, feedback: 0.3, mix: 0.2 }, room: 0.2 }, line: '5---4-3-..3-4-.. 5-4-3-1-0---.... 5---7-8-..7-5-.. 4-3-1-0---......' },
    { name: 'Punteo', kind: 'melody', sound: 'guitarra', center: 64, gate: 0.6, fx: { low: 150 }, line: '0.0.3.0.4.0.3.1. 0.0.3.0.5.4.3.1.' },
  ],
  voz: [
    { name: 'Uh', kind: 'chords', sound: 'coroa', color: 0, voices: 3, center: 66, gate: 0.7, fx: { room: 0.25 }, line: '....x........... ....x.......x.x.' },
    { name: 'Ooh', kind: 'chords', sound: 'coroo', color: 1, voices: 3, center: 65, fx: { room: 0.35 }, line: 'x-------....x-x- x-------........' },
    { name: 'Respuesta', kind: 'melody', sound: 'coroa', center: 66, gate: 0.85, harmony: [2], fx: { room: 0.25 }, line: '........5.5.4.5. ................ ........5.7.5.4. 3---............' },
  ],
};
