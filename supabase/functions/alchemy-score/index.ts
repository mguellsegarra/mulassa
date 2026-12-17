import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyProgress, MAX_BYTES, UUID_RE } from './verify.js';
import { readCapped } from '../_shared/read-capped.ts';

// Mulassa Alchemy's background sync (mirrors lane-score/index.ts):
// verifies the caller with Auth, rate-limits in Postgres (alchemy_gate), validates every reported discovery against the
// shared recipes and active-time pacing bounds (verify.js), and records the union of elements + sum of per-device active time.
const isPlayer = (user: { is_anonymous?: boolean; email_confirmed_at?: string | null } | null | undefined): boolean =>
  user?.is_anonymous === true || Boolean(user?.email_confirmed_at);

const KNOWN = ['leaderboard_auth_required', 'alchemy_profile_required', 'alchemy_rate_limited', 'implausible'];
const STATUS: Record<string, number> = {
  leaderboard_auth_required: 401,
  alchemy_profile_required: 403,
  alchemy_rate_limited: 429,
  implausible: 422,
};
const reason = (message = '') => KNOWN.find(k => message.includes(k)) ?? 'unavailable';

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const allowed = (Deno.env.get('ALLOWED_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean);
  const cors: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
  if (origin && allowed.includes(origin)) cors['Access-Control-Allow-Origin'] = origin;
  const reply = (status: number, body: object) => Response.json(body, { status, headers: cors });
  if (origin && !allowed.includes(origin)) return reply(403, { error: 'origin_not_allowed' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const bearer = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!bearer) return reply(401, { error: 'authentication_required' });
  if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return reply(413, { error: 'too_large' });
  const url = Deno.env.get('SUPABASE_URL');
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !secret) return reply(503, { error: 'not_configured' });
  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    // Auth first: a caller with no account never gets its body read or parsed.
    const { data, error } = await admin.auth.getUser(bearer);
    if (error || !data.user || !isPlayer(data.user)) return reply(401, { error: 'authentication_required' });
    const text = await readCapped(req, MAX_BYTES);
    if (text === null) return reply(413, { error: 'too_large' });
    let body: unknown;
    try { body = JSON.parse(text); } catch { return reply(400, { error: 'invalid' }); }
    const deviceId = typeof (body as { deviceId?: unknown })?.deviceId === 'string'
      ? (body as { deviceId: string }).deviceId : null;
    if (!deviceId || !UUID_RE.test(deviceId)) return reply(422, { error: 'invalid' });
    const uid = data.user.id; // the account is Auth's word, never the body's
    const gate = await admin.rpc('alchemy_gate', { p_uid: uid, p_device_id: deviceId });
    if (gate.error) { const r = reason(gate.error.message); return reply(STATUS[r] ?? 503, { error: r }); }
    const g = gate.data?.[0] ?? {};
    const checked = verifyProgress(body, {
      found: g.found ?? [],
      devicePlayMs: g.device_play_ms ?? 0,
      deviceTimed: g.device_timed ?? true,
    });
    if (!checked.ok) return reply(422, { error: checked.error });
    const rec = await admin.rpc('alchemy_record', {
      p_uid: uid,
      p_device_id: checked.deviceId,
      p_found: checked.found,
      p_elements: checked.elements,
      p_valls: checked.valls,
      p_device_play_ms: checked.playMs,
      p_device_timed: checked.timed,
      p_new_count: checked.newCount,
      p_hints: checked.hints,
      p_started_at: checked.startedAt,
    });
    if (rec.error) { const r = reason(rec.error.message); return reply(STATUS[r] ?? 503, { error: r }); }
    const row = rec.data?.[0];
    return reply(200, {
      score: row.best,
      best: row.best,
      valls: row.valls,
      hints: row.hints,
      play_ms: row.play_ms,
      improved: row.improved,
      position: Number(row.position),
      found: row.found,
    });
  } catch { return reply(503, { error: 'unavailable' }); }
});
