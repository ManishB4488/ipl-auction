-- Removes friend invites (and friend matches). AI matches stay.
begin;
delete from standalone_matches where code is not null;
drop policy if exists own_match on standalone_matches;
create policy own_match on standalone_matches for select to authenticated using (owner = auth.uid());
alter table standalone_matches drop column if exists opponent, drop column if exists code, drop column if exists setup;
alter table standalone_matches drop constraint if exists standalone_matches_status_check;
alter table standalone_matches add constraint standalone_matches_status_check check (status in ('playing','done','cancelled'));
commit;
