# Gaming analytics

What the games send, where it lands and how the panel reads it. The panel itself lives in a separate private
repository; nothing here draws charts.

## What is sent

`packages/plassa/src/analytics.js` queues events in memory and sends whatever is queued with `sendBeacon`: right after
`page_open` (once the device facts are read), when a run starts, when it ends, and when the page hides. Run sends wait for
an idle moment, never the frame loop; offline, everything waits for the page to hide. There is no heartbeat.

- Only with `VITE_ANALYTICS_ENABLED=true` at build time, on production or beta, and only for real visits (the check crash
  reports use, `visitChannel`): never on dev hosts, previews, webdriver or `?autoplay`/`?from`/`?view`.
- Events: `page_open` (`boot_ms`, `first`, `from`), `page_hide` (`active_ms` since the page last showed, the open run),
  `game_pick` and `soon_tap` (launcher), `run_start` (`game`, `level`) and `run_end` (Tap, Pop, Lane, Memory, quits
  included; `p.song` in Tap and Pop, `p.runner` in Lane, on both), and:

| Event | `result` | Other fields | Where |
| --- | --- | --- | --- |
| `lang_change` | | `from`, `to` | ⚙ language row and the accepted suggestion |
| `lang_suggest` | `shown`, `accepted` | `to` | Plassa's suggestion card |
| `account` | `created`, `confirmed`, `signed_out`, `deleted` | | pages with ⚙ (`services/account-report.js`) |
| `signup_step` | `opened`, `code_sent`, `code_verified`, `failed` | `level`: `create`, `rename`, `link`, `recover`, `publish`; `code` | profile and publish sheets |
| `install_prompt` | `shown`, `accepted`, `dismissed`, `instructions` | | «Instal·la l'app» |
| `share` | `share`, `link`, `download`, `copy`, `x`, `whatsapp` | `game`, `level` | Tap's results |
| `practice_done` | `done`, `skipped` | | Tap |
| `watch` | `start`, `end` | `level` | Tap's dance demo |
| `music_toggle` | `on`, `off` | page | every music switch |
| `pick` | | `p.what`, `p.id`, `p.step` | Tap's selector, Pop's level step |

  `pick`: `step` is `viewed` (the option became the focused one; once per option each time the selector opens, never on
  scroll) or `chosen` (confirmed: on to the next step, or playing). Fired today: `figure` (Tap, coming-soon figures too)
  and `difficulty` (Tap, 0 to 2), `pop_level` (0 to 2). `song`, `pop_song` and `runner` are accepted but never sent: Tap
  has no song step yet, and Pop's tune and Lane's runner take turns by themselves. The Tap song id is the figure's short
  name (`mulassa`, `drac`, `bou`).

  The native app's launcher sends nothing.
- With each batch: a random install id, a session id (30 idle minutes), build, language, platform (web, pwa, ios-app,
  android-app), the profile's public id where the page knows it, Tap's statistics device id, and `internal`/`ephemeral`.
- Once per page: user agent, phone model and OS version (Chromium), screen, DPR, cores, memory, time zone, browser
  languages, external referrer host, utm, and the GPU name and quality tier where the page already had them.
- The server adds the country when the request carries it, and keeps the address only as a daily salted hash.
- The nick is the profile's own, looked up by the server; the client never sends one.
- `?internal=1` marks a browser as the owner's own (views leave it out); `?internal=0` unmarks it.
- What cannot be sent waits in `localStorage` (`analytics-queue`, 200 events or 32 KB, oldest dropped).
- Crash reports carry the session id as the Sentry tag `sid` (search `sid:<id>`).

## Server

`supabase/functions/track` (origin allowlist `ALLOWED_ORIGINS` plus the app's two origins, 32 KB, always 204) calls
`public.analytics_ingest`, service role only. Migration `202612080001_analytics.sql`.

| Table (`analytics`) | One row per | Kept |
| --- | --- | --- |
| `installs` | browser or app install | forever |
| `sessions` | visit | 30 days |
| `events` | event, key `(session_id, seq)` | 30 days |
| `active_days` | install, day (Europe/Madrid), page | forever |
| `ip_day` | address hash and day (`*`: the day's events) | 2 days |

Limits: 150 batches per 10 minutes per install, 60 new installs and 6,000 batches a day per address (mobile carriers share
addresses), 50,000 events a day. A visit makes about one request for the page, two per run and one per hide.

Views: `v_runs`, `v_daily`, `v_levels`, `v_picks`, `v_sessions`, `v_funnel`, `v_signup`, `v_retention`, `v_players` (**includes e-mail**), and `v_existing_*`
over the leaderboard tables. Views count a player by public id, else by install. `v_runs`, `v_levels`, `v_picks`,
`v_sessions`, `v_funnel` and the Memory level in `v_players` only reach back 30 days.

- `v_levels.fail_share`: Tap's `fail`; in Pop and Lane every result but `quit` (it names what ended the run, the time cap
  included); Memory has no fail.
- `v_picks`: `what`, `id`, `viewers`, `choosers`, `choose_rate`, and the `runs` and `players` that played with it.
- `v_sessions`: one row per visit: install, nick, status, platform, start, end, duration, `active_ms`, pages, games, runs.

### Playing now

Refresh in Metabase every minute (the dashboard's auto-refresh).

- `v_live`: `dimension` (`total`, `game`, `status`, `platform`), `value`, `players`, `in_run`. The `total` row is always there.
  `game` is the current page (`jocs` is the launcher).
- `v_live_players`: one row per live session: `nick`, `game`, `level` (of the open run), `in_run`, `status`, `platform`,
  `since` (the visit's start), `last_event`.
- Live: the session's last event is under 10 minutes old and is not `page_hide`. In a run: a `run_start` under 15 minutes
  old with no later `run_end` or `page_open`. Internal browsers are left out.
- Without a heartbeat it is approximate: a run with nothing sent for 10 minutes drops out; so does a page hidden and shown
  again until its next run starts or ends; a Memory level left before turning a card counts as in a run until the next
  event or 10 minutes. A phone whose clock is over 10 minutes slow never shows.

Deleting a profile (`delete-player`, or the idle guests' retention) keeps its rows and nulls public id, nick and Tap
device id (trigger `analytics_forget` on `leaderboard_private.profiles`). Events never held them.

Purge: the migration schedules `public.analytics_purge()` daily with `pg_cron`. If `pg_cron` is not available it logs a
warning and the function must be called daily with the service role. Check after the first deploy:
`select jobname, schedule from cron.job;`

The database backup (`docs/ops/db-backup.md`) does not include the `analytics` schema: a restore loses it.

## Switching it on

Per channel, beta first. The privacy notice must say what is collected before production is switched on.

1. Merge: migrations and the `track` function deploy with the chain (`docs/ops/deploys.md`).
2. Check the function's `ALLOWED_ORIGINS` secret in that project holds the site's origin.
3. Set the GitHub environment variable `VITE_ANALYTICS_ENABLED=true` and redeploy.
4. Off again: the function secret `TRACK_ENABLED=false` (at once), or the build variable (next deploy).

## The reader's login

`analytics_reader` is created with no login and no password: read-only, 20 s statements, 6 connections, `select` on
schema `analytics` only. The owner turns login on once per project, by hand, in the Supabase SQL editor:

```sql
alter role analytics_reader login password '<generated in 1Password>';
```

Store each password in 1Password, vault `Agents`, one item per project (beta, production). Never in this repository,
a migration or a chat. Connect through the session pooler as `analytics_reader.<project-ref>` with TLS; test on beta
first. `v_players` holds e-mail addresses, so this password is access to personal data.

## Beta and production

The endpoint is `${VITE_SUPABASE_URL}/functions/v1/track`, so beta builds write to the test project and production to the
real one. Each project has its own tables, secrets and reader password. Preview deployments send nothing.
