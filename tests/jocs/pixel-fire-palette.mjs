import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRE, firePalette } from '../../tools/dev/pixel-fire/fire-palette.mjs';

test('a level takes the first fire colours, keeps its light-to-dark order and its hammer wood', () => {
  // near-black, deep red and white: on linear light the deep red is lighter than the near-black
  const p = firePalette({ 2: '#2f2f2f', 7: '#a00d0d', a: '#cccccc', '#': '#8a5a2b' });
  assert.deepEqual(new Set([p[2], p[7], p.a]), new Set(FIRE.slice(0, 3)));
  assert.deepEqual([p[2], p[7], p.a], ['#c8261c', '#ff7a1a', '#ffd43b']);
  assert.equal(p['#'], '#8a5a2b');
});

test('every committed level has distinct fire colours', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../../tools/dev/pixel-fire/pf-levels/', import.meta.url);
  for (const f of readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
    const hex = Object.entries(JSON.parse(readFileSync(new URL(f, dir))).palette).filter(([k]) => k !== '#').map(([, v]) => v);
    assert.ok(hex.every((h) => FIRE.includes(h)) && new Set(hex).size === hex.length, f);
  }
});
