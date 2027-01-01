// Hip hop soul: un disco viejo de soul cortado a trocitos y vuelto a montar. Batería de sala, piano, órgano y voces aceleradas.
const late = { caja: 9 }, vinilo = { rate: 26000, bits: 12 };
export default {
  id: 'soul', family: 'hiphop', type: 'Soul', name: 'Hip hop soul', about: 'Piano, metales y voces de un disco viejo', song: { name: 'Tocadiscos', bpm: 88, key: 3, mood: 'calido', swing: 0.2 },
  bateria: [
    { name: 'De sala', kind: 'drums', kit: 'soul', late, parts: { bombo: 'X..x...x..x..... X..x...x..xx....', caja: '....X..o.o..X..o', charles: 'x.x.x.x.x.x.x.x.' } },
    { name: 'Ruptura', kind: 'drums', kit: 'soul', late, parts: { bombo: 'X.x...x...x..x.. X.x...x..xx.....', caja: '....X..o.o.oX..o ....X..o.o..X.oo', charles: 'xoxoxoxoxoxoxoxo xoxoxoxoxoxoxo..', abierto: '................ ..............x.' } },
    { name: 'Palmas y pie', kind: 'drums', kit: 'soul', late, parts: { bombo: 'X.....x.X.....xx X.....x.X..x....', palmas: '....X.......X...', caja: '....x.......x..o', ride: 'x.x.x.x.x.x.x.x.' } },
    { name: 'Medio tiempo', kind: 'drums', kit: 'soul', late, parts: { bombo: 'X......x..x..... X..x......x.....', caja: '........X......o ........X.....o.', charles: 'x.xxx.x.x.xxx.x.' } },
  ],
  percusion: [
    { name: 'Pandereta', kind: 'drums', kit: 'percu', fx: { room: 0.12 }, parts: { pandereta: 'o.ooX.ooo.ooX.oo' } },
    { name: 'Congas', kind: 'drums', kit: 'percu', parts: { congatapada: 'o.o.o.o.o.o.o...', conga: '....x.......x.xx', tumba: '.......x..x.....' } },
    { name: 'Palmadas', kind: 'drums', kit: 'percu', fx: { room: 0.35 }, parts: { palmada: '....X.......X... ....X.......X.x.', pandereta: '..o...o...o...o.' } },
    { name: 'Vinilo', kind: 'crackle', bars: 4, gain: -5 },
  ],
  bajo: [
    { name: 'De la casa', kind: 'bass', sound: 'bajo', gate: 0.9, line: '1-.1..35..6-5.a. 1-.1..65..3-..a.' },
    { name: 'Saltarín', kind: 'bass', sound: 'bajo', gate: 0.85, line: '1.1...5-6-8..6a. 1.1...5-6-5..3a.' },
    { name: 'Notas largas', kind: 'bass', sound: 'bajo', line: '1-------5---6-a- 1-------8---5-a-' },
    { name: 'Medio tiempo', kind: 'bass', sound: 'bajo', line: '1------1--5----- 1--1------6---a-' },
  ],
  acordes: [
    { name: 'Piano', kind: 'chords', sound: 'pianoviejo', color: 1, voices: 4, center: 63, fx: { crush: vinilo, high: 5600, wobble: 5, room: 0.25 }, line: 'x--x--x---x-x--- x--x--x---x-----' },
    { name: 'Órgano', kind: 'chords', sound: 'organo', color: 1, voices: 4, center: 64, fx: { crush: vinilo, high: 5200, room: 0.3 }, line: 'x-----x-x------- x-----x-x---....' },
    { name: 'Cuerdas', kind: 'chords', sound: 'cuerdas', color: 2, voices: 4, center: 69, fx: { crush: vinilo, high: 6200, room: 0.35 }, line: 'x-------x---x---' },
    { name: 'Muestra', kind: 'chords', sound: 'rhodes', color: 2, voices: 4, center: 62, gate: 0.9, fx: { crush: { rate: 19000, bits: 11 }, high: 4000, wobble: 9, room: 0.2 }, line: 'x.x.x---..x.x--- x.x.x---x---....' },
  ],
  melodia: [
    { name: 'Voz aguda', kind: 'melody', sound: 'coroviejo', center: 69, gate: 0.92, fx: { high: 7000, wobble: 6, room: 0.3 }, line: '7-7.6-7---6-5--- 5-5.4-5---4-3--- 5---6---7-6-5-4- 3-------........' },
    { name: 'Metales', kind: 'melody', sound: 'metales', center: 66, gate: 0.85, harmony: [2], fx: { crush: vinilo, room: 0.3 }, line: '..5.5.7-....5.4- ................ ..5.5.7-....7.8- 7.7.7---........' },
    { name: 'Cuerdas', kind: 'melody', sound: 'cuerdas', center: 75, fx: { crush: vinilo, high: 6500, room: 0.4 }, line: '7-------5---4--- 3-------5------- 4-------5---6--- 7---------------' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 74, gain: -0.5, fx: { crush: { rate: 22000, bits: 12 }, high: 4800, wobble: 6, room: 0.3 }, line: '..3.5-4.3-..2-0- ........2.3.4-3- ..3.5-7.5-..4-3- 2-3-2-------....' },
  ],
  voz: [
    { name: 'Coro', kind: 'chords', sound: 'coro', color: 1, voices: 4, center: 65, fx: { crush: vinilo, room: 0.4 }, line: 'x---------x-x--- x---------------' },
    { name: 'Uuh', kind: 'chords', sound: 'coro', color: 2, voices: 3, center: 65, fx: { high: 1700, room: 0.4 }, line: '....x---....x---' },
    { name: 'Gritos', kind: 'taps', bars: 4, gain: -2, fx: { room: 0.15 }, hits: [{ step: 12, sample: 'funky' }, { step: 44, sample: 'yeah', level: 0.8 }, { step: 60, sample: 'uh', level: 0.6, pan: -0.25 }] },
  ],
};
