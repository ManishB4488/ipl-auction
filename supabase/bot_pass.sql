-- Lets bots PASS on players with poor scores. Run after bot_brain.sql. Safe to re-run.
begin;
create or replace function bot_wants(p_player int, p_bot uuid, p_want boolean) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare s player_scores; roll int := abs(hashtext(p_bot::text||':'||p_player))%100;
begin
  select * into s from player_scores where player_id=p_player;
  if s.player_id is null then return p_want; end if;          -- no scores: behave as before
  if bot_is_star(p_player) then return true; end if;
  if s.availability<0.5 then return false; end if;            -- unfit: everyone passes
  if s.form<=2 then return p_want and roll<10; end if;        -- very poor form: about 9 in 10 bots pass
  if s.form<=4 then return p_want and roll<35; end if;        -- poor form: about 2 in 3 pass
  return p_want;
end $$;
revoke all on function bot_wants(int,uuid,boolean) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public.bot_step(uuid)'::regprocedure);
  old constant text := 'want := want or (not rm.accel_done and bot_is_star(rp.player_id)); ';
begin
  if position('bot_wants' in d)>0 then raise notice 'Already upgraded'; return; end if;
  if position(old in d)=0 then raise exception 'Run bot_brain.sql first. Nothing was changed.'; end if;
  execute replace(d, old, 'if not rm.accel_done then want := bot_wants(rp.player_id,b.id,want); end if; ');
end $do$;
commit;
