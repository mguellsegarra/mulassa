// One drawing per mechanic (mechanics.js), owned here: the new-mechanic card (intro.js) shows INTRO_ART, the level path's
// medallions and their sheet show MECHANIC_ART.
const body = (x) => `<rect x="${x}" y="30" width="46" height="60" rx="18" fill="#ff6a1a" stroke="#ffd15c" stroke-width="4"/>`
  + `<path d="M${x + 23} 6c9 9 13 15 13 22a13 13 0 0 1-26 0c0-7 4-13 13-22z" fill="#ffd15c"/>`;
export const INTRO_ART = {
  hooded: '<svg viewBox="0 0 120 120" aria-hidden="true">'
    + '<path d="M60 14C38 14 26 34 26 58v44h68V58C94 34 82 14 60 14z" fill="#3b2a4d" stroke="#ff9436" stroke-width="4" stroke-linejoin="round"/>'
    + '<ellipse cx="60" cy="56" rx="19" ry="23" fill="#140404"/>'
    + `<text x="60" y="68" text-anchor="middle" font-size="36" font-weight="800" font-family="'Baloo 2',sans-serif" fill="#ffd15c">?</text></svg>`,
  link: `<svg viewBox="0 0 170 120" aria-hidden="true">${body(10)}${body(114)}<g fill="none" stroke="#ffd15c" stroke-width="5">`
    + '<rect x="52" y="52" width="30" height="16" rx="8"/><rect x="88" y="52" width="30" height="16" rx="8"/></g></svg>',
};

const SVG_OPEN = '<svg viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';

export const MECHANIC_ART = {
  ...INTRO_ART,
  // Bloc gegant: massive glowing amber-red iron-strapped pixel monolith
  big: `${SVG_OPEN}
    <defs>
      <linearGradient id="m-big" x1="16" y1="14" x2="80" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffbe3b"/><stop offset=".55" stop-color="#ff5a1a"/><stop offset="1" stop-color="#a81608"/>
      </linearGradient>
    </defs>
    <rect x="14" y="14" width="68" height="68" rx="14" fill="url(#m-big)" stroke="#161211" stroke-width="5"/>
    <path d="M17 34h62M17 62h62M36 17v62M60 17v62" stroke="#2d1410" stroke-width="5" opacity=".55"/>
    <rect x="24" y="24" width="48" height="48" rx="8" fill="none" stroke="#ffe082" stroke-width="3" opacity=".8"/>
    <path d="M22 20h10v6H22z" fill="#fff3c4" opacity=".85"/>
    <circle cx="24" cy="24" r="3.5" fill="#161211"/><circle cx="72" cy="24" r="3.5" fill="#161211"/>
    <circle cx="24" cy="72" r="3.5" fill="#161211"/><circle cx="72" cy="72" r="3.5" fill="#161211"/>
  </svg>`,

  // Diable amb cadenat: chunky gleaming golden wrought-iron padlock (matching hazardArt.js)
  lock: `${SVG_OPEN}
    <defs>
      <linearGradient id="m-pad" x1="48" y1="40" x2="48" y2="84" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ffe266"/><stop offset=".6" stop-color="#ff9d1a"/><stop offset="1" stop-color="#c95a06"/>
      </linearGradient>
    </defs>
    <path d="M31 44V31a17 17 0 0 1 34 0v13" stroke="#161211" stroke-width="15" stroke-linecap="round"/>
    <path d="M31 44V31a17 17 0 0 1 34 0v13" stroke="#ffd15c" stroke-width="7.5" stroke-linecap="round"/>
    <rect x="20" y="42" width="56" height="42" rx="14" fill="url(#m-pad)" stroke="#161211" stroke-width="5"/>
    <path d="M28 50h14" stroke="#fff6cf" stroke-width="4" stroke-linecap="round" opacity=".85"/>
    <circle cx="48" cy="59" r="6.5" fill="#161211"/>
    <path d="M44.5 62h7l2.5 13h-12Z" fill="#161211"/>
  </svg>`,

  // Tanca de ratlles: striped crimson-and-gold correfoc barrier gate
  gate: `${SVG_OPEN}
    <defs>
      <clipPath id="m-bar"><rect x="14" y="34" width="68" height="28" rx="7"/></clipPath>
    </defs>
    <rect x="16" y="20" width="12" height="58" rx="4" fill="#4c3e4a" stroke="#161211" stroke-width="4.5"/>
    <rect x="68" y="20" width="12" height="58" rx="4" fill="#4c3e4a" stroke="#161211" stroke-width="4.5"/>
    <g clip-path="url(#m-bar)">
      <rect x="14" y="34" width="68" height="28" fill="#ffd15c"/>
      <path d="M8 66 26 30h13L21 66Zm25 0 18-36h13L46 66Zm25 0 18-36h13L71 66Z" fill="#d92414"/>
    </g>
    <rect x="14" y="34" width="68" height="28" rx="7" fill="none" stroke="#161211" stroke-width="5"/>
  </svg>`,

  // Tub de blocs: dark iron launcher pipe spitting glowing pixel blocks
  pipe: `${SVG_OPEN}
    <defs>
      <linearGradient id="m-pipe" x1="18" y1="28" x2="72" y2="74" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#6c697a"/><stop offset=".5" stop-color="#3a3645"/><stop offset="1" stop-color="#1e1b24"/>
      </linearGradient>
    </defs>
    <rect x="56" y="14" width="20" height="20" rx="5" fill="#ffd15c" stroke="#161211" stroke-width="4.5"/>
    <rect x="68" y="32" width="16" height="16" rx="4" fill="#ff6a1a" stroke="#161211" stroke-width="4"/>
    <path d="M16 42h38v34H16z" fill="url(#m-pipe)" stroke="#161211" stroke-width="5" stroke-linejoin="round"/>
    <rect x="46" y="35" width="18" height="48" rx="6" fill="#524d61" stroke="#161211" stroke-width="5"/>
    <path d="M22 50h20" stroke="#9e9ab0" stroke-width="4" stroke-linecap="round" opacity=".6"/>
  </svg>`,

  // Color amagat: purple mystery pixel cube with bold golden ?
  surprise: `${SVG_OPEN}
    <defs>
      <linearGradient id="m-mys" x1="18" y1="16" x2="78" y2="80" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#7c5cb0"/><stop offset="1" stop-color="#3c2661"/>
      </linearGradient>
    </defs>
    <rect x="16" y="16" width="64" height="64" rx="14" fill="url(#m-mys)" stroke="#161211" stroke-width="5"/>
    <rect x="23" y="23" width="50" height="50" rx="9" fill="none" stroke="#c3a4f5" stroke-width="3" opacity=".5"/>
    <text x="48" y="64" text-anchor="middle" font-family="'Baloo 2',system-ui,sans-serif" font-weight="800" font-size="44"
      fill="#ffd15c" stroke="#161211" stroke-width="4" paint-order="stroke">?</text>
  </svg>`,

  // Serp de foc: coiled fiery red-gold segmented fire serpent
  snake: `${SVG_OPEN}
    <path d="M22 68c0-14 14-14 26-14s24-2 24-16c0-12-10-18-24-18-10 0-16 4-20 10" stroke="#161211" stroke-width="20" stroke-linecap="round"/>
    <path d="M22 68c0-14 14-14 26-14s24-2 24-16c0-12-10-18-24-18-10 0-16 4-20 10" stroke="#ff5a1a" stroke-width="11" stroke-linecap="round"/>
    <path d="M22 68c0-14 14-14 26-14s24-2 24-16" stroke="#ffd15c" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 10"/>
    <circle cx="28" cy="28" r="11" fill="#d92414" stroke="#161211" stroke-width="4.5"/>
    <circle cx="25" cy="26" r="3" fill="#ffe878"/>
    <path d="M16 32 9 35m7-3-5 7" stroke="#ffd15c" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  // Ouera: wooden crate holding bright cracked ember eggs
  egg: `${SVG_OPEN}
    <ellipse cx="34" cy="40" rx="14" ry="18" fill="#ffe699" stroke="#161211" stroke-width="4.5"/>
    <ellipse cx="62" cy="40" rx="14" ry="18" fill="#ffb84d" stroke="#161211" stroke-width="4.5"/>
    <path d="M28 38l5 5 5-4 4 4M56 38l5 5 5-4 4 4" stroke="#b81b09" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="14" y="48" width="68" height="32" rx="10" fill="#8f4a1a" stroke="#161211" stroke-width="5"/>
    <path d="M24 58h48M24 69h48" stroke="#5c2c0c" stroke-width="4" stroke-linecap="round"/>
  </svg>`,

  // Diables dins el pou: dark stone pit with mischievous glowing devil eyes inside
  mouth: `${SVG_OPEN}
    <circle cx="48" cy="50" r="33" fill="#4f4959" stroke="#161211" stroke-width="5"/>
    <circle cx="48" cy="50" r="23" fill="#120912" stroke="#161211" stroke-width="4"/>
    <path d="M35 44l7 5-7 3zM61 44l-7 5 7 3z" fill="#ffd15c"/>
    <circle cx="48" cy="26" r="3.5" fill="#ff6a1a"/>
    <circle cx="57" cy="21" r="2.5" fill="#ffd15c"/>
  </svg>`,

  // Placa de gel: faceted translucent cyan ice slab
  ice: `${SVG_OPEN}
    <defs>
      <linearGradient id="m-ice" x1="16" y1="16" x2="80" y2="80" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#e3fbff"/><stop offset=".5" stop-color="#6cd7ff"/><stop offset="1" stop-color="#1b7fc2"/>
      </linearGradient>
    </defs>
    <polygon points="24,14 74,18 84,54 68,82 20,78 12,44" fill="url(#m-ice)" stroke="#161211" stroke-width="5" stroke-linejoin="round"/>
    <path d="M28 28 46 24 38 42ZM58 34 72 48 60 66" fill="#fff" opacity=".55"/>
    <path d="M26 60 44 48 64 58" stroke="#104973" stroke-width="3" stroke-linecap="round" opacity=".5"/>
  </svg>`,

  // Cops per obrir pas: tilted iron-and-orange hammer over wooden plank (matching hazardArt.js)
  wood: `${SVG_OPEN}
    <rect x="14" y="62" width="68" height="18" rx="6" fill="#8f4a1a" stroke="#161211" stroke-width="4.5"/>
    <g transform="rotate(-32 48 44)">
      <rect x="42" y="34" width="12" height="42" rx="5" fill="#ff9436" stroke="#161211" stroke-width="4.5"/>
      <rect x="22" y="14" width="52" height="26" rx="8" fill="#d3d9e8" stroke="#161211" stroke-width="4.5"/>
      <rect x="26" y="18" width="44" height="8" rx="4" fill="#fff" opacity=".7"/>
    </g>
  </svg>`,

  // Diable atrapat al gel: red horned devil silhouette frozen inside cyan ice cube
  frozen: `${SVG_OPEN}
    <defs>
      <linearGradient id="m-frz" x1="14" y1="14" x2="82" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#d4f7ff" stop-opacity=".85"/><stop offset="1" stop-color="#2c9cd9" stop-opacity=".9"/>
      </linearGradient>
    </defs>
    <rect x="16" y="16" width="64" height="64" rx="14" fill="url(#m-frz)" stroke="#161211" stroke-width="5"/>
    <path d="M36 42 30 27l12 9M60 42l6-15-12 9" fill="#d92414" stroke="#161211" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="48" cy="52" r="16" fill="#d92414" stroke="#161211" stroke-width="3.5"/>
    <circle cx="42" cy="50" r="3" fill="#ffd15c"/><circle cx="54" cy="50" r="3" fill="#ffd15c"/>
    <path d="M24 24 44 24 24 44Z" fill="#fff" opacity=".6"/>
    <path d="M62 24 72 34M26 68 38 72" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
  </svg>`,
};
