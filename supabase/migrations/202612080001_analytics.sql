-- Gaming analytics, phase 1 (docs/ops/analytics.md). The Edge Function track is the only writer: it calls
-- public.analytics_ingest with the service role. The tables live in a private schema; the panel reads them as
-- analytics_reader (no login until the owner gives it one by hand). Nothing here feeds a board or a game rule.
-- Idempotent; ASCII only.
begin;
create schema if not exists analytics;
revoke all on schema analytics from public, anon, authenticated;

create table if not exists analytics.installs (
  install_id uuid primary key,
  first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  first_build text, last_build text, first_page text,
  platform text, ua text, device_model text, os_version text,
  screen_w integer, screen_h integer, dpr real, cores integer, memory_gb real, gl text, quality text,
  lang text, languages text, tz text, country text,
  first_referrer text, utm text,
  public_id uuid, nick text, tap_device_id uuid,   -- last claimed identity; nulled when the profile is deleted
  internal boolean not null default false, ephemeral boolean not null default false,
  window_start timestamptz not null default now(), window_batches integer not null default 0
);
create table if not exists analytics.sessions (
  session_id uuid primary key, install_id uuid not null references analytics.installs on delete cascade,
  started_at timestamptz not null, last_at timestamptz not null,
  build text, lang text, platform text,
  public_id uuid, nick text, status text not null
);
create index if not exists sessions_started on analytics.sessions (started_at);
create index if not exists sessions_install on analytics.sessions (install_id, started_at);
create table if not exists analytics.events (
  session_id uuid not null, seq integer not null,
  ts timestamptz not null, received_at timestamptz not null default now(),
  name text not null, page text not null,
  game text, level text, result text, score integer, duration_ms integer, props jsonb,
  primary key (session_id, seq)
);
create index if not exists events_name_ts on analytics.events (name, ts);
create index if not exists events_ts on analytics.events (ts);
create index if not exists events_received on analytics.events using brin (received_at);
-- kept forever: one row per install, day (Europe/Madrid) and page
create table if not exists analytics.active_days (
  install_id uuid not null, day date not null, page text not null,
  public_id uuid, status text, platform text,
  runs integer not null default 0, play_ms bigint not null default 0, active_ms bigint not null default 0,
  primary key (install_id, day, page)
);
-- rate limits; the row '*' counts the day's events for the global cap
create table if not exists analytics.ip_day (
  ip_hash text not null, day date not null,
  installs integer not null default 0, batches integer not null default 0, events integer not null default 0,
  primary key (ip_hash, day)
);

create or replace function analytics.txt(v jsonb, n integer) returns text language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'string' then nullif(left(v #>> '{}', n), '') end
$$;
create or replace function analytics.num(v jsonb, lo numeric, hi numeric) returns numeric language plpgsql immutable set search_path = '' as $$
declare n numeric;
begin
  if jsonb_typeof(v) is distinct from 'number' then return null; end if;
  n := (v #>> '{}')::numeric;
  return case when n between lo and hi then n end;
end $$;
create or replace function analytics.uid(v jsonb) returns uuid language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(v) = 'string' and (v #>> '{}') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return (v #>> '{}')::uuid;
  end if;
  return null;
end $$;
create or replace function analytics.label(v jsonb) returns text language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[A-Za-z0-9:_/.-]{1,60}$' then v #>> '{}' end
$$;
-- at most 12 numbers, booleans or short strings, under 1 KB; anything else loses the props, not the event
create or replace function analytics.props(v jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(v) is distinct from 'object' or octet_length(v::text) > 1024 then return null; end if;
  if (select count(*) > 12 or bool_or(length(key) > 24 or jsonb_typeof(value) not in ('number', 'boolean', 'string')
      or length(value #>> '{}') > 64) from jsonb_each(v)) then return null; end if;
  return v;
end $$;

-- One batch, one transaction. Answers ok | invalid | rate | full; it never raises on a bad value, so the counters stay.
create or replace function analytics.ingest(p_batch jsonb, p_ip_hash text, p_country text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_install uuid; v_session uuid; v_page text; v_platform text; v_build text; v_lang text; v_dev jsonb;
  v_pid uuid; v_nick text; v_status text; v_today date := (now() at time zone 'Europe/Madrid')::date;
  v_ip text := coalesce(nullif(left(p_ip_hash, 64), ''), 'none');
  v_batches integer; v_installs integer; v_window integer; v_new integer; v_first timestamptz; v_last timestamptz;
  c_pages constant text[] := array['jocs', 'tap', 'pop', 'lane', 'memory'];
  c_names constant text[] := array['page_open', 'page_hide', 'game_pick', 'soon_tap', 'run_start', 'run_end', 'lang_change', 'lang_suggest',
    'account', 'signup_step', 'install_prompt', 'share', 'practice_done', 'watch', 'music_toggle', 'pick'];
begin
  if jsonb_typeof(p_batch) is distinct from 'object' or octet_length(p_batch::text) > 40000
     or analytics.num(p_batch->'v', 1, 1) is null or jsonb_typeof(p_batch->'events') is distinct from 'array'
     or jsonb_array_length(p_batch->'events') not between 1 and 100 then return 'invalid'; end if;
  v_install := analytics.uid(p_batch->'install');
  v_session := analytics.uid(p_batch->'session');
  v_page := analytics.txt(p_batch->'page', 12);
  if v_install is null or v_session is null or v_page is null or v_page <> all(c_pages) then return 'invalid'; end if;

  if coalesce((select d.events from analytics.ip_day d where d.ip_hash = '*' and d.day = v_today), 0) >= 50000 then
    return 'full';
  end if;
  insert into analytics.ip_day as d (ip_hash, day, batches) values (v_ip, v_today, 1)
    on conflict (ip_hash, day) do update set batches = d.batches + 1 returning batches into v_batches;
  if v_batches > 6000 then return 'rate'; end if;
  if not exists(select 1 from analytics.installs i where i.install_id = v_install) then
    update analytics.ip_day d set installs = d.installs + 1 where d.ip_hash = v_ip and d.day = v_today
      returning d.installs into v_installs;
    if v_installs > 60 then return 'rate'; end if;
  end if;

  v_platform := analytics.txt(p_batch->'platform', 12);
  if v_platform is null or v_platform <> all(array['web', 'pwa', 'ios-app', 'android-app']) then v_platform := 'web'; end if;
  v_build := analytics.txt(p_batch->'build', 40);
  v_lang := analytics.txt(p_batch->'lang', 12);
  v_dev := case when jsonb_typeof(p_batch->'dev') = 'object' then p_batch->'dev' else '{}'::jsonb end;

  -- Identity: only a public id that names a profile is kept, with that profile's own name (never the client's text).
  -- A batch without the key keeps the install's last one (launcher, Memory). The row lock makes a deletion wait.
  if p_batch ? 'pid' then v_pid := analytics.uid(p_batch->'pid');
  else select i.public_id into v_pid from analytics.installs i where i.install_id = v_install; end if;
  select p.public_id, p.alias, case when u.email_confirmed_at is not null then 'registered' else 'guest' end
    into v_pid, v_nick, v_status
    from leaderboard_private.profiles p join auth.users u on u.id = p.user_id
    where p.public_id = v_pid for key share of p;
  v_status := coalesce(v_status, 'anonymous');

  insert into analytics.installs as i (install_id, first_build, last_build, first_page, platform, ua, device_model, os_version,
      screen_w, screen_h, dpr, cores, memory_gb, gl, quality, lang, languages, tz, country, first_referrer, utm,
      public_id, nick, tap_device_id, internal, ephemeral, window_batches)
    values (v_install, v_build, v_build, v_page, v_platform, analytics.txt(v_dev->'ua', 300),
      analytics.txt(v_dev->'model', 64), analytics.txt(v_dev->'os', 32),
      analytics.num(v_dev->'w', 0, 20000), analytics.num(v_dev->'h', 0, 20000), analytics.num(v_dev->'dpr', 0, 16),
      analytics.num(v_dev->'cores', 0, 1024), analytics.num(v_dev->'mem', 0, 1024), analytics.txt(v_dev->'gl', 160),
      analytics.txt(v_dev->'q', 16), v_lang, analytics.txt(v_dev->'langs', 100), analytics.txt(v_dev->'tz', 64),
      case when p_country ~ '^[A-Z]{2}$' then p_country end, analytics.txt(v_dev->'ref', 100), analytics.txt(v_dev->'utm', 200),
      v_pid, v_nick, analytics.uid(p_batch->'device'),
      coalesce(p_batch->'internal' = 'true'::jsonb, false), coalesce(p_batch->'ephemeral' = 'true'::jsonb, false), 1)
    on conflict (install_id) do update set
      last_seen = now(), last_build = coalesce(excluded.last_build, i.last_build), platform = excluded.platform,
      ua = coalesce(excluded.ua, i.ua), device_model = coalesce(excluded.device_model, i.device_model),
      os_version = coalesce(excluded.os_version, i.os_version), screen_w = coalesce(excluded.screen_w, i.screen_w),
      screen_h = coalesce(excluded.screen_h, i.screen_h), dpr = coalesce(excluded.dpr, i.dpr),
      cores = coalesce(excluded.cores, i.cores), memory_gb = coalesce(excluded.memory_gb, i.memory_gb),
      gl = coalesce(excluded.gl, i.gl), quality = coalesce(excluded.quality, i.quality), lang = coalesce(excluded.lang, i.lang),
      languages = coalesce(excluded.languages, i.languages), tz = coalesce(excluded.tz, i.tz),
      country = coalesce(excluded.country, i.country), utm = coalesce(i.utm, excluded.utm),
      public_id = excluded.public_id, nick = excluded.nick,
      tap_device_id = coalesce(excluded.tap_device_id, i.tap_device_id),
      internal = excluded.internal, ephemeral = excluded.ephemeral,
      window_start = case when i.window_start < now() - interval '10 minutes' then now() else i.window_start end,
      window_batches = case when i.window_start < now() - interval '10 minutes' then 1 else i.window_batches + 1 end
    returning window_batches into v_window;
  -- a batch per run start and end: 150 is a run every 8 s for 10 minutes
  if v_window > 150 then return 'rate'; end if;

  -- the client's clock, held between a week ago and now
  select min(t.ts), max(t.ts) into v_first, v_last from (
    select least(greatest(coalesce(to_timestamp(analytics.num(e->'t', 0, 4e12) / 1000), now()), now() - interval '7 days'), now()) as ts
    from jsonb_array_elements(p_batch->'events') e) t;
  insert into analytics.sessions as s (session_id, install_id, started_at, last_at, build, lang, platform, public_id, nick, status)
    values (v_session, v_install, v_first, v_last, v_build, v_lang, v_platform, v_pid, v_nick, v_status)
    on conflict (session_id) do update set started_at = least(s.started_at, excluded.started_at),
      last_at = greatest(s.last_at, excluded.last_at), lang = coalesce(excluded.lang, s.lang),
      public_id = excluded.public_id, nick = excluded.nick, status = excluded.status;

  -- Only the rows actually inserted count towards the day: a retried batch adds nothing. Unknown names are dropped.
  with ins as (
    insert into analytics.events (session_id, seq, ts, name, page, game, level, result, score, duration_ms, props)
    select v_session, analytics.num(e->'seq', 0, 1000000)::integer,
      least(greatest(coalesce(to_timestamp(analytics.num(e->'t', 0, 4e12) / 1000), now()), now() - interval '7 days'), now()),
      e->>'n', v_page, case when e->>'game' = any(c_pages) then e->>'game' end,
      analytics.label(e->'level'), analytics.label(e->'result'),
      analytics.num(e->'score', 0, 2000000000)::integer, analytics.num(e->'ms', 0, 86400000)::integer,
      analytics.props(e->'p')
    from jsonb_array_elements(p_batch->'events') e
    where jsonb_typeof(e) = 'object' and e->>'n' = any(c_names) and analytics.num(e->'seq', 0, 1000000) is not null
    on conflict (session_id, seq) do nothing
    returning ts, name, duration_ms, props
  ), days as (
    insert into analytics.active_days as a (install_id, day, page, public_id, status, platform, runs, play_ms, active_ms)
    select v_install, (ts at time zone 'Europe/Madrid')::date, v_page, v_pid, v_status, v_platform,
      count(*) filter (where name = 'run_end'),
      coalesce(sum(duration_ms) filter (where name = 'run_end'), 0),
      coalesce(sum(analytics.num(props->'active_ms', 0, 86400000)) filter (where name = 'page_hide'), 0)
    from ins group by 2
    on conflict (install_id, day, page) do update set public_id = coalesce(excluded.public_id, a.public_id),
      status = excluded.status, platform = excluded.platform, runs = a.runs + excluded.runs,
      play_ms = a.play_ms + excluded.play_ms, active_ms = a.active_ms + excluded.active_ms
  )
  select count(*) into v_new from ins;
  insert into analytics.ip_day as d (ip_hash, day, events) values ('*', v_today, v_new)
    on conflict (ip_hash, day) do update set events = d.events + excluded.events;
  return 'ok';
end $$;

-- PostgREST only exposes public: the function's way in.
create or replace function public.analytics_ingest(p_batch jsonb, p_ip_hash text, p_country text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  return analytics.ingest(p_batch, p_ip_hash, p_country);
end $$;

-- Raw events and their sessions are kept 30 days; installs and active_days stay.
create or replace function public.analytics_purge() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from analytics.events where received_at < now() - interval '30 days';
  delete from analytics.sessions where last_at < now() - interval '30 days';
  delete from analytics.ip_day where day < (now() at time zone 'Europe/Madrid')::date - 2;
end $$;

-- A deleted profile (delete-player, or the idle guests' retention, both by cascade from auth.users) stays in the numbers,
-- without a name. The function lives with its table: the backup dumps leaderboard_private and not analytics.
create or replace function leaderboard_private.analytics_forget() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if to_regclass('analytics.installs') is not null then
    update analytics.installs set public_id = null, nick = null, tap_device_id = null where public_id = old.public_id;
    update analytics.sessions set public_id = null, nick = null where public_id = old.public_id;
    update analytics.active_days set public_id = null where public_id = old.public_id;
  end if;
  return old;
end $$;
revoke all on function leaderboard_private.analytics_forget() from public, anon, authenticated;
drop trigger if exists analytics_forget on leaderboard_private.profiles;
create trigger analytics_forget after delete on leaderboard_private.profiles
  for each row execute function leaderboard_private.analytics_forget();

-- Views run as their owner (no security_invoker), so the reader sees only these columns of the other schemas.
create or replace view analytics.v_runs as
  select e.ts, e.session_id, s.install_id, coalesce(s.public_id, s.install_id) as player, e.game, e.level, e.result,
    e.score, e.duration_ms, e.props, s.status, s.platform, s.build, s.lang, i.device_model
  from analytics.events e join analytics.sessions s using (session_id)
    join analytics.installs i on i.install_id = s.install_id
  where e.name = 'run_end' and not i.internal;

create or replace view analytics.v_daily as
  with d as (
    select a.day, a.page, a.platform, a.status,
      count(distinct coalesce(a.public_id, a.install_id)) filter (where not i.ephemeral) as players,
      sum(a.runs) as runs, round(sum(a.play_ms) / 3600000.0, 3) as play_hours,
      round(sum(a.active_ms) / 3600000.0, 3) as active_hours
    from analytics.active_days a join analytics.installs i using (install_id)
    where not i.internal group by a.day, a.page, a.platform, a.status
  ), n as (
    select (e.ts at time zone 'Europe/Madrid')::date as day, e.page, s.platform, s.status, count(distinct e.session_id) as sessions
    from analytics.events e join analytics.sessions s using (session_id)
      join analytics.installs i on i.install_id = s.install_id
    where not i.internal group by 1, 2, 3, 4
  )
  select d.day, d.page, d.platform, d.status, n.sessions, d.players, d.runs, d.play_hours, d.active_hours
  from d left join n using (day, page, platform, status);

-- Pop and Lane have no 'fail': their result names what ended the run, so anything but a quit is a loss.
create or replace view analytics.v_levels as
  select game, level, count(*) as runs,
    round(avg((result = 'clear')::int), 3) as clear_share,
    round(avg((case when game in ('pop', 'lane') then result <> 'quit' else result = 'fail' end)::int), 3) as fail_share,
    round(avg((result = 'collapse')::int), 3) as collapse_share, round(avg((result = 'quit')::int), 3) as quit_share,
    percentile_cont(0.5) within group (order by duration_ms) as median_ms,
    percentile_cont(0.5) within group (order by score) as median_score
  from analytics.v_runs group by game, level;

-- What players look at and choose in the selectors (event pick), by player, beside the runs played with it. choose_rate:
-- players who chose over players who viewed. What has no selector (a song or runner that takes turns) has runs only.
create or replace view analytics.v_picks as
  with picks as (
    select e.props->>'what' as what, e.props->>'id' as id,
      count(distinct coalesce(s.public_id, s.install_id)) filter (where e.props->>'step' = 'viewed') as viewers,
      count(distinct coalesce(s.public_id, s.install_id)) filter (where e.props->>'step' = 'chosen') as choosers
    from analytics.events e join analytics.sessions s using (session_id)
      join analytics.installs i on i.install_id = s.install_id
    where e.name = 'pick' and not i.internal and e.props->>'id' is not null
      and e.props->>'what' in ('song', 'figure', 'difficulty', 'runner', 'pop_song', 'pop_level')
    group by 1, 2
  ), played as (
    select k.what, k.id, count(*) as runs, count(distinct r.player) as players
    from analytics.v_runs r cross join lateral (values
      ('song', case when r.game = 'tap' and r.level <> 'practice' then r.props->>'song' end),
      ('figure', case when r.game = 'tap' and r.level <> 'practice' then split_part(r.level, '/', 1) end),
      ('difficulty', case when r.game = 'tap' and r.level <> 'practice' then split_part(r.level, '/', 3) end),
      ('runner', case when r.game = 'lane' then r.props->>'runner' end),
      ('pop_song', case when r.game = 'pop' then r.props->>'song' end),
      ('pop_level', case when r.game = 'pop' then r.level end)) k(what, id)
    where k.id <> '' group by 1, 2
  )
  select what, id, coalesce(viewers, 0) as viewers, coalesce(choosers, 0) as choosers,
    round(choosers::numeric / nullif(viewers, 0), 3) as choose_rate, coalesce(runs, 0) as runs, coalesce(players, 0) as players
  from picks full join played using (what, id);

-- One row per visit (kept 30 days). active_ms: the time its pages were on screen, known once they hide.
create or replace view analytics.v_sessions as
  select s.session_id, s.install_id, p.alias as nick, s.status, s.platform, s.started_at, s.last_at as ended_at,
    s.last_at - s.started_at as duration,
    coalesce(sum(analytics.num(e.props->'active_ms', 0, 86400000)) filter (where e.name = 'page_hide'), 0)::bigint as active_ms,
    array_agg(distinct e.page) as pages,
    array_remove(array_agg(distinct e.page), 'jocs') as games,
    count(*) filter (where e.name = 'run_end') as runs
  from analytics.sessions s join analytics.installs i on i.install_id = s.install_id
    join analytics.events e on e.session_id = s.session_id
    left join leaderboard_private.profiles p on p.public_id = s.public_id
  where not i.internal
  group by s.session_id, p.alias;

create or replace view analytics.v_funnel as
  with s as (
    select (min(e.ts) at time zone 'Europe/Madrid')::date as day,
      bool_or(e.page = 'jocs') as launcher, bool_or(e.name = 'game_pick') as picked,
      count(*) filter (where e.name = 'run_end') as runs
    from analytics.events e join analytics.sessions s using (session_id)
      join analytics.installs i on i.install_id = s.install_id
    where not i.internal group by e.session_id
  )
  select day, count(*) as launcher_sessions, count(*) filter (where picked) as picked,
    count(*) filter (where picked and runs >= 1) as finished_a_run,
    count(*) filter (where picked and runs >= 2) as played_two_or_more
  from s where launcher group by day;

-- the sign-up funnel: sessions per day that reached each step, by the sheet's flow (create, link, recover, publish...)
create or replace view analytics.v_signup as
  select (e.ts at time zone 'Europe/Madrid')::date as day, e.level as flow, e.result as step,
    count(distinct e.session_id) as sessions, count(*) as events
  from analytics.events e join analytics.sessions s using (session_id)
    join analytics.installs i on i.install_id = s.install_id
  where e.name = 'signup_step' and not i.internal group by 1, 2, 3;

create or replace view analytics.v_retention as
  with seen as (
    select distinct a.install_id, a.day from analytics.active_days a join analytics.installs i using (install_id)
    where not i.internal and not i.ephemeral
  ), first as (select install_id, min(day) as day from seen group by install_id)
  select date_trunc('week', f.day)::date as week, count(*) as installs,
    count(*) filter (where exists(select 1 from seen s where s.install_id = f.install_id and s.day = f.day + 1)) as d1,
    count(*) filter (where exists(select 1 from seen s where s.install_id = f.install_id and s.day = f.day + 7)) as d7,
    count(*) filter (where exists(select 1 from seen s where s.install_id = f.install_id and s.day = f.day + 30)) as d30
  from first f group by 1;

-- Playing now: a session's last event is under 10 minutes old and is not page_hide. In a run: a run_start under 15 minutes
-- old with no later run_end or page_open (another page: the run was left). seq, not the client's clock, orders a session.
create or replace view analytics.v_live_players as
  with recent as (
    select session_id, seq, ts, name, page, level from analytics.events where ts > now() - interval '15 minutes'
  ), last as (
    select distinct on (session_id) session_id, ts, name, page from recent order by session_id, seq desc
  ), runs as (
    select distinct on (session_id) session_id, name, level from recent
    where name in ('run_start', 'run_end', 'page_open') order by session_id, seq desc
  )
  select l.session_id, p.alias as nick, l.page as game, case when r.name = 'run_start' then r.level end as level,
    coalesce(r.name = 'run_start', false) as in_run, s.status, s.platform, s.started_at as since, l.ts as last_event
  from last l join analytics.sessions s using (session_id)
    join analytics.installs i on i.install_id = s.install_id
    left join runs r on r.session_id = l.session_id
    left join leaderboard_private.profiles p on p.public_id = s.public_id
  where l.ts > now() - interval '10 minutes' and l.name <> 'page_hide' and not i.internal;

-- the same, counted: the total (a row even when nobody is there), then by game, status and platform
create or replace view analytics.v_live as
  select 'total' as dimension, 'all' as value, count(*) as players, count(*) filter (where in_run) as in_run
  from analytics.v_live_players
  union all
  select d.dimension, d.value, count(*), count(*) filter (where l.in_run)
  from analytics.v_live_players l
    cross join lateral (values ('game', l.game), ('status', l.status), ('platform', l.platform)) d(dimension, value)
  group by d.dimension, d.value;

-- Who plays. With the e-mail (the owner's decision): treat the reader's password as access to personal data.
create or replace view analytics.v_players as
  with k as (
    select coalesce(a.public_id, a.install_id) as player, a.public_id, min(a.day) as first_day, max(a.day) as last_day,
      count(distinct a.install_id) as devices,
      round(sum(a.play_ms) / 3600000.0, 3) as play_hours, round(sum(a.active_ms) / 3600000.0, 3) as active_hours,
      sum(a.runs) filter (where a.page = 'tap') as tap_runs, sum(a.runs) filter (where a.page = 'pop') as pop_runs,
      sum(a.runs) filter (where a.page = 'lane') as lane_runs, sum(a.runs) filter (where a.page = 'memory') as memory_runs,
      (array_agg(i.last_build order by a.day desc))[1] as last_build
    from analytics.active_days a join analytics.installs i using (install_id)
    where not i.internal group by 1, 2
  )
  select k.player, p.alias as nick, u.email,
    case when p.user_id is null then 'anonymous' when u.email_confirmed_at is not null then 'registered' else 'guest' end as status,
    p.badge_id, k.first_day, k.last_day, k.devices, k.play_hours, k.active_hours, k.tap_runs, k.pop_runs, k.lane_runs,
    k.memory_runs,
    (select max(analytics.num(r.props->'n', 1, 1000)) from analytics.v_runs r
      where r.player = k.player and r.game = 'memory' and r.result = 'clear') as memory_level,
    k.last_build
  from k left join leaderboard_private.profiles p on p.public_id = k.public_id
    left join auth.users u on u.id = p.user_id;

-- What the leaderboard schema already knew before the tracker, by public id.
create or replace view analytics.v_existing_players as
  select p.public_id, p.alias, case when u.email_confirmed_at is not null then 'registered' else 'guest' end as status,
    p.badge_id, p.is_seed, p.created_at, p.last_active_at
  from leaderboard_private.profiles p join auth.users u on u.id = p.user_id;
create or replace view analytics.v_existing_stats as
  select p.public_id, s.device_id, s.bucket, s.counters, s.first_at, s.updated_at
  from leaderboard_private.player_stats s join leaderboard_private.profiles p using (user_id);
create or replace view analytics.v_existing_days as
  select p.public_id, d.day from leaderboard_private.player_days d join leaderboard_private.profiles p using (user_id);
create or replace view analytics.v_existing_entries as
  select p.public_id, e.version, e.difficulty, e.perfect, e.good, e.miss, e.score, e.max_combo, e.achieved_at
  from leaderboard_private.entries e join leaderboard_private.profiles p using (user_id);
create or replace view analytics.v_existing_pop_runs as
  select p.public_id, r.score, r.ticks, r.created_at
  from leaderboard_private.pop_runs r join leaderboard_private.profiles p using (user_id);
create or replace view analytics.v_existing_lane_runs as
  select p.public_id, r.score, r.ticks, r.created_at
  from leaderboard_private.lane_runs r join leaderboard_private.profiles p using (user_id);
create or replace view analytics.v_existing_hearts as
  select p.public_id, h.figure_id, h.created_at
  from leaderboard_private.figure_hearts h join leaderboard_private.profiles p using (user_id);

-- Functions are executable by anyone by default, and the reader has usage on this schema: nobody but the owner.
revoke all on all functions in schema analytics from public, anon, authenticated;
revoke all on all tables in schema analytics from public, anon, authenticated;
revoke all on function public.analytics_ingest(jsonb, text, text) from public, anon, authenticated;
grant execute on function public.analytics_ingest(jsonb, text, text) to service_role;
revoke all on function public.analytics_purge() from public, anon, authenticated;
grant execute on function public.analytics_purge() to service_role;

-- The panel's role. Created without login or password (this repository is public): the owner enables it by hand.
do $$ begin
  if not exists(select 1 from pg_roles where rolname = 'analytics_reader') then
    create role analytics_reader nologin noinherit;
  end if;
end $$;
alter role analytics_reader set default_transaction_read_only = on;
alter role analytics_reader set statement_timeout = '20s';
alter role analytics_reader connection limit 6;
grant usage on schema analytics to analytics_reader;
grant select on all tables in schema analytics to analytics_reader;
alter default privileges in schema analytics grant select on tables to analytics_reader;
do $$ declare t text; begin
  foreach t in array array['installs', 'sessions', 'events', 'active_days', 'ip_day'] loop
    execute format('alter table analytics.%I enable row level security', t);
    execute format('drop policy if exists reader on analytics.%I', t);
    execute format('create policy reader on analytics.%I for select to analytics_reader using (true)', t);
  end loop;
end $$;
-- a function a view calls runs as the caller: v_players needs this one
grant execute on function analytics.num(jsonb, numeric, numeric) to analytics_reader;

-- Daily purge with pg_cron where the project has it; without it, call public.analytics_purge() with the service role.
do $$ begin
  if exists(select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('analytics-purge', '17 3 * * *', 'select public.analytics_purge()');
  end if;
exception when others then
  raise warning 'analytics: pg_cron not scheduled (%): call public.analytics_purge() daily', sqlerrm;
end $$;
commit;
