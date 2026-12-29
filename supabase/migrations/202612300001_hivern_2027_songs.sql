-- Pre-create the Madrid quarter so the first ranked submission needs no calendar lock.
begin;
do $$
declare
  opening constant timestamptz := '2027-01-01 00:00 Europe/Madrid'::timestamptz;
  closing constant timestamptz := '2027-04-01 00:00 Europe/Madrid'::timestamptz;
  level record;
begin
  insert into leaderboard_private.seasons(id,name,starts_at,ends_at)
    values (2,'Hivern 2027',opening,closing) on conflict (id) do nothing;
  if not exists (
    select 1 from leaderboard_private.seasons
    where id = 2 and name = 'Hivern 2027' and starts_at = opening and ends_at = closing
  ) or leaderboard_private.ensure_season(opening) is distinct from 2 then
    raise exception 'hivern_season_contract_mismatch';
  end if;

  for level in select * from (values
    ('aligot',        0, 68,107000,67000,77.7507,12,1,0),
    ('aligot',        1,124,143000,67000,77.7507,12,1,5),
    ('aligot',        2,190,178000,62000,77.7507,12,1,5),
    ('bequetero',     0, 63,104000,67000,62.1195,10,1,0),
    ('bequetero',     1, 94,123000,67000,62.1195,10,1,3),
    ('bequetero',     2,155,158000,62000,62.1195,10,1,3),
    ('polca-ours',    0, 65,102000,63000,65.0425,11,1,0),
    ('polca-ours',    1,115,133000,58000,65.0425,11,1,0),
    ('polca-ours',    2,194,188000,60000,65.0425,11,1,0),
    ('polca-cervesa', 0, 61, 98000,63000,73.7143,12,1,0),
    ('polca-cervesa', 1, 93,122000,68000,73.7143,12,1,5),
    ('polca-cervesa', 2,168,163000,63000,73.7143,12,1,5)
  ) as chart(board,difficulty,judgments,max_score,extras_max,duration_seconds,guapas,balloons,holds)
  loop
    insert into leaderboard_private.versions(version,difficulty,judgments,max_score,extras_max,active,figure_id,
      duration_seconds,guapa_count,balloon_count,hold_count,ranked_from,ranked_until)
      values (level.board || '-v1',level.difficulty,level.judgments,level.max_score,level.extras_max,true,level.board,
        level.duration_seconds,level.guapas,level.balloons,level.holds,opening,null)
      on conflict (version,difficulty) do nothing;
    if not exists (
      select 1 from leaderboard_private.versions v
      where v.version = level.board || '-v1' and v.difficulty = level.difficulty
        and v.active and v.retired_at is null and v.retired_season_id is null
        and v.ranked_from = opening and v.ranked_until is null
        and (v.judgments,v.max_score,v.extras_max,v.figure_id,v.duration_seconds,v.guapa_count,v.balloon_count,v.hold_count)
          = (level.judgments,level.max_score,level.extras_max,level.board,level.duration_seconds,level.guapas,level.balloons,level.holds)
    ) then raise exception 'hivern_version_contract_mismatch: %/%',level.board,level.difficulty; end if;
  end loop;
end $$;
commit;
