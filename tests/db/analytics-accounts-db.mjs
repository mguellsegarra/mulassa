// The panel's account count (202612090002): every profile, registered or guest by day, readable by analytics_reader,
// which still cannot read the profiles or auth.users behind it.
import assert from 'node:assert/strict';
import { fixture } from '../../supabase/tests/fixture.mjs';
const { db, q, player, migrate } = await fixture();
try {
  await migrate();
  await player('Ana', { verified: true });
  await player('Berta');
  await player('Carles', { verified: true });
  await db.exec('set role analytics_reader');
  const [all] = await q('select sum(registered)::int as registered, sum(guests)::int as guests from analytics.v_accounts');
  assert.deepEqual(all, { registered: 2, guests: 1 }, 'a confirmed e-mail is registered, the rest are guests');
  await assert.rejects(q('select * from leaderboard_private.profiles'), /permission denied/);
  await assert.rejects(q('select * from auth.users'), /permission denied/);
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(q('select * from analytics.v_accounts'), /permission denied/, `${role} cannot read it`);
  }
  console.log('analytics accounts ok');
} finally {
  await db.close();
}
