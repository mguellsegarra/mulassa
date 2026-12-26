// In-memory, synthetic fixtures only. No environment credentials or network clients.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { cachedDb, emptyDb, pgliteCacheDir, pgliteVersion } from './pglite.mjs';
const dir = new URL('../migrations/', import.meta.url);
export const migrations = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
export const sql = f => readFileSync(new URL(f, dir), 'utf8');
const BASE_MIGRATIONS = migrations.filter(f => f < '202610200001');
const BASE_SCHEMA = `create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key,is_anonymous boolean,email text,
      email_confirmed_at timestamptz,created_at timestamptz default now(),last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
    -- Test-only clock replacement in this disposable database, not a production hook.
    create or replace function pg_catalog.now() returns timestamptz language sql stable as
      $$select current_setting('test.now')::timestamptz$$;`;
const BASE_HASH = createHash('sha256')
  .update(BASE_SCHEMA)
  .update(BASE_MIGRATIONS.map(f => `${f}\0${sql(f)}`).join('\0'))
  .digest('hex').slice(0, 16);
const BASE_SNAPSHOT = new URL(`pglite-${pgliteVersion}-fixture-${BASE_HASH}.tar`, pgliteCacheDir);

export async function fixture() {
  const db = await cachedDb(BASE_SNAPSHOT, async () => {
    const fresh = await emptyDb();
    await fresh.exec(`select set_config('test.now','2026-10-20 10:00:00+02',false); ${BASE_SCHEMA}`);
    for (const f of BASE_MIGRATIONS) await fresh.exec(sql(f));
    return fresh;
  });
  // Session-level GUC is not stored in the data directory tarball.
  await db.exec("select set_config('test.now','2026-10-20 10:00:00+02',false);");
  const q = async (s, p = []) => (await db.query(s, p)).rows;
  let seq = 0;
  const uid = () => `01000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;
  const as = async (id, role = 'authenticated') => {
    await db.exec('reset role');
    await q("select set_config('request.jwt.claim.sub',$1,false)", [id ?? '']);
    await db.exec(`set role ${role}`);
  };
  const player = async (alias, { verified = false, seed = false } = {}) => {
    await db.exec('reset role'); const id = uid();
    await q('insert into auth.users(id,is_anonymous,email,email_confirmed_at) values($1,$2,$3,$4)',
      [id,!verified,verified?'synthetic@example.invalid':null,verified?'2026-10-01':null]);
    if (alias) await q('insert into leaderboard_private.profiles(user_id,alias,is_seed) values($1,$2,$3)',[id,alias,seed]);
    return id;
  };
  const unlock = async () => {
    await db.exec("reset role; update leaderboard_private.profiles set last_write_at=clock_timestamp()-interval '11 seconds'");
  };
  const migrate = async ({ exclude = [] } = {}) => {
    await db.exec('reset role');
    for (const f of migrations.filter(f => f >= '202610200001' && !exclude.includes(f))) {
      if (!/^[\x00-\x7f]*$/.test(sql(f))) throw new Error(`${f}: must be ASCII`);
      await db.exec(sql(f)); await db.exec(sql(f));
    }
  };
  const at = async t => { await db.exec('reset role'); await q("select set_config('test.now',$1,false)",[t]); };
  return { db, q, uid, as, player, unlock, migrate, at };
}
