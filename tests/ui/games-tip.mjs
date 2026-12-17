// «Més jocs!» beside the games button where the header has room, under it on a narrow phone (games-tip.js).
import assert from 'node:assert/strict';
import { setCatalog } from '../../src/i18n/messages.js';
setCatalog({ 'ui.games.tip': 'Més jocs!' });
import { setupGamesTip } from '../../src/ui/games-tip.js';

function make({ freeLeft, logoRight, innerWidth = 1280, listTop, sw = null }) {
  const tip = { style: { setProperty(k, v) { tip.style[k] = v; } }, offsetWidth: 82, offsetHeight: 40, classList: { on: new Set(), toggle(c, v) { v ? this.on.add(c) : this.on.delete(c); } }, setAttribute() {} };
  const free = { after() {}, checkVisibility: () => true, getBoundingClientRect: () => ({ left: freeLeft, top: 10, width: 44, height: 44, bottom: 54 }) };
  const svg = { getScreenCTM: () => ({ a: 1, e: 12 }), getBBox: () => ({ x: 0, width: logoRight - 12 }) };
  const list = listTop == null ? null : { getBoundingClientRect: () => ({ top: listTop }) };
  const doc = { getElementById: id => (id === 'free' ? free : id === 'hs-body' ? list : null), querySelector: q => (q.includes('.hs-sw') ? sw && { getBoundingClientRect: () => sw } : svg), createElement: () => tip, body: { append() {} } };
  setupGamesTip({ doc, win: { innerWidth } }).update();
  return tip;
}

const wide = make({ freeLeft: 1100, logoRight: 700 });
assert.ok(wide.classList.on.has('games-tip-side'), 'room on the left: beside the button');
assert.equal(wide.style.left, `${1100 - 10 - 82}px`, 'its right edge 10 px from the button (room for the tail)');
assert.equal(wide.style.top, `${10 + 22 - 20}px`, 'centred on the button');

const p393 = make({ freeLeft: 233, logoRight: 135, innerWidth: 393 }); // 393×852: the lettering ends at 135, the button at 233
assert.ok(p393.classList.on.has('games-tip-side'), 'a 393 px phone: on the left of the button, not over the list');

const phone = make({ freeLeft: 215, logoRight: 132, innerWidth: 375 }); // 375×667: the lettering ends at 132
assert.ok(!phone.classList.on.has('games-tip-side'), 'no room beside the lettering: under the button');
assert.equal(phone.style.top, '68px');
assert.equal(phone.style.left, `${237 + 18 - 82}px`, 'opening to the left of the button');
assert.equal(phone.style['--tail'], `${82 - 18}px`, 'its tail near its right end, under the button\'s centre');

const tight = make({ freeLeft: 215, logoRight: 132, innerWidth: 375, listTop: 98 }); // the song list starts 44 px under the button
assert.equal(tight.style.top, '63px', 'lifted to clear the song list, the tail still under the button (54 + 9)');

const sw = { left: 98, right: 354, top: 64, bottom: 112, width: 256, height: 48 }; // «Cançó | Figura» right under the button
assert.equal(make({ freeLeft: 215, logoRight: 132, innerWidth: 375, sw }).hidden, true, 'never over the switch: hidden');
assert.equal(make({ freeLeft: 233, logoRight: 135, innerWidth: 393, sw }).hidden, false, 'beside the button it stays');

{ // shown until the first tap on the games button, then never again (kept across visits)
  const kv = new Map(), store = { get: k => kv.get(k), set: (k, v) => kv.set(k, v) };
  const visit = () => {
    let click = null, made = 0, removed = 0;
    const tip = { style: { setProperty() {} }, offsetWidth: 82, offsetHeight: 40, classList: { toggle() {} }, setAttribute() {}, remove: () => removed++ };
    const free = { after() {}, addEventListener: (t, f) => { if (t === 'click') click = f; }, checkVisibility: () => true, getBoundingClientRect: () => ({ left: 1100, top: 10, width: 44, height: 44, bottom: 54 }) };
    const doc = { getElementById: id => (id === 'free' ? free : null), querySelector: () => null, createElement: () => (made++, tip) };
    const g = setupGamesTip({ store, doc, win: { innerWidth: 1280 } });
    return { g, tap: () => click(), get made() { return made; }, get removed() { return removed; } };
  };
  const first = visit(); first.g.update(); first.g.update();
  assert.equal(first.made, 1, 'shown, as before, until the games are opened');
  first.tap(); assert.equal(first.removed, 1, 'opening the games takes it away');
  first.g.update(); assert.equal(first.made, 1, 'and it does not come back');
  const next = visit(); next.g.update();
  assert.equal(next.made, 0, 'nor on the next visit');
}
console.log('games tip placement and first-tap dismissal ok');
