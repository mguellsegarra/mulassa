// 202612250001: a board page reads the ranking once, whatever its size, and answers exactly what it did.
import assert from 'node:assert/strict';
import { fixture, sql } from '../../supabase/tests/fixture.mjs';

const fix = '202612250001_board_linear_reads.sql', N = 250;
const { db, q, as, migrate, at } = await fixture();
const id = i => `02000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
try {
  await migrate({ exclude: [fix, '202612260002_board_single_badge_lookup.sql'] });
  await at('2026-11-20 12:00 Europe/Madrid');
  // Scores repeat (ties go to accuracy, date and id); every fifth player has a second level; 40 seeds on the closed season
  await db.exec(`insert into auth.users(id,is_anonymous) select ('02000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,true from generate_series(1,${N}) i;
    insert into leaderboard_private.profiles(user_id,alias,is_seed) select id,'P'||right(id::text,5),right(id::text,12)::int > ${N - 40} from auth.users;
    insert into leaderboard_private.entries(user_id,season_id,version,difficulty,perfect,good,miss,score,max_combo,achieved_at)
      select p.user_id,s.season,v.version,v.difficulty,v.judgments-i%9,i%9,0,1000*(i*7%50),10,'2026-11-01'::timestamptz+(i%4)*interval '1 hour'
      from leaderboard_private.profiles p cross join lateral (select right(p.user_id::text,12)::int as i) n
      cross join (values (0,'mulassa-v1'),(0,'mulassa-v2-short'),(1,'mulassa-v3'),(1,'drac-v1')) s(season,version)
      join leaderboard_private.versions v on v.version = s.version and (v.difficulty = i%3 or (i%5 = 0 and v.difficulty = 2))
      where s.season = 1 or i%6 = 0 or p.is_seed;
    analyze;`);
  const calls = [];
  for (const [version, season] of [['mulassa-v3', null], ['drac-v1', 1], ['mulassa-v1', 0], ['mulassa-v2-short', 0], ['bou-v1', null]])
    for (const [offset, limit] of [[0, 50], [50, 50], [100000, 50]]) calls.push([version, 'all', offset, limit, season]);
  const read = async () => {
    const out = [];
    for (const who of [id(1), id(177), id(N), null]) {
      await as(who, who ? 'authenticated' : 'anon');
      for (const c of calls) out.push(await q('select * from public.get_leaderboard_all_v2($1,$2,$3,$4,$5)', c));
      out.push(await q("select * from public.get_level_podium_v2('mulassa-v3',1)"), await q("select * from public.get_seasons('mulassa-valls')"));
    }
    return out;
  };
  const before = await read();
  assert(before[0].length >= 50 && before[0].some(r => r.is_self), 'the board has players, and the caller sees their own row');
  await db.exec('reset role'); await db.exec(sql(fix)); await db.exec(sql(fix));
  assert.deepEqual(await read(), before);
  await db.exec('reset role');
  const def = (await q(`select pg_get_functiondef('public.get_leaderboard_all(text,text,integer,integer,smallint)'::regprocedure) as d`))[0].d;
  assert(/me\s+as\s+materialized\s*\(/i.test(def), 'get_leaderboard_all materializes the caller position CTE instead of rescanning per row');
  assert.deepEqual((await q(`select proacl::text from pg_proc where oid = 'leaderboard_private.visible_entries(text,smallint)'::regprocedure`))[0].proacl.match(/(anon|authenticated)=/), null);
  console.log(`Board reads: same rows for every caller and page, caller CTE materialized (${N} players) ok`);
} finally { await db.close(); }
