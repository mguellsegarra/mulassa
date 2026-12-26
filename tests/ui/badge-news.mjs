// The confirm gate (src/ui/confirm-gate.js) in a small fake DOM: how the gate carries a new profile on to its address
// without losing what was asked for, and legacy cached identity compatibility.
import assert from 'node:assert/strict';
import { setupConfirmGate } from '../../src/ui/confirm-gate.js';
import { savedName, ownerKey } from '../../src/services/leaderboard-identity.js';

class El {
  constructor() { Object.assign(this, { hidden: false, dataset: {}, on: {}, open: false, kids: [], attrs: {}, className: '', innerHTML: '', text: '' }); }
  get childElementCount() { return this.kids.length; } get firstChild() { return this.kids[0] ?? null; }
  get textContent() { return this.text; } set textContent(v) { this.text = String(v); }
  get classList() { return { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  append(...c) { this.kids.push(...c); } appendChild(c) { this.kids.push(c); return c; } replaceChildren(...c) { this.kids = c; }
  setAttribute(k, v) { this.attrs[k] = v; } insertAdjacentHTML() {} querySelector() { return null; } querySelectorAll() { return []; }
  addEventListener(t, f) { (this.on[t] ||= []).push(f); } click() { for (const f of this.on.click || []) f({}); }
  showModal() { this.open = true; } close() { if (!this.open) return; this.open = false; for (const f of this.on.close || []) f({}); }
}
const fakeDoc = () => { const els = new Map(); return { getElementById: id => { if (!els.has(id)) els.set(id, new El()); return els.get(id); }, createElement: () => new El(), createElementNS: () => new El() }; };
const tick = () => new Promise(r => setTimeout(r, 0));

// a device from 1.2.6: its cached identity has no badge fields and still reads as the same confirmed profile
{ const old = JSON.stringify({ hasSession: true, mailOn: 'a@b.cat', persistent: true, prof: { alias: 'Vell', verified: true, published: true, released: false, publicId: 'p9' } });
  const kv = { get: k => ({ 'leaderboard-alias': 'Vell', 'leaderboard-alias:identity': old })[k] ?? null };
  const me = savedName(kv);
  assert.deepEqual([me.alias, me.verified, me.publicId, me.badgeId], ['Vell', true, 'p9', null]); assert.equal(ownerKey(kv), 'p9', 'the selector\'s cached answers stay'); }
// the gate: a failed read is never «no account», which would offer Crea to a real profile and rename it
{ const doc = fakeDoc(), log = []; let done = 0;
  const need = setupConfirmGate({ focusIn() {}, identity: async () => { throw new Error('offline'); }, hasProfile: async () => false, openProfile: (...a) => log.push(a), doc });
  await need('heart', () => done++);
  assert(doc.getElementById('gate-menu').open && doc.getElementById('gate-go').hidden, 'identity failed: it says so, with no way on');
  assert.equal(done, 0); assert.equal(log.length, 0);
  const again = setupConfirmGate({ focusIn() {}, identity: async () => ({ hasSession: true, email: '' }), hasProfile: async () => { throw new Error('offline'); }, openProfile() {}, doc: fakeDoc() });
  await again('heart', () => done++); assert.equal(done, 0, 'a failed profile read neither'); }
// the gate
function gate({ email = '', hasSession = true, profiled = false, online = true } = {}) { // online false: the profile sheet stays shut
  const doc = fakeDoc(), log = [], T = { email }; let done = 0, reads = 0;
  const need = setupConfirmGate({ focusIn() {}, identity: async () => ({ hasSession, email: T.email }), hasProfile: async () => { reads++; return profiled; }, openProfile: (...a) => { log.push(a); return online; }, doc });
  return { need, doc, log, T, $: id => doc.getElementById(id), run: () => done++, get done() { return done; }, get reads() { return reads; } };
}
{ const g = gate({ email: 'a@b.cat' }); await g.need('heart', g.run); assert.equal(g.done, 1, 'confirmed: straight to the action'); assert.equal(g.$('gate-menu').open, false); }
{ const g = gate({ hasSession: false }); await g.need('heart', g.run);
  assert.equal(g.reads, 0, 'no session: no profile, without asking the server'); assert.equal(g.$('gate-menu').open, true);
  g.$('gate-go').click(); assert.equal(g.log[0][0], 'create'); assert.deepEqual(g.log[0][2], { thenLink: true }, 'the create step goes on to the address');
  g.T.email = 'a@b.cat'; await g.log[0][1](); assert.equal(g.done, 1, 'confirmed in that sheet: what was asked for runs, once'); await g.log[0][1](); assert.equal(g.done, 1); }
{ const g = gate({ hasSession: false }); await g.need('heart', g.run); g.$('gate-go').click(); await g.log[0][1]();
  assert.equal(g.done, 0, 'closed without confirming: a cancel'); assert.equal(g.log.length, 1, 'and it is not asked again'); }
{ const g = gate({ profiled: true }); await g.need('heart', g.run); g.$('gate-go').click();
  assert.equal(g.log[0][0], 'link'); assert.equal(g.log[0][2].thenLink, false); }
// the offer after Perfil «Crea» (a tapped «Confirma el correu» goes straight to its steps): what confirming earns, then the address or «Ara no»;
// the way back to Perfil runs once whichever way the sheet is left
{ const g = gate(); let backs = 0; g.need.offer(() => backs++, 'ui.profile.done.created');
  assert(g.$('gate-menu').open && g.$('gate-title').textContent === 'Perfil creat!' && !g.$('gate-go').hidden && g.$('gate-go').textContent === 'Confirma el correu', 'the benefits, the address as the main action');
  g.$('gate-later').click(); assert.equal(backs, 1, '«Ara no»: back to Perfil, a guest'); assert.equal(g.log.length, 0, 'nothing else opened');
  g.need.offer(() => backs++, 'ui.profile.done.created');
  g.$('gate-menu').close(); assert.equal(backs, 2, 'Escape: back too');
  g.need.offer(() => backs++, 'ui.profile.done.created'); g.$('gate-go').click(); assert.deepEqual([g.log[0][0], g.log[0][2].thenLink], ['link', false], 'Confirma: the address step, no second offer');
  assert.equal(backs, 2, 'not back while the profile sheet is up'); await g.log[0][1](); assert.equal(backs, 3, 'its sheet closed: back, once');
  await g.need('heart', g.run); g.$('gate-later').click(); assert.equal(backs, 3, 'a later gate does not inherit the way back'); }
{ const g = gate({ online: false }); let backs = 0; g.need.offer(() => backs++, 'ui.profile.done.created'); g.$('gate-go').click(); await tick();
  assert.equal(backs, 1, 'offline the profile sheet stays shut: back to Perfil all the same'); }
console.log('confirm gate ok');
