// Own file: endlessHints() flips a module flag for the rest of the process.
import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreHints, requestHint, endlessHints, hintView } from '../../src/jocs/games/alquimia/hints.js';

test('dev hosts keep hints free past the free start, even from a spent store', () => {
  endlessHints();
  let s = restoreHints(JSON.stringify({ credits: 0, nextAt: 9e15, lastSeen: 0, introDone: true, pair: null }), 1, 200);
  assert.equal(hintView(s, 1).free, true);
  for (let i = 0; i < 5; i++) {
    const r = requestHint({ ...s, pair: null }, ['foc', 'aigua'], 1, 200);
    assert.equal(r.status, 'free');
    s = r.state;
  }
});
