// Alchemy's board and ⚙: the public board (src/jocs/ranking/ui.js; alchemy-score verifies recipes & active time),
// silent background sync with multi-device union merge, and Configuració (settings.js), each loaded when needed.
import { setupRankingUI, RANKING, SUPABASE } from '../../ranking/ui.js';
import { settingsChunk } from '../../settings-chunk.js';

export { RANKING };

let onSettings = null;
const loadSettings = settingsChunk('alchemy', () => import('./settings.js'));
export const settings = () => loadSettings().then(m => { onSettings?.(m); onSettings = null; return m; });

const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text == null ? {} : { textContent: text });

export function formatStartDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

export function setupAccount({ t, log, getFound, applyMerged }) {
  const $ = id => document.getElementById(id);
  const REFUSED = new Set(['version', 'mismatch', 'invalid', 'too_large', 'implausible']);
  let syncTimer = 0;

  // Silent background sync: merges remote found[] into local, then uploads unsent local discoveries + active time.
  // Never prompts an unsigned-in player.
  async function syncCustom(m) {
    const meState = await m.me().catch(() => null);
    if (!meState?.name || !meState.uid) return;
    if (meState.place?.found?.length) {
      const merged = log.mergeRemote(meState.place.found, getFound(), meState.uid);
      if (merged.merged) applyMerged(merged.found);
    }
    const payload = log.pendingPayload(meState.uid);
    if (!payload) return;
    log.claimOwner(meState.uid);
    try {
      const res = await m.publish(payload);
      log.markSynced(payload, res?.found ?? []);
      if (res?.found?.length) {
        const merged = log.mergeRemote(res.found, getFound(), meState.uid);
        if (merged.merged) applyMerged(merged.found);
      }
    } catch (e) {
      if (e.code === 'noname') log.unclaimOwner(meState.uid);
      else if (REFUSED.has(e.code)) log.markSynced(payload, []);
    }
  }

  function rowSub(r) {
    const date = formatStartDate(r.started_at);
    return date ? [el('span', 'alq-rank-date', t('rank.started', { date }))] : [];
  }

  function cardStats(p, stat) {
    const date = formatStartDate(p.started_at) ?? '—';
    const elems = stat('rank.cardElements', String(p.best));
    const place = stat('rank.cardPlace', `#${p.position}`);
    const started = stat('rank.cardStarted', date);
    return [elems, place, started];
  }

  function onBoardMe(meState) {
    const box = $('board-signin'), note = $('board-signin-note'), btn = $('board-signin-btn');
    if (!box) return;
    const show = !meState?.name;
    box.hidden = !show;
    if (!show) return;
    // U7: only show the note when explaining a released name; signed-out button already states the action
    note.hidden = !meState.released;
    if (meState.released) note.textContent = t('rank.releasedHint');
    btn.textContent = t(meState.released ? 'rank.rename' : 'rank.signIn');
  }

  const rankingUI = setupRankingUI({
    game: 'alchemy',
    t,
    service: () => (SUPABASE ? import('./ranking.js') : import('./ranking-mock.js')),
    sub: rowSub,
    cardStats,
    onBoardMe,
    syncCustom,
    focusBack: () => $('menu-best').focus({ focusVisible: false }),
  });

  onSettings = m => m.onAccount?.(rankingUI.accountChanged);
  $('menu-best').hidden = !RANKING;
  $('settings').addEventListener('click', () => settings().then(m => m.openSettings(() => $('settings').focus({ focusVisible: false })), () => {}));
  $('board-signin-btn')?.addEventListener('click', () => {
    settings().then(m => m.openAccount(() => $('board-close').focus({ focusVisible: false })), () => {});
  });

  function scheduleSync(ms = 8000) {
    if (!RANKING) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncTimer = 0; rankingUI.sync(); }, ms);
  }
  function flushSync() {
    clearTimeout(syncTimer);
    syncTimer = 0;
    return rankingUI.sync();
  }

  return { ...rankingUI, scheduleSync, flushSync };
}
