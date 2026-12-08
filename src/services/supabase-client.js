// The Supabase client, made once on first use (the SDK is a lazy import): this browser's session persists only where
// localStorage works.
const env = import.meta.env ?? {};
const AUTH_STORAGE_KEY = 'mulassa-leaderboard-session';
let clientPromise;
// The stored session's access token for gaming analytics, read where supabase-js keeps it: no SDK load, and in time for a
// beacon. null: no session here; undefined: expired or unreadable, so nothing is said.
export function sessionToken(storage, now = Date.now()) {
  try {
    const raw = (storage ?? globalThis.localStorage).getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s.expires_at * 1000 > now ? s.access_token : undefined;
  } catch { return undefined; }
}
export async function getClient() {
  if (!clientPromise) clientPromise = import('@supabase/supabase-js').then(({ createClient }) => {
    let storage, persistent = false;
    try {
      storage = globalThis.localStorage;
      const key = 'mulassa-storage-probe'; storage.setItem(key, '1'); storage.removeItem(key);
      persistent = true;
    } catch { storage = undefined; }
    const c = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: persistent, storage, storageKey: AUTH_STORAGE_KEY, detectSessionInUrl: false },
    });
    c.mulassaPersistentStorage = persistent;
    return c;
  }).catch(error => { clientPromise = null; throw error; });
  return clientPromise;
}
