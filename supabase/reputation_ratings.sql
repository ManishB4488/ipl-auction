-- Famous players rated by reputation and fanbase (a judgement call). Safe to re-run. No temporary tables.
create table if not exists rep_backup (like player_scores);
alter table rep_backup enable row level security;

do $$
declare
  rep constant jsonb := '{"Rohit Sharma":90,"Suryakumar Yadav":88,"Hardik Pandya":86,"Jos Buttler":86,"Mitchell Starc":86,
    "Jofra Archer":85,"Pat Cummins":85,"Travis Head":85,"MS Dhoni":84,"Rishabh Pant":84,"Sanju Samson":84,
    "Kagiso Rabada":84,"Josh Hazlewood":84,"Ravindra Jadeja":83,"Ben Stokes":83,"Trent Boult":82,"Kuldeep Yadav":81,
    "Bhuvneshwar Kumar":81,"Ruturaj Gaikwad":80,"Yuzvendra Chahal":80,"Md Shami":80,"Mohammad Siraj":80}';
begin
  -- keep the old bot scores once, for undo
  if not exists(select 1 from rep_backup) then
    insert into rep_backup select s.* from player_scores s join players p on p.id=s.player_id where rep ? p.name;
  end if;
  update players set rating=greatest(coalesce(rating,0),(rep->>name)::int) where rep ? name;
  insert into player_scores(player_id,form,career,fame,note)
  select id, 7, 9, case when (rep->>name)::int>=85 then 9 else 8 end, 'reputation: judgement' from players where rep ? name
  on conflict (player_id) do update set form=greatest(player_scores.form,7), career=greatest(player_scores.career,9),
    fame=greatest(player_scores.fame,excluded.fame), note='reputation: judgement';
end $$;

select name, rating from players where name in ('Jofra Archer','Ben Stokes','Rohit Sharma','MS Dhoni') order by rating desc;
