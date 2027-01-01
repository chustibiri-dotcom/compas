// Costa Oeste: bajo de sintetizador que resbala, un silbido de sinte muy agudo y todo el rato sol.
export default {
  id: 'costa', family: 'hiphop', type: 'Costa Oeste', name: 'Hip hop Costa Oeste', about: 'Bajo que resbala y un sinte muy agudo', song: { name: 'Palmeras', bpm: 95, key: 7, mood: 'fiesta', swing: 0.1 },
  bateria: [
    { name: 'Rodando', kind: 'drums', kit: 'costa', parts: { bombo: 'X..x..x...xx.... X..x..x...x..x..', caja: '....X.......X...', palmas: '....X.......X...', charles: 'x.x.x.x.x.x.x.x.', abierto: '................ ..............x.' } },
    { name: 'Brillante', kind: 'drums', kit: 'costa', parts: { bombo: 'X.....xx..x..... X..x..xx..x.....', caja: '....X..o....X... ....X..o.o..X...', charles: 'xoxoxoxoxoxoxoxo' } },
    { name: 'De fiesta', kind: 'drums', kit: 'costa', parts: { bombo: 'X..x...xX..x.... X..x...xX.x...x.', caja: '....X.......X...', palmas: '....X.......X.xx', charles: 'x.xxx.xxx.xxx.xx', ride: 'x...x...x...x...' } },
    { name: 'Chasquidos', kind: 'drums', kit: 'costa', fx: { room: 0.1 }, parts: { bombo: 'X.......x.x..... X..x....x.x.....', aro: '....X.......X...', charles: 'x.x.x.x.x.x.x.x.' } },
  ],
  percusion: [
    { name: 'Pandereta', kind: 'drums', kit: 'percu', parts: { pandereta: 'ooxoooxoooxoooxo', cencerro: 'x.......o....... x.......o...o...' } },
    { name: 'Congas', kind: 'drums', kit: 'percu', parts: { congatapada: 'o...o...o...o...', conga: '..x...xx..x...x.', tumba: '............xx.. ................' } },
    { name: 'Cabasa', kind: 'drums', kit: 'percu', parts: { cabasa: 'x.xxx.xxx.xxx.xx', palmada: '....X.......X...' } },
    { name: 'Triángulo', kind: 'drums', kit: 'percu', gain: -1, fx: { room: 0.25 }, parts: { triangulo: 'x.....o.....o...', shaker: 'o.xoo.xoo.xoo.xo' } },
  ],
  bajo: [
    { name: 'Resbalón', kind: 'bass', sound: 'bajogordo', line: '1-.1..5//8--7-5- 1-.1..5//8---7a-' },
    { name: 'Rebota', kind: 'bass', sound: 'bajogordo', gate: 0.85, line: '1--..11-8-7/5-.. 1--..11-5-6-7-a-' },
    { name: 'Octavas', kind: 'bass', sound: 'bajogordo', gate: 0.7, line: '1.18..181.18.75. 1.18..181.18.5a.' },
    { name: 'Lento', kind: 'bass', sound: 'bajogordo', line: '1-----------5-// 8-------5-//1---' },
  ],
  acordes: [
    { name: 'Clavinete', kind: 'chords', sound: 'clavi', color: 1, voices: 4, center: 60, gate: 0.55, fx: { low: 150, room: 0.1 }, line: '..x.x..x..x.x..x ..x.x..x..x.x.x.' },
    { name: 'Guitarra', kind: 'chords', sound: 'guitarra', color: 2, voices: 4, center: 64, gate: 0.55, strum: 0.004, fx: { low: 260, room: 0.12 }, line: '..k.xk....k.xkx. ..k.xk..k.k.xk..' },
    { name: 'Nube', kind: 'chords', sound: 'colchon', color: 2, voices: 4, center: 67, fx: { chorus: true, high: 3600, room: 0.3 }, line: 'x---------------' },
    { name: 'Eléctrico', kind: 'chords', sound: 'rhodes', color: 2, voices: 4, center: 61, fx: { chorus: true, room: 0.2 }, line: 'x-----x-........ x-----x---x-....' },
  ],
  melodia: [
    { name: 'Gusano', kind: 'melody', sound: 'gusano', center: 73, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.16 }, room: 0.2 }, line: '5-------8-7-6-5- 7-----6-5---3--- 5-------8-7-6-5- 3---4---5-------' },
    { name: 'Piano', kind: 'melody', sound: 'piano', center: 74, harmony: [2], gate: 0.55, fx: { room: 0.15 }, line: '0.0.0.3.0.0.4.3. 0.0.0.4.0.0.3.1. 0.0.0.3.0.0.4.5. 7.5.4.3.4.3.1.0.' },
    { name: 'Gusano alto', kind: 'melody', sound: 'gusano', center: 79, fx: { echo: { steps: 3, feedback: 0.3, mix: 0.18 }, room: 0.25 }, line: '..3-5-----4-3--- ..4-5-----4-1--- ..3-5-----7-5--- 4---3---1-------' },
    { name: 'Saxo', kind: 'melody', sound: 'saxo', center: 67, fx: { room: 0.35 }, line: '3---4-5-------4- 3-1-0-------.... 3---4-5---7-5--- 4-------3-------' },
  ],
  voz: [
    { name: 'Robot', kind: 'melody', sound: 'robot', center: 61, harmony: [2], fx: { chorus: true, room: 0.2 }, line: '..0-0-3-4---3-1- ..0-0-3-1---.... ..0-0-3-4---5-4- 3---1---0-------' },
    { name: 'Coro robot', kind: 'chords', sound: 'robot', color: 0, voices: 3, center: 62, gate: 0.9, gain: -2, fx: { chorus: true, high: 3800, room: 0.3 }, line: 'x---....x-x-.... x---....x---....' },
    { name: 'Vámonos', kind: 'taps', bars: 4, gain: -2, fx: { room: 0.15 }, hits: [{ step: 8, sample: 'letsride' }, { step: 44, sample: 'yeah', level: 0.7, pan: 0.25 }, { step: 60, sample: 'uh', level: 0.6, pan: -0.25 }] },
  ],
};
