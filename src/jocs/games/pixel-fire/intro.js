// The new-mechanic card: the first time a level brings a mechanic the player has not met, a card says what it is before play starts.
import { store } from '#plassa/storage.js';
import { t } from './i18n.js';

// One line per mechanic: its id and how a level's queue diables show it. Add the next mechanic here, its picture in ART and its words in locales/ca.json (intro.<id>.title / .text).
const MECHANICS = [
  ['hooded', (ds) => ds.some((d) => d.hooded)],
  ['link', (ds) => ds.some((d) => d.link != null)],
  ['lock', (ds) => ds.some((d) => d.locked)],
  ['pipe', (ds, level) => !!level.pipes?.length],
  ['gate', (ds, level) => !!level.bodies?.some((b) => b.kind === 'gate')],
  ['snake', (ds, level) => !!level.bodies?.some((b) => b.kind === 'snake')],
  ['surprise', (ds, level) => !!level.surprise?.length],
  ['big', (ds, level) => !!level.big?.length],
  ['egg', (ds, level) => !!level.eggBoxes?.length],
  ['mouth', (ds) => ds.some((d) => d.pipe != null)],
  ['ice', (ds, level) => !!level.slabs?.some((s) => s.kind === 'ice')],
  ['wood', (ds) => ds.some((d) => d.hammer)],
  ['frozen', (ds) => ds.some((d) => d.frozen)],
];
export const levelMechanics = (level) => MECHANICS.filter(([, uses]) => uses(level.queues?.flat() ?? [], level)).map(([id]) => id);

const body = (x) => `<rect x="${x}" y="30" width="46" height="60" rx="18" fill="#ff6a1a" stroke="#ffd15c" stroke-width="4"/>`
  + `<path d="M${x + 23} 6c9 9 13 15 13 22a13 13 0 0 1-26 0c0-7 4-13 13-22z" fill="#ffd15c"/>`;
const ART = {
  hooded: '<svg viewBox="0 0 120 120" aria-hidden="true">'
    + '<path d="M60 14C38 14 26 34 26 58v44h68V58C94 34 82 14 60 14z" fill="#3b2a4d" stroke="#ff9436" stroke-width="4" stroke-linejoin="round"/>'
    + '<ellipse cx="60" cy="56" rx="19" ry="23" fill="#140404"/>'
    + `<text x="60" y="68" text-anchor="middle" font-size="36" font-weight="800" font-family="'Baloo 2',sans-serif" fill="#ffd15c">?</text></svg>`,
  link: `<svg viewBox="0 0 170 120" aria-hidden="true">${body(10)}${body(114)}<g fill="none" stroke="#ffd15c" stroke-width="5">`
    + '<rect x="52" y="52" width="30" height="16" rx="8"/><rect x="88" y="52" width="30" height="16" rx="8"/></g></svg>',
};

const KEY = 'jocs.pixelFire.seen';
const seen = () => (store.get(KEY) ?? '').split(',');
let closeOpen = null;

// Resolves true once the player has read every new card the level brings, false when another call or level replaced it.
export async function showIntro(level) {
  closeOpen?.(false);
  const el = document.getElementById('intro'), btn = document.getElementById('introBtn');
  for (const id of levelMechanics(level).filter((m) => !seen().includes(m))) {
    document.getElementById('introArt').innerHTML = ART[id] ?? '';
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
