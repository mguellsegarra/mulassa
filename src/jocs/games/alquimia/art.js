// The game's drawn pieces with no state: the back arrow, the cauldron, the Mulassa logo and where the menu's painted cauldron is.
export const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="#fff2d5" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const CAULDRON = `<svg viewBox="0 0 120 92" aria-hidden="true">
  <defs>
    <linearGradient id="alq-iron" x1="0" x2="1"><stop offset="0" stop-color="#17131a"/><stop offset=".35" stop-color="#4a4152"/><stop offset="1" stop-color="#17131a"/></linearGradient>
    <radialGradient id="alq-brew"><stop offset="0" stop-color="#ffe9a0"/><stop offset=".6" stop-color="#ff9d3c"/><stop offset="1" stop-color="#b8451c"/></radialGradient>
  </defs>
  <path d="M6 22q-6 10 6 16M114 22q6 10-6 16" fill="none" stroke="#2b2530" stroke-width="5"/>
  <path d="M10 24h100c2 34-14 58-50 58S8 58 10 24z" fill="url(#alq-iron)"/>
  <ellipse cx="60" cy="24" rx="52" ry="12" fill="#2b2530"/>
  <ellipse cx="60" cy="25" rx="44" ry="8.5" fill="url(#alq-brew)"/>
  <circle class="bub b1" cx="42" cy="25" r="3" fill="#fff2d5"/><circle class="bub b2" cx="62" cy="26" r="2.5" fill="#fff2d5"/><circle class="bub b3" cx="80" cy="24" r="3" fill="#fff2d5"/>
  <path d="M6 24a54 13 0 0 0 108 0" fill="none" stroke="#e3bf62" stroke-width="3"/>
  <path d="M34 80l-6 10M86 80l6 10" stroke="#17131a" stroke-width="7" stroke-linecap="round"/>
</svg>`;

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

// Stateless bench shell rendered when play starts.
export const benchHtml = ({ t, musicIcon, escut, bulb }) => `<div class="alq"><div class="alq-col">
    <header class="alq-top">
      <button class="alq-round alq-back" aria-label="${t('menu')}">${BACK}</button>
      <button type="button" class="alq-round alq-music music-btn" aria-label="${t('music')}" aria-pressed="true">${musicIcon}</button>
      <div class="alq-title">${logo(t('title'))}<div class="alq-progress"><div class="alq-bar"><i></i><span></span></div><div class="alq-valls" role="img" hidden>${escut}<span></span></div></div></div>
      <div class="alq-tools"><button class="alq-hint">${bulb}<span></span><i class="alq-wait"></i></button>
      <button class="alq-round alq-book" aria-label="${t('book')}">${BOOK}</button></div>
    </header>
    <section class="alq-scene">
      <button class="alq-slot" data-slot="0" aria-label="${t('clear')}"></button>
      <div class="alq-pot">${CAULDRON}<div class="alq-flames"></div></div>
      <button class="alq-slot" data-slot="1" aria-label="${t('clear')}"></button>
      <div class="alq-result" aria-live="polite"></div>
    </section>
    <p class="alq-msg" aria-live="polite"></p>
    <div class="alq-shelf"><div class="alq-grid"></div></div>
  </div><canvas class="alq-fx"></canvas><div class="overlay alq-overlay" style="display:none"></div></div>`;

// Where the painted cauldron is, wherever the art ends up. Sizes and positions as in the CSS.
export function menuCauldron() {
  const W = innerWidth, H = innerHeight, wide = matchMedia('(orientation: landscape)').matches;
  const tablet = wide && W / H <= 1.5;
  const [iw, ih, cx, cy, cw, fy, posX] = wide ? [1672, 941, 810, 620, 180, 850, tablet ? .70 : .85] : [911, 1727, 225, 1020, 200, 1290, .5];
  const s = Math.max(W / iw, H / ih), left = (W - iw * s) * posX, top = (H - ih * s) / 2;
  return { x: left + cx * s, y: top + cy * s, w: cw * s, fireY: top + fy * s };
}
