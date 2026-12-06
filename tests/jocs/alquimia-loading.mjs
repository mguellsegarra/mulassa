// Mulassa Alchemy's page (jocs/alchemy/index.html) holds its boot screen until the menu's painting is in (main.js): every
// painting the menu shows is preloaded and exists. A renamed or moved picture would otherwise keep the boot screen waiting
// for a 404 until its timeout, and the menu half drawn. (The boot screen itself is Plassa's: tests/jocs/shared-base.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync('jocs/alchemy/index.html', 'utf8'), css = readFileSync('src/jocs/games/alquimia/style.css', 'utf8');
const preloaded = [...html.matchAll(/<link rel="preload" href="([^"]+)" as="image"/g)].map(m => m[1]);
const menuArt = [...css.matchAll(/\.alq-menu \{[^}]*url\(([^)]+)\)/g)].map(m => m[1]);

test("every menu painting is preloaded, and every preload exists", () => {
  assert.equal(menuArt.length, 2, 'portrait and landscape');
  for (const url of menuArt) assert(preloaded.includes(url), `${url} is preloaded`);
  for (const url of preloaded) assert(existsSync(`public${url}`), `${url} exists in public/`);
  for (const font of [...html.matchAll(/<link rel="preload" href="([^"]+)" as="font"/g)].map(m => m[1])) assert(existsSync(`public${font}`), `${font} exists`);
});
