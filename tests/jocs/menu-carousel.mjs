// Mulassa Games' card row (src/jocs/menu/carousel.js): a touch only chooses (double-tap.js's detail-0 click included),
// Enter launches only under keyboard navigation, a mouse drag is only the primary button's and always ends, a slower
// earlier picture never overwrites the later one, a blend cut short never puts its game, a still without decode() drops the
// blended poster, and a burst of scroll events costs one sync a frame. Where the row scrolls: a move chooses its card at once,
// the card is the one whose snap position is nearest (the first rests short of the others), a wheel stream is one step,
// a drag's release slides before snapping, Tab enters on the chosen card, and the game left comes back.
import assert from 'node:assert/strict';

const on = {}, fire = (type, e = {}) => on[type]?.forEach(f => f({ type, target: {}, ...e }));
const target = () => { const h = {}; return { h, addEventListener: (t, f) => (h[t] ??= []).push(f), fire: (t, e) => h[t]?.forEach(f => f({ preventDefault() {}, ...e })) }; };
globalThis.addEventListener = (type, f) => (on[type] ??= []).push(f);
globalThis.document = { documentElement: { toggleAttribute() {} } };
const mq = { matches: false, onchange: [], addEventListener(t, f) { mq.onchange.push(f); } };
globalThis.matchMedia = () => mq; // narrow, motion allowed: no clip on these cards
globalThis.getComputedStyle = () => ({ scrollPaddingLeft: '60px' }); // the phone's --edge + --peek
const frames = [];
globalThis.requestAnimationFrame = f => frames.push(f);
const decodes = []; // each probe's decode, settled by the test
const overlays = new Set();
globalThis.Image = class {
  decode() { return new Promise(go => decodes.push(go)); }
  animate() { return this.animation = { cancel() {} }; }
  remove() { overlays.delete(this); }
  classList = { add() {} };
  style = {};
};

const stills = []; // the hero's own picture decoding its new src, settled by the test (HTMLImageElement.decode)
const still = () => ({ decode: () => new Promise(go => stills.push(go)) });
const classes = () => ({ toggle() {}, add() {}, remove() {}, contains: () => false });
const card = (game, i) => ({ ...target(), offsetLeft: 24 + i * 200, scrollIntoView() { els['games-grid'].aimedAt = game; }, getBoundingClientRect: () => ({ left: i * 100 }), dataset: { game, hero: `/h/${game}.jpg` }, classList: classes(), getAttribute: () => (game.startsWith('aviat') ? null : `/${game}/`),
  querySelector: sel => (sel === 'img' ? { getAttribute: () => `/c/${game}.jpg` } : { textContent: game }) });
const cards = ['tap', 'pop', 'aviat-1', 'lane'].map(card);
const els = {
  'games-grid': { ...target(), scrollWidth: 0, clientWidth: 0, style: {}, scrollLeft: 0, querySelectorAll: () => cards, getBoundingClientRect: () => ({ left: 0 }) },
  'games-hero-media': { append(image) { overlays.add(image); } },
  'games-hero': { dataset: {}, classList: classes() },
  'games-hero-play': { setAttribute(k, v) { this[k] = v; }, removeAttribute(k) { delete this[k]; } }, 'games-hero-name': {}, 'games-hero-desc': {}, 'games-hero-art': still(), 'games-hero-back': still(), 'games-menu': target(),
  'games-hero-video': { classList: { add() {}, remove() {}, contains: () => false }, parentElement: { classList: classes() }, pause() {}, getAttribute: () => null },
};
const { setupGamesCarousel } = await import('../../src/jocs/menu/carousel.js');
const carousel = setupGamesCarousel({ getElementById: id => els[id] });
const row = els['games-grid'];
const settle = async () => { while (decodes.length) decodes.shift()(); await null; await null; };
await settle();
assert.equal(carousel.chosen(), cards[0], 'the first game is chosen from the start');

// a touch (and the detail-0 click a quick second touch becomes) only chooses; Enter launches while the keys drive the page
fire('pointerdown'); // a touch or a mouse press: not keyboard navigation (focus.js)
assert.equal(carousel.take(cards[0], { detail: 0 }), false, 'a detail-0 click with no key before it (double-tap.js) does not launch');
assert.equal(carousel.take(cards[0], { detail: 1 }), false, 'a click on the chosen card only chooses');
fire('keydown');
assert.equal(carousel.take(cards[0], { detail: 0 }), true, 'Enter on the chosen card launches');
assert.equal(carousel.take(cards[1], { detail: 0 }), false, 'Enter on another card chooses it');
assert.equal(carousel.chosen(), cards[1]);
assert.equal(els['games-hero-play'].href, '/pop/', '«Juga» links to the chosen game');

await settle();
assert.equal(els['games-hero-back'].src, '/c/tap.jpg', 'the previous game stays visible during the blend');
assert.deepEqual([...overlays].map(image => image.src), ['/c/pop.jpg'], 'one decoded poster blends in over it');
[...overlays][0].animation.onfinish();
assert.equal(els['games-hero-back'].src, '/c/pop.jpg');
await null; await null;
assert.equal(overlays.size, 1, 'the blended poster stays over the hero until its own picture has decoded (iOS showed the old one)');
stills.shift()(); await null; await null;
assert.equal(overlays.size, 0, 'only the new game remains after the blend');

// a stale decode: the screen turned wide while the narrow picture still decoded; the later request's picture stays
carousel.take(cards[0], { detail: 1 }); const narrow = decodes.shift(); // the narrow picture's decode, slow
mq.matches = true; mq.onchange.forEach(f => f()); const wide = decodes.shift();
wide(); await null; await null;
assert.equal(els['games-hero-art'].src, '/h/tap.jpg', 'the wide picture is in');
narrow(); await null; await null;
assert.equal(els['games-hero-art'].src, '/h/tap.jpg', 'an older, slower decode does not write its picture over it');
mq.matches = false;

// a change during a blend: the interrupted game's picture is dropped, never put under the hero (it flashed before the next one)
const back = els['games-hero-back'];
carousel.take(cards[2], { detail: 1 }); await settle(); // aviat-1 blends in over pop
carousel.take(cards[0], { detail: 1 }); await settle(); // tap, before that blend ended
assert.equal(back.src, '/c/pop.jpg', 'the interrupted blend never put its game under the hero');
assert.deepEqual([...overlays].map(image => image.src), ['/c/tap.jpg'], 'only the latest poster blends in');
[...overlays][0].animation.onfinish(); stills.shift()(); await null; await null;
assert.deepEqual([back.src, overlays.size], ['/c/tap.jpg', 0]);

// a still without decode() (an old browser): the blended poster still goes once the still takes its picture
delete back.decode;
carousel.take(cards[1], { detail: 1 }); await settle();
[...overlays][0].animation.onfinish(); await null; await null;
assert.deepEqual([back.src, overlays.size], ['/c/pop.jpg', 0], 'no decode(): the poster does not stay over the hero');
carousel.take(cards[0], { detail: 1 }); await settle(); [...overlays][0].animation.onfinish(); await null; await null; // back to the first game

// the mouse: only the primary button drags; a drag ends without pointerup (released outside), and a click after none is not swallowed
const mouse = (extra = {}) => ({ pointerType: 'mouse', clientX: 100, buttons: 1, button: 0, ...extra });
const fit = () => Object.assign(row, { scrollWidth: 0, clientWidth: 0 }), overflow = () => Object.assign(row, { scrollWidth: 1100, clientWidth: 400 });
row.fire('pointerdown', mouse()); fire('pointermove', mouse({ clientX: 40 })); fire('pointerup');
assert.equal(row.style.scrollSnapType, undefined, 'every card shows: a press never drags, so a slipping click still chooses (Safari)');
overflow();
row.fire('pointerdown', mouse({ button: 2, buttons: 3 })); // the right button pressed while the left is held
fire('pointermove', mouse({ clientX: 40, buttons: 3 }));
assert.equal(row.scrollLeft, 0, 'the right button does not drag the row');
row.fire('pointerdown', mouse());
fire('pointermove', mouse({ clientX: 40 }));
assert.equal(row.style.scrollSnapType, 'none', 'the primary button drags');
fire('pointermove', mouse({ clientX: 30, buttons: 0 }));
assert.equal(row.style.scrollSnapType, '', 'the button let go outside the window: the drag ends, snapping back');
fire('pointerdown'); row.fire('pointerdown', { pointerType: 'touch' }); fire('keydown'); // the next press resets the drag's «swallow the click»…
assert.equal(carousel.take(cards[0], { detail: 0 }), true, '…so the next click is a click');
row.fire('pointerdown', mouse()); fire('pointermove', mouse({ clientX: 40 })); fire('pointercancel');
assert.equal(row.style.scrollSnapType, '', 'a cancelled pointer ends the drag too');

// a drag's release slides to the card first and snaps back on only once the slide has stopped (on first, it jumped)
row.onscrollend = null; row.scrollLeft = 0;
row.fire('pointerdown', mouse()); fire('pointermove', mouse({ clientX: 40 })); fire('pointerup');
assert.equal(row.style.scrollSnapType, 'none', 'still sliding: no snap yet');
row.fire('scrollend');
assert.equal(row.style.scrollSnapType, '', 'the slide over: snapping is back');
fire('pointerdown'); row.fire('pointerdown', { pointerType: 'touch' }); // a touch: nothing of the drag left

// a move chooses its card at once: «Juga» and the next arrow act on it, and the slide's scroll events do not undo it
const frame = () => { row.fire('scroll'); frames.shift()(); };
carousel.take(cards[2], { detail: 1 });
assert.deepEqual([carousel.chosen(), row.aimedAt], [cards[2], 'aviat-1'], 'chosen before the row has moved');
row.scrollLeft = 120; frame();
assert.equal(carousel.chosen(), cards[2], 'halfway, the card left behind is not chosen back');
row.scrollLeft = 364; frame(); // arrived
row.fire('pointerdown', { pointerType: 'touch' }); row.scrollLeft = 164; frame();
assert.equal(carousel.chosen(), cards[1], 'once there, the finger chooses again');
// the first card rests short of the others (it cannot go --peek in): 70 px from it is still the first, not the second
row.scrollLeft = 70; frame();
assert.equal(carousel.chosen(), cards[0], 'the nearest snap position, not the nearest edge');
assert.deepEqual(cards.map(c => c.tabIndex), [0, -1, -1, -1], 'Tab enters the row on the chosen card');
// a wide row (six cards on a desktop) ends before the last cards reach their snap: they all rest at the end
row.scrollWidth = 700; carousel.take(cards[3], { detail: 1 }); row.scrollLeft = 300; frame(); // max 300: cards 2 and 3 clamp to it
row.fire('pointerdown', { pointerType: 'touch' }); frame();
assert.equal(carousel.chosen(), cards[3], 'at the end of the row, the last card chosen stays chosen');
row.scrollWidth = 1100; row.scrollLeft = 0; frame(); // back to the first card for the wheel

// a wheel: one step for a whole stream (a trackpad's swipe and its inertia); sideways too where every card shows
const grid = row.h.wheel[0], wheel = (dx, dy) => grid({ deltaX: dx, deltaY: dy, preventDefault() {} });
const realNow = performance.now.bind(performance); let now = 1e6; performance.now = () => now;
for (let i = 0; i < 40; i++) { wheel(0, 40 - i); now += 16; }
assert.equal(carousel.chosen(), cards[1], 'forty events of one swipe: one card');
now += 400; wheel(0, 100);
assert.equal(carousel.chosen(), cards[2], 'a new notch after a pause: the next card');
fit(); now += 400; wheel(-120, 0);
assert.equal(carousel.chosen(), cards[1], 'every card shows: a sideways swipe steps too');
performance.now = realNow;

// scroll events: one sync a frame
frames.length = 0;
for (let i = 0; i < 5; i++) row.fire('scroll');
assert.equal(frames.length, 1, 'five scroll events, one queued sync');
frames.shift()(); row.fire('scroll');
assert.equal(frames.length, 1, 'the next frame queues the next one');
// the game just left (main.js open) comes back on the next visit in this tab
globalThis.sessionStorage = { getItem: k => (k === 'jocs-last' ? 'aviat-1' : null) };
assert.equal(setupGamesCarousel({ getElementById: id => els[id] }).chosen(), cards[2], 'back on the game just played');
delete globalThis.sessionStorage;
console.log('menu carousel: touch only chooses, keys launch, moves choose at once, snaps and wheel streams, drag and stale picture and scroll sync guarded ok');
