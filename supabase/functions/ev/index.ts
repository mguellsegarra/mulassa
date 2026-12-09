import { createClient } from 'npm:@supabase/supabase-js@2';
import { readCapped } from '../_shared/read-capped.ts';
import { clientIp } from '../_shared/client-ip.js';

// Gaming analytics' way in (docs/ops/analytics.md): a keepalive fetch from a page, text/plain with no key and no headers; a page with a session
// puts its access token in the body. It checks the origin, caps the body, verifies the token with Auth and hands the rest to
// analytics_ingest (validation and rate limits live there). It answers 204 whatever happened:
// the page can act on none of it. Off unless the secret TRACK_ENABLED=true: the endpoint is public, the client's switch does not close it.
const MAX_BYTES = 32 * 1024;
const APP_ORIGINS = ['https://app.mulassa.cat', 'capacitor://app.mulassa.cat']; // the app's web views (Android, iOS)

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const allowed = (Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean).concat(APP_ORIGINS);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin',
  };
  const known = !!origin && allowed.includes(origin);
  if (known) { headers['Access-Control-Allow-Origin'] = origin; headers['Access-Control-Allow-Credentials'] = 'true'; } // a beacon sends credentials
  const done = () => new Response(null, { status: 204, headers });
  if (Deno.env.get('TRACK_ENABLED') !== 'true' || !known || req.method !== 'POST') return done();
  const url = Deno.env.get('SUPABASE_URL');
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !secret) return done();
  try {
    if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return done();
    const text = await readCapped(req, MAX_BYTES);
    if (!text) return done();
    // the token goes to Auth only: never logged, never handed to the database
    const { token, ...batch } = JSON.parse(text);
    // the address only as a hash that changes every day, salted with the project's own secret; the address is never stored
    const ip = clientIp(req.headers);
    const salted = new TextEncoder().encode(`${secret}|${new Date().toISOString().slice(0, 10)}|${ip}`);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', salted)), b => b.toString(16).padStart(2, '0')).join('');
    const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    // the account is Auth's word, never the body's; a refused token leaves the batch unverified
    const uid = typeof token === 'string' ? (await admin.auth.getUser(token)).data?.user?.id ?? null : null;
    const { error } = await admin.rpc('analytics_ingest', { p_batch: batch, p_ip_hash: hash, p_country: req.headers.get('cf-ipcountry'), p_uid: uid });
    if (error) console.error('ev: ingest failed', error.code);
  } catch { /* not JSON, or the database is away: the batch is lost */ }
  return done();
});
