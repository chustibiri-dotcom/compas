// Phonk: cintas gastadas, un grave roto y una melodía tocada con cencerros. Música para conducir de noche.
const CINTA = { rate: 24000, bits: 11 }, CASETE = { rate: 17000, bits: 10 };
/** La batería y el grave pasan por un casete puesto demasiado alto. */
const ROTA = { drive: 6, crush: CINTA }, ROTO = { drive: 8, high: 2400 };
export default {
  id: 'phonk', family: 'hiphop', type: 'Phonk', name: 'Phonk', about: 'Cencerros, grave roto y cinta gastada', song: { name: 'Medianoche', bpm: 130, key: 1, mood: 'hipnotico', swing: 0 },
  bateria: [
    { name: 'De cinta', kind: 'drums', kit: 'phonk', gain: 1, fx: ROTA, parts: { bombo: 'X..x......x..x.. X..x..x...x.....', caja: '........X.......', palmas: '........X.......', charles: 'x.x.x.xrx.x.t.x. x.x.r.x.x.xrt.R.' } },
    { name: 'A fondo', kind: 'drums', kit: 'phonk', gain: 1, fx: ROTA, parts: { bombo: 'X..x..x...x..x.. X..x..x...x.x.x.', caja: '........X.......', palmas: '........X....... ........X......x', charles: 'x.xxx.xxx.xxx.xx', abierto: '..............x. ......x.........' } },
    { name: 'Sucia', kind: 'drums', kit: 'phonk', gain: 1, fx: ROTA, parts: { bombo: 'X..x......x..x.. X..x..x...x.....', caja: '........X....... ........X......o', charles: 'x.x.x.xrx.x.x.x. x.x.r.x.x.x.t.R.' } },
    { name: 'Con campana', kind: 'drums', kit: 'phonk', gain: 1, fx: ROTA, parts: { bombo: 'X.....x...x..... X.....x...x..x..', caja: '........X....... ........X....x.x', ride: 'x..x..x...x.x...', charles: 'x.x.x.x.x.x.x.r.' } },
  ],
  percusion: [
    { name: 'Cinta', kind: 'crackle', bars: 4, gain: -2 },
    { name: 'Pandereta', kind: 'drums', kit: 'percu', fx: { crush: CINTA }, parts: { pandereta: 'ooxoooxoooxoooxo' } },
    { name: 'Cencerro', kind: 'drums', kit: 'phonk', fx: { drive: 1.5 }, parts: { ride: 'x..x..x.x..x..x. x..x..x...x.x.x.' } },
    { name: 'Sacudidor', kind: 'drums', kit: 'percu', fx: { crush: CINTA }, parts: { shaker: 'xoxoxoxoxoxoxoxo', palmada: '....x.......x...' } },
  ],
  bajo: [
    { name: '808 roto', kind: 'bass', sound: 'bajoroto', gain: 2, fx: ROTO, line: '1---------1---// 1--1------5---//' },
    { name: 'A contra', kind: 'bass', sound: 'bajoroto', gain: 2, fx: ROTO, line: '1--1--1---1--1-- 1--1--1---1-5---' },
    { name: 'Pesado', kind: 'bass', sound: 'bajoroto', gain: 2, fx: ROTO, line: '1-----------1-1- 1--1------1-----' },
    { name: 'Galope', kind: 'bass', sound: 'bajoroto', gate: 0.85, gain: 2, fx: ROTO, line: '1-----1---1----- 1-----1---1--5--' },
  ],
  acordes: [
    { name: 'Coro viejo', kind: 'chords', sound: 'coro', color: 0, voices: 4, center: 55, gain: -2, fx: { crush: CASETE, high: 1800, wobble: 9, room: 0.5 }, line: 'x---------------' },
    { name: 'Ráfaga', kind: 'chords', sound: 'stab', color: 0, voices: 3, center: 57, gate: 0.6, gain: -2, fx: { crush: CASETE, high: 2200, room: 0.3 }, line: 'x..x..x......... x..x..x...x.....' },
    { name: 'Niebla', kind: 'chords', sound: 'colchon', color: 0, voices: 4, center: 56, gain: -2.5, fx: { crush: CINTA, high: 1500, wobble: 8, room: 0.35 }, line: 'x---------------' },
    { name: 'Piano roto', kind: 'chords', sound: 'pianoviejo', color: 0, voices: 3, center: 61, gain: -1, fx: { crush: CASETE, high: 2600, wobble: 10, room: 0.4 }, line: 'x..x..x...x-....' },
  ],
  melodia: [
    { name: 'Cencerros', kind: 'melody', sound: 'cencerro', center: 66, scale: 7, exact: true, gain: 1, fx: { drive: 1.4, room: 0.3 }, line: '0..0..4.0...5.4. 0..0..4.0...3.2. 0..0..4.0...5.4. 5..5..4.2...1.e.' },
    { name: 'A toda prisa', kind: 'melody', sound: 'cencerro', center: 66, scale: 7, exact: true, gain: 1, fx: { drive: 1.4, room: 0.25 }, line: '0.0.4.0.5.0.4.2. 0.0.4.0.7.5.4.2. 0.0.4.0.5.0.4.2. 5.5.4.5.7.5.4.2.' },
    { name: 'Grave', kind: 'melody', sound: 'cencerro', center: 66, scale: 7, exact: true, gain: 2, fx: { drive: 1.4, room: 0.3 }, line: '0..0..2.0...e... 0..0..3.2...0... 0..0..2.0...e... 5..4..2.1...e.e.' },
    { name: 'Sirena', kind: 'melody', sound: 'solista', center: 78, scale: 7, exact: true, gain: -1, fx: { crush: CINTA, high: 3200, echo: { steps: 3, feedback: 0.35, mix: 0.25 }, room: 0.4 }, line: '4-------5-4-2--- 1-------0------- 4-------5-4-7--- 5---4---2-------' },
  ],
  voz: [
    { name: 'Midnight ride', kind: 'taps', bars: 4, fx: { crush: CINTA, high: 4200 }, hits: [{ step: 4, sample: 'midnight' }, { step: 36, sample: 'midnight', shift: -3, level: 0.9 }] },
    { name: 'Monjes', kind: 'melody', sound: 'coro', center: 52, scale: 7, harmony: [4], fx: { crush: CASETE, high: 2400, room: 0.8 }, line: '0-------2---1--- 0-------e---0--- 0-------2---3--- 2-------1-------' },
    { name: 'Que tiemble', kind: 'taps', bars: 4, gain: -1, fx: { crush: CINTA, high: 3200, room: 0.3 }, hits: [{ step: 8, sample: 'ho', shift: -6 }, { step: 24, sample: 'ho', shift: -6 }, { step: 36, sample: 'midnight', shift: -2 }, { step: 60, sample: 'ho', shift: -8 }] },
  ],
};
