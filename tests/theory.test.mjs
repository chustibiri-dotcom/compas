import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, MOODS, keyName, chordTones, voicings, melodyNote, bassNote, scaleAt } from '../js/theory.js';

const pc = (n) => ((n % 12) + 12) % 12;

test('hay doce tonos y cada aire tiene cuatro acordes', () => {
  assert.equal(KEYS.length, 12);
  for (const mood of Object.values(MOODS)) assert.equal(mood.chords.length, 4, mood.name);
});

test('el nombre del tono dice si es menor', () => {
  assert.equal(keyName(9, 'melancolico'), 'La m');
  assert.equal(keyName(0, 'alegre'), 'Do');
});

test('en La melancólico los acordes son La m, Fa, Do y Sol', () => {
  const names = [0, 1, 2, 3].map((bar) => chordTones(9, 'melancolico', bar, 0).map(pc));
  assert.deepEqual(names, [[9, 0, 4], [5, 9, 0], [0, 4, 7], [7, 11, 2]]);
});

test('la progresión se repite cada cuatro compases', () => {
  assert.deepEqual(chordTones(3, 'suave', 6, 2), chordTones(3, 'suave', 2, 2));
});

test('cada nota de cada acorde pertenece a la escala de ese compás', () => {
  for (const [id] of Object.entries(MOODS)) for (let bar = 0; bar < 4; bar++) {
    const scale = scaleAt(0, id, bar);
    for (const n of chordTones(0, id, bar, 2)) assert.ok(scale.includes(pc(n)), `${id} compás ${bar + 1}: ${pc(n)} no está en ${scale}`);
  }
});

test('los acordes se enlazan con poco movimiento y sin salirse de su zona', () => {
  for (const mood of Object.keys(MOODS)) for (const key of [0, 4, 9, 11]) for (const color of [0, 1, 2]) {
    const v = voicings(key, mood, { color, voices: 4, center: 60 });
    assert.equal(v.length, 4);
    v.forEach((notes, bar) => {
      assert.equal(notes.length, 4);
      const tones = chordTones(key, mood, bar, color).map(pc);
      for (const n of notes) assert.ok(tones.includes(pc(n)), `${mood} ${key} ${color}: nota ajena`);
      assert.ok(tones.includes(pc(chordTones(key, mood, bar, 0)[1])) && notes.map(pc).includes(pc(chordTones(key, mood, bar, 0)[1])), 'falta la tercera');
      assert.ok(notes[0] >= 48 && notes[3] <= 74, `fuera de zona: ${notes}`);
      for (let i = 1; i < 4; i++) assert.ok(notes[i] > notes[i - 1], 'desordenado');
      if (bar) assert.ok(notes.reduce((s, n, i) => s + Math.abs(n - v[bar - 1][i]), 0) <= 16, `salto grande en ${mood} ${key}: ${v[bar - 1]} → ${notes}`);
    });
  }
});

test('con más voces que notas se dobla alguna, y con menos queda la tercera', () => {
  assert.equal(voicings(0, 'alegre', { color: 0, voices: 5, center: 60 })[0].length, 5);
  const shell = voicings(0, 'suave', { color: 1, voices: 2, center: 60 })[0].map(pc);
  assert.deepEqual([...shell].sort((a, b) => a - b), [0, 5]); // re menor 7: fa y do
});

test('la melodía usa la escala de cinco notas y no se va de octava al cambiar de tono', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((d) => melodyNote(d, { key: 9, mood: 'melancolico', bar: 0, center: 72 })), [69, 72, 74, 76, 79, 81]);
  assert.equal(melodyNote(-1, { key: 9, mood: 'melancolico', bar: 0, center: 72 }), 67);
  for (let key = 0; key < 12; key++) assert.ok(Math.abs(melodyNote(0, { key, mood: 'alegre', bar: 0, center: 72 }) - 72) <= 6);
});

test('las notas fuertes de la melodía caen siempre en una nota del acorde', () => {
  for (const mood of Object.keys(MOODS)) for (let key = 0; key < 12; key++) for (let bar = 0; bar < 4; bar++) {
    const tones = chordTones(key, mood, bar, 1).map(pc);
    for (let d = -5; d < 10; d++) {
      const n = melodyNote(d, { key, mood, bar, center: 72, strong: true }), free = melodyNote(d, { key, mood, bar, center: 72 });
      assert.ok(tones.includes(pc(n)), `${mood} ${key} compás ${bar + 1} grado ${d}`);
      assert.ok(Math.abs(n - free) <= 2, 'se ha movido demasiado');
      assert.ok(scaleAt(key, mood, bar).includes(pc(free)), 'la nota de paso no es de la escala');
    }
  }
});

test('el bajo toca la raíz del acorde en su zona y conoce las demás notas', () => {
  const at = (token, bar = 0) => bassNote(token, { key: 9, mood: 'melancolico', bar });
  assert.equal(at('1'), 33);            // La
  assert.equal(at('1', 1), 29);         // Fa
  assert.equal(at('8'), 45);
  assert.equal(at('5'), 40);
  assert.equal(at('l'), 28);            // quinta por debajo
  assert.equal(at('3'), 36);
  assert.equal(at('7'), 43);
  assert.equal(at('a'), 28);            // medio tono por debajo de la raíz siguiente
  assert.equal(at('A'), 30);
  for (let key = 0; key < 12; key++) { const n = bassNote('1', { key, mood: 'fiesta', bar: 0 }); assert.ok(n >= 28 && n < 40); }
});

test('hay aires para cada clase de hip hop', () => {
  const chords = (mood, color = 0) => [0, 1, 2, 3].map((bar) => chordTones(0, mood, bar, color).map(pc));
  assert.deepEqual(chords('nocturno'), [[0, 3, 7], [5, 8, 0], [2, 5, 8], [7, 11, 2]], 'Do m, Fa m, Re semidisminuido y Sol');
  assert.deepEqual(chords('calido'), [[5, 9, 0], [4, 7, 11], [2, 5, 9], [0, 4, 7]], 'Fa, Mi m, Re m y Do');
  assert.deepEqual(chords('futuro'), [[0, 3, 7], [0, 3, 7], [8, 0, 3], [10, 2, 5]], 'Do m dos veces, La♭ y Si♭');
  assert.deepEqual(chords('peligro'), [[0, 3, 7], [0, 3, 7], [1, 5, 8], [7, 11, 2]], 'Do m dos veces, Re♭ y Sol');
  assert.deepEqual(chords('hipnotico'), [[0, 3, 7], [0, 3, 7], [0, 3, 7], [8, 0, 3]], 'Do m tres veces y La♭');
  assert.equal(new Set(Object.values(MOODS).map((m) => m.name)).size, Object.keys(MOODS).length);
});

test('una melodía puede usar las siete notas de la escala, con la sensible donde toca', () => {
  const at = (d, bar = 0, mood = 'oscuro') => melodyNote(d, { key: 9, mood, bar, center: 72, notes: 7 });
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((d) => at(d)), [69, 71, 72, 74, 76, 77, 79, 81]);
  assert.equal(at(-1), 67); assert.equal(at(-1, 3), 68, 'sobre el Mi mayor, sol sostenido');
  assert.equal(at(1, 2, 'peligro'), 70, 'sobre el segundo rebajado, si bemol');
});
