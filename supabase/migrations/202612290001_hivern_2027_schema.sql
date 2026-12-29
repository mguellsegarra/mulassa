-- Ranking windows govern submissions only. Closed boards stay active for history.
begin;
alter table leaderboard_private.versions
  add column if not exists ranked_from timestamptz,
  add column if not exists ranked_until timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'leaderboard_private.versions'::regclass
    and conname = 'versions_ranked_window') then
    alter table leaderboard_private.versions add constraint versions_ranked_window
      check (ranked_from is null or ranked_until is null or ranked_until > ranked_from);
  end if;
end $$;

update leaderboard_private.versions set ranked_until = '2027-01-01 00:00 Europe/Madrid'::timestamptz
  where version = 'medley-nadalenc-v1' and ranked_until is distinct from '2027-01-01 00:00 Europe/Madrid'::timestamptz;

create or replace function leaderboard_private.version_open(p_version text, p_difficulty smallint, p_at timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from leaderboard_private.versions v
    where v.version = p_version and v.difficulty = p_difficulty and v.active
      and (v.ranked_from is null or p_at >= v.ranked_from)
      and (v.ranked_until is null or p_at < v.ranked_until))
$$;
revoke all on function leaderboard_private.version_open(text,smallint,timestamptz) from public,anon,authenticated;

create or replace function leaderboard_private.season_for(p_version text) returns smallint
language plpgsql volatile set search_path = '' as $$
declare v_retired smallint; v_is_retired boolean; v_until timestamptz;
begin
  -- A joint board closes when its last active level closes.
  select v.retired_at is not null, v.retired_season_id,
    case when bool_and(v.ranked_until is not null) then max(v.ranked_until) end
    into v_is_retired, v_retired, v_until
    from leaderboard_private.versions v where v.version = p_version and v.active
    group by v.retired_at is not null, v.retired_season_id;
  if not found then raise exception 'leaderboard_invalid_version' using errcode = '22023'; end if;
  if v_is_retired then return v_retired; end if;
  if v_until <= now() then
    return leaderboard_private.ensure_season(v_until - interval '1 microsecond');
  end if;
  return leaderboard_private.ensure_season(now());
end $$;

create or replace function public.submit_result(p_version text, p_difficulty integer,
  p_perfect integer, p_good integer, p_miss integer, p_score integer, p_max_combo integer, p_alias text)
returns table(improved boolean, quality numeric, score integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid; v_alias text; v_season smallint; v_total integer; v_max integer; v_extras integer; v_rows integer;
begin
  v_uid := leaderboard_private.require_player();
  select p.alias into v_alias from leaderboard_private.profiles p where p.user_id = v_uid and p.released_at is null;
  if v_alias is null then v_alias := leaderboard_private.normalized_alias(p_alias); end if;
  select judgments, max_score, extras_max into v_total, v_max, v_extras from leaderboard_private.versions
    where version = p_version and difficulty = p_difficulty and active;
  if v_total is null or p_perfect is null or p_good is null or p_miss is null
    or p_score is null or p_max_combo is null or p_perfect < 0 or p_good < 0 or p_miss < 0
    or p_perfect::bigint + p_good + p_miss <> v_total or p_score < 0
    or p_max_combo < 0 or p_max_combo > p_perfect::bigint + p_good then
    raise exception 'leaderboard_invalid_result' using errcode = '22023';
  end if;
  -- more than a perfect run can make, or more than these judgments can make (tools/score-ceiling.mjs)
  if p_score > v_max
    or p_score > (v_max - v_extras)::numeric * (p_perfect::bigint + p_good) / v_total + v_extras then
    raise exception 'leaderboard_score_ceiling' using errcode = '22023';
  end if;
  if not leaderboard_private.version_open(p_version, p_difficulty::smallint, now()) then
    raise exception 'leaderboard_season_closed' using errcode = 'P0001';
  end if;
  v_season := leaderboard_private.season_for(p_version);
  if v_season is null then raise exception 'leaderboard_season_closed' using errcode = 'P0001'; end if;
  v_alias := leaderboard_private.write_alias(v_uid, v_alias);
  insert into leaderboard_private.entries as existing(user_id, season_id, version, difficulty, perfect, good, miss, score, max_combo)
    values (v_uid, v_season, p_version, p_difficulty, p_perfect, p_good, p_miss, p_score, p_max_combo)
    on conflict (user_id, season_id, version, difficulty) do update set
      perfect = excluded.perfect, good = excluded.good, miss = excluded.miss,
      score = excluded.score, max_combo = excluded.max_combo, achieved_at = clock_timestamp()
    where (leaderboard_private.comparable_score(excluded.version, excluded.difficulty::integer, excluded.score),
        5 * excluded.perfect + 4 * excluded.good, excluded.score)
      > (leaderboard_private.comparable_score(existing.version, existing.difficulty::integer, existing.score),
        existing.quality_units, existing.score);
  get diagnostics v_rows = row_count;
  return query select v_rows > 0, 20::numeric * e.quality_units / v_total, leaderboard_private.comparable_score(e.version, e.difficulty::integer, e.score)
    from leaderboard_private.entries e where e.user_id = v_uid and e.season_id = v_season and e.version = p_version and e.difficulty = p_difficulty;
end;
$$;

-- Keep the full reads and their privacy rules on the latest RPCs.
create or replace function public.get_player_card_v4(p_public_id uuid)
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

create or replace function public.my_stats_v3()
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

-- The 1.6 reads already wrap these 1.7 reads and remove the Medley.
create or replace function leaderboard_private.known_in_17(p_version text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from leaderboard_private.versions v where v.version = p_version
    and v.figure_id in ('mulassa-valls','drac-valls','bou-tradicional-valls','medley-nadalenc'))
$$;
create or replace function leaderboard_private.buckets_17(p jsonb) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(b.key,b.value),'{}') from jsonb_each(p) b
    where b.key = 'practice' or leaderboard_private.known_in_17(split_part(b.key,'/',2))
$$;

create or replace function public.get_player_card_v3(p_public_id uuid)
returns table(alias text, verified boolean, released boolean, totals jsonb, podiums jsonb, badge_id text)
language sql stable security definer set search_path = '' as $$
  select r.alias, r.verified, r.released, leaderboard_private.buckets_17(r.totals),
    coalesce((select jsonb_agg(x.e order by x.n) from jsonb_array_elements(r.podiums) with ordinality x(e,n)
      where leaderboard_private.known_in_17(x.e->>'version')), '[]'), r.badge_id
  from public.get_player_card_v4(p_public_id) r
$$;

create or replace function public.my_stats_v2()
returns table(buckets jsonb, days date[], days_played bigint, current_streak integer, longest_streak integer)
language sql volatile security definer set search_path = '' as $$
  select leaderboard_private.buckets_17(s.buckets), s.days, s.days_played, s.current_streak, s.longest_streak
  from public.my_stats_v3() s
$$;

revoke all on function leaderboard_private.known_in_17(text), leaderboard_private.buckets_17(jsonb)
  from public,anon,authenticated;
revoke all on function public.get_player_card_v4(uuid) from public;
grant execute on function public.get_player_card_v4(uuid) to anon,authenticated;
revoke all on function public.my_stats_v3() from public,anon;
grant execute on function public.my_stats_v3() to authenticated;
commit;
