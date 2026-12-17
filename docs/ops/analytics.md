# Gaming analytics

What the games send, where it lands and how the panel reads it. The panel itself lives in a separate private
repository; nothing here draws charts.

## What is sent

`packages/plassa/src/analytics.js` queues events in memory and sends whatever is queued with a `keepalive` fetch (not `sendBeacon`: content blockers drop every third-party beacon by
type, whatever the URL; seen on beta, 9 Dec 2026): right after
`page_open` (once the device facts are read), when a run starts, when it ends, and when the page hides. Run sends wait for
an idle moment, never the frame loop; offline, everything waits for the page to hide. There is no heartbeat.

- Only with `VITE_ANALYTICS_ENABLED=true` at build time, on production or beta, and only for real visits (the check crash
  reports use, `visitChannel`): never on dev hosts, previews, webdriver or `?autoplay`/`?from`/`?view`.
- Events: `page_open` (`boot_ms`, `first`, `from`), `page_hide` (`active_ms` since the page last showed, the open run),
  `game_pick` and `soon_tap` (launcher), `run_start` (`game`, `level`) and `run_end` (Tap, Pop, Lane, Memory, Alchemy, quits
  included; `p.song` in Tap and Pop, `p.runner` in Lane, on both; `run_end` also carries `d`, see Run detail), and:

| Event | `result` | Other fields | Where |
| --- | --- | --- | --- |
| `lang_change` | | `from`, `to` | ⚙ language row and the accepted suggestion |
| `lang_suggest` | `shown`, `accepted` | `to` | Plassa's suggestion card |
| `account` | `created`, `confirmed`, `signed_out`, `deleted` | | pages with ⚙ (`services/account-report.js`) |
| `signup_step` | `opened`, `code_sent`, `code_verified`, `failed` | `level`: `create`, `rename`, `link`, `recover`, `publish`; `code` | profile and publish sheets |
| `install_prompt` | `shown`, `accepted`, `dismissed`, `instructions` | | «Instal·la l'app» |
| `share` | `share`, `link`, `download`, `copy`, `x`, `whatsapp` | `game`, `level` | Tap's results |
| `practice_done` | `done`, `skipped` | `step` (reached, 0 to 5), `fails` (tries not passed) | Tap |
| `watch` | `start`, `end` | `level` | Tap's dance demo |
| `music_toggle` | `on`, `off` | page | every music switch |
| `pick` | | `p.what`, `p.id`, `p.step` | Tap's selector, Pop's level step |

  `pick`: `step` is `viewed` (the option became the focused one; once per option each time the selector opens, never on
  scroll) or `chosen` (confirmed by moving forward or playing). Tap sends `song`, `figure` and `difficulty` (0 to 2)
  in the order confirmed. A dance with a fixed figure shows that figure on its song card and confirms both
  choices together when starting by song. Accepting a switch of figure in the compatibility sheet also
  counts as a view and a choice of that new figure. Keeping the original figure does not count it twice.
  Going back confirms nothing. Tap uses the same song id for picks, run_start and run_end (`mulassa`, `drac`,
  `bou` or `medley-nadalenc`), independent of the figure dancing the Medley. The stats bucket in `level` is unchanged.
  Pop sends `pop_level` (0 to 2). `pop_song` and `runner` are accepted but never sent.

  The native app's launcher sends nothing.
- With each batch: a random install id, a session id (30 idle minutes), build, language, platform (web, pwa, ios-app,
  android-app), the session's access token (Tap, Pop, Lane and Alchemy, see Identity), Tap's statistics device id, and
  `internal`/`ephemeral`.
- Once per page: user agent, phone model and OS version (Chromium), screen, DPR, cores, memory, time zone, browser
  languages, external referrer host, utm, and the GPU name and quality tier where the page already had them.
- The server adds the country when the request carries it, and keeps the address only as a daily salted hash.
- The public id and nick are the profile's own, looked up by the server; the client sends neither.
- `?internal=1` marks a browser as the owner's own (views leave it out); `?internal=0` unmarks it.
- What cannot be sent waits in `localStorage` (`analytics-queue`, 200 events or 32 KB, oldest dropped).
- A batch holds at most 50 events or 12 KB of them (the function drops a body over 32 KB once it has arrived).
- A run's `ms` without one of its own is the time since it started with the hidden time taken out.
- Crash reports carry the session id as the Sentry tag `sid` (search `sid:<id>`).

## Run detail

Two things travel on `run_end` besides the result, the score and the time. Nothing is counted per frame: the games add
integers where they already handle a tap, and everything else is read once the run is over.

### Attempt keys, added to `p` by the tracker for every game

Kept per install in `localStorage` (`analytics-tries`: `"<game>:<level>": [tries, cleared, play ms until the first
clear]`), as raw events only live 30 days. Clearing the browser's storage restarts them. A run succeeds when its result is
`clear` or `p.record` is true (the endless games; in Alchemy, a stretch that found something). The dev bot, demos and forgotten runs count nothing.

| `p` key | Meaning |
| --- | --- |
| `try` | nth run of this game and level on this install |
| `first`, `first_ms` | only on the first success: `true`, and the play time on the level up to and including it |
| `row` | runs of this level in a row since the page loaded |
| `fails` | runs of this level in a row before this one that did not succeed |

### `d`, the game's own detail

Stored in `events.detail` (`analytics.detail()`): at most 20 keys of up to 24 characters; a value is a number, a boolean, a
string up to 64 characters or an array of up to 64 numbers; under 2 KB as Postgres writes it. The tracker drops a `d`
over 1500 characters. A bad one loses the detail, never the event. Largest measured, as compact JSON: Tap about 360
bytes on the shipped charts, Pop 140, Lane 135, Memory 40, Alchemy under 700.

| Game | Key | Meaning |
| --- | --- | --- |
| Tap (`src/game/run-detail.js`; not the practice) | `pb`, `at` | beats per bin (8; wider past 64 phrases), and the bin where the run stopped |
| | `pj`, `pm` | judgements and misses per bin, up to `at` (a hold is two: head and tail) |
| | `tn`, `tm` | judged and missed by note: GUA, PA, GUAPA, MANTÉN, GLOBUS |
| | `er` | early, late, silent, one button of two, hold, wrong side |
| | `br`, `fm` | combo breaks; bin of the first miss (-1: none) |
| | `x2`, `emin` | double points came; lowest ànim, 0-100 |
| | `off`, `lat` | calibration offset and the run's output latency, ms |
| | `dt`, `dm` | pressed notes by signed error, ms (below -120, -120 to -80, to -45, to -15, ±15, 15 to 45, to 80, to 120, above); median of those that hit (early is negative) |
| Pop (`pop/report.js`) | `prog`, `hits`, `out` | progression, Mulassas tapped, Mulassas lit at the end |
| | `prev`, `age` | what the cell that ended it was before, and ms since it changed (no culprit: absent) |
| | `fuse`, `slow`, `cols` | next fuse in ms, the bell's slow time was on, 4 or 6 columns |
| | `cmax`, `ch`, `close` | biggest chord, chords of two or more, Mulassas tapped in the last fifth of their fuse |
| | `gd`, `df`, `burn` | goodies taken (calçot, campanar, carretilla), petards put out, Mulassas the carretilla burnt |
| Lane (`lane/report.js`) | `lane`, `wide`, `me` | the obstacle's lane (0-2) and whether it closed two; her lane (no crash: absent) |
| | `slide`, `since` | she was between lanes; ms since her last lane change (never moved: absent) |
| | `shown` | the figure the player saw, when not `result` (an epic) |
| | `spd`, `moves`, `ph`, `bumps` | speed in m/s, lane changes, phrases started, speed bumps passed |
| | `seen`, `ep` | bit mask over `CHUNKS` met; epics shown (Alcaldessa, former mayor) |
| Memory (`memory/report.js`) | `found` | pairs found |
| | `flips`, `seen`, `known` | cards turned, distinct cards turned, misses that could have been avoided (the second card, or the first one's twin, had been shown) |
| Alchemy (`alquimia/report.js`) | `prog`, `acts` | elements known after, combinations tried |
| | `hits`, `fails`, `repeats` | new elements, combinations that give nothing, that give a known one |
| | `valls` | Valls elements among the `hits` |
| | `hints`, `book`, `wipe` | hints revealed, book opens, `1` if the book was wiped (each omitted when 0) |
| | `got`, `got2` … `got8` | ids found, comma lists of up to 64 chars, Valls first (about 60 ids; the rest only count in `hits`) |

Memory's `run_start` `p` also has `again` (the level was already done).

Alchemy has no levels and no end, so a run is a stretch on the board: from entering it to going back to the menu or the page
hiding; after a hide, the next element picked starts another. `result` is always `leave`, `score` the new elements, no
`level`. A stretch left without a try is still a run (`acts` 0). The milestones travel in the detail, not as events of
their own: one per element would take much of the day's caps.

## Identity

A public id is on the boards for anyone to read, so nothing the client says names a player.

- Tap, Pop, Lane and Alchemy read the access token from the stored Supabase session (`sessionToken`,
  `src/services/supabase-client.js`; no SDK load) and add it as `token` to each batch as it leaves. It is in the body, not a
  header: `fetch` with `Authorization` needs a CORS preflight that a closing page may not finish. The token is never queued in `localStorage`; the function checks it with `auth.getUser`, drops it
  and never logs it or hands it to the database.
- Verified: the account's profile (public id, nick, status) is joined and remembered on `installs`.
- Not verified (launcher, Memory, an expired or refused token): the install keeps its last verified profile.
- Tap, Pop, Lane or Alchemy with no stored session send `signed_out`, which drops it.
- A batch that waited offline leaves with the session of the moment it is sent, not the one it was made under.

## Server

`supabase/functions/ev` (origin allowlist `ALLOWED_ORIGINS` plus the app's two origins, 32 KB, always 204) calls
`public.analytics_ingest` (with the verified user id, if any), service role only. Migration `202612080001_analytics.sql`; `202612090001_analytics_global_cap.sql` lowers the global cap; `202612090002_analytics_accounts.sql` adds `v_accounts` (every profile, registered or guest, by day of creation).

| Table (`analytics`) | One row per | Kept |
| --- | --- | --- |
| `installs` | browser or app install | forever |
| `sessions` | visit | 30 days |
| `events` | event, key `(session_id, seq)` | 30 days |
| `active_days` | install, day (Europe/Madrid), page | forever |
| `ip_day` | address hash, install id or `*` (the day's events) and day | 2 days |
| `games` | page the ingest accepts; a new game is a row | forever |
| `run_bins` | day (Europe/Madrid), game, level, metric, bin: `n` of `d` | forever |

A new game's page must be in `analytics.games` (seeded with the planned ids; `id` up to 12 characters), or its batches are
refused.

Limits: 150 batches per 10 minutes per install, 400 new installs and 20,000 batches a day per address (mobile carriers share
addresses), and events a day: 10,000 per address, 1,000 per install, 15,000 in all (a full month of it stays near 160 MB of the free plan's 500). The per-address and per-install event
caps are checked before the insert (one batch may overshoot), and a retried batch spends nothing. Players behind one
carrier or venue address share the 10,000. A visit makes about one request for the page, two per run and one per hide.

### The caller's address

`supabase/functions/_shared/client-ip.js` takes the last `X-Forwarded-For` hop, IPv6 by its /64, and reads no other
header: `cf-connecting-ip` is not trusted. With no usable hop every caller shares one bucket (and its limits).

No Supabase page found on 8 December 2026 guarantees a header for Edge Functions. The nearest official one,
<https://supabase.com/docs/guides/api/securing-your-api> (Data API), takes the **first** `X-Forwarded-For` entry, and a
community test shows a client's own value stays first with the real address appended after it:
<https://github.com/orgs/supabase/discussions/34647>. Hence the last hop. That it is the player's address and not an
inner proxy is **unverified**: check on beta before production. Play from two networks the same day, then
`select ip_hash, events from analytics.ip_day where day = current_date and length(ip_hash) = 64;` must show two
hashes, and the same network with a forged `X-Forwarded-For` must add no third. One hash for both means the hop is a
proxy, and the per-address caps would throttle everyone.

Run views (30 days): `v_tap_phrases` (miss rate, runs that reached each phrase, collapses and exits there),
`v_tap_notes`, `v_pop_deaths` (cause by level and stage; `late_tap_share`: a Drac that had been a Mulassa under 400 ms
before), `v_lane_deaths` (obstacle, metres band, lanes, how she died), `v_memory_levels`
(`moves_vs_perfect_memory`: moves per pair over 1.61, what a player who forgets nothing needs), `v_attempts`,
`v_last_runs` (failures in a row before a visit's last run), `v_alchemy`
(per day: runs, players, tries, discoveries, Valls ones, tries per discovery, share of nothing and of repeats, hints, book opens and wipes),
`v_alchemy_elements` (finds and players per element: sort for the most found; an id of `recipes.js` that is missing was
never found) and `v_abandons` (hidden mid-run, nothing after). They read
`detail` and `props` only through `analytics.num()` and `analytics.counts()`, so a forged value is left out.

Long history: `public.analytics_rollup()` writes the last 9 days of `v_run_bins` into `run_bins` again (metrics `result`,
`tap_phrase_miss`, `tap_note_miss`, `tap_timing`, `pop_cause_stage`, `lane_obstacle`, `memory_moves`,
`alchemy_found` (bin: the element), `tries_to_clear`); older days are never touched.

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

Rollup and purge: the migration schedules `public.analytics_rollup()` and then `public.analytics_purge()` daily with
`pg_cron`. If `pg_cron` is not available it logs a warning and both must be called daily with the service role (a rollup
missed for more than a week loses those days' history). Check after the first deploy:
`select jobname, schedule from cron.job;`

The database backup (`docs/ops/db-backup.md`) does not include the `analytics` schema: a restore loses it.

## Switching it on

Per channel, beta first. The privacy notice must say what is collected before production is switched on.

1. Merge: migrations and the `ev` function deploy with the chain (`docs/ops/deploys.md`).
2. Check the function's `ALLOWED_ORIGINS` secret in that project holds the site's origin.
3. Set the function secret `TRACK_ENABLED=true` in that project: without it the function drops every batch (the endpoint is
   public, so the client's switch alone does not keep writes out).
4. Set the GitHub environment variable `VITE_ANALYTICS_ENABLED=true` and redeploy.
5. Off again: remove the function secret `TRACK_ENABLED` (at once), or the build variable (next deploy).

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

The endpoint is `${VITE_SUPABASE_URL}/functions/v1/ev` (not `track`: content blockers drop URLs with that word), so beta builds write to the test project and production to the
real one. Each project has its own tables, secrets and reader password. Preview deployments send nothing.
