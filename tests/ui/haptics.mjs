// platform/haptics.js, shared by the game's pad and Mulassa Pop: Android gets each kind's pattern, an iPhone as many
// ticks of the hidden switch, 100 ms apart, inside the tap that asked for them.
import test from 'node:test';
import assert from 'node:assert/strict';

let clicks = 0;
const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, click: () => { clicks += 1; } });
globalThis.document = { createElement: el, body: { appendChild() {} } };
const buzz = [];
Object.defineProperty(globalThis, 'navigator', { value: { vibrate: p => buzz.push(p) }, configurable: true, writable: true });
const { haptic, hushHaptics } = await import('../../src/platform/haptics.js');

test('Android: one call with the kind\'s pattern, the blast the longest', () => {
  for (const kind of ['tap', 'hit', 'miss', 'big', 'boom']) haptic(kind);
  assert.equal(buzz.length, 5);
  assert.deepEqual(buzz.slice(0, 2), [8, 15]);
  const span = p => [p].flat().reduce((a, b) => a + b, 0);
  assert.ok(buzz.slice(0, 4).every(p => span(p) < span(buzz[4])));
  assert.equal(clicks, 0);
});

test('iPhone: the switch ticks once for a tap, twice for a miss, four times for the blast', async () => {
  globalThis.navigator = {};
  for (const [kind, ticks] of [['hit', 1], ['miss', 2], ['boom', 4]]) {
    clicks = 0;
    haptic(kind);
    assert.equal(clicks, 1, `${kind}: the first tick inside the tap`);
    await new Promise(go => setTimeout(go, ticks * 100 + 20));
    assert.equal(clicks, ticks, kind);
  }
});

test("the app's linked page: Pixel Flow's kinds name their preset, with a length for builds that don't know presets", () => {
  const sent = [];
  globalThis.window = { webkit: { messageHandlers: { vibrate: { postMessage: m => sent.push(m) } } } };
  globalThis.navigator = { vibrate: p => buzz.push(p) };
  buzz.length = 0; clicks = 0;
  haptic('shoot'); haptic('win'); haptic('tap');
  assert.deepEqual(sent, [{ at: 0, ms: 5, preset: 'rigid' }, { at: 0, ms: 10, preset: 'success' }]);
  assert.deepEqual(buzz, [8], 'a kind without a preset keeps navigator.vibrate');
  delete globalThis.window;
});

test('a hushed replay buzzes nothing, and haptics come back after it', () => {
  globalThis.window = {}; // a browser, not the app
  globalThis.navigator = { vibrate: p => buzz.push(p) };
  buzz.length = 0;
  hushHaptics(true); haptic('shoot'); haptic('press');
  assert.deepEqual(buzz, []);
  hushHaptics(false); haptic('shoot');
  assert.deepEqual(buzz, [5]);
  delete globalThis.window;
});
