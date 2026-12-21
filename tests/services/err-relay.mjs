// Unit tests for workers/err-relay/src/index.js: pinned upstream (no open relay), event-only filtering,
// 200 KB cap, origin allow-list, rate-limit 429, and no client IP forwarded upstream.
import assert from 'node:assert/strict';
import worker, { filterEventEnvelope } from '../../workers/err-relay/src/index.js';

const DSN = 'https://key@o123.ingest.de.sentry.io/456';
const enc = new TextEncoder(), dec = new TextDecoder();
const makeEnv = (over = {}) => ({
  ALLOWED_ORIGINS: 'https://mulassa.cat,https://beta.mulassa.cat',
  SENTRY_INGEST_HOST: 'o123.ingest.de.sentry.io',
  SENTRY_PROJECT_ID: '456',
  SENTRY_DSN: DSN,
  PER_IP: { limit: async () => ({ success: true }) },
  ALL: { limit: async () => ({ success: true }) },
  ...over,
});
const reqOf = (body, { method = 'POST', origin = 'https://mulassa.cat', ip = '203.0.113.5' } = {}) =>
  new Request('https://mulassa.cat/_err', {
    method,
    headers: { ...(origin ? { Origin: origin } : {}), 'CF-Connecting-IP': ip, 'X-Forwarded-For': ip },
    body: method === 'POST' ? body : undefined,
  });

// 1. filterEventEnvelope keeps only `event` items and drops session/client_report/replay
const mixed = `${JSON.stringify({ dsn: DSN })}\n${JSON.stringify({ type: 'session' })}\n{"sid":"1"}\n${JSON.stringify({ type: 'event', length: 16 })}\n{"message":"ok"}\n${JSON.stringify({ type: 'client_report' })}\n{"x":1}\n`;
const filtered = filterEventEnvelope(enc.encode(mixed), DSN);
assert.ok(filtered, 'event item preserved');
const text = dec.decode(filtered);
assert.match(text, /"type":"event"/);
assert.match(text, /"message":"ok"/);
assert.doesNotMatch(text, /"type":"session"/);
assert.doesNotMatch(text, /"type":"client_report"/);

// 2. Mismatched DSN rejected (no open relay)
assert.equal(filterEventEnvelope(enc.encode(`${JSON.stringify({ dsn: 'https://evil@other.sentry.io/999' })}\n{"type":"event"}\n{}\n`), DSN), null);

// 3. Envelope with only non-event items returns null
assert.equal(filterEventEnvelope(enc.encode(`${JSON.stringify({ dsn: DSN })}\n{"type":"session"}\n{}\n`), DSN), null);

// 4. Worker fetch: forwards to pinned upstream without client IP headers
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response('{}', { status: 200 }); };
try {
  const res = await worker.fetch(reqOf(mixed), makeEnv());
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://o123.ingest.de.sentry.io/api/456/envelope/');
  assert.equal(calls[0].init.headers['X-Forwarded-For'], undefined, 'never forwards client IP');
  assert.equal(calls[0].init.headers['CF-Connecting-IP'], undefined, 'never forwards CF IP');

  // Disallowed origin -> 403
  assert.equal((await worker.fetch(reqOf(mixed, { origin: 'https://evil.example' }), makeEnv())).status, 403);
  // Rate limited -> 429
  assert.equal((await worker.fetch(reqOf(mixed), makeEnv({ PER_IP: { limit: async () => ({ success: false }) } }))).status, 429);
  // Over 200 KB -> 413
  assert.equal((await worker.fetch(reqOf('x'.repeat(200_005)), makeEnv())).status, 413);
  // Method not allowed -> 405
  assert.equal((await worker.fetch(reqOf('', { method: 'GET' }), makeEnv())).status, 405);
} finally {
  globalThis.fetch = realFetch;
}

console.log('err-relay worker: pinned upstream, event-only filter, caps and privacy ok');
