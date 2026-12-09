-- Every account, not only the ones analytics has seen since 1.6.0: new profiles per day, registered (a confirmed e-mail)
-- or guest, as v_players tells them apart. A count, no names: it runs as its owner, so the panel's reader needs no grant
-- on leaderboard_private or auth (docs/ops/analytics.md).
create or replace view analytics.v_accounts as
  select (p.created_at at time zone 'Europe/Madrid')::date as day,
    count(*) filter (where u.email_confirmed_at is not null) as registered,
    count(*) filter (where u.email_confirmed_at is null) as guests
  from leaderboard_private.profiles p join auth.users u on u.id = p.user_id
  group by 1;

revoke all on analytics.v_accounts from public, anon, authenticated;
grant select on analytics.v_accounts to analytics_reader;
