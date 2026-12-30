-- Standalone Match Arena, part 2: friend invites. Changes only the standalone table from part 1.
begin;
alter table standalone_matches add column if not exists opponent uuid references auth.users on delete set null;
alter table standalone_matches add column if not exists code text unique;
alter table standalone_matches add column if not exists setup jsonb;
alter table standalone_matches drop constraint if exists standalone_matches_status_check;
alter table standalone_matches add constraint standalone_matches_status_check check (status in ('waiting','playing','done','cancelled'));
drop policy if exists own_match on standalone_matches;
create policy own_match on standalone_matches for select to authenticated using (auth.uid() in (owner, opponent));
commit;
