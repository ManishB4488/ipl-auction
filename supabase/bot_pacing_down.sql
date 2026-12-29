begin;
do $do$
begin
  execute replace(pg_get_functiondef('public.bot_step(uuid)'::regprocedure),'elig := bot_pace(p_room,b.id,rp.player_id) and b.squad_count<rm.max_squad','elig := b.squad_count<rm.max_squad');
  execute replace(pg_get_functiondef('public._bot_picks(uuid)'::regprocedure),'order by coalesce(bot_level(r.player_id),3)*30 *','order by r.base_lakh *');
end $do$;
drop function if exists bot_pace(uuid,uuid,int);
commit;
