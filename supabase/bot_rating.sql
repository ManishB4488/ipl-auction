-- Prices follow rating (not base price) for players who have real data, and ICC rankings are added.
-- Run AFTER bot_brain.sql, bot_pass.sql and player_scores.sql. Safe to re-run. Undo functions: bot_rating_down.sql
begin;
-- 0-10 rating; NULL = no real data, so that player keeps the old base-price behaviour
create or replace function bot_level(p_player int) returns numeric language sql stable security definer set search_path=public as $$
  select case when form<>5 or fame<>5 or career>=9 then 0.55*form+0.30*career+0.15*fame end from player_scores where player_id=p_player $$;

create or replace function bot_factor(p_player int, p_bot uuid) returns numeric language sql stable security definer set search_path=public as $$
  select coalesce((
    select s.availability
      * (1 + case st when 0 then 0.04*(s.form-5) when 1 then 0.03*(s.career-5) else 0.03*(s.fame-5) end)   -- bot's style
      * case when lv is null then 1 else
          (least(case when lv>=9 then 2.8 when lv>=8.5 then 2.3 when lv>=7.5 then 1.6 when lv>=6.5 then 1.0 when lv>=5.5 then 0.7 when lv>=4.5 then 0.5 else 0.25 end,
              -- domestic-only form is less proven, so it is capped
              case when coalesce(s.note,'') ~ '(IPL26|WC26|ICC|BBL|SA20|ILT20|CPL|Hundred|judgement)' then 9 else 0.5 end))
          / (case when p.base_lakh>=200 then 1.85 when p.base_lakh>=150 then 1.2 when p.base_lakh>=125 then 1.1
                  when p.base_lakh>=100 then 1.0 when p.base_lakh>=75 then 0.65 when p.base_lakh>=50 then 0.38
                  when p.base_lakh>=40 then 0.25 else 0.15 end)   -- cancels the base-price multiplier in bot_step
        end
    from player_scores s join players p on p.id=s.player_id,
         lateral (select bot_level(p_player) as lv, abs(hashtext(p_bot::text))%3 as st) x
    where s.player_id=p_player), 1) $$;

create or replace function bot_wants(p_player int, p_bot uuid, p_want boolean) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare s player_scores; roll int := abs(hashtext(p_bot::text||':'||p_player))%100; lv numeric := bot_level(p_player);
begin
  select * into s from player_scores where player_id=p_player;
  if s.player_id is null then return p_want; end if;
  if s.availability<0.5 then return false; end if;
  if bot_is_star(p_player) then return true; end if;
  if s.form<=2 then return p_want and roll<10; end if;
  if s.form<=4 then return p_want and roll<35; end if;
  if lv>=6.5 then return p_want or roll<60; end if;   -- good player with a low base price still gets attention
  return p_want;
end $$;
revoke all on function bot_level(int), bot_factor(int,uuid), bot_wants(int,uuid,boolean) from public, anon, authenticated;

-- ICC rankings (bilateral series and ICC events, recent matches weigh most). Scores are only raised, never lowered.
with r(name,form,note) as (values
  ('Abhishek Sharma',10,'ICC T20I bat rank 1'),
  ('Ishan Kishan',10,'ICC T20I bat rank 3'),
  ('Dewald Brevis',9,'ICC T20I bat rank 4'),
  ('Mitchell Marsh',9,'ICC T20I bat rank 5'),
  ('Shai Hope',9,'ICC T20I bat rank 7'),
  ('Jos Buttler',9,'ICC T20I bat rank 8'),
  ('Shreyas Iyer',9,'ICC T20I bat rank 9'),
  ('Phil Salt',9,'ICC T20I bat rank 10'),
  ('Pathum Nissanka',8,'ICC T20I bat rank 11'),
  ('Tilak Verma',8,'ICC T20I bat rank 12'),
  ('Tim Seifert',8,'ICC T20I bat rank 13'),
  ('Travis Head',8,'ICC T20I bat rank 16'),
  ('Sherfane Rutherford',8,'ICC T20I bat rank 18'),
  ('Jacob Bethell',8,'ICC T20I bat rank 20'),
  ('Rashid Khan',10,'ICC T20I bowl rank 1'),
  ('Mitchell Santner',9,'ICC T20I bowl rank 6'),
  ('Jamie Overton',9,'ICC T20I bowl rank 7'),
  ('Liam Dawson',9,'ICC T20I bowl rank 8'),
  ('Axar Patel',9,'ICC T20I bowl rank 9'),
  ('Nathan Ellis',9,'ICC T20I bowl rank 10'),
  ('Azmatullah Omarzai',10,'ICC T20I all-round rank 3'),
  ('Roston Chase',9,'ICC T20I all-round rank 4'),
  ('Sam Curran',9,'ICC T20I all-round rank 6'),
  ('Will Jacks',9,'ICC T20I all-round rank 7'),
  ('Shubman Gill',9,'ICC ODI bat rank 1'),
  ('Virat Kohli',9,'ICC ODI bat rank 2'),
  ('Daryl Mitchell',9,'ICC ODI bat rank 3'),
  ('Rohit Sharma',8,'ICC ODI bat rank 4'),
  ('Ben Duckett',8,'ICC ODI bat rank 5'),
  ('Kusal Mendis',8,'ICC ODI bat rank 8'),
  ('Tom Banton',7,'ICC ODI bat rank 11'),
  ('KL Rahul',7,'ICC ODI bat rank 13'),
  ('Rahmanullah Gurbaz',7,'ICC ODI bat rank 16'),
  ('Quinton De Kock',7,'ICC ODI bat rank 17'),
  ('Mitchell Starc',8,'ICC Test bowl rank 2'),
  ('Jasprit Bumrah',8,'ICC Test bowl rank 3'),
  ('Marco Jansen',7,'ICC Test bowl rank 4'),
  ('Matt Henry',7,'ICC Test bowl rank 5'),
  ('Kagiso Rabada',7,'ICC Test bowl rank 6'),
  ('Pat Cummins',7,'ICC Test bowl rank 9'),
  ('Josh Hazlewood',7,'ICC Test bowl rank 10')
)
update player_scores s set form=greatest(s.form,r.form), career=greatest(s.career,8),
  note=s.note||'; '||r.note, checked_on=date '2026-12-27'
from r join players p on p.name=r.name where s.player_id=p.id and position(r.note in s.note)=0;
commit;
select count(*) as players_with_rating from players where bot_level(id) is not null;
