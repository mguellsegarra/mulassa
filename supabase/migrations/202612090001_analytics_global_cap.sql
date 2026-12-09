-- The day's global event cap: 15000, not 50000. Events are kept 30 days at about 300 bytes each (indexes included), so a
-- month at 50000 a day could fill the free plan's 500 MB database, scores and profiles with it; 15000 stays near 160 MB.
-- Only this number changes: analytics.ingest is the one in 202612080001_analytics.sql.
create or replace function analytics.ingest(p_batch jsonb, p_ip_hash text, p_country text, p_uid uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_install uuid; v_session uuid; v_page text; v_platform text; v_build text; v_lang text; v_dev jsonb;
  v_pid uuid; v_nick text; v_status text; v_today date := (now() at time zone 'Europe/Madrid')::date;
  v_ip text := coalesce(nullif(left(p_ip_hash, 64), ''), 'none');
  v_batches integer; v_events integer; v_installs integer; v_window integer; v_new integer; v_first timestamptz; v_last timestamptz;
  c_names constant text[] := array['page_open', 'page_hide', 'game_pick', 'soon_tap', 'run_start', 'run_end', 'lang_change', 'lang_suggest',
    'account', 'signup_step', 'install_prompt', 'share', 'practice_done', 'watch', 'music_toggle', 'pick'];
begin
  if jsonb_typeof(p_batch) is distinct from 'object' or octet_length(p_batch::text) > 40000
     or analytics.num(p_batch->'v', 1, 1) is null or jsonb_typeof(p_batch->'events') is distinct from 'array'
     or jsonb_array_length(p_batch->'events') not between 1 and 100 then return 'invalid'; end if;
  v_install := analytics.uid(p_batch->'install');
  v_session := analytics.uid(p_batch->'session');
  v_page := analytics.txt(p_batch->'page', 12);
  if v_install is null or v_session is null or not exists(select 1 from analytics.games g where g.id = v_page) then return 'invalid'; end if;

  if coalesce((select d.events from analytics.ip_day d where d.ip_hash = '*' and d.day = v_today), 0) >= 15000 then
    return 'full';
  end if;
  insert into analytics.ip_day as d (ip_hash, day, batches) values (v_ip, v_today, 1)
    on conflict (ip_hash, day) do update set batches = d.batches + 1 returning batches, events into v_batches, v_events;
  -- Events a day: 10000 an address (a venue wifi at the Fira holds hundreds) and 1000 an install, under the 15000. The upsert holds the
  -- address's row, so its requests queue and these counts are current; one batch may overshoot.
  if v_batches > 20000 or v_events >= 10000 or coalesce((select d.events from analytics.ip_day d
      where d.ip_hash = v_install::text and d.day = v_today), 0) >= 1000 then return 'rate'; end if;
  if not exists(select 1 from analytics.installs i where i.install_id = v_install) then
    update analytics.ip_day d set installs = d.installs + 1 where d.ip_hash = v_ip and d.day = v_today
      returning d.installs into v_installs;
    if v_installs > 400 then return 'rate'; end if;
  end if;

  v_platform := analytics.txt(p_batch->'platform', 12);
  if v_platform is null or v_platform <> all(array['web', 'pwa', 'ios-app', 'android-app']) then v_platform := 'web'; end if;
  v_build := analytics.txt(p_batch->'build', 40);
  v_lang := analytics.txt(p_batch->'lang', 12);
  v_dev := case when jsonb_typeof(p_batch->'dev') = 'object' then p_batch->'dev' else '{}'::jsonb end;

  -- Identity: the verified account's profile, with its own name. Without one the install keeps its last verified profile
  -- (launcher, Memory, an expired token) unless the page says this browser has no session. The row lock makes a deletion wait.
  if p_uid is null and p_batch->'signed_out' is distinct from 'true'::jsonb then
    select i.public_id into v_pid from analytics.installs i where i.install_id = v_install;
  end if;
  select p.public_id, p.alias, case when u.email_confirmed_at is not null then 'registered' else 'guest' end
    into v_pid, v_nick, v_status
    from leaderboard_private.profiles p join auth.users u on u.id = p.user_id
    where p.user_id = p_uid or (p_uid is null and p.public_id = v_pid) for key share of p;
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
    insert into analytics.events (session_id, seq, ts, name, page, game, level, result, score, duration_ms, props, detail)
    select v_session, analytics.num(e->'seq', 0, 1000000)::integer,
      least(greatest(coalesce(to_timestamp(analytics.num(e->'t', 0, 4e12) / 1000), now()), now() - interval '7 days'), now()),
      e->>'n', v_page, (select g.id from analytics.games g where g.id = e->>'game'),
      analytics.label(e->'level'), analytics.label(e->'result'),
      analytics.num(e->'score', 0, 2000000000)::integer, analytics.num(e->'ms', 0, 86400000)::integer,
      analytics.props(e->'p'), case when e->>'n' = 'run_end' then analytics.detail(e->'d') end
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
  insert into analytics.ip_day as d (ip_hash, day, events)
    values (v_ip, v_today, v_new), (v_install::text, v_today, v_new), ('*', v_today, v_new)
    on conflict (ip_hash, day) do update set events = d.events + excluded.events;
  return 'ok';
end $$;
