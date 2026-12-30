-- Standalone Match Arena, part 3: Draft XI. Only allows one new status on the standalone table.
begin;
alter table standalone_matches drop constraint if exists standalone_matches_status_check;
alter table standalone_matches add constraint standalone_matches_status_check check (status in ('waiting','drafting','playing','done','cancelled'));
commit;
