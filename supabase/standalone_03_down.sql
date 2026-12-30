-- Removes unfinished drafts and the 'drafting' status.
begin;
delete from standalone_matches where status='drafting';
alter table standalone_matches drop constraint if exists standalone_matches_status_check;
alter table standalone_matches add constraint standalone_matches_status_check check (status in ('waiting','playing','done','cancelled'));
commit;
