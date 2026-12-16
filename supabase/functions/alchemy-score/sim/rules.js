import { BASE, RECIPES, VALLS } from './recipes.js';

// One open list: every recipe exists from the start. An element can have several recipes.
export function rulesFor(recipes = RECIPES) {
  const all = [...new Set([...BASE, ...recipes.map(r => r[2])])];
  const valls = all.filter(id => VALLS.has(id)), general = all.filter(id => !VALLS.has(id));
  const outputsOf = new Map();
  for (const [a, b, r] of recipes) {
    if (!outputsOf.has(a)) outputsOf.set(a, new Set());
    if (!outputsOf.has(b)) outputsOf.set(b, new Set());
    outputsOf.get(a).add(r);
    outputsOf.get(b).add(r);
  }
  return {
    all, general, valls,
    // Elements in found whose every recipe already yields something found (Valls results stay open so they aren't hidden).
    exhausted(found) {
      const owned = new Set(found), done = new Set();
      for (const id of found) {
        const outs = outputsOf.get(id);
        if (!outs || [...outs].every(r => owned.has(r))) done.add(id);
      }
      return done;
    },
    // How far along: the rest of the world, and Valls apart.
    progress: found => ({ general: found.filter(id => !VALLS.has(id)).length, valls: found.filter(id => VALLS.has(id)).length }),
    // Mixing never loses anything: at worst nothing happens.
    mix(found, a, b) {
      const result = recipes.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2];
      return { result: result ?? null, isNew: !!result && !found.includes(result) };
    },
    // Two things the player owns that would make something new, to get a child unstuck.
    // The rest of the world first: a hint is never spent on a Valls extra while something general is left.
    hint(found) {
      const open = recipes.filter(([a, b, r]) => found.includes(a) && found.includes(b) && !found.includes(r));
      return (open.find(([, , r]) => !VALLS.has(r)) ?? open[0])?.slice(0, 2) ?? null;
    },
    // What finding id (already in found) completes: the milestone's key and, when the other half isn't done, what is left
    milestone(found, id) {
      const got = { general: found.filter(i => !VALLS.has(i)).length, valls: found.filter(i => VALLS.has(i)).length }, leftG = general.length - got.general, leftV = valls.length - got.valls;
      if (!leftG && !leftV) return { key: 'complete' };
      if (!VALLS.has(id)) return leftG ? null : { key: 'allGeneral', left: { key: 'missingValls', count: leftV } };
      if (got.valls === 1) return { key: 'firstValls', count: valls.length };
      return leftV ? null : { key: 'allValls', left: leftG ? { key: 'missingGeneral', count: leftG } : null };
    },
    ingredientsOf: id => recipes.find(r => r[2] === id)?.slice(0, 2) ?? null,
    // Whatever localStorage holds: keep what still exists, and the base elements always.
    restore(saved) {
      const list = Array.isArray(saved) ? saved.filter(id => all.includes(id)) : [];
      return [...new Set([...BASE, ...list])];
    },
  };
}
