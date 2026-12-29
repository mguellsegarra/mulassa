-- Seasonal leaderboards for Mulassa Pop and Mulassa Lane: existing global bests become Tardor 2026 (season 1),
-- and from 1 Jan 2027 00:00 Europe/Madrid onward runs record into Hivern 2027 (season 2) and subsequent quarters via
-- leaderboard_private.ensure_season(now()). Old clients calling the read RPCs without p_season receive the current season.
-- Idempotent and ASCII only.
begin;

alter table leaderboard_private.pop_best
  add column if not exists season_id smallint not null default 1 references leaderboard_private.seasons(id);
alter table leaderboard_private.pop_runs
  add column if not exists season_id smallint not null default 1 references leaderboard_private.seasons(id);
alter table leaderboard_private.lane_best
  add column if not exists season_id smallint not null default 1 references leaderboard_private.seasons(id);
alter table leaderboard_private.lane_runs
  add column if not exists season_id smallint not null default 1 references leaderboard_private.seasons(id);

do $$ begin
  if exists (
    select 1 from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.conrelid = 'leaderboard_private.pop_best'::regclass and c.contype = 'p'
    group by c.oid having count(*) = 1
  ) then
    alter table leaderboard_private.pop_best drop constraint pop_best_pkey;
    alter table leaderboard_private.pop_best add primary key (season_id, user_id);
  end if;
  if exists (
    select 1 from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.conrelid = 'leaderboard_private.lane_best'::regclass and c.contype = 'p'
    group by c.oid having count(*) = 1
  ) then
    alter table leaderboard_private.lane_best drop constraint lane_best_pkey;
    alter table leaderboard_private.lane_best add primary key (season_id, user_id);
  end if;
end $$;

drop index if exists leaderboard_private.pop_best_rank;
create index if not exists pop_best_season_rank on leaderboard_private.pop_best (season_id, score desc, achieved_at);
create index if not exists pop_runs_user_season on leaderboard_private.pop_runs (user_id, season_id);

drop index if exists leaderboard_private.lane_best_rank;
create index if not exists lane_best_season_rank on leaderboard_private.lane_best (season_id, score desc, achieved_at);
create index if not exists lane_best_user on leaderboard_private.lane_best (user_id);
create index if not exists lane_runs_user_season on leaderboard_private.lane_runs (user_id, season_id);

-- Pop: record a replayed run into the current open season.
create or replace function public.pop_record(p_uid uuid, p_seed bigint, p_score integer, p_ticks integer, p_hits integer, p_level smallint)
returns table(best integer, improved boolean, "position" bigint)
language plpgsql security definer set search_path = '' as $$
declare v_best integer; v_improved boolean := false; v_season smallint;
begin
  perform 1 from leaderboard_private.profiles where user_id = p_uid and released_at is null for update;
  if not found then raise exception 'pop_profile_required' using errcode = 'P0001'; end if;
  v_season := leaderboard_private.ensure_season(now());
  insert into leaderboard_private.pop_runs (user_id, seed, score, ticks, season_id)
    values (p_uid, p_seed, p_score, p_ticks, v_season)
    on conflict do nothing;
  if not found then raise exception 'pop_seed_used' using errcode = '23505'; end if;
  select b.score into v_best from leaderboard_private.pop_best b where b.season_id = v_season and b.user_id = p_uid;
  if v_best is null or p_score > v_best then
    insert into leaderboard_private.pop_best (season_id, user_id, score, hits, level)
      values (v_season, p_uid, p_score, p_hits, p_level)
      on conflict (season_id, user_id) do update
        set score = excluded.score, hits = excluded.hits, level = excluded.level, achieved_at = now();
    v_best := p_score;
    v_improved := true;
  end if;
  update leaderboard_private.profiles set last_active_at = now() where user_id = p_uid;
  return query select v_best, v_improved, (select count(*) + 1 from leaderboard_private.pop_best b
    join leaderboard_private.profiles p on p.user_id = b.user_id
    where b.season_id = v_season and not p.is_seed and b.score > v_best);
end $$;

-- Lane: record a replayed run into the current open season, keeping wall-time rate limiting across seasons.
create or replace function public.lane_record(p_uid uuid, p_seed bigint, p_metres integer, p_ticks integer)
returns table(best integer, improved boolean, "position" bigint)
language plpgsql security definer set search_path = '' as $$
declare v_best integer; v_improved boolean := false; v_finish timestamptz; v_season smallint;
  v_t double precision; v_ramp double precision; v_creep double precision; v_late double precision;
  v_distance double precision; v_speed double precision;
begin
  perform 1 from leaderboard_private.profiles where user_id = p_uid and released_at is null for update;
  if not found then raise exception 'lane_profile_required' using errcode = 'P0001'; end if;
  if p_ticks not between 1 and 144000 then
    raise exception 'implausible' using errcode = 'P0001';
  end if;
  v_t := p_ticks / 120.0::double precision;
  v_ramp := least(v_t, 60);
  v_creep := greatest(least(v_t, 220) - 60, 0);
  v_late := greatest(v_t - 220, 0);
  v_distance := 40 * v_ramp - 26 * 60 / 2.3 * (1 - power(1 - v_ramp / 60, 2.3))
    + 40 * v_creep + 0.025 * v_creep * v_creep + 48 * v_late + 0.05 * v_late * v_late;
  v_speed := 40 - 26 * power(1 - v_ramp / 60, 1.3) + 0.05 * v_creep + 0.10 * v_late;
  if p_metres not between (14::bigint * p_ticks / 120) and floor(v_distance + (v_speed - 14) / 120 + 0.001) then
    raise exception 'implausible' using errcode = 'P0001';
  end if;
  v_season := leaderboard_private.ensure_season(now());
  insert into leaderboard_private.lane_runs (user_id, seed, score, ticks, season_id)
    values (p_uid, p_seed, p_metres, p_ticks, v_season)
    on conflict do nothing;
  if not found then raise exception 'lane_seed_used' using errcode = '23505'; end if;
  select max(b.played_until) into v_finish from leaderboard_private.lane_best b where b.user_id = p_uid;
  select b.score into v_best from leaderboard_private.lane_best b where b.season_id = v_season and b.user_id = p_uid;
  v_finish := greatest(now(), v_finish + interval '1 second' * p_ticks / 120);
  if v_finish > now() + interval '30 seconds' then raise exception 'lane_too_soon' using errcode = 'P0001'; end if;
  if v_best is null or p_metres > v_best then
    insert into leaderboard_private.lane_best (season_id, user_id, score, played_until)
      values (v_season, p_uid, p_metres, v_finish)
      on conflict (season_id, user_id) do update
        set score = excluded.score, achieved_at = now(), played_until = excluded.played_until;
    v_best := p_metres;
    v_improved := true;
  else
    update leaderboard_private.lane_best set played_until = v_finish where season_id = v_season and user_id = p_uid;
  end if;
  update leaderboard_private.profiles set last_active_at = now() where user_id = p_uid;
  return query select v_best, v_improved, (select count(*) + 1 from leaderboard_private.lane_best b
    join leaderboard_private.profiles p on p.user_id = b.user_id
    where b.season_id = v_season and not p.is_seed and b.score > v_best);
end $$;

revoke all on function public.pop_record(uuid, bigint, integer, integer, integer, smallint),
  public.lane_record(uuid, bigint, integer, integer) from public, anon, authenticated;
grant execute on function public.pop_record(uuid, bigint, integer, integer, integer, smallint),
  public.lane_record(uuid, bigint, integer, integer) to service_role;

-- Replace read signatures cleanly (avoid PostgREST overload ambiguity when adding optional p_season).
drop function if exists public.get_pop_board(integer, integer);
drop function if exists public.get_lane_board(integer, integer);
drop function if exists public.get_pop_player(uuid);
drop function if exists public.get_lane_player(uuid);
drop function if exists public.my_pop();
drop function if exists public.my_lane();

create or replace function public.get_pop_board(p_offset integer default 0, p_limit integer default 50, p_season smallint default null)
returns table("position" bigint, alias text, score integer, is_self boolean, total bigint, public_id uuid, released boolean,
  verified boolean, badge_id text, hits integer, level smallint)
language plpgsql volatile security definer set search_path = '' as $$
declare v_season smallint;
begin
  v_season := coalesce(p_season, leaderboard_private.ensure_season(now()));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query with ranked as (
    select rank() over (order by b.score desc) as "position", p.alias, b.score, coalesce(b.user_id = auth.uid(), false) as is_self,
      count(*) over () as total, p.public_id, p.released_at is not null as released, p.badge_id, b.user_id, b.achieved_at, b.hits, b.level
    from leaderboard_private.pop_best b join leaderboard_private.profiles p on p.user_id = b.user_id
    where b.season_id = v_season and not p.is_seed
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
  order by g."position", g.achieved_at, g.public_id;
end $$;

create or replace function public.get_lane_board(p_offset integer default 0, p_limit integer default 50, p_season smallint default null)
returns table("position" bigint, alias text, score integer, is_self boolean, total bigint, public_id uuid, released boolean,
  verified boolean, badge_id text)
language plpgsql volatile security definer set search_path = '' as $$
declare v_season smallint;
begin
  v_season := coalesce(p_season, leaderboard_private.ensure_season(now()));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query with ranked as (
    select rank() over (order by b.score desc) as "position", p.alias, b.score, coalesce(b.user_id = auth.uid(), false) as is_self,
      count(*) over () as total, p.public_id, p.released_at is not null as released, p.badge_id, b.user_id, b.achieved_at
    from leaderboard_private.lane_best b join leaderboard_private.profiles p on p.user_id = b.user_id
    where b.season_id = v_season and not p.is_seed
  ), page as (
    select * from ranked
    order by "position", achieved_at, public_id
    offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 50)
  )
  select g."position", g.alias, g.score, g.is_self, g.total, g.public_id, g.released,
    u.email_confirmed_at is not null,
    case when not g.released and u.email_confirmed_at is not null then g.badge_id end
  from page g left join auth.users u on u.id = g.user_id
  order by g."position", g.achieved_at, g.public_id;
end $$;

create or replace function public.get_pop_player(p_public_id uuid, p_season smallint default null)
returns table(alias text, verified boolean, released boolean, badge_id text, best integer, "position" bigint, best_at timestamptz,
  runs bigint, average integer, hits integer, level smallint)
language plpgsql volatile security definer set search_path = '' as $$
declare v_season smallint;
begin
  v_season := coalesce(p_season, leaderboard_private.ensure_season(now()));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query
  select p.alias, leaderboard_private.verified(p.user_id), p.released_at is not null, leaderboard_private.shown_badge(p.user_id),
    b.score, (select count(*) + 1 from leaderboard_private.pop_best o join leaderboard_private.profiles q on q.user_id = o.user_id
      where o.season_id = v_season and not q.is_seed and o.score > b.score), b.achieved_at,
    (select count(*) from leaderboard_private.pop_runs r where r.user_id = p.user_id and r.season_id = v_season),
    (select round(avg(r.score))::integer from leaderboard_private.pop_runs r where r.user_id = p.user_id and r.season_id = v_season),
    b.hits, b.level
  from leaderboard_private.profiles p join leaderboard_private.pop_best b on b.user_id = p.user_id and b.season_id = v_season
  where p.public_id = p_public_id and not p.is_seed;
end $$;

create or replace function public.get_lane_player(p_public_id uuid, p_season smallint default null)
returns table(alias text, verified boolean, released boolean, badge_id text, best integer, "position" bigint, best_at timestamptz,
  runs bigint, average integer)
language plpgsql volatile security definer set search_path = '' as $$
declare v_season smallint;
begin
  v_season := coalesce(p_season, leaderboard_private.ensure_season(now()));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query
  select p.alias, leaderboard_private.verified(p.user_id), p.released_at is not null, leaderboard_private.shown_badge(p.user_id),
    b.score, (select count(*) + 1 from leaderboard_private.lane_best o join leaderboard_private.profiles q on q.user_id = o.user_id
      where o.season_id = v_season and not q.is_seed and o.score > b.score), b.achieved_at,
    (select count(*) from leaderboard_private.lane_runs r where r.user_id = p.user_id and r.season_id = v_season),
    (select round(avg(r.score))::integer from leaderboard_private.lane_runs r where r.user_id = p.user_id and r.season_id = v_season)
  from leaderboard_private.profiles p join leaderboard_private.lane_best b on b.user_id = p.user_id and b.season_id = v_season
  where p.public_id = p_public_id and not p.is_seed;
end $$;

create or replace function public.my_pop(p_season smallint default null)
returns table(score integer, "position" bigint, hits integer, level smallint)
language plpgsql volatile security definer set search_path = '' as $$
declare v_season smallint;
begin
  v_season := coalesce(p_season, leaderboard_private.ensure_season(now()));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query
  select b.score, (select count(*) + 1 from leaderboard_private.pop_best o
      join leaderboard_private.profiles p on p.user_id = o.user_id
      where o.season_id = v_season and not p.is_seed and o.score > b.score), b.hits, b.level
  from leaderboard_private.pop_best b where b.season_id = v_season and b.user_id = auth.uid();
end $$;

create or replace function public.my_lane(p_season smallint default null)
returns table(score integer, "position" bigint)
language plpgsql volatile security definer set search_path = '' as $$
declare v_season smallint;
begin
  v_season := coalesce(p_season, leaderboard_private.ensure_season(now()));
  if not exists(select 1 from leaderboard_private.seasons s where s.id = v_season and s.starts_at <= now()) then
    raise exception 'leaderboard_invalid_season' using errcode = '22023';
  end if;
  return query
  select b.score, (select count(*) + 1 from leaderboard_private.lane_best o
      join leaderboard_private.profiles p on p.user_id = o.user_id
      where o.season_id = v_season and not p.is_seed and o.score > b.score)
  from leaderboard_private.lane_best b where b.season_id = v_season and b.user_id = auth.uid();
end $$;

-- Seasons list (current open season + any past season with at least one participant), newest first.
create or replace function public.get_pop_seasons()
returns table(season_id smallint, name text, starts_at timestamptz, ends_at timestamptz,
  participants bigint, my_position bigint, my_score integer, podium jsonb)
language plpgsql volatile security definer set search_path = '' as $$
declare v_current smallint; v_uid uuid := auth.uid();
begin
  v_current := leaderboard_private.ensure_season(now());
  return query
  with visible as (
    select s.id, s.name, s.starts_at, s.ends_at
    from leaderboard_private.seasons s
    where s.starts_at <= now() and (s.id = v_current or exists (
      select 1 from leaderboard_private.pop_best b
      join leaderboard_private.profiles p on p.user_id = b.user_id
      where b.season_id = s.id and not p.is_seed
    ))
  ), ranked as (
    select b.season_id, rank() over (partition by b.season_id order by b.score desc) as pos,
      row_number() over (partition by b.season_id order by b.score desc, b.achieved_at, p.public_id) as rn,
      p.alias, b.score, b.level, b.user_id, p.public_id, p.released_at is not null as released,
      u.email_confirmed_at is not null as verified,
      case when p.released_at is null and u.email_confirmed_at is not null then p.badge_id end as badge_id
    from leaderboard_private.pop_best b
    join visible v on v.id = b.season_id
    join leaderboard_private.profiles p on p.user_id = b.user_id
    left join auth.users u on u.id = b.user_id
    where not p.is_seed
  )
  select v.id, v.name, v.starts_at, v.ends_at,
    coalesce((select count(*) from ranked r where r.season_id = v.id), 0),
    (select r.pos from ranked r where r.season_id = v.id and r.user_id = v_uid),
    (select r.score from ranked r where r.season_id = v.id and r.user_id = v_uid),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', r.pos, 'alias', r.alias, 'score', r.score, 'level', r.level,
        'public_id', r.public_id, 'released', r.released, 'verified', r.verified, 'badge_id', r.badge_id
      ) order by r.rn)
      from ranked r where r.season_id = v.id and r.rn <= 3
    ), '[]'::jsonb)
  from visible v order by v.starts_at desc;
end $$;

create or replace function public.get_lane_seasons()
returns table(season_id smallint, name text, starts_at timestamptz, ends_at timestamptz,
  participants bigint, my_position bigint, my_score integer, podium jsonb)
language plpgsql volatile security definer set search_path = '' as $$
declare v_current smallint; v_uid uuid := auth.uid();
begin
  v_current := leaderboard_private.ensure_season(now());
  return query
  with visible as (
    select s.id, s.name, s.starts_at, s.ends_at
    from leaderboard_private.seasons s
    where s.starts_at <= now() and (s.id = v_current or exists (
      select 1 from leaderboard_private.lane_best b
      join leaderboard_private.profiles p on p.user_id = b.user_id
      where b.season_id = s.id and not p.is_seed
    ))
  ), ranked as (
    select b.season_id, rank() over (partition by b.season_id order by b.score desc) as pos,
      row_number() over (partition by b.season_id order by b.score desc, b.achieved_at, p.public_id) as rn,
      p.alias, b.score, b.user_id, p.public_id, p.released_at is not null as released,
      u.email_confirmed_at is not null as verified,
      case when p.released_at is null and u.email_confirmed_at is not null then p.badge_id end as badge_id
    from leaderboard_private.lane_best b
    join visible v on v.id = b.season_id
    join leaderboard_private.profiles p on p.user_id = b.user_id
    left join auth.users u on u.id = b.user_id
    where not p.is_seed
  )
  select v.id, v.name, v.starts_at, v.ends_at,
    coalesce((select count(*) from ranked r where r.season_id = v.id), 0),
    (select r.pos from ranked r where r.season_id = v.id and r.user_id = v_uid),
    (select r.score from ranked r where r.season_id = v.id and r.user_id = v_uid),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', r.pos, 'alias', r.alias, 'score', r.score,
        'public_id', r.public_id, 'released', r.released, 'verified', r.verified, 'badge_id', r.badge_id
      ) order by r.rn)
      from ranked r where r.season_id = v.id and r.rn <= 3
    ), '[]'::jsonb)
  from visible v order by v.starts_at desc;
end $$;

revoke all on function public.get_pop_board(integer, integer, smallint),
  public.get_lane_board(integer, integer, smallint),
  public.get_pop_player(uuid, smallint),
  public.get_lane_player(uuid, smallint),
  public.my_pop(smallint),
  public.my_lane(smallint),
  public.get_pop_seasons(),
  public.get_lane_seasons() from public;
grant execute on function public.get_pop_board(integer, integer, smallint),
  public.get_lane_board(integer, integer, smallint),
  public.get_pop_player(uuid, smallint),
  public.get_lane_player(uuid, smallint),
  public.my_pop(smallint),
  public.my_lane(smallint),
  public.get_pop_seasons(),
  public.get_lane_seasons() to anon, authenticated;

commit;
