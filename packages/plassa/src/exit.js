// A game's way back to Mulassa Games: the corner's a.exit (game.css) and its bubble. From Mulassa Games (location.replace keeps
// the referrer) the bubble says «Torna als jocs»; a shared link, a typed address or a reload (which keeps the first referrer, the
// selector no longer behind) gets an invitation, `more` («Més jocs!») and a dot. The app always has its launcher behind (and iOS's
// capacitor:// sends no referrer). First in Pop's main.js.
import { exitGame, CAP_APP } from './native.js';

// link: the a.exit, holding its .exit-tip; more: the invitation's words; row: the corner row on the other side, whose buttons the
// bubble must never run under (a narrow phone, a long language, «Instal·la l'app» shown): it stays away then
export function setupExit(link, { more, row = null }) {
  const tip = link.querySelector('.exit-tip');
  if (!CAP_APP && (!document.referrer.startsWith(`${location.origin}/`) || performance.getEntriesByType('navigation')[0]?.type === 'reload')) {
    link.classList.add('more');
    tip.textContent = more;
  }
  if (row) {
    const fit = () => {
      tip.hidden = false; // measured shown (its width), then hidden in the same task: never painted in between
      const first = [...row.children].find(el => !el.hidden);
      tip.hidden = Boolean(first) && link.getBoundingClientRect().left + tip.offsetLeft + tip.offsetWidth + 8 > first.getBoundingClientRect().left;
    };
    addEventListener('resize', fit);
    new MutationObserver(fit).observe(row, { subtree: true, attributeFilter: ['hidden'] });
    document.fonts.ready.then(fit);
  }
  // the way back replaces this page (location.replace: a link back and forth would grow the history), or closes the app's game.
  // Still a real link (no script, a new tab with ctrl/⌘/middle click)
  link.addEventListener('click', e => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    exitGame(link.href);
  });
}
