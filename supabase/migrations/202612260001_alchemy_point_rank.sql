-- Single-player Alchemy rank lookups (my_alchemy, get_alchemy_player, alchemy_record) previously queried
-- leaderboard_private.alchemy_ranked, forcing a full-table rank() window sort on every boot, sync, and player card tap.
-- Computing rank via count(*) + 1 over rows strictly ahead avoids the sort and matches my_pop / my_lane.
-- Same signatures, grants, and results (including ties, NULL hints, untimed rows, and seed profiles).
-- Idempotent, no table writes; ASCII only.
begin;

create or replace function leaderboard_private.alchemy_position(
  p_elements smallint,
  p_hints integer,
  p_play_ms integer
) returns bigint
language sql stable set search_path = '' as $$
  select count(*) + 1
  from leaderboard_private.alchemy_progress o
  join leaderboard_private.profiles q on q.user_id = o.user_id
  where not q.is_seed and (
    (p_play_ms is null and o.play_ms is not null)
    or ((o.play_ms is null) = (p_play_ms is null) and (
      o.elements > p_elements
      or (o.elements = p_elements and (
        (p_hints is null and o.hints is not null)
        or (o.hints < p_hints)
        or (o.hints is not distinct from p_hints and p_play_ms is not null and o.play_ms < p_play_ms)
      ))
    ))
  )
$$;
revoke all on function leaderboard_private.alchemy_position(smallint, integer, integer) from public, anon, authenticated;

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
  v_is_seed boolean;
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
  select p.is_seed into v_is_seed from leaderboard_private.profiles p
    where p.user_id = p_uid and p.released_at is null for update;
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
    -- An old tab may share a timed device id. Keep its known time, but the merged hint count is unknown.
    v_total_hints := null;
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
    -- A later timed upload cannot reconstruct the missing hints, even on a different device.
    if v_old_elements is not null and v_old_hints is null then
      v_total_hints := null;
    else
      select least(2147483647, coalesce(sum(d.hints), 0))::integer into v_total_hints
        from leaderboard_private.alchemy_devices d where d.user_id = p_uid;
    end if;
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
      case when v_is_seed then 1::bigint else leaderboard_private.alchemy_position(v_elements, v_total_hints, v_total_ms) end,
      v_merged, v_total_ms, v_valls, v_total_hints;
end $$;
revoke all on function public.alchemy_record(uuid, uuid, text[], smallint, smallint, integer, boolean, integer, integer, date) from public, anon, authenticated;
grant execute on function public.alchemy_record(uuid, uuid, text[], smallint, smallint, integer, boolean, integer, integer, date) to service_role;

create or replace function public.get_alchemy_player(p_public_id uuid)
returns table(alias text, verified boolean, released boolean, badge_id text, best integer, valls smallint,
  hints integer, play_ms integer, started_at date, "position" bigint)
language sql stable security definer set search_path = '' as $$
  select p.alias, u.email_confirmed_at is not null, p.released_at is not null,
    case when p.released_at is null and u.email_confirmed_at is not null then p.badge_id end,
    b.elements::integer, b.valls, b.hints, b.play_ms, b.started_at,
    leaderboard_private.alchemy_position(b.elements, b.hints, b.play_ms)
  from leaderboard_private.profiles p
  join leaderboard_private.alchemy_progress b on b.user_id = p.user_id
  left join auth.users u on u.id = p.user_id
  where p.public_id = p_public_id and not p.is_seed
$$;
revoke all on function public.get_alchemy_player(uuid) from public;
grant execute on function public.get_alchemy_player(uuid) to anon, authenticated;

create or replace function public.my_alchemy()
returns table(score integer, valls smallint, hints integer, play_ms integer, started_at date, "position" bigint, found text[])
language sql stable security definer set search_path = '' as $$
  select b.elements::integer, b.valls, b.hints, b.play_ms, b.started_at,
    case when p.is_seed then 1::bigint else leaderboard_private.alchemy_position(b.elements, b.hints, b.play_ms) end,
    b.found
  from leaderboard_private.alchemy_progress b
  join leaderboard_private.profiles p on p.user_id = b.user_id
  where b.user_id = auth.uid()
$$;
revoke all on function public.my_alchemy() from public;
grant execute on function public.my_alchemy() to anon, authenticated;

commit;
