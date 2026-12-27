-- Restores the scores as they were before form_rating.sql. Then run bot_rating.sql again.
begin;
delete from player_scores;
insert into player_scores select * from player_scores_backup;
drop table player_scores_backup;
commit;
