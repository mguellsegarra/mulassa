// Song-card open/close animation under CSS zoom: heights and scroll stay in CSS px so cards never jump at the end.
import assert from 'node:assert/strict';
import { createSongFlip } from '../../src/ui/song-flip.js';

const ZOOM = 1.22;
const makeRow = (id, cssTop, cssHeight, hasBody) => {
  let body = hasBody ? { style: {}, inert: false, remove() { body = null; } } : null;
  const row = {
    dataset: { songId: id },
    cssTop,
    cssHeight,
    style: {},
    getBoundingClientRect() { return { top: this.cssTop * ZOOM, height: this.cssHeight * ZOOM }; },
    querySelector(sel) { return sel === '.hs-song-body' ? body : null; },
    append(el) { body = el; },
  };
  return row;
};

const rows = [
  makeRow('a', 100, 350, true),
  makeRow('b', 458, 100, false),
];
let openRow = rows[0];
const bodyEl = {
  offsetWidth: 540,
  clientHeight: 900,
  scrollHeight: 900,
  scrollTop: 0,
  getBoundingClientRect() { return { top: 100 * ZOOM, width: this.offsetWidth * ZOOM }; },
  querySelectorAll() { return rows; },
  querySelector(sel) { return sel === '.hs-song.on' ? openRow : null; },
  addEventListener() {},
};

const rafs = [];
const win = {
  devicePixelRatio: 1,
  requestAnimationFrame(fn) { rafs.push(fn); return rafs.length; },
  cancelAnimationFrame() {},
};

let settled = 0;
const flip = createSongFlip(win, bodyEl, { onFrame() {}, onSettled() { settled++; } });

const before = flip.capture();
// Switch open card from 'a' (350 -> 100) to 'b' (100 -> 350)
rows[0].cssHeight = 100;
rows[1].cssTop = 208;
rows[1].cssHeight = 350;
rows[1].append({ style: {}, inert: false, remove() {} });
openRow = rows[1];

flip.start(before, 'b');

// First frame must keep CSS px heights (350 and 100), not zoomed screen px (427 and 122)
const h0 = parseFloat(rows[0].style.height);
const h1 = parseFloat(rows[1].style.height);
assert.ok(Math.abs(h0 - 350) < 1, `closing card starts at CSS height ~350, got ${h0}`);
assert.ok(Math.abs(h1 - 100) < 1, `opening card starts at CSS height ~100, got ${h1}`);
assert.ok(Math.abs(h0 + h1 - 450) < 1, `combined height stays ~450, got ${h0 + h1}`);

// Drive to completion: inline heights clear cleanly
let t = 0;
while (flip.running && rafs.length) {
  t += 34;
  rafs.shift()(t);
}
assert.equal(flip.running, false, 'animation finishes');
assert.equal(rows[0].style.height, '', 'closing card clears inline height');
assert.equal(rows[1].style.height, '', 'opening card clears inline height');
assert.ok(settled >= 2, 'onSettled called before and after motion');

console.log('song-flip ok');
