// Alchemy's board and ⚙: the public board (src/jocs/ranking/ui.js; alchemy-score verifies recipes & active time),
// silent background sync with multi-device union merge, and Configuració (settings.js), each loaded when needed.
import { setupRankingUI, RANKING, SUPABASE } from '../../ranking/ui.js';
import { settingsChunk } from '../../settings-chunk.js';
import { ESCUT, BULB } from './icons.js';

export { RANKING };

let onSettings = null;
const loadSettings = settingsChunk('alchemy', () => import('./settings.js'));
export const settings = () => loadSettings().then(m => { onSettings?.(m); onSettings = null; return m; });

const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text == null ? {} : { textContent: text });

const DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;
export function formatStartDate(iso, locale = globalThis.document?.documentElement?.lang || 'ca') {
  if (!iso) return null;
  const m = DATE_PREFIX.exec(String(iso));
  const dt = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' }).format(dt);
}

export function formatPlayTime(ms, t) {
  if (ms == null || !Number.isFinite(ms) || ms <= 0) return '—';
  const totalMin = Math.max(1, Math.round(ms / 60e3));
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  return [h && t('hours', { h }), m && t('minutes', { m })].filter(Boolean).join(' ');
}

export function setupAccount({ t, log, getFound, applyMerged }) {
  const $ = id => document.getElementById(id);
  const REFUSED = new Set(['version', 'mismatch', 'invalid', 'too_large', 'implausible']);
  let syncTimer = 0, lastPosition = null;

  // Silent background sync: merges remote found[] into local, then uploads unsent local discoveries + active time.
  // Never prompts an unsigned-in player.
  async function syncCustom(m) {
    const meState = await m.me().catch(() => null);
    if (!meState?.name || !meState.uid) { lastPosition = null; return; }
    lastPosition = meState.place?.position ?? null;
    // another account took over this browser: the shelf follows it, or what only the old one had could be mixed and never sent
    if (log.adoptOwner(meState.uid)) applyMerged(log.collected());
    if (meState.place?.found?.length) {
      const merged = log.mergeRemote(meState.place.found, getFound(), meState.uid);
      if (merged.merged) applyMerged(merged.found);
    }
    const payload = log.pendingPayload(meState.uid);
    if (!payload) return;
    log.claimOwner(meState.uid);
    try {
      const res = await m.publish({ ...payload, owner: meState.uid });
      if (res?.position) lastPosition = res.position;
      log.markSynced(payload, res?.found ?? []);
      if (res?.found?.length) {
        const merged = log.mergeRemote(res.found, getFound(), meState.uid);
        if (merged.merged) applyMerged(merged.found);
      }
    } catch (e) {
      if (e.code === 'noname' || e.code === 'owner' || e.code === 'released') { lastPosition = null; log.unclaimOwner(meState.uid); }
      else if (REFUSED.has(e.code)) log.markSynced(payload, []);
    }
  }

  function rowSub(r) {
    const out = [];
    if (r.hints != null) {
      const h = el('span', 'alq-rank-hints');
      h.setAttribute('role', 'img');
      h.setAttribute('aria-label', t('rank.hints', { count: r.hints }));
      h.innerHTML = `${BULB}<span>${r.hints}</span>`;
      out.push(h);
    }
    if (r.play_ms != null && Number.isFinite(r.play_ms) && r.play_ms > 0) {
      if (out.length) out.push(el('span', 'alq-rank-sep', '·'));
      out.push(el('span', 'alq-rank-time', formatPlayTime(r.play_ms, t)));
    }
    return out;
  }

  function cardStats(p, stat) {
    const date = formatStartDate(p.started_at) ?? '—';
    const elems = stat('rank.sub', String(p.best));
    const place = stat('rank.cardPlace', `#${p.position}`);
    const valls = stat('rank.cardValls', '');
    const vallsDd = valls.children?.[1] ?? valls.querySelector?.('dd');
    if (vallsDd) {
      vallsDd.className = 'alq-card-valls';
      vallsDd.innerHTML = `${ESCUT}<span>${p.valls ?? 0}</span>`;
    }
    const hints = stat('rank.cardHints', p.hints == null ? '—' : '');
    const hintsDd = hints.children?.[1] ?? hints.querySelector?.('dd');
    if (hintsDd && p.hints != null) {
      hintsDd.className = 'alq-card-hints';
      hintsDd.innerHTML = `${BULB}<span>${p.hints}</span>`;
    }
    const time = stat('rank.cardTime', formatPlayTime(p.play_ms, t));
    const timeDd = time.children?.[1] ?? time.querySelector?.('dd');
    if (timeDd) timeDd.className = 'alq-card-time';
    const started = stat('rank.cardStarted', date);
    return [elems, place, valls, hints, time, started];
  }

  function onBoardMe(meState) {
    const box = $('board-signin'), note = $('board-signin-note'), btn = $('board-signin-btn');
    if (!box) return;
    const show = meState?.uid !== undefined && !meState.name;
    box.hidden = !show;
    if (!show) return;
    // U7: only show the note when explaining a released name; signed-out button already states the action
    note.hidden = !meState.released;
    if (meState.released) note.textContent = t('rank.releasedHint');
    btn.textContent = t(meState.released ? 'rank.rename' : 'rank.signIn');
  }

  const loadService = () => (SUPABASE ? import('./ranking.js') : import('./ranking-mock.js'));
  const rankingUI = setupRankingUI({
    game: 'alchemy',
    t,
    service: loadService,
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
  async function getRank() {
    if (!RANKING) return null;
    await flushSync().catch(() => {});
    return lastPosition;
  }

  return { ...rankingUI, scheduleSync, flushSync, getRank };
}
