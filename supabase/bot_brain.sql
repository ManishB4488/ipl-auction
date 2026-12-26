-- BOT BRAIN UPGRADE. Run in Supabase SQL Editor AFTER your existing bot SQL files. Safe to re-run.
-- Players with no row in player_scores are valued exactly as before. Undo with bot_brain_down.sql.
begin;

create table if not exists player_scores(
  player_id int primary key references players on delete cascade,
  form   int not null default 5 check (form between 0 and 10),    -- last ~12 months: international, domestic, leagues
  career int not null default 5 check (career between 0 and 10),  -- long-term record in all formats
  fame   int not null default 5 check (fame between 0 and 10),    -- fanbase and leadership
  availability numeric not null default 1 check (availability between 0 and 1),  -- injury / doubt: 1 = fully fit
  note text, source_url text, checked_on date not null default current_date);
alter table player_scores enable row level security;   -- no policies: browsers cannot read or change it

-- How much more (or less) this bot values this player. Each bot has a fixed style.
create or replace function bot_factor(p_player int, p_bot uuid) returns numeric
language sql stable security definer set search_path=public as $$
  select coalesce((
    select greatest(0.3, least(1.8,
        (1 + (s.form-5)   * case st when 0 then 0.12 else 0.08 end)     -- style 0: trusts current form
      * (1 + (s.career-5) * case st when 1 then 0.08 else 0.04 end)     -- style 1: trusts experience
      * (1 + (s.fame-5)   * case st when 2 then 0.10 else 0.03 end)     -- style 2: loves big names
    )) * s.availability
    from player_scores s, (select abs(hashtext(p_bot::text)) % 3 as st) x
    where s.player_id=p_player), 1) $$;

-- Real stars should not be ignored just because of the random "do I want him?" roll.
create or replace function bot_is_star(p_player int) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from player_scores where player_id=p_player and availability>=0.8 and (form>=9 or fame>=9)) $$;

revoke all on function bot_factor(int,uuid), bot_is_star(int) from public, anon, authenticated;

-- Change only three places inside your existing bot_step; everything else stays as it is.
do $do$
declare d text := pg_get_functiondef('public.bot_step(uuid)'::regprocedure);
  cap  constant text := 'mx := least(mx, 1800, left_l*0.25);';
  elig constant text := 'elig := b.squad_count<rm.max_squad';
begin
  if position('bot_factor' in d)>0 then raise notice 'Already upgraded'; return; end if;
  if position(cap in d)=0 or position(elig in d)=0 or position('want :=' in d)=0 then
    raise exception 'Your bot_step is different from the repo version. Nothing was changed.';
  end if;
  d := replace(d, cap, 'mx := least(mx*bot_factor(rp.player_id,b.id), case when bot_is_star(rp.player_id) then 2500 else 1800 end, left_l*(case when bot_is_star(rp.player_id) then 0.40 else 0.25 end));');
  d := replace(d, elig, 'want := want or (not rm.accel_done and bot_is_star(rp.player_id)); ' || elig);
  execute d;
end $do$;
commit;
