// Vieja escuela: cajas de ritmos tiesas como un robot, cencerros, golpes de orquesta y cartones en el suelo para bailar.
export default {
  id: 'electro', family: 'hiphop', type: 'Vieja escuela', name: 'Hip hop vieja escuela', about: 'Caja de ritmos, robots y baile en la calle', song: { name: 'Cartones', bpm: 112, key: 9, mood: 'futuro', swing: 0 },
  bateria: [
    { name: 'Robot', kind: 'drums', kit: 'ocho', parts: { bombo: 'x.....x...x..... x.....x...x.x...', caja: '....x.......x...', charles: 'x.xxx.x.x.xxx.x.', ride: '..x..x..x..x.x..' } },
    { name: 'De la calle', kind: 'drums', kit: 'ocho', parts: { bombo: 'x.x.......x..x.. x.x....x..x.....', palmas: '....x.......x...', caja: '....x.......x...', charles: 'xxxxxxxxxxxxxxxx', abierto: '..............x. ......x.......x.' } },
    { name: 'Con toms', kind: 'drums', kit: 'ocho', parts: { bombo: 'x.....x.x.......', palmas: '....x.......x...', charles: 'x.x.x.x.x.x.x.x.', tomalto: '..........xx.... ..........xx..x.', tombajo: '.............xx. .............x.x' } },
    { name: 'Molinillo', kind: 'drums', kit: 'ocho', parts: { bombo: 'x..x..x...x..x.. x..x..x.x...x...', caja: '....x.......x... ....x.......x.xx', charles: 'x.x.x.x.x.x.x.x.', aro: '.x...x...x...x..', ride: '................ ..x.x..x.x..x...' } },
  ],
  percusion: [
    { name: 'Cencerro', kind: 'drums', kit: 'ocho', parts: { ride: 'x.x..x.x.x..x.x.' } },
    { name: 'Rayado', kind: 'drums', kit: 'percu', fx: { room: 0.1 }, parts: { rayado: '................ ........x...x.x.', rayado2: '................ ..........x...x.', claves: 'x..x..x...x.x...' } },
    { name: 'Palmas', kind: 'drums', kit: 'ocho', fx: { room: 0.25 }, parts: { palmas: '....x.......x... ....x.......x.xx', aro: 'x.xx.xx.x.xx.xx.' } },
    { name: 'Cabasa', kind: 'drums', kit: 'percu', parts: { cabasa: 'x.xxx.xxx.xxx.xx', cajachina: '......x......x..' } },
  ],
  bajo: [
    { name: 'Octavas', kind: 'bass', sound: 'bajosinte', gate: 0.7, line: '1.1.8.1.1.1.8.7. 1.1.8.1.1.5.7.8.' },
    { name: '808', kind: 'bass', sound: 'bajo808', line: '1-1-......1-.1-. 1-1-...5..1-....' },
    { name: 'Gordo', kind: 'bass', sound: 'bajogordo', gate: 0.8, line: '1.....1.8...7.5. 1.....1.8.7.5.7.' },
    { name: 'Ácido', kind: 'bass', sound: 'acido', gate: 0.6, fx: { high: 3200 }, line: '1.81.18.1.81.187 1.81.18.1.5.7.8.' },
  ],
  acordes: [
    { name: 'Cuerdas', kind: 'chords', sound: 'cuerdas', color: 0, voices: 4, center: 67, fx: { chorus: true, room: 0.3 }, line: 'x---------------' },
    { name: 'Ráfaga', kind: 'chords', sound: 'stab', color: 1, voices: 4, center: 62, gate: 0.6, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.15 } }, line: 'x.....x......... x.....x...x.....' },
    { name: 'Nube', kind: 'chords', sound: 'colchon', color: 1, voices: 4, center: 62, fx: { chorus: true, room: 0.3 }, line: 'x-------x-------' },
    { name: 'Arpegio', kind: 'chords', sound: 'pluck', color: 1, voices: 4, center: 69, gate: 0.6, fx: { echo: { steps: 3, feedback: 0.3, mix: 0.2 } }, line: '1.2.3.4.5.4.3.2.' },
  ],
  melodia: [
    { name: 'Orquesta', kind: 'melody', sound: 'orquesta', center: 60, fx: { room: 0.2 }, line: '0-....0-0-....3- ................ 0-....0-0-....4- 3-....1---......' },
    { name: 'Cencerros', kind: 'melody', sound: 'cencerro', center: 72, line: '0.0.3.0.4.3.1.3. 0.0.3.0.5.4.3.1. 0.0.3.0.4.3.1.3. 0.0.1.3.4.3.1.0.' },
    { name: 'Del espacio', kind: 'melody', sound: 'solista', center: 72, fx: { echo: { steps: 3, feedback: 0.35, mix: 0.25 }, room: 0.2 }, line: '0---3---4---7--- 5-------4------- 3---5---6---8--- 7-------4-------' },
    { name: 'Videojuego', kind: 'melody', sound: 'pluck', center: 72, gate: 0.5, gain: -1, fx: { high: 5200, echo: { steps: 2, feedback: 0.3, mix: 0.2 } }, line: '0.3.4.5...5.4.3. 0.3.4.5...4.3... 3.4.5.7...5.4.3. 0.1.3.4.5.7.8...' },
  ],
  voz: [
    { name: 'Robot', kind: 'melody', sound: 'robot', center: 57, gate: 0.85, fx: { room: 0.15 }, line: '0.0.0-3-..4-3-1- 0.0.0---........ 0.0.0-3-..4-5-4- 3-1-0---........' },
    { name: 'Coro robot', kind: 'chords', sound: 'robot', color: 0, voices: 3, center: 60, gate: 0.9, fx: { chorus: true, room: 0.2 }, line: 'x-----x-x-------' },
    { name: 'Rock it', kind: 'taps', bars: 4, gain: -1, hits: [{ step: 0, sample: 'rockit' }, { step: 24, sample: 'fresco' }, { step: 48, sample: 'breakit' }] },
  ],
};
