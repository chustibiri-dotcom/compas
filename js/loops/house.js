// House: bombo en los cuatro tiempos, platillo abierto a contratiempo y acordes que rebotan.
export default {
  id: 'house', name: 'House', song: { name: 'Pista abierta', bpm: 122, key: 9, mood: 'melancolico', swing: 0.08 },
  bateria: [
    { name: 'Cuatro', kind: 'drums', kit: 'club', parts: { bombo: 'X...X...X...X...', palmas: '....x.......x...', abierto: '..x...x...x...x.', charles: 'o..oo..oo..oo..o' } },
    { name: 'Solo bombo', kind: 'drums', kit: 'club', parts: { bombo: 'X...X...X...X...', charles: '..o...o...o...o.' } },
    { name: 'Dos pasos', kind: 'drums', kit: 'club', swing: 0.2, parts: { bombo: 'X.........x..... X.....x...x.....', caja: '....X.......X...', charles: 'x.xxo.xxx.xxo.xx', abierto: '..x.......x.....', aro: '.......o.....o..' } },
    { name: 'Subidón', kind: 'drums', kit: 'club', bars: 4, parts: { bombo: 'X...X...X...X... X...X...X...X... X...X...X...X... X...X...........', caja: 'o...o...o...o... o.o.o.o.o.o.o.o. xxxxxxxxxxxxxxxx XXXXXXXXrrrrRRRR', palmas: '................ ................ ....x.......x... ....x.......X...' } },
  ],
  percusion: [
    { name: 'Sacudidor', kind: 'drums', kit: 'percu', gain: -1, loose: 0.002, parts: { shaker: 'xoxoxoxoxoxoxoxo' } },
    { name: 'Congas', kind: 'drums', kit: 'percu', fx: { room: 0.2 }, parts: { conga: 'x..x..x...x..... x..x..x...x.x...', tumba: '..............x. ..............xx', congatapada: '..o..o..o..o.o..' } },
    { name: 'Pandereta', kind: 'drums', kit: 'percu', parts: { pandereta: '..x...x...x...xo', cabasa: 'o.oo.ooo.ooo.ooo' } },
    { name: 'Cencerro', kind: 'drums', kit: 'percu', fx: { room: 0.15 }, parts: { cencerro: 'x..x..x..x..x.x.', claves: '................ ........x..x..x.' } },
  ],
  bajo: [
    { name: 'Rebote', kind: 'bass', sound: 'bajosinte', line: '..1-..1-..1-..1- ..1-..1-..5-..8-' },
    { name: 'Órgano', kind: 'bass', sound: 'organohouse', gate: 0.85, line: '1-.1-.1-..1-.5-. 1-.1-.1-..7-.8-.' },
    { name: 'Ácido', kind: 'bass', sound: 'acido', gate: 0.7, line: '1.18.1.1.31.8.5. 1.18.1.1.51.7.8.' },
    { name: 'Grave', kind: 'bass', sound: 'sub', fx: { pump: 0.7 }, line: '1-----1---1-----' },
  ],
  acordes: [
    { name: 'Piano', kind: 'chords', sound: 'piano', color: 0, voices: 5, center: 64, gate: 0.85, fx: { low: 140, room: 0.2 }, line: 'X-.x-.x-..x-.x-. X-.x-.x-..x-x-x-' },
    { name: 'Órgano', kind: 'chords', sound: 'organohouse', color: 1, voices: 4, center: 62, gate: 0.7, fx: { room: 0.2 }, line: '..x...x..x...x.. ..x...x..x..x...' },
    { name: 'Ráfaga', kind: 'chords', sound: 'stab', color: 1, voices: 4, center: 60, gate: 0.8, fx: { low: 160, echo: { steps: 3, feedback: 0.45, mix: 0.4 } }, line: 'x.....x......... ...x..........x.' },
    { name: 'Nube', kind: 'chords', sound: 'colchon', color: 2, voices: 4, center: 62, fx: { pump: 0.8, chorus: true, room: 0.4 }, line: 'x---------------' },
  ],
  melodia: [
    { name: 'Pulsado', kind: 'melody', sound: 'pluck', center: 72, fx: { echo: { steps: 3, feedback: 0.45, mix: 0.35 } }, line: '0.3.5.3.7.5.3.5. 0.3.5.3.8.7.5.3.' },
    { name: 'Campanas', kind: 'melody', sound: 'campana', center: 76, fx: { echo: { steps: 6, feedback: 0.4, mix: 0.3 }, room: 0.3 }, line: '5-....3-....4--- ......5-....3--- 5-....3-....7--- ....5---4---....' },
    { name: 'Solista', kind: 'melody', sound: 'solista', center: 72, fx: { echo: { steps: 3, feedback: 0.35, mix: 0.25 } }, line: '0-0.3-4-5---4-3. 0-0.3-4-3------- 0-0.3-4-5---7-5. 4---3---1---0---' },
    { name: 'Marimba', kind: 'melody', sound: 'marimba', center: 72, ring: 0.3, fx: { room: 0.25 }, line: '5.4.3..5.4.3..1. 5.4.3..5.7.5.3..' },
  ],
  voz: [
    { name: 'Aah', kind: 'chords', sound: 'coroa', color: 0, voices: 3, center: 66, gate: 0.8, fx: { echo: { steps: 3, feedback: 0.4, mix: 0.35 }, room: 0.3 }, line: '..x-......x-....' },
    { name: 'Trocitos', kind: 'melody', sound: 'coroa', center: 70, gate: 0.8, fx: { echo: { steps: 3, feedback: 0.4, mix: 0.3 }, room: 0.2 }, line: '5.5..7.5..4.3... 5.5..7.8..7.5...' },
    { name: 'Ooh', kind: 'chords', sound: 'coroo', color: 1, voices: 3, center: 64, fx: { pump: 0.7, room: 0.5 }, line: 'x---------------' },
  ],
};
