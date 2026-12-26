// 202612250002: v_players works out the Memory levels in one pass, with the rows it always had.
import assert from 'node:assert/strict';
import { fixture, sql } from '../../supabase/tests/fixture.mjs';

const fix = '202612250002_analytics_players_once.sql';
const { db, q, migrate } = await fixture();
try {
  await migrate({ exclude: [fix] });
  // 300 installs: every third one signed in, two installs a player; 6 visits each with a Memory run (won or left, some with a forged n)
  await db.exec(`insert into auth.users(id,is_anonymous) select ('01000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,true from generate_series(1,50) i;
    insert into leaderboard_private.profiles(user_id,alias) select id,'P'||right(id::text,4) from auth.users;
    create temp table i as select n, ('05000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid as id,
      (select public_id from leaderboard_private.profiles where n%3 = 0 and right(user_id::text,12)::int = n%50+1) as public_id from generate_series(1,300) n;
    insert into analytics.installs(install_id,first_seen,last_seen,platform,public_id,internal) select id,now(),now(),'web',public_id,n%20 = 1 from i;
    insert into analytics.sessions(session_id,install_id,started_at,last_at,platform,public_id,status)
      select ('06000000-0000-4000-8000-'||lpad((n*10+s)::text,12,'0'))::uuid,id,now(),now(),'web',public_id,'guest' from i, generate_series(1,6) s;
    insert into analytics.events(session_id,seq,ts,received_at,name,page,game,level,result,props)
      select ('06000000-0000-4000-8000-'||lpad((n*10+s)::text,12,'0'))::uuid,1,now(),now(),'run_end','memory',case when n%7 = 0 then 'pop' else 'memory' end,'1',
        case when s%3 = 0 then 'quit' else 'clear' end,case when s = 5 then '{"n":"forged"}'::jsonb else jsonb_build_object('n',(n*s)%40+1) end from i, generate_series(1,6) s;
    insert into analytics.active_days(install_id,day,page,public_id,status,platform,runs,play_ms,active_ms) select id,now()::date,'memory',public_id,'guest','web',6,1000,1000 from i;
    analyze;`);
  const read = () => q('select * from analytics.v_players order by player, nick');
  const before = await read();
  assert(before.length > 200 && before.some(r => r.memory_level > 1) && before.some(r => r.memory_level === null) && before.some(r => r.nick));
  await db.exec(sql(fix)); await db.exec(sql(fix));
  assert.deepEqual(await read(), before);
  // one pass: no part of the plan runs once per player (the old view had a SubPlan over every run)
  const plan = (await q('explain select * from analytics.v_players')).map(r => r['QUERY PLAN']).join('\n');
  assert(!plan.includes('SubPlan'), plan);
  await db.exec('set role analytics_reader');
  assert.equal((await q('select count(*)::int as n from analytics.v_players'))[0].n, before.length, 'the panel still reads it');
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(q('select * from analytics.v_players'), /permission denied/);
  }
  console.log('analytics players: same rows, Memory levels in one pass ok');
} finally { await db.close(); }
