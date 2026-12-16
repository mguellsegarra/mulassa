-- One board for the Medley chart. figure_id is the board key, independent of the chosen dancer.
-- Deploy before the client. The existing public reads, submissions and stats all use this contract.
begin;
do $$
declare level record;
begin
  for level in select * from (values
    (0, 82,115000,67000,0),
    (1,133,149000,68000,5),
    (2,248,210000,63000,5)
  ) as chart(difficulty,judgments,max_score,extras_max,holds)
  loop
    insert into leaderboard_private.versions(version,difficulty,judgments,max_score,extras_max,active,figure_id,
      duration_seconds,guapa_count,balloon_count,hold_count)
      values ('medley-nadalenc-v1',level.difficulty,level.judgments,level.max_score,level.extras_max,true,
        'medley-nadalenc',82.9707,18,1,level.holds)
      on conflict (version,difficulty) do nothing;
    -- Reruns must never reactivate a retired chart or silently accept different scoring limits.
    if not exists (
      select 1 from leaderboard_private.versions v
      where v.version = 'medley-nadalenc-v1' and v.difficulty = level.difficulty
        and v.active and v.retired_at is null and v.retired_season_id is null
        and (v.judgments,v.max_score,v.extras_max,v.figure_id,v.duration_seconds,v.guapa_count,v.balloon_count,v.hold_count)
          = (level.judgments,level.max_score,level.extras_max,'medley-nadalenc',82.9707,18,1,level.holds)
    ) then raise exception 'medley_version_contract_mismatch'; end if;
  end loop;
end $$;
commit;
