// Account and sign-up analytics (docs/ops/analytics.md). onAccount only says «something changed», so the step is the difference
// from the last profile seen on this device.
import { analytics } from './analytics.js';
import { savedName } from './leaderboard-identity.js';
import { store } from '../platform/storage.js';

const ACCOUNT_SEEN_KEY = 'analytics-account';

export const signupStep = (step, flow, error) => analytics.track('signup_step', { result: step, level: flow,
  ...(error && { p: { code: String(error.code || error.name || 'Error').slice(0, 40) } }) });

export function reportAccount(service, kv = store, tracker = analytics) {
  if (tracker.on === false) return; // off: no profile reads for nothing
  // a profile from before the tracker is not «created»
  if (kv.get(ACCOUNT_SEEN_KEY) == null) {
    const { alias, verified } = savedName(kv);
    kv.set(ACCOUNT_SEEN_KEY, JSON.stringify(alias ? { verified } : null));
  }
  async function look(gone) {
    const id = await service.ownerId();
    const profile = id ? await service.profile() : null;
    if (id && !profile) return; // a session with no row yet (a sign-up half way)
    let before = null;
    try { before = JSON.parse(kv.get(ACCOUNT_SEEN_KEY)); } catch { /* none */ }
    const now = profile ? { id, verified: profile.verified === true } : null;
    const same = before && now && (!before.id || before.id === now.id);
    let step = null;
    if (now && !same) step = now.verified ? null : 'created'; // a confirmed one from elsewhere is a recovery, not a sign-up
    else if (now) step = now.verified && !before.verified ? 'confirmed' : null;
    else if (before) step = gone ? 'deleted' : 'signed_out';
    kv.set(ACCOUNT_SEEN_KEY, JSON.stringify(now));
    if (step) tracker.track('account', { result: step });
  }
  let chain = Promise.resolve();
  service.onAccount?.(e => { chain = chain.then(() => look(e.type === 'gone')).catch(() => { /* offline: the next change tells */ }); });
}
