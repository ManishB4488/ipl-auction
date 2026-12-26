-- Standalone Match Arena, part 1. Adds two new tables only.
create table if not exists standalone_matches(
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  status text not null default 'playing' check (status in ('playing','done','cancelled')),
  state jsonb not null, ver int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists standalone_secrets(
  match_id uuid primary key references standalone_matches on delete cascade, seed text not null);
alter table standalone_matches enable row level security;
alter table standalone_secrets enable row level security;   -- no policy: only the server can read the seed
revoke all on standalone_matches, standalone_secrets from anon, authenticated;
grant select on standalone_matches to authenticated;
grant all on standalone_matches, standalone_secrets to service_role;
drop policy if exists own_match on standalone_matches;
create policy own_match on standalone_matches for select to authenticated using (owner = auth.uid());
