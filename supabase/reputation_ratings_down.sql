-- Restores the earlier bot scores. Then run team_ratings.sql again to restore the ratings.
begin;
delete from player_scores where player_id in (select player_id from rep_backup);
insert into player_scores select * from rep_backup;
drop table rep_backup;
commit;
