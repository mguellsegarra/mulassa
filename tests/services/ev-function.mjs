// The ev Edge Function (analytics' way in): a token in the body is checked with Auth and goes no further; the caller's address is the last
// X-Forwarded-For hop and no header the client sets alone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
import { clientIp } from '../../supabase/functions/_shared/client-ip.js';

const ip = headers => clientIp(new Headers(headers));
assert.equal(ip({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' }), '203.0.113.7', 'what the client prepends is ignored');
assert.equal(ip({ 'x-forwarded-for': '203.0.113.7', 'cf-connecting-ip': '6.6.6.6', 'x-real-ip': '6.6.6.6' }), '203.0.113.7');
assert.equal(ip({ 'cf-connecting-ip': '6.6.6.6' }), 'shared');
assert.equal(ip({}), 'shared');
assert.equal(ip({ 'x-forwarded-for': '203.0.113.7, nonsense' }), 'shared');
assert.equal(ip({ 'x-forwarded-for': '::ffff:203.0.113.7' }), '203.0.113.7');
for (const a of ['2001:db8:0:1::5', '2001:0DB8:0000:0001:ffff:ffff:ffff:ffff']) assert.equal(ip({ 'x-forwarded-for': a }), '2001:db8:0:1::/64', 'one /64, one bucket');
assert.equal(ip({ 'x-forwarded-for': '2001:db8::1' }), '2001:db8:0:0::/64');

const source = readFileSync(new URL('../../supabase/functions/ev/index.ts', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
let handler, calls = [], asked = [], logged = [];
const env = { TRACK_ENABLED: 'true', ALLOWED_ORIGINS: 'https://mulassa.cat', SUPABASE_URL: 'https://test.invalid', SUPABASE_SERVICE_ROLE_KEY: 'test-only' };
vm.runInNewContext(stripTypeScriptTypes(source), {
  Request, Response, Headers, TextEncoder, crypto, clientIp, readCapped: req => req.text(),
  console: { error: (...a) => logged.push(a) },
  Deno: { serve: f => { handler = f; }, env: { get: k => env[k] } },
  createClient: () => ({
    auth: { getUser: async t => { asked.push(t); return t === 'good.jwt' ? { data: { user: { id: 'account-1' } }, error: null } : { data: { user: null }, error: {} }; } },
    rpc: async (name, args) => { calls.push(args); return { error: { code: 'X' } }; },
  }),
});
const post = async (body, headers = {}) => {
  const res = await handler(new Request('https://test.invalid/functions/v1/ev', { method: 'POST', headers: { origin: 'https://mulassa.cat', ...headers }, body: JSON.stringify(body) }));
  assert.equal(res.status, 204);
  return calls.at(-1);
};
const good = await post({ v: 1, token: 'good.jwt', p_uid: 'someone' }, { 'x-forwarded-for': '203.0.113.7' });
assert.equal(good.p_uid, 'account-1');
assert(!JSON.stringify([good, logged]).includes('good.jwt'), 'the token reaches neither the database nor the log');
assert.equal((await post({ v: 1, token: 'forged.jwt', uid: 'account-1' })).p_uid, null, 'a refused token: unverified');
assert.equal((await post({ v: 1, p_uid: 'account-1', pid: 'x' })).p_uid, null);
assert.deepEqual(asked, ['good.jwt', 'forged.jwt'], 'Auth is asked only when there is a token');
const spoofed = await post({ v: 1 }, { 'x-forwarded-for': '6.6.6.6, 203.0.113.7', 'cf-connecting-ip': '7.7.7.7' });
assert.equal(spoofed.p_ip_hash, good.p_ip_hash, 'forged headers open no new bucket');
const before = calls.length;
delete env.TRACK_ENABLED;
await post({ v: 1 });
assert.equal(calls.length, before, 'no TRACK_ENABLED=true: the public endpoint writes nothing');
console.log('ev: verified identity, token not passed on, platform address ok');
