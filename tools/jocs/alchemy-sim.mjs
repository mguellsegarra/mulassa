// Copies Mulassa Alchemy's recipes, rules and progress constants into the alchemy-score Edge Function:
// the server verifies every reported discovery with these very files.
// Run after changing any of them (tests/jocs/alchemy-verify.mjs fails until the copies match). Usage: node tools/jocs/alchemy-sim.mjs
import { copyFileSync, mkdirSync } from 'node:fs';
export const ALCHEMY_SIM = ['other-ways.js', 'recipes.js', 'rules.js', 'chain.js', 'progress-record.js', 'progress-log.js'];
const from = new URL('../../src/jocs/games/alquimia/', import.meta.url);
const to = new URL('../../supabase/functions/alchemy-score/sim/', import.meta.url);
if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(to, { recursive: true });
  for (const f of ALCHEMY_SIM) copyFileSync(new URL(f, from), new URL(f, to));
}
