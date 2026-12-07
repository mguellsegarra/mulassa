import test from 'node:test';
import assert from 'node:assert/strict';

// a stand-in body that keeps what is appended, and an element with the few things the cover sets
const el = () => ({ hidden: false, className: '', set innerHTML(v) { this.p = { textContent: '' }; }, querySelector() { return this.p; }, setAttribute() {} });
const body = [];
globalThis.document = { createElement: el, body: { append: (n) => body.push(n) } };
const { createLoadingCover } = await import('../../packages/plassa/src/loading-cover.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// A quick load must not blink the sheet; a slow one shows it until hide(), and a hide() before the delay cancels it
test('the loading sheet shows only for a slow load', async () => {
  const cover = createLoadingCover('Carregant…', { delay: 30 }), node = body.at(-1);
  assert.equal(node.hidden, true);
  assert.equal(node.p.textContent, 'Carregant…');
  cover.show(); await wait(10);
  assert.equal(node.hidden, true, 'the sheet shows before the delay');
  cover.hide(); await wait(40);
  assert.equal(node.hidden, true, 'a quick load blinked the sheet');
  cover.show(); await wait(45);
  assert.equal(node.hidden, false, 'a slow load shows nothing');
  cover.hide();
  assert.equal(node.hidden, true);
});
