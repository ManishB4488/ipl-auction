-- Squad and match ratings from form instead of base price. Run after form_rating.sql. Safe to re-run.
-- Undo: team_ratings_down.sql
begin;
alter table players add column if not exists rating int;
update players p set rating = case
    when s.note like '%no record%' then least(55, case when p.base_lakh>=100 then 55 when p.base_lakh>=50 then 52 when p.base_lakh>=40 then 46 else 40 end)
    else least(case when s.note like '%unproven%' then 75 else 99 end, greatest(40, round(25 + 7*(0.7*s.form + 0.2*s.career + 0.1*s.fame))))::int
  end
from player_scores s where s.player_id=p.id;
commit;
select count(rating) as players_rated, max(rating) as highest, min(rating) as lowest from players;
