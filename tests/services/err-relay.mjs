// Unit tests for workers/err-relay/src/index.js: DSN-derived pinned upstream (no open relay), event-only filtering
// (including UTF-8 + newlines + CRLF), 200 KB cap, required Origin, rate-limit 429 passthrough, and no client IP forwarded.
import assert from 'node:assert/strict';
import worker, { filterEventEnvelope, parseDsn } from '../../workers/err-relay/src/index.js';

const DSN = 'https://key@o123.ingest.de.sentry.io/456';
const enc = new TextEncoder(), dec = new TextDecoder();
const makeEnv = (over = {}) => ({
  ALLOWED_ORIGINS: 'https://mulassa.cat,https://beta.mulassa.cat',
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

// 1. parseDsn derives upstream URL and rejects malformed DSNs
assert.deepEqual(parseDsn(DSN), { dsn: DSN, upstream: 'https://o123.ingest.de.sentry.io/api/456/envelope/' });
assert.equal(parseDsn('http://key@o123.ingest.de.sentry.io/456'), null);
assert.equal(parseDsn('https://o123.ingest.de.sentry.io/456'), null);
assert.equal(parseDsn('https://key@o123.ingest.de.sentry.io/notanumber'), null);

// 2. filterEventEnvelope keeps only `event` items, handles multi-byte UTF-8 + embedded newline + CRLF + missing trailing newline
const utf8Payload = '{"msg":"Mulassa\nçàé🎉"}';
const utf8Len = enc.encode(utf8Payload).length;
const mixed = `${JSON.stringify({ dsn: DSN })}\r\n{"type":"session"}\r\n{"sid":"1"}\r\n${JSON.stringify({ type: 'event', length: utf8Len })}\r\n${utf8Payload}\r\n{"type":"client_report"}\r\n{"x":1}`;
const filtered = filterEventEnvelope(enc.encode(mixed), DSN);
assert.ok(filtered, 'event item preserved');
const text = dec.decode(filtered);
assert.match(text, /"type":"event"/);
assert.ok(text.includes(utf8Payload), 'UTF-8 + newline payload preserved byte-for-byte');
assert.doesNotMatch(text, /"type":"session"/);
assert.doesNotMatch(text, /"type":"client_report"/);

// 3. Header without `dsn` gets pinned `expectedDsn` injected; mismatched `dsn` is rejected
const noDsn = filterEventEnvelope(enc.encode(`{}\n{"type":"event"}\n{"ok":1}`), DSN);
assert.ok(noDsn && dec.decode(noDsn).includes(`"dsn":"${DSN}"`));
assert.equal(filterEventEnvelope(enc.encode(`${JSON.stringify({ dsn: 'https://evil@other.sentry.io/999' })}\n{"type":"event"}\n{}\n`), DSN), null);
assert.equal(filterEventEnvelope(enc.encode(`${JSON.stringify({ dsn: DSN })}\n{"type":"session"}\n{}\n`), DSN), null);

// 4. Worker fetch contracts
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response('{}', { status: 200 }); };
try {
  // Valid POST
  const res = await worker.fetch(reqOf(mixed), makeEnv());
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://o123.ingest.de.sentry.io/api/456/envelope/');
  assert.equal(calls[0].init.headers['X-Forwarded-For'], undefined, 'never forwards client IP');
  assert.equal(calls[0].init.headers['CF-Connecting-IP'], undefined, 'never forwards CF IP');

  // OPTIONS allowed vs disallowed
  const opt = await worker.fetch(reqOf('', { method: 'OPTIONS' }), makeEnv());
  assert.equal(opt.status, 204);
  assert.equal(opt.headers.get('access-control-max-age'), '86400');
  assert.equal((await worker.fetch(reqOf('', { method: 'OPTIONS', origin: 'https://evil.example' }), makeEnv())).status, 403);

  // Origin required on POST
  assert.equal((await worker.fetch(reqOf(mixed, { origin: '' }), makeEnv())).status, 403);
  assert.equal((await worker.fetch(reqOf(mixed, { origin: 'https://evil.example' }), makeEnv())).status, 403);

  // Missing SENTRY_DSN -> 503
  assert.equal((await worker.fetch(reqOf(mixed), makeEnv({ SENTRY_DSN: '' }))).status, 503);

  // Rate limits: PER_IP and ALL -> 429
  assert.equal((await worker.fetch(reqOf(mixed), makeEnv({ PER_IP: { limit: async () => ({ success: false }) } }))).status, 429);
  assert.equal((await worker.fetch(reqOf(mixed), makeEnv({ ALL: { limit: async () => ({ success: false }) } }))).status, 429);

  // Over 200 KB -> 413; GET -> 405
  assert.equal((await worker.fetch(reqOf('x'.repeat(200_005)), makeEnv())).status, 413);
  assert.equal((await worker.fetch(reqOf('', { method: 'GET' }), makeEnv())).status, 405);

  // Upstream 429 passes through retry-after and x-sentry-rate-limits
  globalThis.fetch = async () => new Response('', { status: 429, headers: { 'retry-after': '60', 'x-sentry-rate-limits': '60:error:key' } });
  const r429 = await worker.fetch(reqOf(mixed), makeEnv());
  assert.equal(r429.status, 429);
  assert.equal(r429.headers.get('retry-after'), '60');
  assert.equal(r429.headers.get('x-sentry-rate-limits'), '60:error:key');

  // Upstream network throw -> 502
  globalThis.fetch = async () => { throw new Error('network down'); };
  assert.equal((await worker.fetch(reqOf(mixed), makeEnv())).status, 502);
} finally {
  globalThis.fetch = realFetch;
}

console.log('err-relay worker: DSN-derived upstream, UTF-8/CRLF event filter, 429 passthrough, caps and privacy ok');
