// Regression test: some Safari extensions proxy Element.prototype.append assuming every argument is a DOM Node
// (`element.nodeName.toLowerCase()`), throwing TypeError on raw strings. renderRich and trMarked must pass Text nodes.
import assert from 'node:assert/strict';
import { renderRich } from '../../src/i18n/apply-dom.js';
import { trMarked } from '../../src/ui/sheet-kit.js';

const strictDoc = {
  createTextNode: text => ({ nodeType: 3, nodeName: '#text', textContent: text }),
  createElement: name => ({
    nodeType: 1,
    nodeName: name.toUpperCase(),
    attrs: {},
    kids: [],
    setAttribute(k, v) { this.attrs[k] = v; },
    append(...args) {
      for (const el of args) el.nodeName.toLowerCase(); // mirrors the Safari extension proxy
      this.kids.push(...args);
    },
  }),
};

const rich = renderRich(strictDoc, 'Hola <b>Mulassa</b> i <a href="#x">enllaç</a><br>fi');
assert.ok(rich.length > 0);
for (const n of rich) assert.equal(typeof n.nodeName, 'string', 'renderRich returns only Nodes');

const marked = trMarked(strictDoc, 'ui.profile.lead.codeOther', { mail: 'a@b.cat', mine: 'Nom' }, 'profile-hl');
assert.ok(marked.length > 0);
for (const n of marked) assert.equal(typeof n.nodeName, 'string', 'trMarked returns only Nodes');

console.log('render-rich-nodes: Text nodes only (extension append proxy safe) ok');
