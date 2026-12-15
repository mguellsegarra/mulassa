import assert from 'node:assert/strict';

// Portrait phones' menus get the still backdrop (and no 3D under it); tablets, desktops, the splash, play and free play
// don't. Its layer is unhidden a frame before it fades in and hidden again once it has faded out.
let coarse = true;
const attrs = new Set();
const el = { hidden: true };
Object.assign(globalThis, {
  location: { search: '' },
  matchMedia: q => ({ get matches() { return q.includes('coarse') ? coarse : false; }, addEventListener() {} }),
  screen: { width: 393, height: 852 },
  document: { getElementById: id => id === 'menu-bg' ? el : null,
    body: { toggleAttribute: (n, on) => (on ? attrs.add(n) : attrs.delete(n), on), hasAttribute: n => attrs.has(n) } },
});
const { G } = await import('../../src/game/state.js');
const { menuBackdrop } = await import('../../src/ui/menu-backdrop.js');
const { rehearseSelect } = await import('../../src/ui/select-warm.js');

let now = 0;
const step = (free = false) => menuBackdrop(free, now += 16);
G.state = 'splash';
assert.equal(step(), false, 'the splash keeps the live plaça');
assert(el.hidden && !attrs.has('data-menu-bg'), 'and no layer at all');
rehearseSelect(now, true, true); // the selector's rehearsal under the page cover: the painting's first paint too
step();
assert(!el.hidden, 'rehearsal: unhidden');
assert.equal(step(), false, 'but the splash still draws its 3D');
assert(attrs.has('data-menu-bg'), 'painted under the cover');
rehearseSelect(now + 5000, true, true); // done
step();
assert(el.hidden && !attrs.has('data-menu-bg'), 'gone at once when the rehearsal ends');

G.state = 'select';
assert.equal(step(), false, 'entering: one more 3D frame while the layer is unhidden');
assert(!el.hidden && !attrs.has('data-menu-bg'));
assert.equal(step(), true, 'then the backdrop, no 3D');
assert(attrs.has('data-menu-bg'), 'the body carries it for the CSS');
assert.equal(step(true), false, 'free play drives the 3D');
assert(!attrs.has('data-menu-bg'), 'and the backdrop fades out');
assert.equal(step(), true, 'back from free play mid-fade: the layer is still unhidden, straight back');
G.state = 'play';
assert.equal(step(), false, 'playing draws the 3D');
assert(!attrs.has('data-menu-bg') && !el.hidden, 'the backdrop fades out over it');
for (let i = 0; i < 20; i++) step();
assert(el.hidden, 'and is hidden once faded');
G.state = 'results';
assert.equal(step(), false, 'results draw the 3D');
G.state = 'select';
screen.width = 820; screen.height = 1180;
assert.equal(step(), false, 'a tablet keeps the 3D');
assert(el.hidden, 'and never shows the layer');
screen.width = 393; screen.height = 852; coarse = false;
assert.equal(step(), false, 'a desktop keeps the 3D');
console.log('menu-backdrop ok');
