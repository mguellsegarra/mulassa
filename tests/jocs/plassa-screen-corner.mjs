import test from 'node:test';
import assert from 'node:assert/strict';
import { cornerRadius, cutoutReach } from '../../packages/plassa/src/screen-corner.js';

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

// Android's app sends where the camera is: a hole in a corner moves that corner's button in, one in the middle lowers
// the level's number, and nothing else moves.
test('the camera cutout is sorted by where it sits', () => {
  assert.deepEqual(cutoutReach([[0, 0, 52, 52]], 412), { l: 52, r: 0, c: 0 }, 'a hole in the top left corner');
  assert.deepEqual(cutoutReach([[370, 0, 412, 40]], 412), { l: 0, r: 42, c: 0 }, 'a hole in the top right corner');
  assert.deepEqual(cutoutReach([[190, 0, 222, 40]], 412), { l: 0, r: 0, c: 40 }, 'a small hole in the middle');
  assert.deepEqual(cutoutReach([[100, 0, 312, 66]], 412), { l: 0, r: 0, c: 66 }, 'a wide notch');
  assert.deepEqual(cutoutReach([], 412), { l: 0, r: 0, c: 0 }, 'no cutout');
});
