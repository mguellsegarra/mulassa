import { VALLS } from './recipes.js';
import { inReach } from './reach.js';
import { t } from './i18n.js';
import tints from './tints.json' with { type: 'json' };
import { mediaUrl } from '../../../core/media-url.js';

const file = id => (id === 'gegants' ? 'gegant' : id); // the figure art is named in the singular

const iconUrl = id => mediaUrl(`/jocs/alchemy/cards/${file(id)}.png`);
export const iconHtml = id => `<img src="${iconUrl(id)}" alt="" draggable="false" decoding="async" loading="lazy">`;

// Valls' arms (a lozenge, gules a fess argent; the crown left off, too fine at this size): the mark of an element only known there.
export const ESCUT = '<svg viewBox="2 14 36 38" aria-hidden="true"><path d="M20 15 37 33 20 51 3 33z" fill="#c0262b" stroke="#7a4a10" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.2 29.4h23.6l3.4 3.6-3.4 3.6H8.2L4.8 33z" fill="#fff2d5"/></svg>';
export const BULB = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" fill="#ffd76a" stroke="#7a4a10" stroke-width="1.4"/>
  <path d="M9.8 18.2h4.4M10.4 20.6h3.2" stroke="#efdcb0" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;
export const orbHtml = id => `<span class="orb">${iconHtml(id)}${VALLS.has(id) ? `<span class="alq-seal" role="img" aria-label="${t('vallsSeal')}">${ESCUT}</span>` : ''}</span>`; // i18n-ok: markup; the label comes from copy.js

const images = new Map();
function imageOf(id) {
  if (images.has(id)) return images.get(id);
  const image = new Image();
  images.set(id, image);
  image.onerror = () => images.delete(id);
  image.src = iconUrl(id);
  return image;
}

// What the player has and what their next mix can make, called again as that grows: all 211 at once were 16 MB on a first visit,
// which on a slow network held back the very icon just discovered.
// Four independent queues. A stalled request holds one slot, never Play or the entire shelf.
export function warmIcons(found = []) {
  const queue = inReach(found).filter(id => !images.has(id));
  const next = async () => {
    while (queue.length) {
      try { await imageOf(queue.shift()).decode(); } catch { /* the name still identifies the element */ }
    }
  };
  for (let i = 0; i < 4; i++) next();
}

export function retryIcons(root) {
  for (const img of root.querySelectorAll('img[src^="/jocs/alchemy/cards/"]')) {
    // Keep the relative path: img.src would expand it to a URL the next online event would miss.
    if (img.complete && !img.naturalWidth) img.src = img.getAttribute('src');
  }
}

// Same light as the art, without a synchronous canvas readback on discovery (tools/jocs/alchemy-tints.py).
export const tintOf = id => tints[file(id)];
