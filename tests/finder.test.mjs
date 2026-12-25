import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinder } from '../js/finder.js';

const spy = () => { const asked = [], bank = (name) => async (query, options) => { asked.push([name, query, options.key ?? null, options.signal]); return { sounds: [], more: false }; }; return { asked, banks: { searchFreesound: bank('freesound'), searchOpenverse: bank('openverse'), searchCommons: bank('wikimedia') } }; };

test('se busca en inglés, y para un loop se pide que sea un loop', async () => { const { asked, banks } = spy(), finder = createFinder({ getKey: () => 'k', banks }), { sections } = finder.search('congas', { loop: true }); assert.deepEqual(sections.map((s) => [s.id, s.auto]), [['freesound', true], ['wikimedia', true]]); await sections[0].load(1); await sections[1].load(1); assert.equal(asked[0][1], 'congas loop'); assert.equal(asked[0][2], 'k'); assert.equal(asked[1][1], 'congas', 'Wikimedia apenas tiene loops: se busca sin más'); });
test('sin clave de Freesound las pocas búsquedas gratis solo se gastan si se pide', () => { const { sections } = createFinder({ getKey: () => '', banks: spy().banks }).search('perro'); assert.deepEqual(sections.map((s) => [s.id, s.auto]), [['openverse', false], ['wikimedia', true]]); });
test('una búsqueda nueva deja la anterior', async () => { const { asked, banks } = spy(), finder = createFinder({ getKey: () => '', banks }); await finder.search('a').sections[1].load(1); finder.search('b'); assert.equal(asked[0][3].aborted, true); });
