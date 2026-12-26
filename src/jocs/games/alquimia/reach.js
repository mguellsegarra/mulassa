import { BASE, RECIPES } from './recipes.js';

const known = new Set([...BASE, ...RECIPES.map(r => r[2])]);

// The collection, first, and everything its next mix can make: the icons worth fetching now (icons.js).
export function inReach(found) {
  const have = new Set([...BASE, ...found.filter(id => known.has(id))]);
  return [...new Set([...have, ...RECIPES.filter(([a, b]) => have.has(a) && have.has(b)).map(r => r[2])])];
}
