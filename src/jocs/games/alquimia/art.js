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

// The Mulassa logo, as in Tap Tap Dance: MULASSA in pixels on a dark extrusion, and the game's word under it, a piece per beat.
const SPARKS = [[-6, 22], [72, 96], [104, 18]]; // the word under MULASSA, still, with a few soft sparks around it: [x %, y %]
export const logo = name => `<h1 class="alq-logo" aria-label="${name}"><span class="alq-logo-main" data-text="${name.split(' ')[0]}" aria-hidden="true">${name.split(' ')[0]}</span><span class="alq-logo-sub" aria-hidden="true">${name.split(' ')[1]}${SPARKS.map(([x, y], i) => `<i style="--i:${i};left:${x}%;top:${y}%"></i>`).join('')}</span></h1>`;

// Where the painted cauldron is, wherever the art ends up. Sizes and positions as in the CSS.
export function menuCauldron() {
  const W = innerWidth, H = innerHeight, wide = matchMedia('(orientation: landscape)').matches;
  const [iw, ih, cx, cy, cw, fy, posX] = wide ? [1672, 941, 810, 620, 180, 850, .85] : [911, 1727, 225, 1020, 200, 1290, .5];
  const s = Math.max(W / iw, H / ih), left = (W - iw * s) * posX, top = (H - ih * s) / 2;
  return { x: left + cx * s, y: top + cy * s, w: cw * s, fireY: top + fy * s };
}
