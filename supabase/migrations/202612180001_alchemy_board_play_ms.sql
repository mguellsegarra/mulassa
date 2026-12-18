-- Include active play_ms in get_alchemy_board so board rows show the third ranking tie-breaker (elements, hints, time).
-- Keeps started_at in the return shape for older clients. Idempotent, no table writes; ASCII only.
begin;

drop function if exists public.get_alchemy_board(integer, integer);
create function public.get_alchemy_board(p_offset integer default 0, p_limit integer default 50)
returns table("position" bigint, alias text, score integer, hints integer, play_ms integer, started_at date, is_self boolean,
  total bigint, public_id uuid, released boolean, verified boolean, badge_id text)
language sql stable security definer set search_path = '' as $$
  select r."position", r.alias, r.elements::integer, r.hints, r.play_ms, r.started_at,
    coalesce(r.user_id = auth.uid(), false) as is_self, r.total, r.public_id, r.released,
    leaderboard_private.verified(r.user_id), leaderboard_private.shown_badge(r.user_id)
  from leaderboard_private.alchemy_ranked r
  order by r."position", r.achieved_at, r.public_id
  offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 50), 1), 50)
$$;
revoke all on function public.get_alchemy_board(integer, integer) from public;
grant execute on function public.get_alchemy_board(integer, integer) to anon, authenticated;

commit;
