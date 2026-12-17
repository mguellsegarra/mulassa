// Sharing a result (pure, no DOM): the text and link that go with the image, and which way the platform can share.
// Everything is made on the device; the link is the game's address alone (no ids, no tracking parameters).
import { DIFFS } from '../game/chart.js';
import { tr } from '../i18n/messages.js';
import { fmtNum } from '../i18n/format.js';
import { traitsOf } from '../figures/index.js';

export const SITE = 'https://mulassa.cat/tap/'; // the link sent; the image prints SITE_LABEL
export const SITE_LABEL = 'mulassa.cat'; // the line printed on the results card and the image
export const HASHTAGS = '#MulassaTapTap #Valls';
export const CARD_FILE = 'mulassa-tap-tap-dance.jpg';

const diffName = d => DIFFS[d]?.name ?? DIFFS[0].name;

// --- outcome, text and the funny line
// run: { pct, score (comparable points), diff, reason ('clear'|'fail'), stars (0-3), newRecord, practice } — a collapse is never shared (share-ui.js)
export function outcomeOf(run) {
  if (run.newRecord) return 'record';
  return run.reason === 'clear' ? 'clear' : 'fail';
}
// Emojis: 🫏 (the donkey: the nearest to a mulassa; iOS 16.4+ / recent Android) opens every text, a festive one per
// outcome closes it. Short on purpose: X counts an emoji as 2 and the link as 23 (tests/services/share.mjs keeps it under 280).
export const MULA = '🫏';
export const shareText = run => (run.song ? `🎵 ${run.song}\n${caption(run)}` : caption(run));
function caption(run) { // the caption (the link goes apart: share()'s url, the intents' url=)
  const d = diffName(run.diff), p = `${run.pct}%`;
  const t = traitsOf(run.figureId); // (no figure: the Mulassa)
  if (t.shareKey) return tr(t.shareKey, { pct: p, diff: d }); // a figure with its own caption (no outcome lines yet)
  const outcome = outcomeOf(run);
  const line = tr(t.shareLines + outcome, { mula: t.shareEmoji, pct: p, diff: d, ...(outcome === 'record' && { score: fmtNum(run.score) }) });
  return `${line} ${HASHTAGS}`;
}
// «Presumeix-ne!»: a gentle nudge only when there's something to show off; never in the practice
export const bragWorthy = run => !run.practice && run.reason !== 'collapse'
  && (Boolean(run.newRecord) || run.stars === 3);

// --- how this platform shares: the system sheet with the image alone, else save it (WhatsApp / X / Més… send the text + link).
// A mouse (desk) always saves: desktop Chrome's sheet can share files but has no «save to Downloads».
export function shareMode(nav, file, desk = false) {
  if (desk) return 'download';
  try { if (file && typeof nav?.share === 'function' && nav.canShare?.({ files: [file] })) return 'share'; } catch { /* no files */ }
  return 'download';
}
// the link only (Més…): the system sheet with the caption + link where there is one, else copy the link
export function linkMode(nav, data) {
  try { if (typeof nav?.share === 'function' && (nav.canShare ? nav.canShare(data) : true)) return 'share'; } catch { /* no sheet */ }
  return 'copy';
}
export const shareLinks = (text, url) => ({
  x: `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
  whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
});
export const isCancel = err => err?.name === 'AbortError'; // the person closed the share sheet: say nothing
