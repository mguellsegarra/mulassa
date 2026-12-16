-- Extend analytics.v_alchemy with per-day hints, book opens and wipes from run_end detail (docs/ops/analytics.md).
-- Idempotent; ASCII only.
create or replace view analytics.v_alchemy as
  with r as (
    select (ts at time zone 'Europe/Madrid')::date as day, player, duration_ms, analytics.num(detail->'acts', 0, 100000) as acts,
      analytics.num(detail->'hits', 0, 1000) as hits, analytics.num(detail->'fails', 0, 100000) as fails,
      analytics.num(detail->'repeats', 0, 100000) as repeats, analytics.num(detail->'valls', 0, 1000) as valls,
      analytics.num(detail->'hints', 0, 10000) as hints, analytics.num(detail->'book', 0, 10000) as book,
      analytics.num(detail->'wipe', 1, 1) as wipe
    from analytics.v_runs where game = 'alchemy'
  )
  select day, count(*) as runs, count(distinct player) as players, sum(acts) as tries, sum(hits) as discoveries,
    sum(valls) as valls_discoveries, round(sum(acts) / nullif(sum(hits), 0), 2) as tries_per_discovery,
    round(sum(fails) / nullif(sum(acts), 0), 3) as fail_share, round(sum(repeats) / nullif(sum(acts), 0), 3) as repeat_share,
    percentile_cont(0.5) within group (order by duration_ms) as median_ms,
    coalesce(sum(hints), 0) as hints, coalesce(sum(book), 0) as book_opens, count(wipe) as wipes
  from r group by day;

revoke all on analytics.v_alchemy from public, anon, authenticated;
grant select on analytics.v_alchemy to analytics_reader;
