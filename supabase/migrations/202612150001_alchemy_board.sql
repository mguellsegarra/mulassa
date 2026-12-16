-- Mulassa Alchemy's all-time board: more discovered elements first (all 211 count, Valls included);
-- at equal elements, fewer credit-spending hints first, then less active play time (untimed 1.6 progress ranks after every timed row).
-- Elements from multiple devices merge by union; hints and active play time are summed across devices that contributed discoveries,
-- frozen at the player's latest new discovery. Only the service role writes (alchemy_gate, alchemy_record).
begin;

create table if not exists leaderboard_private.alchemy_progress (
  user_id uuid primary key references leaderboard_private.profiles(user_id) on delete cascade,
  found text[] not null check (cardinality(found) between 5 and 211),
  elements smallint not null check (elements between 5 and 211),
  valls smallint not null check (valls between 0 and elements),
  hints integer check (hints is null or hints >= 0), -- null: untimed (1.6 legacy progress)
  play_ms integer check (play_ms is null or play_ms > 0), -- null: untimed (1.6 legacy progress), ranks after every timed row: untimed skips the pacing check
  untimed boolean not null default false,
  started_at date not null default (now() at time zone 'UTC')::date,
  achieved_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists alchemy_progress_rank
  on leaderboard_private.alchemy_progress ((play_ms is null), elements desc, hints asc nulls last, play_ms asc, achieved_at asc);

-- Per-device active time and hints so repeated syncs are idempotent and multiple devices add up without double-counting.
create table if not exists leaderboard_private.alchemy_devices (
  user_id uuid not null references leaderboard_private.profiles(user_id) on delete cascade,
  device_id uuid not null,
  play_ms integer check (play_ms is null or play_ms >= 0),
  hints integer not null default 0 check (hints >= 0),
  timed boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, device_id)
);

-- Sliding 1-minute rate limit per account (as lane_attempts / pop_attempts).
create table if not exists leaderboard_private.alchemy_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null
);

alter table leaderboard_private.alchemy_progress enable row level security;
alter table leaderboard_private.alchemy_devices enable row level security;
alter table leaderboard_private.alchemy_attempts enable row level security;
revoke all on leaderboard_private.alchemy_progress, leaderboard_private.alchemy_devices, leaderboard_private.alchemy_attempts
  from public, anon, authenticated;

-- Shared ranking order, used by every public read function below.
create or replace view leaderboard_private.alchemy_ranked as
  select b.user_id, p.public_id, p.alias, p.released_at is not null as released,
    b.elements, b.valls, b.hints, b.play_ms, b.started_at, b.achieved_at,
    rank() over (order by (b.play_ms is null), b.elements desc, b.hints asc nulls last, b.play_ms asc) as "position",
    count(*) over () as total
  from leaderboard_private.alchemy_progress b
  join leaderboard_private.profiles p on p.user_id = b.user_id
  where not p.is_seed;
revoke all on leaderboard_private.alchemy_ranked from public, anon, authenticated;

-- Before verifying: caller has a valid session and an unreleased profile, and <= 20 syncs/min.
-- Returns current server found[] and this device's stored play_ms/timed so alchemy-score verifies in one round-trip.
create or replace function public.alchemy_gate(p_uid uuid, p_device_id uuid)
returns table(found text[], device_play_ms integer, device_timed boolean)
language plpgsql security definer set search_path = '' as $$
declare v_attempts integer;
begin
  if p_uid is null or not exists(select 1 from auth.users where id = p_uid and (is_anonymous or email_confirmed_at is not null)) then
    raise exception 'leaderboard_auth_required' using errcode = '28000';
  end if;
  if not exists(select 1 from leaderboard_private.profiles where user_id = p_uid and released_at is null) then
    raise exception 'alchemy_profile_required' using errcode = 'P0001';
  end if;
  insert into leaderboard_private.alchemy_attempts as a (user_id, window_start, attempts) values (p_uid, now(), 1)
    on conflict (user_id) do update set
      window_start = case when a.window_start < now() - interval '1 minute' then now() else a.window_start end,
      attempts = case when a.window_start < now() - interval '1 minute' then 1 else a.attempts + 1 end
    returning attempts into v_attempts;
  if v_attempts > 20 then raise exception 'alchemy_rate_limited' using errcode = '54000'; end if;
  return query
    select
      coalesce((select p.found from leaderboard_private.alchemy_progress p where p.user_id = p_uid), array[]::text[]),
      coalesce((select d.play_ms from leaderboard_private.alchemy_devices d where d.user_id = p_uid and d.device_id = p_device_id), 0),
      coalesce((select d.timed from leaderboard_private.alchemy_devices d where d.user_id = p_uid and d.device_id = p_device_id), true);
end $$;
revoke all on function public.alchemy_gate(uuid, uuid) from public, anon, authenticated;
grant execute on function public.alchemy_gate(uuid, uuid) to service_role;

-- Records verified progress: locks profile FOR UPDATE, unions found[], sums per-device hints + active play time,
-- and freezes hints + play_ms + achieved_at at the player's latest new discovery.
create or replace function public.alchemy_record(
  p_uid uuid,
  p_device_id uuid,
  p_found text[],
  p_elements smallint,
  p_valls smallint,
  p_device_play_ms integer,
  p_device_timed boolean,
  p_new_count integer,
  p_hints integer default 0,
  p_started_at date default null
)
returns table(best integer, improved boolean, "position" bigint, found text[], play_ms integer, valls smallint, hints integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_valls_ids constant text[] := array[
    'valls', 'vella', 'joves', 'bou', 'bouvalls', 'primera', 'lleo', 'alcaldessa',
    'santaursula', 'decennals', 'maredeu', 'lluminaries', 'lledo', 'roser', 'oller',
    'huguet', 'figaflawas', 'calcofest', 'gegantcalcot', 'museucasteller', 'francoli',
    'caramel', 'firagost', 'placablat', 'festacalcotada', 'pati', 'pujadamiramar',
    'drac', 'nans', 'mulassa', 'gegants', 'os', 'basilisc', 'aliga', 'aligons',
    'galeres', 'pastorets', 'cavallets', 'gitanes', 'cercolets', 'bastons', 'moixiganga'
  ];
  v_old_found text[];
  v_old_elements smallint;
  v_old_valls smallint;
  v_old_hints integer;
  v_old_play_ms integer;
  v_old_untimed boolean;
  v_old_started_at date;
  v_merged text[];
  v_elements smallint;
  v_valls smallint;
  v_hints integer := greatest(0, coalesce(p_hints, 0));
  v_untimed boolean;
  v_total_ms integer;
  v_total_hints integer;
  v_discovered integer;
  v_today date := (now() at time zone 'UTC')::date;
  v_started_at date;
  v_improved boolean := false;
begin
  perform 1 from leaderboard_private.profiles where user_id = p_uid and released_at is null for update;
  if not found then raise exception 'alchemy_profile_required' using errcode = 'P0001'; end if;

  select a.found, a.elements, a.valls, a.hints, a.play_ms, a.untimed, a.started_at
    into v_old_found, v_old_elements, v_old_valls, v_old_hints, v_old_play_ms, v_old_untimed, v_old_started_at
    from leaderboard_private.alchemy_progress a where a.user_id = p_uid;

  select array_agg(distinct x order by x) into v_merged
    from unnest(coalesce(v_old_found, array[]::text[]) || coalesce(p_found, array[]::text[])) as x;
  v_elements := coalesce(cardinality(v_merged), 0)::smallint;
  if v_elements < 5 or v_elements > 211 then
    raise exception 'implausible' using errcode = 'P0001';
  end if;
  select count(*)::smallint into v_valls
    from unnest(v_merged) as x
    where x = any(v_valls_ids);

  v_started_at := case
    when p_started_at is null then v_today
    else least(v_today + 1, greatest(date '2026-01-01', p_started_at)) -- +1: a UTC+ player's local date is already tomorrow
  end;
  if v_old_started_at is not null then
    v_started_at := least(v_old_started_at, v_started_at);
  end if;

  -- An already-timed account stays timed; only an account with no timed device at all can be untimed.
  v_untimed := case
    when v_old_elements is null then not p_device_timed
    else v_old_untimed
  end;

  if v_untimed then
    if v_old_elements is null or v_elements > v_old_elements then
      insert into leaderboard_private.alchemy_devices as d (user_id, device_id, play_ms, hints, timed, updated_at)
        values (p_uid, p_device_id, null, v_hints, false, now())
        on conflict (user_id, device_id) do update set timed = false, play_ms = null, hints = greatest(d.hints, excluded.hints), updated_at = now();
    end if;
    v_total_ms := null;
    v_total_hints := null;
  elsif not p_device_timed then
    -- Untimed (1.6) upload onto an already-timed account: merge elements; hints become unknown (null) because 1.6 didn't track them, and time is raised to the pacing floor below.
    if v_elements > v_old_elements then
      insert into leaderboard_private.alchemy_devices as d (user_id, device_id, play_ms, hints, timed, updated_at)
        values (p_uid, p_device_id, null, v_hints, false, now())
        on conflict (user_id, device_id) do update set hints = greatest(d.hints, excluded.hints), updated_at = now();
    end if;
    v_total_ms := v_old_play_ms;
    select case when bool_or(not d.timed) then null else least(2147483647, coalesce(sum(d.hints), 0))::integer end
      into v_total_hints
      from leaderboard_private.alchemy_devices d where d.user_id = p_uid;
  else
    -- Record this timed device's active time and hint contribution only when it has new elements (or is creating the first row).
    if v_old_elements is null or v_elements > v_old_elements then
      insert into leaderboard_private.alchemy_devices as d (user_id, device_id, play_ms, hints, timed, updated_at)
        values (p_uid, p_device_id, p_device_play_ms, v_hints, true, now())
        on conflict (user_id, device_id) do update set
          timed = true,
          play_ms = greatest(coalesce(d.play_ms, 0), coalesce(excluded.play_ms, 0)),
          hints = greatest(d.hints, excluded.hints),
          updated_at = now();
    end if;
    select least(2147483647, sum(coalesce(d.play_ms, 0)))::integer into v_total_ms
      from leaderboard_private.alchemy_devices d where d.user_id = p_uid and d.timed;
    if v_total_ms is null or v_total_ms <= 0 then
      raise exception 'implausible' using errcode = 'P0001';
    end if;
    select case when bool_or(not d.timed) then null else least(2147483647, coalesce(sum(d.hints), 0))::integer end
      into v_total_hints
      from leaderboard_private.alchemy_devices d where d.user_id = p_uid;
  end if;

  -- The ranked time is never under the pacing floor of the merged collection (1.2 s a discovery, 2.5 s from the 20th):
  -- split batches and untimed elements merged into a timed account can't buy a faster time, and an honest merge isn't refused.
  if not v_untimed then
    v_discovered := v_elements - 4;
    v_total_ms := greatest(v_total_ms, v_discovered * case when v_discovered >= 20 then 2500 else 1200 end);
  end if;

  if v_old_elements is null then
    insert into leaderboard_private.alchemy_progress (user_id, found, elements, valls, hints, play_ms, untimed, started_at, achieved_at, updated_at)
      values (p_uid, v_merged, v_elements, v_valls, v_total_hints, v_total_ms, v_untimed, v_started_at, now(), now());
    v_improved := true;
  elsif v_elements > v_old_elements then
    update leaderboard_private.alchemy_progress
      set found = v_merged, elements = v_elements, valls = v_valls, hints = v_total_hints,
        play_ms = v_total_ms, untimed = v_untimed, started_at = v_started_at, achieved_at = now(), updated_at = now()
      where user_id = p_uid;
    v_improved := true;
  else
    -- No new discovery: keep hints, play_ms and achieved_at frozen at the latest discovery; still adopt an earlier start date.
    if v_started_at < v_old_started_at then
      update leaderboard_private.alchemy_progress set started_at = v_started_at, updated_at = now() where user_id = p_uid;
    end if;
    v_total_ms := v_old_play_ms;
    v_total_hints := v_old_hints;
    v_elements := v_old_elements;
    v_valls := v_old_valls;
    v_merged := v_old_found;
  end if;

  update leaderboard_private.profiles set last_active_at = now() where user_id = p_uid;

  return query
    select v_elements::integer, v_improved,
      coalesce((select r."position" from leaderboard_private.alchemy_ranked r where r.user_id = p_uid), 1::bigint),
      v_merged, v_total_ms, v_valls, v_total_hints;
end $$;
revoke all on function public.alchemy_record(uuid, uuid, text[], smallint, smallint, integer, boolean, integer, integer, date) from public, anon, authenticated;
grant execute on function public.alchemy_record(uuid, uuid, text[], smallint, smallint, integer, boolean, integer, integer, date) to service_role;

-- Public board: up to 50 rows per page, ties share position, earlier achiever listed first.
create or replace function public.get_alchemy_board(p_offset integer default 0, p_limit integer default 50)
returns table("position" bigint, alias text, score integer, hints integer, started_at date, is_self boolean,
  total bigint, public_id uuid, released boolean, verified boolean, badge_id text)
language sql stable security definer set search_path = '' as $$
  select r."position", r.alias, r.elements::integer, r.hints, r.started_at,
    coalesce(r.user_id = auth.uid(), false) as is_self, r.total, r.public_id, r.released,
    leaderboard_private.verified(r.user_id), leaderboard_private.shown_badge(r.user_id)
  from leaderboard_private.alchemy_ranked r
  order by r."position", r.achieved_at, r.public_id
  offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 50)
$$;
revoke all on function public.get_alchemy_board(integer, integer) from public;
grant execute on function public.get_alchemy_board(integer, integer) to anon, authenticated;

-- Player card by public_id (keeps valls, hints and play_ms for the card; omits full timestamps).
create or replace function public.get_alchemy_player(p_public_id uuid)
returns table(alias text, verified boolean, released boolean, badge_id text, best integer, valls smallint,
  hints integer, play_ms integer, started_at date, "position" bigint)
language sql stable security definer set search_path = '' as $$
  select r.alias, leaderboard_private.verified(r.user_id), r.released, leaderboard_private.shown_badge(r.user_id),
    r.elements::integer, r.valls, r.hints, r.play_ms, r.started_at, r."position"
  from leaderboard_private.alchemy_ranked r
  where r.public_id = p_public_id
$$;
revoke all on function public.get_alchemy_player(uuid) from public;
grant execute on function public.get_alchemy_player(uuid) to anon, authenticated;

-- Caller's own record + found[] for multi-device union merge.
create or replace function public.my_alchemy()
returns table(score integer, valls smallint, hints integer, play_ms integer, started_at date, "position" bigint, found text[])
language sql stable security definer set search_path = '' as $$
  select b.elements::integer, b.valls, b.hints, b.play_ms, b.started_at,
    coalesce((select r."position" from leaderboard_private.alchemy_ranked r where r.user_id = b.user_id), 1::bigint),
    b.found
  from leaderboard_private.alchemy_progress b
  where b.user_id = auth.uid()
$$;
revoke all on function public.my_alchemy() from public;
grant execute on function public.my_alchemy() to anon, authenticated;

commit;
