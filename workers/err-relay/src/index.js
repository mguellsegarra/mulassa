// Crash-report tunnel (packages/plassa/src/errors.js → VITE_SENTRY_TUNNEL): forwards Sentry envelopes to the project's
// pinned EU ingest endpoint so content blockers that block sentry.io cannot blind crash diagnostics.
// Hardening:
// - Single required secret `SENTRY_DSN`: upstream host and project id are derived from it (no open relay, no drift).
// - Only `event` items are forwarded (drops session, replay, attachment, client_report, etc.); body capped at 200 KB.
//   Browser SDK envelopes are uncompressed UTF-8; compressed payloads are dropped quietly (204).
// - No client IP forwarded upstream (no X-Forwarded-For / CF-Connecting-IP): Sentry only sees Cloudflare's Worker IP.
// - Origin required and checked against ALLOWED_ORIGINS + per-IP and global rate-limit bindings.
// Tests: tests/services/err-relay.mjs.

const MAX_BYTES = 200_000;
const enc = new TextEncoder(), dec = new TextDecoder();

export function parseDsn(dsn) {
  try {
    const u = new URL(String(dsn || '').trim());
    const projectId = u.pathname.replace(/^\/+/, '');
    if (u.protocol !== 'https:' || !u.username || !/^[a-z0-9.-]+$/i.test(u.host) || !/^\d+$/.test(projectId)) return null;
    return { dsn: u.href, upstream: `https://${u.host}/api/${projectId}/envelope/` };
  } catch { return null; }
}

const decodeLine = (bytes, start, end) => dec.decode(bytes.subarray(start, end > start && bytes[end - 1] === 13 ? end - 1 : end));

// Parse a Sentry envelope (newline-delimited JSON header + [itemHeader, payload] pairs) and rebuild it with ONLY `type: "event"` items.
// Returns null if the envelope is malformed, has a mismatched DSN, or has no event items.
export function filterEventEnvelope(bytes, expectedDsn) {
  const nl = bytes.indexOf(10);
  if (nl <= 0) return null;
  let header;
  try { header = JSON.parse(decodeLine(bytes, 0, nl)); } catch { return null; }
  if (!header || typeof header !== 'object' || Array.isArray(header)) return null;
  if (header.dsn && header.dsn !== expectedDsn) return null;
  header.dsn = expectedDsn;

  const out = [enc.encode(`${JSON.stringify(header)}\n`)];
  let pos = nl + 1, kept = 0;
  while (pos < bytes.length) {
    while (pos < bytes.length && (bytes[pos] === 10 || bytes[pos] === 13)) pos++;
    if (pos >= bytes.length) break;
    const hEnd = bytes.indexOf(10, pos);
    if (hEnd < 0) return null;
    let itemHeader;
    try { itemHeader = JSON.parse(decodeLine(bytes, pos, hEnd)); } catch { return null; }
    if (!itemHeader || typeof itemHeader !== 'object') return null;
    const pStart = hEnd + 1;
    let pEnd;
    if (Number.isInteger(itemHeader.length) && itemHeader.length >= 0) {
      pEnd = pStart + itemHeader.length;
      if (pEnd > bytes.length) return null;
      pos = pEnd;
      if (pos < bytes.length && bytes[pos] === 13) pos++;
      if (pos < bytes.length && bytes[pos] === 10) pos++;
    } else {
      const nextNl = bytes.indexOf(10, pStart);
      pEnd = nextNl < 0 ? bytes.length : (nextNl > pStart && bytes[nextNl - 1] === 13 ? nextNl - 1 : nextNl);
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
    const reply = (status, body = null, extra = {}) => new Response(body, { status, headers: { ...cors, ...extra } });
    if (req.method === 'OPTIONS') return origin && allowed.includes(origin) ? reply(204) : reply(403);
    if (req.method !== 'POST') return reply(405);
    if (!origin || !allowed.includes(origin)) return reply(403);

    const target = parseDsn(env.SENTRY_DSN);
    if (!target || !env.PER_IP || !env.ALL) return reply(503);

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

    const filtered = filterEventEnvelope(raw, target.dsn);
    if (!filtered) return reply(204); // malformed or non-event items only: drop quietly

    let res;
    try {
      res = await fetch(target.upstream, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-sentry-envelope' },
        body: filtered,
      });
    } catch { return reply(502); }
    if (res.status === 429) {
      const extra = {};
      for (const h of ['retry-after', 'x-sentry-rate-limits']) if (res.headers.get(h)) extra[h] = res.headers.get(h);
      return reply(429, null, extra);
    }
    return reply(res.ok ? 200 : 502);
  },
};
