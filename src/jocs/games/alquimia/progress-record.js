// The saved shape of Mulassa Alchemy's discovery log (progress-log.js): a new record, and the one in storage with every
// field checked. Copied into supabase/functions/alchemy-score/sim/ with it.
import { BASE, RECIPES } from './recipes.js';

export const RULES_VERSION = 1;
export const MAX_PLAY_MS = 2_147_483_647; // max int32 ms (~24.85 days of active play)
export const MAX_HINTS = 10_000;
export const LOG_KEY = 'minijocs.alquimia.log';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const BASE_SET = new Set(BASE);
export const ALL_SET = new Set([...BASE, ...RECIPES.map(r => r[2])]);

export function defaultUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = new Uint8Array(16);
  globalThis.crypto?.getRandomValues?.(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// deviceId: a new one for every log (the server keeps one log per device)
export const freshRecord = (deviceId, localReset = false) => ({
  v: RULES_VERSION,
  deviceId,
  owner: null,
  timed: true,
  activeMs: 0,
  discoveryMs: 0,
  hints: 0,
  discoveryHints: 0,
  startedAt: null,
  steps: [],
  remote: [],
  syncedCount: 0,
  syncedMs: 0,
  syncedTimed: true,
  localReset,
});

export function readRecord(storage) {
  try {
    const raw = storage?.getItem?.(LOG_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || typeof d.deviceId !== 'string') return null;
    return {
      v: RULES_VERSION,
      deviceId: d.deviceId,
      owner: typeof d.owner === 'string' ? d.owner : null,
      timed: d.timed !== false,
      activeMs: Number.isInteger(d.activeMs) && d.activeMs >= 0 ? Math.min(d.activeMs, MAX_PLAY_MS) : 0,
      discoveryMs: d.timed === false ? null : (Number.isInteger(d.discoveryMs) && d.discoveryMs >= 0 ? Math.min(d.discoveryMs, MAX_PLAY_MS) : 0),
      hints: Number.isInteger(d.hints) && d.hints >= 0 ? Math.min(d.hints, MAX_HINTS) : 0,
      discoveryHints: Number.isInteger(d.discoveryHints) && d.discoveryHints >= 0 ? Math.min(d.discoveryHints, MAX_HINTS) : 0,
      startedAt: typeof d.startedAt === 'string' && DATE_RE.test(d.startedAt) ? d.startedAt : null,
      steps: Array.isArray(d.steps) ? d.steps.filter(s => Array.isArray(s) && s.length === 3) : [],
      remote: Array.isArray(d.remote) ? d.remote.filter(id => typeof id === 'string' && ALL_SET.has(id)) : [],
      syncedCount: Number.isInteger(d.syncedCount) && d.syncedCount >= 0 ? d.syncedCount : 0,
      syncedMs: Number.isInteger(d.syncedMs) && d.syncedMs >= 0 ? d.syncedMs : 0,
      syncedTimed: d.syncedTimed !== false,
      localReset: Boolean(d.localReset),
    };
  } catch { return null; }
}
