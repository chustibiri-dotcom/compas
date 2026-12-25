// Reguetón: el dembow (bombo a negras y caja en 3-3-2) manda; lo demás se cuelga de él.
export default {
  id: 'regueton', name: 'Reguetón', song: { name: 'Noche en la calle', bpm: 94, key: 4, mood: 'melancolico', swing: 0 },
  bateria: [
    { name: 'Dembow', kind: 'drums', kit: 'dembow', parts: { bombo: 'X...X...X...X...', caja: '...X..X....X..X.', charles: '..o...o...o...o.' } },
    { name: 'Dembow lleno', kind: 'drums', kit: 'dembow', parts: { bombo: 'X...X...X...X...', caja: '...X..X....X..X. ...X..X....X.xxx', palmas: '......o.......o.', charles: 'xoxoxoxoxoxoxoxo', tomalto: '................ ........x.x.....' } },
    { name: 'Corte', kind: 'drums', kit: 'dembow', parts: { bombo: 'X.......X.......', caja: '...x..X......... ...x..X....x..X.', aro: '..........o..o..' } },
    { name: 'Trap', kind: 'drums', kit: 'trap', parts: { bombo: 'X.....x...x..... X.....x...x..x..', palmas: '........X.......', caja: '........x.......', charles: 'x.x.x.r.x.x.xRx. x.x.x.x.r.x.R.x.', abierto: '................ ..............x.' } },
  ],
  percusion: [
    { name: 'Timbales', kind: 'drums', kit: 'percu', fx: { room: 0.2 }, parts: { timbal: '...x..x....x..x. ...x..x...x.xxx.', timbalgrave: '................ ........x.......' } },
    { name: 'Palmas', kind: 'drums', kit: 'percu', fx: { room: 0.15 }, parts: { palmada: '...x..x....x..x.', shaker: 'xoxoxoxoxoxoxoxo' } },
    { name: 'Bongó', kind: 'drums', kit: 'percu', parts: { bongo: 'x.oxo.o.x.oxo.o.', bongograve: '......x.......x. ......x.....x.x.' } },
    { name: 'Güira', kind: 'drums', kit: 'percu', gain: -3, parts: { guirocorto: 'x.xox.xox.xox.xo', cencerro: 'o...o...o...o...' } },
  ],
  bajo: [
    { name: 'Dembow', kind: 'bass', sound: 'sub', line: '1--1--1-1--1--5-' },
    { name: '808', kind: 'bass', sound: 'bajo808', line: '1-----..1-..1-.. 1-----..1-..5-8-' },
    { name: 'Saltarín', kind: 'bass', sound: 'bajosinte', gate: 0.9, line: '1-.1-.8-1-.5-.7- 1-.1-.8-7-.5-.1-' },
    { name: 'Largo', kind: 'bass', sound: 'sub', fx: { pump: 0.4 }, line: '1-----------1-5-' },
  ],
  acordes: [
    { name: 'Pulsado', kind: 'chords', sound: 'pluck', color: 0, voices: 3, center: 66, gate: 0.6, fx: { low: 200, room: 0.35 }, line: 'x..x..x.x..x..x.' },
    { name: 'Española', kind: 'chords', sound: 'nylon', color: 0, voices: 4, center: 61, pedal: true, fx: { room: 0.35 }, line: '1..2..3.4..3..2. 1..2..3.4.5.4.3.' },
    { name: 'Piano', kind: 'chords', sound: 'piano', color: 0, voices: 4, center: 60, fx: { low: 120, room: 0.3 }, line: 'x--x--x-x--x--x-' },
    { name: 'Nube', kind: 'chords', sound: 'colchon', color: 1, voices: 4, center: 60, fx: { pump: 0.45, high: 4200, room: 0.45 }, line: 'x---------------' },
  ],
  melodia: [
    { name: 'Campanas', kind: 'melody', sound: 'campana', center: 78, fx: { echo: { steps: 3, feedback: 0.35, mix: 0.25 }, room: 0.3 }, line: '5..4..3.4..3..1. 0..1..3.4---3--- 5..4..3.4..5..7. 5------.........' },
    { name: 'Silbido', kind: 'melody', sound: 'silbido', center: 76, fx: { echo: { steps: 6, feedback: 0.35, mix: 0.25 }, room: 0.3 }, line: '5--4--3-4------- 3--4--5-7------- 8--7--5-4---5--- 3---------------' },
    { name: 'Marimba', kind: 'melody', sound: 'marimba', center: 72, ring: 0.3, fx: { room: 0.25 }, line: '0..3..5.4..3..1. 0..3..5.7..5..4.' },
    { name: 'Flauta', kind: 'melody', sound: 'flauta', center: 74, fx: { echo: { steps: 3, mix: 0.2 }, room: 0.3 }, line: '..3-4-5---4-3--- ..1-3-4---3-1--- ..3-4-5---7-8--- 7---5---4---....' },
  ],
  voz: [
    { name: 'Eh', kind: 'melody', sound: 'coroa', center: 66, gate: 0.75, harmony: [3], fx: { room: 0.3, echo: { steps: 3, mix: 0.25 } }, line: '......3.......3. ......3...4.3...' },
    { name: 'Ooh', kind: 'melody', sound: 'coroo', center: 68, fx: { room: 0.45 }, line: '5-----4-3------- 4-----3-1------- 3-----4-5------- 4---3---4-------' },
    { name: 'Coro', kind: 'chords', sound: 'coroa', color: 0, voices: 3, center: 65, fx: { pump: 0.4, room: 0.5 }, line: 'x---------------' },
  ],
};
