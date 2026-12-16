// Pure active-play-time clock, discovery derivation log, and multi-device merge state for Mulassa Alchemy.
// Copied into supabase/functions/alchemy-score/sim/ by tools/jocs/alchemy-sim.mjs so client and server share one rule set.
import { BASE, RECIPES } from './recipes.js';
import { ALL_SET, BASE_SET, LOG_KEY, MAX_HINTS, MAX_PLAY_MS, RULES_VERSION, defaultUuid, freshRecord, readRecord } from './progress-record.js';
import { reconstructSteps } from './chain.js';

export { LOG_KEY, MAX_HINTS, MAX_PLAY_MS, RULES_VERSION };

export const MAX_GAP_MS = 60_000; // each idle/pause gap counts at most 60 s
export const MIN_STEP_MS = 1200; // minimum active play time per new discovery (~1330 ms animation)
export const MIN_AVG_MS = 2500; // minimum average active play time per discovery once AVG_AFTER is reached
export const AVG_AFTER = 20;

const localDate = ms => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function createProgressLog(storage, { now = () => Date.now(), uuid = defaultUuid, recipes = RECIPES } = {}) {
  let lastTickAt = null;
  let st = readRecord(storage);
  let hadSaved = Boolean(st);
  if (!st) st = freshRecord(uuid());

  let unsaved = false; // the browser refused the last write: what it holds is older than st
  const save = () => { try { storage?.setItem?.(LOG_KEY, JSON.stringify(st)); unsaved = false; } catch { unsaved = true; /* quota or private mode */ } };

  // Re-reads storage before mutations so a second open tab never overwrites newer discoveries or flips timed=false.
  function refresh() {
    if (unsaved) return;
    const latest = readRecord(storage);
    if (!latest) return;
    if (latest.deviceId !== st.deviceId) lastTickAt = null;
    st = latest;
    hadSaved = true;
  }

  // The server walks the steps in order from BASE and the account's elements, and refuses them all over one it cannot
  // follow: steps that don't hold are derived again, those that can't be are dropped, and the rest is sent anew.
  function settleSteps() {
    const known = new Set([...BASE, ...st.remote]);
    if (st.steps.every(([a, b, r]) => known.has(a) && known.has(b) && known.add(r))) return false;
    st.steps = reconstructSteps(st.steps.map(s => s[2]), recipes, [...BASE, ...st.remote]);
    st.syncedCount = 0;
    st.syncedMs = 0;
    return true;
  }

  // The collection the log answers for: every discovery of any tab and the account's own elements. Ids it knows nothing of
  // stay for a player with no account; with one they are another account's (shared browser) and could never be sent.
  function collected(foundIds = []) {
    refresh();
    const own = st.owner ? [] : foundIds.filter(id => ALL_SET.has(id));
    return [...new Set([...BASE, ...own, ...st.remote, ...st.steps.map(s => s[2])])];
  }

  function adoptOwner(uid) {
    refresh();
    if (!uid || !st.owner || st.owner === uid) return false;
    st.deviceId = uuid();
    st.owner = uid;
    st.syncedCount = 0;
    st.syncedMs = 0;
    st.syncedTimed = true;
    st.remote = [];
    // the new account has none of the old one's merged elements: keep only what this browser can derive from BASE,
    // or a step built on a remote ingredient would fail verification (422 mismatch) on every later sync
    st.steps = reconstructSteps(st.steps.map(s => s[2]), recipes);
    st.localReset = false;
    save();
    return true;
  }

  // Reconciles minijocs.alquimia.found against the log (handles 1.6 legacy progress or an old tab finding elements).
  function syncFound(foundIds) {
    refresh();
    const extras = (Array.isArray(foundIds) ? foundIds : []).filter(id => ALL_SET.has(id) && !BASE_SET.has(id));
    if (!hadSaved) {
      hadSaved = true;
      if (extras.length > 0) {
        st.timed = false;
        st.activeMs = 0;
        st.discoveryMs = null;
        st.startedAt = null;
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
    if (settleSteps()) save();
    return st;
  }

  function resume(t = now()) {
    refresh();
    if (lastTickAt != null) return;
    lastTickAt = t;
  }

  function tick(t = now()) {
    refresh();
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

  function tap(t = now()) {
    refresh();
    if (lastTickAt == null) { lastTickAt = t; return st.activeMs; }
    return tick(t);
  }

  function pause(t = now()) {
    refresh();
    if (lastTickAt != null) tick(t);
    lastTickAt = null;
  }

  function recordHint() {
    refresh();
    st.hints = Math.min(MAX_HINTS, st.hints + 1);
    save();
    return st.hints;
  }

  function recordDiscovery(a, b, result, t = now()) {
    refresh();
    if (lastTickAt != null) tick(t);
    if (!ALL_SET.has(result) || BASE_SET.has(result)) return false;
    if (st.steps.some(s => s[2] === result) || st.remote.includes(result)) return false;
    st.steps.push([a, b, result]);
    st.discoveryHints = st.hints;
    if (st.timed) {
      if (!st.startedAt) st.startedAt = localDate(t);
      const floorStep = (st.discoveryMs ?? 0) + MIN_STEP_MS;
      const floorAvg = (st.steps.length + st.remote.length) >= AVG_AFTER ? st.steps.length * MIN_AVG_MS : 0;
      st.activeMs = Math.min(MAX_PLAY_MS, Math.max(st.activeMs, floorStep, floorAvg));
      st.discoveryMs = st.activeMs;
    }
    save();
    return true;
  }

  function pendingPayload(uid = null) {
    refresh();
    if (uid) adoptOwner(uid);
    if (settleSteps()) save();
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
      hints: st.discoveryHints,
      timed: st.timed,
      startedAt: st.startedAt,
    };
  }

  function claimOwner(uid) {
    refresh();
    if (!uid) return;
    if (st.owner && st.owner !== uid) { adoptOwner(uid); return; }
    if (st.owner) return;
    st.owner = uid;
    save();
  }

  function unclaimOwner(uid) {
    refresh();
    if (!uid || st.owner !== uid || st.syncedCount > 0 || st.remote.length) return; // (with the account's elements in it, it is the account's)
    st.owner = null;
    save();
  }

  function markSynced(payload, remoteFound = []) {
    refresh();
    if (!payload || payload.deviceId !== st.deviceId) return;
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
    refresh();
    let changed = uid ? adoptOwner(uid) : false;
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
      if (!ALL_SET.has(id)) continue;
      if (!BASE_SET.has(id) && !stepIds.has(id)) remoteSet.add(id); // shown already or not: the log must know it is the account's
      if (localSet.has(id)) continue;
      localSet.add(id);
      added.push(id);
    }
    if (remoteSet.size > st.remote.length) {
      st.remote = [...remoteSet];
      changed = true;
    }
    if (changed) save();
    return { merged: added.length > 0, found: [...localSet], added };
  }

  function reset() {
    const wasRunning = lastTickAt != null;
    st = freshRecord(uuid(), true);
    hadSaved = true;
    lastTickAt = wasRunning ? now() : null;
    save();
  }

  return {
    state: () => { refresh(); return { ...st, steps: st.steps.map(s => [...s]), remote: [...st.remote] }; },
    syncFound,
    collected,
    adoptOwner,
    resume,
    tick,
    tap,
    pause,
    recordHint,
    recordDiscovery,
    pendingPayload,
    claimOwner,
    unclaimOwner,
    markSynced,
    mergeRemote,
    reset,
  };
}
