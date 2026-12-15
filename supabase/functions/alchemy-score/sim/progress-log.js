// Pure active-play-time clock, discovery derivation log, and multi-device merge state for Mulassa Alchemy.
// Copied into supabase/functions/alchemy-score/sim/ by tools/jocs/alchemy-sim.mjs so client and server share one rule set.
import { BASE, RECIPES } from './recipes.js';

export const RULES_VERSION = 1;
export const MAX_GAP_MS = 60_000; // each idle/pause gap counts at most 60 s
export const MIN_STEP_MS = 750; // minimum active play time per new discovery (matches REVEAL_MS)
export const MIN_AVG_MS = 1500; // minimum average active play time per discovery once AVG_AFTER is reached
export const AVG_AFTER = 20;
export const MAX_PLAY_MS = 2_147_483_647; // max int32 ms (~24.85 days of active play)
export const LOG_KEY = 'minijocs.alquimia.log';

const BASE_SET = new Set(BASE);
const ALL_SET = new Set([...BASE, ...RECIPES.map(r => r[2])]);

export function defaultUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = new Uint8Array(16);
  globalThis.crypto?.getRandomValues?.(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Builds a valid derivation chain [[a, b, r], ...] from BASE (or initialKnown) covering every reachable id in foundIds.
export function reconstructSteps(foundIds, recipes = RECIPES, initialKnown = BASE) {
  const known = new Set(initialKnown);
  const target = new Set((Array.isArray(foundIds) ? foundIds : []).filter(id => ALL_SET.has(id) && !known.has(id)));
  const steps = [];
  let grew = true;
  while (grew && target.size) {
    grew = false;
    for (const [a, b, r] of recipes) {
      if (!target.has(r) || known.has(r) || !known.has(a) || !known.has(b)) continue;
      steps.push([a, b, r]);
      known.add(r);
      target.delete(r);
      grew = true;
    }
  }
  return steps;
}

export function createProgressLog(storage, { now = () => Date.now(), uuid = defaultUuid, recipes = RECIPES } = {}) {
  let lastTickAt = null;
  const fresh = (owner = null, localReset = false) => ({
    v: RULES_VERSION,
    deviceId: uuid(),
    owner,
    timed: true,
    activeMs: 0,
    discoveryMs: 0,
    steps: [],
    remote: [],
    syncedCount: 0,
    syncedMs: 0,
    syncedTimed: true,
    localReset,
  });

  function readRaw() {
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
        steps: Array.isArray(d.steps) ? d.steps.filter(s => Array.isArray(s) && s.length === 3) : [],
        remote: Array.isArray(d.remote) ? d.remote.filter(id => typeof id === 'string' && ALL_SET.has(id)) : [],
        syncedCount: Number.isInteger(d.syncedCount) && d.syncedCount >= 0 ? d.syncedCount : 0,
        syncedMs: Number.isInteger(d.syncedMs) && d.syncedMs >= 0 ? d.syncedMs : 0,
        syncedTimed: d.syncedTimed !== false,
        localReset: Boolean(d.localReset),
      };
    } catch { return null; }
  }

  let st = readRaw();
  let hadSaved = Boolean(st);
  if (!st) st = fresh();

  const save = () => { try { storage?.setItem?.(LOG_KEY, JSON.stringify(st)); } catch { /* quota or private mode */ } };

  // Reconciles minijocs.alquimia.found against the log (handles 1.6 legacy progress or an old tab finding elements).
  function syncFound(foundIds) {
    const extras = (Array.isArray(foundIds) ? foundIds : []).filter(id => ALL_SET.has(id) && !BASE_SET.has(id));
    if (!hadSaved) {
      hadSaved = true;
      if (extras.length > 0) {
        st.timed = false;
        st.activeMs = 0;
        st.discoveryMs = null;
        st.steps = reconstructSteps(extras, recipes);
      }
      save();
      return st;
    }
    const accounted = new Set([...BASE, ...st.remote, ...st.steps.map(s => s[2])]);
    const missing = extras.filter(id => !accounted.has(id));
    if (missing.length > 0) {
      const added = reconstructSteps(missing, recipes, accounted);
      if (added.length > 0) {
        st.steps.push(...added);
        st.timed = false;
        st.discoveryMs = null;
        save();
      }
    }
    return st;
  }

  function resume(t = now()) {
    lastTickAt = t;
  }

  function tick(t = now()) {
    if (lastTickAt == null) return st.activeMs;
    const raw = t - lastTickAt;
    lastTickAt = t;
    const delta = Math.max(0, Math.min(Math.round(raw), MAX_GAP_MS));
    if (delta > 0) {
      st.activeMs = Math.min(MAX_PLAY_MS, st.activeMs + delta);
      save();
    }
    return st.activeMs;
  }

  function pause(t = now()) {
    if (lastTickAt != null) tick(t);
    lastTickAt = null;
  }

  function recordDiscovery(a, b, result, t = now()) {
    if (lastTickAt != null) tick(t);
    if (!ALL_SET.has(result) || BASE_SET.has(result)) return false;
    if (st.steps.some(s => s[2] === result) || st.remote.includes(result)) return false;
    st.steps.push([a, b, result]);
    if (st.timed) {
      const floorStep = (st.discoveryMs ?? 0) + MIN_STEP_MS;
      const floorAvg = st.steps.length >= AVG_AFTER ? st.steps.length * MIN_AVG_MS : 0;
      st.activeMs = Math.min(MAX_PLAY_MS, Math.max(st.activeMs, floorStep, floorAvg));
      st.discoveryMs = st.activeMs;
    }
    save();
    return true;
  }

  function pendingPayload(uid = null) {
    if (st.owner && uid && st.owner !== uid) return null;
    if (st.steps.length === 0) return null;
    const dirty = st.steps.length > st.syncedCount
      || (st.timed && (st.discoveryMs ?? 0) > st.syncedMs)
      || (!st.timed && st.syncedTimed !== false);
    if (!dirty) return null;
    return {
      v: RULES_VERSION,
      deviceId: st.deviceId,
      steps: st.steps.map(s => [...s]),
      playMs: st.timed ? st.discoveryMs : null,
      timed: st.timed,
    };
  }

  function claimOwner(uid) {
    if (!uid || st.owner) return;
    st.owner = uid;
    save();
  }

  function unclaimOwner(uid) {
    if (!uid || st.owner !== uid || st.syncedCount > 0) return;
    st.owner = null;
    save();
  }

  function markSynced(payload, remoteFound = []) {
    st.syncedCount = Math.max(st.syncedCount, payload.steps.length);
    if (payload.timed) st.syncedMs = Math.max(st.syncedMs, payload.playMs ?? 0);
    st.syncedTimed = payload.timed;
    if (!st.localReset && Array.isArray(remoteFound)) {
      const stepIds = new Set(st.steps.map(s => s[2]));
      const remoteSet = new Set(st.remote);
      for (const id of remoteFound) {
        if (ALL_SET.has(id) && !BASE_SET.has(id) && !stepIds.has(id)) remoteSet.add(id);
      }
      st.remote = [...remoteSet];
    }
    save();
  }

  function mergeRemote(remoteFound, localFound, uid = null) {
    if (st.owner && uid && st.owner !== uid) return { merged: false, found: [...localFound], added: [] };
    let changed = false;
    if (uid && !st.owner) { st.owner = uid; changed = true; }
    if (st.localReset || !Array.isArray(remoteFound) || !remoteFound.length) {
      if (changed) save();
      return { merged: false, found: [...localFound], added: [] };
    }
    const localSet = new Set(localFound);
    const stepIds = new Set(st.steps.map(s => s[2]));
    const remoteSet = new Set(st.remote);
    const added = [];
    for (const id of remoteFound) {
      if (!ALL_SET.has(id) || localSet.has(id)) continue;
      localSet.add(id);
      added.push(id);
      if (!BASE_SET.has(id) && !stepIds.has(id)) remoteSet.add(id);
    }
    if (added.length > 0) {
      st.remote = [...remoteSet];
      changed = true;
    }
    if (changed) save();
    return { merged: added.length > 0, found: [...localSet], added };
  }

  function reset() {
    lastTickAt = null;
    st = fresh(st.owner, true);
    hadSaved = true;
    save();
  }

  return {
    state: () => ({ ...st, steps: st.steps.map(s => [...s]), remote: [...st.remote] }),
    syncFound,
    resume,
    tick,
    pause,
    recordDiscovery,
    pendingPayload,
    claimOwner,
    unclaimOwner,
    markSynced,
    mergeRemote,
    reset,
  };
}
