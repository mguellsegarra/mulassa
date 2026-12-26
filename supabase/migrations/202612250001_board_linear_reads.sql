-- A board page cost the square of its players: "me" was inlined into the exists() below, so every ranked row read the whole
-- ranking again to find the caller. Materialized, it is read once. visible_entries now picks the board's charts on the
-- small versions table, so entries_ranking finds their rows instead of calling score_family() on the whole season.
-- Same bodies, signatures, grants and results otherwise. Idempotent, no table writes; ASCII only.
begin;

create or replace function leaderboard_private.visible_entries(p_version text, p_season smallint)
returns setof leaderboard_private.entries
language sql stable set search_path = '' as $$
  with e as (
    select x.id, x.user_id, x.difficulty,
      leaderboard_private.comparable_score(x.version, x.difficulty::integer, x.score) as score,
      x.quality_units::numeric * case when x.version in ('mulassa-v1', 'mulassa-v2-short')
        then (array[150,181,318])[x.difficulty + 1] else v.judgments end / v.judgments as tie_units, x.achieved_at, p.is_seed
    from leaderboard_private.entries x join leaderboard_private.profiles p on p.user_id = x.user_id
    join leaderboard_private.versions v on v.version = x.version and v.difficulty = x.difficulty and v.active
    where x.season_id = p_season and (not p.is_seed or p_season = 0)
      and leaderboard_private.score_family(v.version) = leaderboard_private.score_family(p_version)
  ), real_players as (
    select e.difficulty, count(distinct e.user_id) as k from e where not e.is_seed group by e.difficulty
  ), hidden as (
    select s.id from (
      select e.id, e.difficulty, row_number() over (partition by e.difficulty
        order by e.score, e.tie_units, e.achieved_at desc, e.id desc) as from_bottom
      from e where e.is_seed) s
    join real_players r on r.difficulty = s.difficulty where s.from_bottom <= r.k
  )
  select x.* from leaderboard_private.entries x join e on e.id = x.id
  where not exists (select 1 from hidden h where h.id = x.id)
$$;

create or replace function public.get_leaderboard_all(p_version text, p_period text default 'all',
  p_offset integer default 0, p_limit integer default 50, p_season smallint default null)
returns table("position" bigint, alias text, difficulty integer, quality numeric, score integer, max_combo integer,
  is_self boolean, total bigint, verified boolean, season_id smallint, public_id uuid, released boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_season smallint;
  v_from bigint := greatest(coalesce(p_offset,0),0); v_count integer := least(greatest(coalesce(p_limit,50),1),50);
begin
  if p_period is distinct from 'all' then raise exception 'leaderboard_invalid_period' using errcode = '22023'; end if;
  if not exists(select 1 from leaderboard_private.versions where version = p_version and active) then
    raise exception 'leaderboard_invalid_version' using errcode = '22023';
  end if;
  v_season := coalesce(p_season, leaderboard_private.season_for(p_version));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  if v_from = 0 then perform leaderboard_private.touch_profile(v_uid); end if;
  return query with ranked as (select * from leaderboard_private.ranked_entries(p_version,v_season)),
    me as materialized (select r.position from ranked r where r.user_id = v_uid)
  select r.position, p.alias, r.difficulty, r.quality, r.score, r.max_combo, coalesce(r.user_id = v_uid,false), r.total,
    leaderboard_private.verified(r.user_id), v_season, p.public_id, p.released_at is not null
  from ranked r join leaderboard_private.profiles p on p.user_id = r.user_id
  where r.position between v_from + 1 and v_from + v_count
    or (v_from = 0 and exists(select 1 from me where r.position between me.position - 5 and me.position + 5))
  order by r.position;
end $$;

commit;
