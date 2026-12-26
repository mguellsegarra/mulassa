// The ranking line (src/ui/select-standings.js rankText): one wording everywhere.
import assert from 'node:assert/strict';
import { rankText } from '../../src/ui/select-standings.js';

assert.equal(rankText({ pos: 18, total: 46 }, 'Tardor 2026'), 'Posició 18 de 46 · Tardor 2026');
assert.equal(rankText({ pos: null, total: 46 }, 'Tardor 2026'), 'Classificació · 46 participants', 'no row of yours: how many play');
assert.equal(rankText({ pos: null, total: 1 }), 'Classificació · 1 participant');
assert.equal(rankText({ pos: null, total: null, rows: [] }), 'Classificació · encara buida');
assert.equal(rankText(null), 'Classificació', 'not answered yet (or offline): the name alone');
assert.match(rankText({ pos: 3, total: 1200 }), /^Posició 3 de 1\.200 · (Hivern|Primavera|Estiu|Tardor) \d{4}$/, 'the open season by default');
console.log('selector standings rankText ok');
