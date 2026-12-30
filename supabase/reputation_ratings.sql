-- Famous players rated by reputation and fanbase (a judgement call, not statistics). Edit the numbers as you like.
-- Run after team_ratings.sql (and again if you re-run form_rating.sql or team_ratings.sql). Safe to re-run.
begin;
create temp table rep(name text, rating int) on commit drop;
insert into rep values
 ('Rohit Sharma',90),('Suryakumar Yadav',88),('Hardik Pandya',86),('Jos Buttler',86),('Mitchell Starc',86),
 ('Jofra Archer',85),('Pat Cummins',85),('Travis Head',85),('MS Dhoni',84),('Rishabh Pant',84),
 ('Sanju Samson',84),('Kagiso Rabada',84),('Josh Hazlewood',84),('Ravindra Jadeja',83),('Ben Stokes',83),
 ('Trent Boult',82),('Kuldeep Yadav',81),('Bhuvneshwar Kumar',81),('Ruturaj Gaikwad',80),
 ('Yuzvendra Chahal',80),('Md Shami',80),('Mohammad Siraj',80);
-- keep the old bot scores for undo
create table if not exists rep_backup as select s.* from player_scores s join players p on p.id=s.player_id join rep on rep.name=p.name;
alter table rep_backup enable row level security;
-- team and squad ratings (only raised, never lowered)
update players p set rating=greatest(coalesce(p.rating,0),rep.rating) from rep where p.name=rep.name;
-- bots: treat them as big names
insert into player_scores(player_id,form,career,fame,note)
select p.id, 7, 9, case when rep.rating>=85 then 9 else 8 end, 'reputation: judgement' from rep join players p on p.name=rep.name
on conflict (player_id) do update set form=greatest(player_scores.form,7), career=greatest(player_scores.career,9),
  fame=greatest(player_scores.fame,excluded.fame), note='reputation: judgement';
commit;
select name, rating from players where name in ('Jofra Archer','Ben Stokes','Rohit Sharma','MS Dhoni') order by rating desc;
