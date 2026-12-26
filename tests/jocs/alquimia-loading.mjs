// Mulassa Alchemy's page (alchemy/index.html) holds its boot screen until the menu's painting is in (main.js): every
// painting the menu shows is preloaded and exists. A renamed or moved picture would otherwise keep the boot screen waiting
// for a 404 until its timeout, and the menu half drawn. (The boot screen itself is Plassa's: tests/jocs/shared-base.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { BASE, RECIPES } from '../../src/jocs/games/alquimia/recipes.js';
import { inReach } from '../../src/jocs/games/alquimia/reach.js';
import tints from '../../src/jocs/games/alquimia/tints.json' with { type: 'json' };

const html = readFileSync('alchemy/index.html', 'utf8'), css = readFileSync('src/jocs/games/alquimia/style.css', 'utf8');
const preloaded = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="image"/g)].map(m => m[1]);
const menuArt = [...css.matchAll(/\.alq-menu \{[^}]*url\(([^)]+)\)/g)].map(m => m[1]);

test('discovery lights cover all the card art without a canvas readback', () => {
  const cards = readdirSync('public/jocs/alchemy/cards').filter(f => f.endsWith('.png')).map(f => f.slice(0, -4));
  assert.deepEqual(Object.keys(tints).sort(), cards.sort(), 'regenerate with tools/jocs/alchemy-tints.py');
  for (const tint of Object.values(tints)) assert.match(tint, /^#[0-9a-f]{6}$/);
  assert.equal(tints.vapor, '#dfe8f2', 'pale light for grey or white art');
});

test('a first visit fetches the icons it can show, not the whole shelf', () => {
  const all = [...new Set([...BASE, ...RECIPES.map(r => r[2])])], first = inReach([]);
  assert(BASE.every(id => first.includes(id)) && first.length < 20, `${first.length} icons on a first visit`);
  for (const [a, b, r] of RECIPES) assert(inReach([a, b]).includes(r), `${r} is ready before ${a} and ${b} are mixed`);
  assert.deepEqual(inReach(all).sort(), [...all].sort(), 'a whole collection has every icon');
  assert(!inReach(['gone']).includes('gone'), 'an element that no longer exists is not fetched');
});

test('the bench rests under an open card', () => {
  assert.match(css, /\.alq-col\[inert\] :is\(\.bub, \.alq-flames\) \{ animation-play-state: paused; \}/);
  assert.doesNotMatch(readFileSync('src/jocs/games/alquimia/main.js', 'utf8'), /requestAnimationFrame\(frame\)/, 'nor does an empty frame loop keep the page awake');
});

test('the page module never awaits at its top level', () => {
  // the built settings chunk imports the entry back, so it only evaluates once the entry has: awaited there, neither ends
  const main = readFileSync('src/jocs/games/alquimia/main.js', 'utf8');
  assert.doesNotMatch(main, /^(?:(?:const|let) [^=\n]+= *)?await\b/m);
});

test("every menu painting is preloaded, and every preload exists", () => {
  assert.equal(menuArt.length, 2, 'portrait and landscape');
  for (const url of menuArt) assert(preloaded.includes(url), `${url} is preloaded`);
  for (const url of preloaded) assert(existsSync(`public${url}`), `${url} exists in public/`);
  for (const font of [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map(m => m[1])) assert(existsSync(`public${font}`), `${font} exists`);
});
