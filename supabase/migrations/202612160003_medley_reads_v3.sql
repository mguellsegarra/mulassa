-- 1.6.x clients name any unknown board as the Mulassa and print its raw id. Their reads (get_player_card, its _v2 and
-- my_stats) leave out the Medley's podiums and stats buckets; 1.7.0 reads everything through get_player_card_v3 and
-- my_stats_v2. Same grants and shapes as the reads they extend. Idempotent, no table writes; ASCII only.
begin;

-- The boards those clients cannot name: every chart of the Medley.
create or replace function leaderboard_private.legacy_hidden(p_version text) returns boolean
language sql stable set search_path = '' as $$
  select exists(select 1 from leaderboard_private.versions v where v.version = p_version and v.figure_id = 'medley-nadalenc')
$$;
-- Bucket keys are figure/version/level (merge_bucket); 'practice' has no version and stays.
create or replace function leaderboard_private.legacy_buckets(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(b.key, b.value), '{}') from jsonb_each(p) b
  where not leaderboard_private.legacy_hidden(split_part(b.key, '/', 2))
$$;
create or replace function leaderboard_private.legacy_podiums(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(x.e order by x.n), '[]') from jsonb_array_elements(p) with ordinality x(e, n)
  where not leaderboard_private.legacy_hidden(x.e->>'version')
$$;

-- The whole card, as get_player_card_v2 returned it before 1.7.0.
create or replace function public.get_player_card_v3(p_public_id uuid)
returns table(alias text, verified boolean, released boolean, totals jsonb, podiums jsonb, badge_id text)
language sql stable security definer set search_path = '' as $$
  select p.alias,leaderboard_private.verified(p.user_id),p.released_at is not null,
    coalesce((select jsonb_object_agg(b.key,b.value-'errors')
      from jsonb_each(leaderboard_private.stats_totals(p.user_id)) b where b.key<>'practice'),'{}'),
    coalesce((select jsonb_agg(jsonb_build_object('season_id',x.season_id,'version',x.version,'position',r.position)
      order by x.season_id desc,x.version)
      from (select distinct e.season_id,leaderboard_private.score_family(e.version) as version
        from leaderboard_private.entries e where e.user_id=p.user_id) x
      cross join lateral leaderboard_private.ranked_entries(x.version,x.season_id) r
      where r.user_id=p.user_id and r.position<=3),'[]'),
    leaderboard_private.shown_badge(p.user_id)
  from leaderboard_private.profiles p
  where p.public_id=p_public_id
    and exists(select 1 from leaderboard_private.entries e where e.user_id=p.user_id)
$$;

-- get_player_card_v2 wraps this one, so both old reads lose the Medley here.
create or replace function public.get_player_card(p_public_id uuid)
returns table(alias text, verified boolean, released boolean, totals jsonb, podiums jsonb)
language sql stable security definer set search_path = '' as $$
  select r.alias, r.verified, r.released, leaderboard_private.legacy_buckets(r.totals), leaderboard_private.legacy_podiums(r.podiums)
  from public.get_player_card_v3(p_public_id) r
$$;

-- my_stats's body before 1.7.0.
create or replace function public.my_stats_v2()
returns table(buckets jsonb, days date[], days_played bigint, current_streak integer, longest_streak integer)
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := leaderboard_private.require_player();
begin
  perform leaderboard_private.touch_profile(v_uid);
  if not exists(select 1 from leaderboard_private.profiles where user_id = v_uid) then
    raise exception 'leaderboard_auth_profile_missing' using errcode = '28000';
  end if;
  return query with d as (select day, day - row_number() over(order by day)::integer as grp
    from leaderboard_private.player_days where user_id = v_uid),
    streaks as (select max(day) as last_day,count(*)::integer as n from d group by grp)
  select leaderboard_private.stats_totals(v_uid),coalesce((select array_agg(day order by day) from d),array[]::date[]),
    (select count(*) from d),coalesce((select max(n) from streaks where last_day >= (now() at time zone 'Europe/Madrid')::date-1),0),
    coalesce((select max(n) from streaks),0);
end $$;

create or replace function public.my_stats()
returns table(buckets jsonb, days date[], days_played bigint, current_streak integer, longest_streak integer)
language sql volatile security definer set search_path = '' as $$
  select leaderboard_private.legacy_buckets(s.buckets), s.days, s.days_played, s.current_streak, s.longest_streak
  from public.my_stats_v2() s
$$;

revoke all on function leaderboard_private.legacy_hidden(text), leaderboard_private.legacy_buckets(jsonb),
  leaderboard_private.legacy_podiums(jsonb) from public, anon, authenticated;
revoke all on function public.get_player_card_v3(uuid) from public;
grant execute on function public.get_player_card_v3(uuid) to anon, authenticated;
revoke all on function public.my_stats_v2() from public, anon;
grant execute on function public.my_stats_v2() to authenticated;
commit;
