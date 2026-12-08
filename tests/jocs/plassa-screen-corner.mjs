import test from 'node:test';
import assert from 'node:assert/strict';
import { cornerRadius } from '../../packages/plassa/src/screen-corner.js';

// The corner buttons beside a notch sit on the screen corner's arc, so the radius must be the phone's own, in either
// orientation, with the top inset telling apart the models that share a screen size.
test('the screen corner radius comes from the phone model', () => {
  assert.equal(cornerRadius(393, 852, 59), 55, 'iPhone 15 / 16');
  assert.equal(cornerRadius(852, 393, 59), 55, 'the same phone turned');
  assert.equal(cornerRadius(375, 812, 44), 39, 'iPhone X');
  assert.equal(cornerRadius(375, 812, 50), 44, 'iPhone 13 mini, same size as the X');
  assert.equal(cornerRadius(414, 896, 48), 41.5, 'iPhone 11');
  assert.equal(cornerRadius(500, 1000, 51), 51, 'an unknown phone falls back to its top inset');
});
