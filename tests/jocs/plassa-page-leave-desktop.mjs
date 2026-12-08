// { desktop: false } (Pixel Fire): a computer never pauses a run or stops its sound for another tab or window; a touch
// device still does, and a game without the option pauses everywhere (packages/plassa/src/page-leave.js, page-audio.js).
import assert from 'node:assert/strict';

let coarse = false, on = {};
Object.assign(globalThis, {
  matchMedia: q => ({ matches: q.includes('coarse') && coarse }),
  addEventListener: (type, fn) => (on[type] ??= []).push(fn),
  document: { hidden: true, hasFocus: () => false, addEventListener: (type, fn) => (on[type] ??= []).push(fn) },
});
const { onPageLeave, onPageReturn } = await import('../../packages/plassa/src/page-leave.js');
const { createPageAudio } = await import('../../packages/plassa/src/page-audio.js');

const leaves = (opts, touch) => {
  coarse = touch; on = {};
  let n = 0;
  onPageLeave(() => n++, opts);
  for (const type of ['visibilitychange', 'blur']) for (const fn of on[type] ?? []) fn({ type, target: globalThis });
  return n;
};
assert.equal(leaves({ desktop: false }, false), 0, 'desktop: another tab or window does not pause');
assert.equal(leaves({ desktop: false }, true), 2, 'touch: hidden and blur pause');
assert.equal(leaves(undefined, false), 2, 'default: pauses on desktop too');

const hushes = touch => {
  coarse = touch; on = {};
  const gain = { cancelScheduledValues() {}, setTargetAtTime() {} };
  const ctx = { state: 'running', currentTime: 0, suspend: () => Promise.resolve() };
  createPageAudio(ctx, { gain }, { hearing: () => true, desktop: false });
  return ['visibilitychange', 'blur'].some(t => on[t]?.length);
};
assert.equal(hushes(false), false, 'desktop: the sound goes on in another tab');
assert.equal(hushes(true), true, 'touch: the sound stops on leaving');
// onPageReturn (Pixel Fire goes on by itself after a leave): only once the page is shown and focused again
const returns = (hidden, focus) => {
  on = {}; Object.assign(document, { hidden, hasFocus: () => focus });
  let n = 0;
  onPageReturn(() => n++);
  for (const type of ['visibilitychange', 'focus', 'pageshow']) for (const fn of on[type] ?? []) fn({ type });
  return n;
};
assert.equal(returns(true, false), 0, 'still away: no return');
assert.equal(returns(false, false), 0, 'shown but another window has focus: no return');
assert.equal(returns(false, true), 3, 'shown and focused: back');
console.log('plassa page-leave desktop OK');
