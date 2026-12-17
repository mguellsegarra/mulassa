// The language picker's pure rules (src/ui/lang-rules.js) and its hidden state while only Catalan is released.
import assert from 'node:assert/strict';
import { reloadUrl, suggestion, reloadWaits, SUGGEST } from '../../src/ui/lang-rules.js';
import { askedLang, showLangSuggest, SUGGESTED_KEY } from '../../src/ui/lang-suggest.js';
import { setupLang, langNotice } from '../../src/ui/lang-ui.js';
import { LANGS } from '../../src/i18n/locale.js';

// reload URL: only `lang` changes; other params and hash stay; Catalan clears it
assert.equal(reloadUrl('https://x.test/p.html?ref=94-2&mute', 'es'), 'https://x.test/p.html?ref=94-2&mute=', 'saved: no lang in the address');
assert.equal(reloadUrl('https://x.test/p.html?ref=94-2&mute', 'es', { persisted: false }), 'https://x.test/p.html?ref=94-2&mute=&lang=es', 'blocked storage: the URL carries it');
assert.equal(reloadUrl('https://x.test/p.html?lang=en&ref=94-2#a', 'es'), 'https://x.test/p.html?ref=94-2#a', 'a stale lang is dropped');
assert.equal(reloadUrl('https://x.test/p.html?lang=en&ref=94-2#a', 'es', { persisted: false }), 'https://x.test/p.html?lang=es&ref=94-2#a');
assert.equal(reloadUrl('https://x.test/p.html?lang=en&ref=94-2', 'ca'), 'https://x.test/p.html?ref=94-2');
// a public page: the address moves to the language's path, the rest of it kept; blocked storage needs no ?lang= there
assert.equal(reloadUrl('https://x.test/?figura=drac#a', 'es'), 'https://x.test/es/?figura=drac#a');
assert.equal(reloadUrl('https://x.test/es/lane/?lang=en', 'fr', { persisted: false }), 'https://x.test/fr/lane/');
assert.equal(reloadUrl('https://x.test/zh/tap/#a', 'ca', { persisted: false }), 'https://x.test/tap/#a');
assert.equal(reloadUrl('https://x.test/es/pop/', 'zh-Hans'), 'https://x.test/zh/pop/');
assert.equal(reloadUrl('https://x.test/pop/', 'es', { editions: false }), 'https://x.test/pop/', 'the app has no editions');
assert.equal(reloadUrl('https://x.test/index.html', 'es', { persisted: false }), 'https://x.test/index.html?lang=es');

// suggestion: first visit, first browser language released and not Catalan, no `ca` anywhere
const rel = ['ca', 'es', 'en'], ask = o => suggestion({ released: rel, ...o });
assert.equal(ask({ languages: ['es-ES', 'en'] }), 'es');
assert.equal(ask({ languages: ['en-GB'] }), 'en');
assert.equal(ask({ languages: ['es-ES', 'ca'] }), null, 'ca in the list: never');
assert.equal(ask({ languages: ['ca-ES'] }), null);
assert.equal(ask({ languages: ['nl-NL', 'es'] }), null, 'only the first language counts');
assert.equal(ask({ languages: ['es'], saved: 'ca' }), null);
assert.equal(ask({ languages: ['es'], url: 'en' }), null);
assert.equal(ask({ languages: ['es'], seen: '1' }), null);
assert.equal(ask({ languages: [] }), null);
assert.equal(suggestion({ released: ['ca'], languages: ['es'] }), null, 'nothing to suggest with one language');
assert.equal(suggestion({ released: ['ca', 'nl'], languages: ['nl'] }), null, 'no words for it yet');
assert(SUGGEST.es.text && SUGGEST.es.yes && SUGGEST.es.no);
assert.equal(suggestion({ released: LANGS, languages: ['zh-CN'] }), 'zh-Hans', 'a regional Chinese tag finds the Simplified edition');
for (const c of LANGS.filter(c => c !== 'ca')) assert(SUGGEST[c]?.text && SUGGEST[c].yes && SUGGEST[c].no, `words for ${c}`);

// an address that names a language is a choice already: ?lang= or the path's prefix
assert.equal(askedLang({ search: '', pathname: '/de/pop/' }), 'de');
assert.equal(askedLang({ search: '?lang=en', pathname: '/pop/' }), 'en');
assert.equal(askedLang({ search: '', pathname: '/pop/' }), null);
// the card: shown once on any page (one key), marked seen as it shows, never switching by itself
{
  const kv = new Map(), store = { get: k => kv.get(k) ?? null, set: (k, v) => kv.set(k, v) };
  const shown = [], el = () => ({ setAttribute() {}, addEventListener() {}, append() {}, remove() {} });
  const doc = { createElement: el, body: { append: n => shown.push(n) } };
  globalThis.requestAnimationFrame = () => 1; globalThis.cancelAnimationFrame = () => {};
  const page = pathname => showLangSuggest({ store, doc, released: rel, languages: ['es-ES'], address: { search: '', pathname }, onYes: () => assert.fail('switched by itself') });
  page('/es/pop/'); assert.equal(shown.length, 0, 'a language address');
  page('/'); page('/pop/'); assert.equal(shown.length, 1, 'once, whichever page came first');
  assert.equal(kv.get(SUGGESTED_KEY), '1');
}

// deferral: only the menus with the feedback sheet closed reload at once
for (const state of ['splash', 'select']) assert.equal(reloadWaits({ state, feedbackOpen: false }), false, state);
for (const state of ['play', 'results', 'final', 'practice']) assert.equal(reloadWaits({ state, feedbackOpen: false }), true, state);
assert.equal(reloadWaits({ state: 'select', feedbackOpen: true }), true);

// failed language: one status note on the splash; nothing when the language loaded (no notice)
{
  const mkDoc = () => { const body = []; return { body: { append: (...n) => body.push(...n) }, createElement: () => ({ setAttribute(k, v) { this[k] = v; }, remove() { body.splice(body.indexOf(this), 1); } }), nodes: body }; };
  const failed = mkDoc(); langNotice({ state: () => 'splash', doc: failed, notice: 'No s’ha pogut carregar l’idioma.', ms: 5 });
  assert(failed.nodes.some(n => n.id === 'lang-notice' && n.role === 'status' && n.textContent.includes('idioma')), 'visible with a failed language');
  const ready = mkDoc(); langNotice({ state: () => 'splash', doc: ready, notice: null });
  assert.equal(ready.nodes.length, 0, 'no note when the language loaded');
}

// one released language: the picker never builds
if (LANGS.length < 2) assert.equal(setupLang({}).hidden, true);
console.log('lang-ui ok');
