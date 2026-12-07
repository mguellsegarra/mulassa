// The level path, the screen between the home and a level: five seals around the furthest level reached (a past one can be
// picked to replay it), the next new mechanics as medallions at the sides, and the play button. main.js wires it.
import { t } from './i18n.js';
import { focusIn } from '#plassa/focus.js';
import { MECHANIC_ART } from './mechanicArt.js';

// shortcut: made with a local Qwen-Image model whose licence is research-only; regenerate them before Pixel Fire ships.
const ART = '/jocs/pixel-fire/path/';
const FILES = ['bg-placa', 'diable-mascot', 'medallion-frame', 'node-current', 'node-done', 'node-hard', 'node-stone'];
const art = (name) => `${ART}${name}.webp`;
const DIFF = { Hard: ['is-hard', 'level.hard'], 'Very Hard': ['is-very-hard', 'level.veryHard'] };
const LOCK = '<span class="pf-lock-badge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"'
  + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg></span>';
// the diable stands beside the current level, the spark at the tip of the carretilla
const MASCOT = `<div class="pf-diable" aria-hidden="true"><img src="${art('diable-mascot')}" alt=""><svg class="pf-diable-spark" viewBox="0 0 40 40">`
  + '<circle cx="20" cy="20" r="14" fill="#ff7a1a" opacity=".28"/>'
  + '<path d="M20 3v9M20 28v9M3 20h9M28 20h9M8 8l6 6M26 26l6 6M32 8l-6 6M14 26l-6 6" stroke="#ffd15c" stroke-width="2.6" stroke-linecap="round"/>'
  + '<circle cx="20" cy="20" r="6" fill="#fff7c2"/><circle cx="20" cy="20" r="3" fill="#ff8c1a"/></svg></div>';
const $ = (id) => document.getElementById(id);

// levels: levels.js levelIndex(); unlocks: levels.js mechanicUnlocks(); reached(): the furthest level's index; onPlay(index).
export function createLevelPath({ levels, unlocks, reached, onPlay }) {
  const screen = $('path'), list = $('pathNodes'), sheet = $('mech-menu'), play = $('pathPlay');
  let now = 1, picked = 1, opener = null; // level numbers as shown (index + 1)

  function pick(n) {
    picked = n;
    for (const b of list.querySelectorAll('.pf-node')) {
      const on = +b.dataset.level === n;
      b.classList.toggle('is-selected', on && n !== now);
      b.toggleAttribute('aria-current', on);
    }
    play.textContent = t(n < now ? 'path.replay' : 'path.play', { n });
  }

  function node(n, top) {
    const [tough, word] = DIFF[levels[n - 1].difficulty] ?? [];
    const state = n === now ? 'current' : n < now ? 'done' : 'locked';
    const li = document.createElement('li'), btn = document.createElement('button');
    const tier = n === now ? 'tier-cur' : Math.abs(n - now) === 1 ? 'tier-adj' : top ? 'tier-far tier-top' : 'tier-far';
    li.className = `pf-node-slot ${tier}${n === now ? ' is-current' : ''}`;
    btn.type = 'button'; btn.dataset.level = n;
    btn.className = `pf-node is-${state}${tough ? ` ${tough}` : ''}`;
    btn.setAttribute('aria-label', [t('level.n', { n }), word && t(word), t(`path.${state}`)].filter(Boolean).join(', '));
    if (state === 'locked') btn.setAttribute('aria-disabled', 'true');
    const crest = tough ? 'node-hard' : { current: 'node-current', done: 'node-done', locked: 'node-stone' }[state];
    btn.innerHTML = `<img class="pf-node-crest" src="${art(crest)}" alt=""><span class="pf-node-num${n >= 100 ? ' is-3d' : ''}">${n}</span>`
      + (state === 'locked' ? LOCK : '') + (word ? `<span class="pf-diff-tag">${t(word)}</span>` : '');
    btn.addEventListener('click', () => {
      if (state === 'locked') { btn.classList.remove('is-shake'); void btn.offsetWidth; btn.classList.add('is-shake'); }
      else if (n === picked) onPlay(n - 1);
      else pick(n);
    });
    li.append(btn);
    if (n === now) li.insertAdjacentHTML('beforeend', MASCOT);
    return li;
  }

  function medallion({ id, level }) {
    const btn = document.createElement('button'), title = t(`intro.${id}.title`);
    btn.type = 'button'; btn.className = 'pf-med';
    btn.setAttribute('aria-label', t('path.medal', { title, n: level }));
    btn.innerHTML = `<span class="pf-med-ring"><img class="pf-med-frame" src="${art('medallion-frame')}" alt=""><span class="pf-med-icon">${MECHANIC_ART[id] ?? ''}</span></span>`
      + `<span class="pf-med-pill">${t('path.short', { n: level })}</span><span class="pf-med-name">${title}</span>`;
    btn.addEventListener('click', () => {
      opener = btn;
      $('mechArt').innerHTML = MECHANIC_ART[id] ?? '';
      $('mechTitle').textContent = title;
      $('mechText').textContent = t(`intro.${id}.text`);
      $('mechLevel').textContent = t('path.unlocks', { n: level });
      sheet.hidden = false;
      focusIn(sheet.querySelector('.sheet'), 'mechClose');
    });
    return btn;
  }

  // the track is lit up to the current seal's middle; measured whenever the track gets or changes size
  const track = screen.querySelector('.pf-track');
  new ResizeObserver(() => {
    const box = track.getBoundingClientRect(), cur = list.querySelector('.is-current')?.getBoundingClientRect();
    if (cur && box.height) $('pathLit').style.top = `${((cur.top + cur.height / 2 - box.top) / box.height) * 100}%`;
  }).observe(track);

  function render() {
    now = Math.min(reached(), levels.length - 1) + 1;
    // two past, the current one and two ahead, held inside the list; the highest level on top
    const first = Math.max(1, Math.min(now - 2, levels.length - 4)), count = Math.min(5, levels.length);
    list.replaceChildren(...Array.from({ length: count }, (_, i) => node(first + count - 1 - i, i === 0)));
    // the next four mechanics, the nearest lowest, right and left in turn
    const next = unlocks.filter((u) => u.level > now).slice(0, 4);
    $('pathRight').replaceChildren(...[next[2], next[0]].filter(Boolean).map(medallion));
    $('pathLeft').replaceChildren(...[next[3], next[1]].filter(Boolean).map(medallion));
    pick(now);
  }

  play.addEventListener('click', () => onPlay(picked - 1));
  const closeSheet = () => { sheet.hidden = true; opener?.focus({ preventScroll: true }); };
  $('mechClose').addEventListener('click', closeSheet);

  return {
    screen,
    sheet,
    closeSheet,
    open() {
      $('pathBg').src ||= art('bg-placa');
      render();
      screen.hidden = false;
      focusIn(screen, 'pathPlay');
    },
    close() { sheet.hidden = true; screen.hidden = true; },
    // after the boot, so the path's first show does not wait for its pictures and the first paint does not pay for them
    preload() { for (const f of FILES) new Image().src = art(f); },
  };
}
