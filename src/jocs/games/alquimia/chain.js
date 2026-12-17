// A derivation chain for a set of found elements: what the server verifies and the log replays (progress-log.js).
// Copied into supabase/functions/alchemy-score/sim/ by tools/jocs/alchemy-sim.mjs with the other rule files.
import { BASE, RECIPES } from './recipes.js';

const ALL_SET = new Set([...BASE, ...RECIPES.map(r => r[2])]);

// Builds a valid derivation chain [[a, b, r], ...] from BASE (or initialKnown) covering every reachable id in foundIds.
export function reconstructSteps(foundIds, recipes = RECIPES, initialKnown = BASE) {
  const known = new Set(initialKnown);
  const target = new Set((Array.isArray(foundIds) ? foundIds : []).filter(id => ALL_SET.has(id) && !known.has(id)));
  const steps = [];
  let grew = true;
  while (grew && target.size) {
    grew = false;
    for (const [a, b, r] of recipes) {
      if (!target.has(r) || known.has(r) || !known.has(a) || !known.has(b)) continue;
      steps.push([a, b, r]);
      known.add(r);
      target.delete(r);
      grew = true;
    }
  }
  return steps;
}
