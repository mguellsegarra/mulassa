import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE, RECIPES } from '../../src/jocs/games/alquimia/recipes.js';
import { rulesFor } from '../../src/jocs/games/alquimia/rules.js';
import { readFileSync } from 'node:fs';
const ca = JSON.parse(readFileSync(new URL('../../src/jocs/games/alquimia/locales/ca.json', import.meta.url), 'utf8'));
import { SOURCES } from '../../src/jocs/games/alquimia/sources.js';

test('every pair is unambiguous and every named element can be discovered from the base', () => {
  const pairs = new Set(), rules = rulesFor(), found = new Set(BASE);
  for (const [a, b] of RECIPES) {
    const key = [a, b].sort().join('|');
    assert(!pairs.has(key), `duplicate recipe: ${key}`);
    pairs.add(key);
    assert(rules.all.includes(a) && rules.all.includes(b), `unknown ingredient: ${key}`);
  }
  let previous;
  do {
    previous = found.size;
    for (const [a, b, result] of RECIPES) if (found.has(a) && found.has(b)) found.add(result);
  } while (found.size !== previous);
  assert.deepEqual(rules.all.filter(id => !found.has(id)), []);
  for (const id of rules.all) assert(ca[`item.${id}`], `missing name: ${id}`);
});

test('each curiosity has a source, and each source belongs to a curiosity', () => {
  for (const key of Object.keys(ca).filter(k => k.startsWith('fact.'))) assert.match(SOURCES[key.slice(5)] ?? '', /^https:\/\//, `missing source: ${key.slice(5)}`);
  for (const id of Object.keys(SOURCES)) assert(ca[`fact.${id}`], `orphan source: ${id}`);
});

test('curiosities are short card text, so they drop the closing full stop', () => {
  const stops = Object.keys(ca).filter(k => k.startsWith('fact.') && /[^.]\.$/.test(ca[k]));
  assert.deepEqual(stops, []);
});

test('approved recipes and the book prefer the intuitive calçot combinations', () => {
  const rules = rulesFor();
  assert.equal(rules.mix(BASE, 'brasa', 'aigua').result, 'vapor');
  assert.equal(rules.mix(BASE, 'vent', 'foc').result, 'fum');
  assert.equal(rules.mix(BASE, 'perles', 'persona').result, 'alcaldessa');
  assert.deepEqual(rules.ingredientsOf('calcot'), ['ceba', 'terra']);
  assert.deepEqual(rules.ingredientsOf('calcotada'), ['calcot', 'foc']);
});

test("the tester's notes: the book and the hints show the new recipes, not the ones they replaced", () => {
  const rules = rulesFor();
  assert.deepEqual(rules.ingredientsOf('ferro'), ['foguera', 'pedra']); // appended at the end, Pedra + Brasa (wave 7) won
  assert.deepEqual(rules.ingredientsOf('llum'), ['fanal', 'llamp']);
  assert.deepEqual(rules.ingredientsOf('animal'), ['celula', 'terra']);
  assert.deepEqual(rules.ingredientsOf('colla'), ['persona', 'poble']);
  assert.equal(rules.mix(BASE, 'foc', 'terra').result, null); // note 10: no longer Pedra
});
