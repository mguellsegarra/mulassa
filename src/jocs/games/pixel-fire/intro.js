// The new-mechanic card: the first time a level brings a mechanic the player has not met, a card says what it is before play starts.
import { store } from '#plassa/storage.js';
import { t } from './i18n.js';
import { levelMechanics } from './mechanics.js';
import { MECHANIC_ART } from './mechanicArt.js';

const KEY = 'jocs.pixelFire.seen';
const seen = () => (store.get(KEY) ?? '').split(',');
let closeOpen = null;

// Resolves true once the player has read every new card the level brings, false when another call or level replaced it.
export async function showIntro(level) {
  closeOpen?.(false);
  const el = document.getElementById('intro'), btn = document.getElementById('introBtn');
  for (const id of levelMechanics(level).filter((m) => !seen().includes(m))) {
    document.getElementById('introArt').innerHTML = MECHANIC_ART[id] ?? '';
    document.getElementById('introTitle').textContent = t(`intro.${id}.title`);
    document.getElementById('introLine').textContent = t(`intro.${id}.text`);
    btn.textContent = t('intro.go');
    el.classList.remove('on', 'go'); el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    const timer = setTimeout(() => el.classList.add('go'), 1000); // the button comes in a second later, so the card gets read
    const ok = await new Promise((done) => { closeOpen = done; btn.onclick = () => done(true); });
    clearTimeout(timer); el.hidden = true;
    if (!ok) return false;
    store.set(KEY, [...seen(), id].join(','));
  }
  closeOpen = null;
  return true;
}
