// Hip hop: bombo y caja al frente, muestras viejas y grave de verdad.
const late = { caja: 8 };
export default {
  id: 'hiphop', name: 'Hip hop', type: 'Clásico', about: 'Muestras viejas, bombo y caja al frente', song: { name: 'Azotea', bpm: 90, key: 0, mood: 'oscuro', swing: 0.16 },
  bateria: [
    { name: 'Clásica', kind: 'drums', kit: 'calle', late, parts: { bombo: 'X..x.....xx..... X..x......x..x..', caja: '....X.......X...', charles: 'x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.xo' } },
    { name: 'Golpe seco', kind: 'drums', kit: 'calle', late, parts: { bombo: 'X.x.......x..x.. X.x....x..x.....', caja: '....X..o....X... ....X..o....X.oo', charles: 'xoxoxoxoxoxoxoxo', abierto: '......x......... ................' } },
    { name: 'Trap', kind: 'drums', kit: 'trap', swing: 0, parts: { bombo: 'X.....x...x..x.. X.....x.....x...', palmas: '........X.......', caja: '........x.......', charles: 'x.x.x.x.r.x.x.x. x.x.r.x.x.xRR.x.', abierto: '................ ..............x.' } },
    { name: 'Vieja escuela', kind: 'drums', kit: 'trap', parts: { bombo: 'X.....x.X.x..... X.....x.X.x...x.', caja: '....X.......X...', charles: 'x.xxx.x.x.xxx.x.', ride: '................ ..........x..x..', tomalto: '................ ........x.......' } },
  ],
  percusion: [
    { name: 'Pandereta', kind: 'drums', kit: 'percu', parts: { pandereta: '....X.......X...', shaker: 'o.xoo.xoo.xoo.xo' } },
    { name: 'Rayado', kind: 'drums', kit: 'percu', fx: { room: 0.1 }, parts: { rayado: '................ ..........x.x...', rayado2: '................ ........x...x.x.', cajachina: '......o......... ................' } },
    { name: 'Caja china', kind: 'drums', kit: 'percu', fx: { room: 0.3 }, parts: { cajachina: '..x..x....x..... ..x..x....x..x..', triangulo: 'o............... ................' } },
    { name: 'Vinilo', kind: 'crackle', bars: 4, gain: -7 },
  ],
  bajo: [
    { name: '808', kind: 'bass', sound: 'bajo808', line: '1-----....1-1-.. 1-----....1-..5-' },
    { name: 'Contrabajo', kind: 'bass', sound: 'contrabajo', line: '1---..1-5-..7-.. 1---..1-5-..3-a-' },
    { name: 'Grave', kind: 'bass', sound: 'sub', line: '1--1..1-..5-..1- 1--1..1-........' },
    { name: 'De sinte', kind: 'bass', sound: 'bajosinte', gate: 0.8, fx: { high: 1800 }, line: '1-1.....3-1...7. 1-1.....5-3-1...' },
  ],
  acordes: [
    { name: 'Piano', kind: 'chords', sound: 'pianoviejo', color: 0, voices: 3, center: 62, pedal: true, fx: { crush: { rate: 26000, bits: 12 }, high: 5200, room: 0.25 }, line: '1.2.3.2.1.2.3.2. 1.2.3.2.4.3.2.3.' },
    { name: 'Cuerdas', kind: 'chords', sound: 'cuerdas', color: 0, voices: 4, center: 62, fx: { room: 0.35 }, line: 'x-------x---x---' },
    { name: 'Muestra', kind: 'chords', sound: 'rhodes', color: 2, voices: 4, center: 62, gate: 0.9, fx: { crush: { rate: 22000, bits: 11 }, high: 3800, wobble: 8, room: 0.2 }, line: 'x-..x-....x-..x. x-..x-..x---....' },
    { name: 'Guitarra', kind: 'chords', sound: 'guitarra', color: 1, voices: 4, center: 59, pedal: true, fx: { high: 4600, wobble: 5, room: 0.3 }, line: '1..2..3.4..3..2.' },
  ],
  melodia: [
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 72, fx: { crush: { rate: 26000, bits: 12 }, room: 0.35 }, line: '3---4-3-1---0--- ........1-3-1--- 3---4-3-5---4--- 3---1---0-------' },
    { name: 'Trompeta', kind: 'melody', sound: 'sordina', center: 68, fx: { room: 0.4 }, line: '....3-4-5------- ........4-3-1--- ....0-1-3------- 4---3-1-0-------' },
    { name: 'Campanas', kind: 'melody', sound: 'campana', center: 78, fx: { echo: { steps: 3, feedback: 0.35, mix: 0.25 }, room: 0.3 }, line: '5...4...3.4.1... 5...4...3...0... 5...4...3.4.5... 7...5...4.3.1...' },
    { name: 'Piano agudo', kind: 'melody', sound: 'pianoviejo', center: 78, ring: 0.3, fx: { crush: { rate: 24000, bits: 12 }, high: 5000, room: 0.35 }, line: '0.0.3.1.0.0.4.3. 0.0.3.1.5.4.3.1.' },
  ],
  voz: [
    { name: 'Coro oscuro', kind: 'chords', sound: 'coroa', color: 0, voices: 4, center: 58, fx: { room: 0.5 }, line: 'x---------------' },
    { name: 'Uh', kind: 'chords', sound: 'coroo', color: 0, voices: 3, center: 64, gate: 0.7, fx: { room: 0.25 }, line: '....x.......x...' },
    { name: 'Trocitos', kind: 'melody', sound: 'coroa', center: 72, gate: 0.85, fx: { crush: { rate: 22000, bits: 11 }, room: 0.3 }, line: '5-5...4-3-...... 5-5...7-5-..4-3-' },
  ],
};
