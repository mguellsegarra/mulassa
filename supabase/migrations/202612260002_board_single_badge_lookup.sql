-- Board page reads previously called both leaderboard_private.verified(user_id) and leaderboard_private.shown_badge(user_id)
-- per returned row (and *_v2 wrappers re-joined profiles on public_id), causing 2 auth.users lookups + 1-2 extra profiles
-- lookups per row (150+ redundant lookups per 50-row page).
-- Joining auth.users once on the already-sliced page computes verified and badge_id in a single pass.
-- Same signatures, grants, and results. Idempotent, no table writes; ASCII only.
begin;

create or replace function public.get_leaderboard_all_v2(p_version text, p_period text default 'all',
  p_offset integer default 0, p_limit integer default 50, p_season smallint default null)
returns table("position" bigint, alias text, difficulty integer, quality numeric, score integer, max_combo integer,
  is_self boolean, total bigint, verified boolean, season_id smallint, public_id uuid, released boolean, badge_id text)
language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_season smallint;
  v_from bigint := greatest(coalesce(p_offset, 0), 0); v_count integer := least(greatest(coalesce(p_limit, 50), 1), 50);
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
  return query with ranked as (select * from leaderboard_private.ranked_entries(p_version, v_season)),
    me as materialized (select r."position" from ranked r where r.user_id = v_uid),
    page as (
      select r."position", r.user_id, r.difficulty, r.quality, r.score, r.max_combo, r.total
      from ranked r
      where r."position" between v_from + 1 and v_from + v_count
        or (v_from = 0 and exists(select 1 from me where r."position" between me."position" - 5 and me."position" + 5))
    )
  select g."position", p.alias, g.difficulty, g.quality, g.score, g.max_combo, coalesce(g.user_id = v_uid, false), g.total,
    u.email_confirmed_at is not null, v_season, p.public_id, p.released_at is not null,
    case when p.released_at is null and u.email_confirmed_at is not null then p.badge_id end
  from page g
  join leaderboard_private.profiles p on p.user_id = g.user_id
  left join auth.users u on u.id = g.user_id
  order by g."position";
end $$;

create or replace function public.get_level_podium_v2(p_version text, p_difficulty integer, p_season smallint default null)
returns table("position" bigint, alias text, score integer, quality numeric, is_self boolean, total bigint,
  verified boolean, public_id uuid, released boolean, badge_id text)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_season smallint;
begin
  if not exists(select 1 from leaderboard_private.versions
      where version = p_version and difficulty = p_difficulty and active) then
    raise exception 'leaderboard_invalid_version' using errcode = '22023';
  end if;
  v_season := coalesce(p_season, leaderboard_private.season_for(p_version));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query with best as (
    select distinct on (e.user_id) e.user_id, 20::numeric * e.quality_units / v.judgments as quality,
      e.quality_units::numeric * case when e.version in ('mulassa-v1', 'mulassa-v2-short')
        then (array[150, 181, 318])[e.difficulty + 1] else v.judgments end / v.judgments as tie_units,
      leaderboard_private.comparable_score(e.version, e.difficulty::integer, e.score) as score, e.achieved_at, e.id
    from leaderboard_private.visible_entries(p_version, v_season) e
    join leaderboard_private.versions v on v.version = e.version and v.difficulty = e.difficulty
    where e.difficulty = p_difficulty
    order by e.user_id, score desc, tie_units desc, e.achieved_at, e.id
  ), ranked as (
    select b.*, row_number() over (order by b.score desc, b.tie_units desc, b.achieved_at, b.id) as pos,
      count(*) over () as n from best b
  ), top3 as (
    select * from ranked where pos <= 3
  )
  select r.pos, p.alias, r.score, r.quality, coalesce(r.user_id = v_uid, false), r.n,
    u.email_confirmed_at is not null, p.public_id, p.released_at is not null,
    case when p.released_at is null and u.email_confirmed_at is not null then p.badge_id end
  from top3 r
  join leaderboard_private.profiles p on p.user_id = r.user_id
  left join auth.users u on u.id = r.user_id
  order by r.pos;
end $$;

create or replace function public.get_pop_board(p_offset integer default 0, p_limit integer default 50)
returns table("position" bigint, alias text, score integer, is_self boolean, total bigint, public_id uuid, released boolean,
  verified boolean, badge_id text, hits integer, level smallint)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select rank() over (order by b.score desc) as "position", p.alias, b.score, coalesce(b.user_id = auth.uid(), false) as is_self,
      count(*) over () as total, p.public_id, p.released_at is not null as released, p.badge_id, b.user_id, b.achieved_at, b.hits, b.level
    from leaderboard_private.pop_best b join leaderboard_private.profiles p on p.user_id = b.user_id
    where not p.is_seed
  ), page as (
    select * from ranked
    order by "position", achieved_at, public_id
    offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 50)
  )
  select g."position", g.alias, g.score, g.is_self, g.total, g.public_id, g.released,
    u.email_confirmed_at is not null,
    case when not g.released and u.email_confirmed_at is not null then g.badge_id end,
    g.hits, g.level
  from page g left join auth.users u on u.id = g.user_id
  order by g."position", g.achieved_at, g.public_id
$$;

create or replace function public.get_lane_board(p_offset integer default 0, p_limit integer default 50)
returns table("position" bigint, alias text, score integer, is_self boolean, total bigint, public_id uuid, released boolean,
  verified boolean, badge_id text)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select rank() over (order by b.score desc) as "position", p.alias, b.score, coalesce(b.user_id = auth.uid(), false) as is_self,
      count(*) over () as total, p.public_id, p.released_at is not null as released, p.badge_id, b.user_id, b.achieved_at
    from leaderboard_private.lane_best b join leaderboard_private.profiles p on p.user_id = b.user_id
    where not p.is_seed
  ), page as (
    select * from ranked
    order by "position", achieved_at, public_id
    offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 50)
  )
  select g."position", g.alias, g.score, g.is_self, g.total, g.public_id, g.released,
    u.email_confirmed_at is not null,
    case when not g.released and u.email_confirmed_at is not null then g.badge_id end
  from page g left join auth.users u on u.id = g.user_id
  order by g."position", g.achieved_at, g.public_id
$$;

create or replace function public.get_alchemy_board(p_offset integer default 0, p_limit integer default 50)
returns table("position" bigint, alias text, score integer, hints integer, play_ms integer, started_at date, is_self boolean,
  total bigint, public_id uuid, released boolean, verified boolean, badge_id text)
language sql stable security definer set search_path = '' as $$
  with page as (
    select r."position", r.user_id, r.alias, r.elements::integer as score, r.hints, r.play_ms, r.started_at,
      coalesce(r.user_id = auth.uid(), false) as is_self, r.total, r.public_id, r.released, r.achieved_at
    from leaderboard_private.alchemy_ranked r
    order by r."position", r.achieved_at, r.public_id
    offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 50)
  )
  select g."position", g.alias, g.score, g.hints, g.play_ms, g.started_at, g.is_self, g.total, g.public_id, g.released,
    u.email_confirmed_at is not null,
    case when not g.released and u.email_confirmed_at is not null then p.badge_id end
  from page g
  join leaderboard_private.profiles p on p.user_id = g.user_id
  left join auth.users u on u.id = g.user_id
  order by g."position", g.achieved_at, g.public_id
$$;

revoke all on function public.get_leaderboard_all_v2(text, text, integer, integer, smallint),
  public.get_level_podium_v2(text, integer, smallint),
  public.get_pop_board(integer, integer),
  public.get_lane_board(integer, integer),
  public.get_alchemy_board(integer, integer) from public;
grant execute on function public.get_leaderboard_all_v2(text, text, integer, integer, smallint),
  public.get_level_podium_v2(text, integer, smallint),
  public.get_pop_board(integer, integer),
  public.get_lane_board(integer, integer),
  public.get_alchemy_board(integer, integer) to anon, authenticated;

commit;
