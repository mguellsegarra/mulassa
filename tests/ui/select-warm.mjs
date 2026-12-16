// The selector's rehearsal under the page cover (src/ui/select-warm.js): once, at least its time, let go when never smooth.
import assert from 'node:assert/strict';
import { rehearseSelect, selectRehearsing, selectEntry } from '../../src/ui/select-warm.js';
assert(!selectRehearsing(), 'nothing before the cover asks');
assert.equal(rehearseSelect(1000, true, true), false, 'the first ask starts it'); assert(selectRehearsing());
assert.equal(rehearseSelect(1800, true, true), false, 'smooth, but its time is not up');
assert.equal(rehearseSelect(2400, false, true), false, 'its time up, still stuttering: it waits');
assert.equal(rehearseSelect(2500, true, true), true, 'smooth again: over'); assert(!selectRehearsing());
assert.equal(rehearseSelect(9000, true, true), true, 'once only');
{ // a home with more screens: one after another, each once the frames run smooth, or at its limit
  const warm = await import('../../src/ui/select-warm.js?screens');
  warm.rehearsalScreens(3); warm.rehearseSelect(0, true, true); assert.equal(warm.rehearsalScreen(), 0);
  assert.equal(warm.rehearseSelect(950, true, true), false, 'the first screen over: the next one'); assert.equal(warm.rehearsalScreen(), 1);
  assert.equal(warm.rehearseSelect(1300, false, true), false); assert.equal(warm.rehearsalScreen(), 1, 'stuttering: it waits');
  assert.equal(warm.rehearseSelect(1900, false, true), false); assert.equal(warm.rehearsalScreen(), 2, 'never smooth: let go at its limit');
  assert.equal(warm.rehearseSelect(2250, true, true), true, 'the last one over: the cover lifts'); assert(!warm.selectRehearsing());
}
{ // the player taps through a debug flow: the rehearsal ends at once, whatever screen it is on
  const warm = await import('../../src/ui/select-warm.js?leaves');
  warm.rehearsalScreens(3); warm.rehearseSelect(0, true, true);
  assert.equal(warm.rehearseSelect(10, true, false), true);
}
{ // the first real opening does not fade in: data-cut for its first two frames, once
  const attrs = new Set(), frames = [], root = { setAttribute: k => attrs.add(k), removeAttribute: k => attrs.delete(k) };
  const doc = { getElementById: () => root }, win = { requestAnimationFrame: f => frames.push(f) };
  selectEntry(doc, win); assert(attrs.has('data-cut'), 'cut on the first opening');
  frames.shift()(); assert(attrs.has('data-cut'), 'kept through its first paint'); frames.shift()(); assert(!attrs.has('data-cut'), 'gone after: later openings fade as before');
  selectEntry(doc, win); assert(!attrs.has('data-cut') && !frames.length, 'once only');
}
console.log('select rehearsal ok');
