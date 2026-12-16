// The game's drawn pieces with no state: the back arrow, the cauldron, the Mulassa logo and where the menu's painted cauldron is.
import cauldronSvg from './cauldron.svg?raw';
export const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="#fff2d5" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const CAULDRON = cauldronSvg.trim();

// The official MULASSA SVG logo (from alchemy/index.html, copied from Memory/Pop/Lane) with ALCHEMY in its own lilac.
// On the bench it stays still (no glint, no letter bounce).
export function logo(name) {
  const svg = document.querySelector('#menu .alq-title-logo .logo')?.outerHTML ?? '';
  const word = (name.split(' ')[1] ?? 'ALCHEMY').toUpperCase();
  return `<h1 class="alq-title-logo alq-logo-still" aria-label="${name}"><span class="logo-box">${svg}</span><span class="logo-word" aria-hidden="true">${word}</span></h1>`;
}

export const BOOK = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 6C9.5 4.5 6.5 4 3 4v15c3.5 0 6.5.5 9 2 2.5-1.5 5.5-2 9-2V4c-3.5 0-6.5.5-9 2z" fill="#efdcb0" stroke="#7a4a10" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M12 6v15" stroke="#7a4a10" stroke-width="1.5"/>
</svg>`;

export const EMPTY_ORB = '<span class="orb empty">?</span>';

// Draw the slots with their rings on the first paint, under the boot cover.
export const benchHtml = ({ t, musicIcon, escut, bulb }) => `<div class="alq"><div class="alq-col">
    <header class="alq-top">
      <button class="alq-round alq-back" aria-label="${t('menu')}">${BACK}</button>
      <button type="button" class="alq-round alq-music music-btn" aria-label="${t('music')}" aria-pressed="true">${musicIcon}</button>
      <div class="alq-title">${logo(t('title'))}<div class="alq-progress"><div class="alq-bar"><i></i><span></span></div><div class="alq-valls" role="img" hidden>${escut}<span></span></div></div></div>
      <div class="alq-tools"><button class="alq-hint">${bulb}<span></span><i class="alq-wait"></i></button>
      <button class="alq-round alq-book" aria-label="${t('book')}">${BOOK}</button></div>
    </header>
    <section class="alq-scene">
      <button class="alq-slot" data-slot="0" aria-label="${t('clear')}">${EMPTY_ORB}</button>
      <div class="alq-pot">${CAULDRON}<div class="alq-flames"></div></div>
      <button class="alq-slot" data-slot="1" aria-label="${t('clear')}">${EMPTY_ORB}</button>
      <div class="alq-result" aria-live="polite">${EMPTY_ORB}</div>
    </section>
    <p class="alq-msg" aria-live="polite"></p>
    <div class="alq-shelf"><div class="alq-grid"></div></div>
  </div><canvas class="alq-fx"></canvas><div class="overlay alq-overlay" role="dialog" aria-modal="true" style="display:none"></div></div>`;

// Where the painted cauldron is, wherever the art ends up. Sizes and positions as in the CSS.
export function menuCauldron() {
  const W = innerWidth, H = innerHeight, wide = matchMedia('(orientation: landscape)').matches;
  const tablet = wide && W / H <= 1.5;
  const [iw, ih, cx, cy, cw, fy, posX] = wide ? [1672, 941, 810, 620, 180, 850, tablet ? .70 : .85] : [911, 1727, 225, 1020, 200, 1290, .5];
  const s = Math.max(W / iw, H / ih), left = (W - iw * s) * posX, top = (H - ih * s) / 2;
  return { x: left + cx * s, y: top + cy * s, w: cw * s, fireY: top + fy * s };
}
