-- v_players looked for each player's best Memory level with a subquery of its own, reading every session and run of the last
-- 30 days once per player. The levels are now worked out in one pass and joined. Same columns, rows and grants.
-- Idempotent, no table writes; ASCII only.
begin;

create or replace view analytics.v_players as
  with k as (
    select coalesce(a.public_id, a.install_id) as player, a.public_id, min(a.day) as first_day, max(a.day) as last_day,
      count(distinct a.install_id) as devices,
      round(sum(a.play_ms) / 3600000.0, 3) as play_hours, round(sum(a.active_ms) / 3600000.0, 3) as active_hours,
      sum(a.runs) filter (where a.page = 'tap') as tap_runs, sum(a.runs) filter (where a.page = 'pop') as pop_runs,
      sum(a.runs) filter (where a.page = 'lane') as lane_runs, sum(a.runs) filter (where a.page = 'memory') as memory_runs,
      sum(a.runs) filter (where a.page = 'alchemy') as alchemy_runs,
      (array_agg(i.last_build order by a.day desc))[1] as last_build
    from analytics.active_days a join analytics.installs i using (install_id)
    where not i.internal group by 1, 2
  ), m as (
    select r.player, max(analytics.num(r.props->'n', 1, 1000)) as memory_level from analytics.v_runs r
    where r.game = 'memory' and r.result = 'clear' group by r.player
  )
  select k.player, p.alias as nick, u.email,
    case when p.user_id is null then 'anonymous' when u.email_confirmed_at is not null then 'registered' else 'guest' end as status,
    p.badge_id, k.first_day, k.last_day, k.devices, k.play_hours, k.active_hours, k.tap_runs, k.pop_runs, k.lane_runs,
    k.memory_runs, k.alchemy_runs,
    m.memory_level,
    k.last_build
  from k left join m on m.player = k.player left join leaderboard_private.profiles p on p.public_id = k.public_id
    left join auth.users u on u.id = p.user_id;

commit;
