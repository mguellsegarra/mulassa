// Regression test: browser extensions that proxy EventTarget.prototype.addEventListener assuming a DOM Node
// (`element.nodeName.toLowerCase()`) throw on non-Node EventTargets like VisualViewport. keyboard-room.js must
// not abort module evaluation (which breaks /tap/ boot and mini-game settings), and must still attach surviving events.
import assert from 'node:assert/strict';

const stubDoc = {
  documentElement: {
    clientHeight: 800,
    toggleAttribute() {},
    style: { setProperty() {} },
  },
  activeElement: null,
};
globalThis.document = stubDoc;
globalThis.addEventListener = () => {};

// Case 1: extension throws on 'scroll' only -> 'resize' still registers and module init succeeds
const seen = [];
globalThis.visualViewport = {
  addEventListener(type) {
    if (type === 'scroll') throw new TypeError("undefined is not an object (evaluating 'element.nodeName.toLowerCase')");
    seen.push(type);
  },
};
await import('../../src/ui/keyboard-room.js?case=scroll');
assert.deepEqual(seen, ['resize'], 'resize listener attaches even when scroll throws');

// Case 2: extension throws on every VisualViewport event -> module init still succeeds
globalThis.visualViewport = {
  addEventListener() {
    throw new TypeError("undefined is not an object (evaluating 'element.nodeName.toLowerCase')");
  },
};
await import('../../src/ui/keyboard-room.js?case=all');

console.log('keyboard-room: resilient to broken EventTarget.addEventListener hooks ok');
