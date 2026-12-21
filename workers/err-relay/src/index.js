// Crash-report tunnel (packages/plassa/src/errors.js → VITE_SENTRY_TUNNEL): forwards Sentry envelopes to the project's
// pinned EU ingest endpoint so content blockers that block sentry.io cannot blind crash diagnostics.
// Hardening:
// - No open relay: ignores envelope header `dsn` and builds the upstream URL only from env (SENTRY_INGEST_HOST + SENTRY_PROJECT_ID).
// - Only `event` items are forwarded (drops session, replay, attachment, client_report, etc.); body capped at 200 KB.
// - No client IP forwarded upstream (no X-Forwarded-For / CF-Connecting-IP): Sentry only sees Cloudflare's Worker IP.
// - Origin allow-list + per-IP and global rate-limit bindings.
// Tests: tests/services/err-relay.mjs.

const MAX_BYTES = 200_000;
const enc = new TextEncoder(), dec = new TextDecoder();

// Parse a Sentry envelope (newline-delimited JSON header + [itemHeader, payload] pairs) and rebuild it with ONLY `type: "event"` items.
// Returns null if the envelope is malformed or has no event items.
export function filterEventEnvelope(bytes, expectedDsn) {
  const nl = bytes.indexOf(10);
  if (nl <= 0) return null;
  let header;
  try { header = JSON.parse(dec.decode(bytes.subarray(0, nl))); } catch { return null; }
  if (!header || typeof header !== 'object' || Array.isArray(header)) return null;
  if (expectedDsn && header.dsn && header.dsn !== expectedDsn) return null;

  const out = [enc.encode(`${JSON.stringify(header)}\n`)];
  let pos = nl + 1, kept = 0;
  while (pos < bytes.length) {
    while (pos < bytes.length && bytes[pos] === 10) pos++;
    if (pos >= bytes.length) break;
    const hEnd = bytes.indexOf(10, pos);
    if (hEnd < 0) return null;
    let itemHeader;
    try { itemHeader = JSON.parse(dec.decode(bytes.subarray(pos, hEnd))); } catch { return null; }
    if (!itemHeader || typeof itemHeader !== 'object') return null;
    const pStart = hEnd + 1;
    let pEnd;
    if (Number.isInteger(itemHeader.length) && itemHeader.length >= 0) {
      pEnd = pStart + itemHeader.length;
      if (pEnd > bytes.length) return null;
      pos = pEnd < bytes.length && bytes[pEnd] === 10 ? pEnd + 1 : pEnd;
    } else {
      const nextNl = bytes.indexOf(10, pStart);
      pEnd = nextNl < 0 ? bytes.length : nextNl;
      pos = nextNl < 0 ? bytes.length : nextNl + 1;
    }
    if (itemHeader.type === 'event') {
      out.push(enc.encode(`${JSON.stringify(itemHeader)}\n`), bytes.subarray(pStart, pEnd), enc.encode('\n'));
      kept++;
    }
  }
  if (!kept) return null;
  const total = out.reduce((n, b) => n + b.length, 0);
  const merged = new Uint8Array(total);
  out.reduce((at, b) => (merged.set(b, at), at + b.length), 0);
  return merged;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = {
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    if (origin && allowed.includes(origin)) cors['Access-Control-Allow-Origin'] = origin;
    const reply = (status, body = null) => new Response(body, { status, headers: cors });
    if (origin && !allowed.includes(origin)) return reply(403);
    if (req.method === 'OPTIONS') return reply(204);
    if (req.method !== 'POST') return reply(405);

    const host = env.SENTRY_INGEST_HOST?.trim(), projectId = env.SENTRY_PROJECT_ID?.trim();
    if (!host || !projectId || !/^[a-z0-9.-]+$/i.test(host) || !/^\d+$/.test(projectId) || !env.PER_IP || !env.ALL) {
      return reply(503);
    }

    const ip = req.headers.get('cf-connecting-ip') || 'unknown';
    const [ipLim, allLim] = await Promise.all([env.PER_IP.limit({ key: ip }), env.ALL.limit({ key: 'all' })]);
    if (!ipLim.success || !allLim.success) return reply(429);

    let raw;
    try {
      const reader = req.body?.getReader(), chunks = [];
      let size = 0;
      for (let r = reader && await reader.read(); r && !r.done; r = await reader.read()) {
        size += r.value.length;
        if (size > MAX_BYTES) { reader.cancel().catch(() => {}); return reply(413); }
        chunks.push(r.value);
      }
      raw = new Uint8Array(size);
      chunks.reduce((at, c) => (raw.set(c, at), at + c.length), 0);
    } catch { return reply(400); }

    const filtered = filterEventEnvelope(raw, env.SENTRY_DSN?.trim());
    if (!filtered) return reply(204); // malformed or non-event items only: drop quietly

    const upstream = `https://${host}/api/${projectId}/envelope/`;
    const res = await fetch(upstream, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: filtered,
    });
    return reply(res.ok ? 200 : 502);
  },
};
