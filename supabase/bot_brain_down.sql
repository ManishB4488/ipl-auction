-- Undo bot_brain.sql. The player_scores table is kept so your research is not lost.
begin;
do $do$
declare d text := pg_get_functiondef('public.bot_step(uuid)'::regprocedure);
begin
  if position('bot_factor' in d)=0 then raise notice 'Not upgraded'; return; end if;
  d := replace(d, 'mx := least(mx*bot_factor(rp.player_id,b.id), case when bot_is_star(rp.player_id) then 2500 else 1800 end, left_l*(case when bot_is_star(rp.player_id) then 0.40 else 0.25 end));', 'mx := least(mx, 1800, left_l*0.25);');
  d := replace(d, 'want := want or (not rm.accel_done and bot_is_star(rp.player_id)); ', '');
  execute d;
end $do$;
drop function if exists bot_factor(int,uuid);
drop function if exists bot_is_star(int);
commit;
