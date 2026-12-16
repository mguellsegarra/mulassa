// «Més jocs!» beside the games button (under it on a narrow phone), as Mulassa Pop's bubble: it pops in on the selector and comes back every few seconds
// (CSS .games-tip), until the player first opens the games menu: from then on, never again (the owner's pick).
// CSS hides it with the button (play, the reel) and in free play.
import { tr } from '../i18n/messages.js';

const GAMES_TIP_KEY = 'games-tip-seen';
export function setupGamesTip({ store, doc = document, win = globalThis } = {}) {
  const btn = doc.getElementById('free');
  let tip = null, done = store?.get(GAMES_TIP_KEY) === '1';
  btn?.addEventListener?.('click', () => {
    if (done) return;
    done = true; store?.set(GAMES_TIP_KEY, '1');
    tip?.remove(); tip = null;
  });
  // where the title's lettering ends: its <svg> box runs wider than what it paints
  const logoRight = () => {
    const svg = doc.querySelector('#select > .sel-logo'), m = svg?.getScreenCTM?.();
    if (!m) return 0;
    const bb = svg.getBBox(); return m.a * (bb.x + bb.width) + m.e;
  };
  const place = () => {
    if (!tip || !btn.checkVisibility?.()) return;
    tip.hidden = false;
    const r = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    // beside the button, on its left, where the row has room (Pop's bubble sits beside its button too); under it on a narrow phone
    // (its tail is 9 px: 10 px from the button and 4 from the lettering fit it on a 393 px phone)
    const side = r.left - 10 - w >= logoRight() + 4;
    tip.classList.toggle('games-tip-side', side);
    if (side) { tip.style.left = `${r.left - 10 - w}px`; tip.style.top = `${r.top + r.height / 2 - h / 2}px`; return; }
    // too narrow (375, 360 and 320 px): under the button, opening to the left (the owner's pick), but right of the step title's lettering
    const title = doc.getElementById('hs-title'), range = title?.textContent && doc.createRange?.();
    range?.selectNodeContents(title);
    const titleRight = range ? range.getBoundingClientRect().right + 8 : 0;
    const centre = r.left + r.width / 2, x = Math.max(12, Math.min(Math.max(centre + 18 - w, Math.min(titleRight, centre - 18)), win.innerWidth - w - 12)); // fixed in the body: screen pixels, no zoom
    // under it, in the gap above the song list rather than over its first row (the tail stays clear of the button)
    const listTop = doc.getElementById('hs-body')?.getBoundingClientRect().top ?? Infinity;
    const y = Math.max(r.bottom + 9, Math.min(r.bottom + 14, listTop - h - 4));
    // if the switch or summary bar sits right under #free on narrow phones, hide instead of covering interactive controls
    const blocker = doc.querySelector('#hs-step-hd .hs-sw, #hs-top:not([hidden])');
    if (blocker) {
      const br = blocker.getBoundingClientRect();
      if (br.width > 0 && br.height > 0 && x < br.right + 4 && x + w > br.left - 4 && y < br.bottom + 4 && y + h > br.top - 4) {
        tip.hidden = true;
        return;
      }
    }
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
    tip.style.setProperty('--tail', `${centre - x}px`);
  };
  win.addEventListener?.('resize', place);
  return {
    update() {
      if (done) return;
      if (!tip) {
        tip = doc.createElement('div'); tip.className = 'sel-heart-tip games-tip'; tip.setAttribute('aria-hidden', 'true'); // the button's own name says it
        tip.textContent = tr('ui.games.tip');
        btn.after(tip); // #free's sibling, outside #select's zoom: CSS hides it with the button (no :has, select-pending.css)
      }
      place();
    },
  };
}
