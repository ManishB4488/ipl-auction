-- Removes the added players and restores old team names.
-- WARNING: deleting a player also removes him from rooms created after the update.
begin;
delete from players where set_code='NEW';
update players set ipl_team_2025=old_team where team_saved;
alter table players drop column old_team, drop column team_saved;
commit;
