-- Bots spread their squad places over the whole auction. Run after form_rating.sql. Safe to re-run.
-- Undo: bot_pacing_down.sql
begin;
create or replace function bot_pace(p_room uuid, p_bot uuid, p_player int) returns boolean
language plpgsql stable security definer set search_path=public as $$
declare rm rooms; sq int; done numeric; lv numeric := coalesce(bot_level(p_player),4);
begin
  select * into rm from rooms where id=p_room;
  if rm.accel_done then return true; end if;              -- accelerated round: no limit
  select squad_count into sq from franchises where id=p_bot;
  select count(*) filter (where status<>'pending')::numeric / greatest(count(*),1) into done from room_players where room_id=p_room;
  if lv>=7.5 then return sq < rm.max_squad-2; end if;     -- stars: may buy any time, 2 places kept for later
  if lv>=6   then return sq < least(rm.max_squad-4, 5+16*done); end if;
  return sq < least(rm.max_squad-5, 2+17*done);           -- ordinary players: wait
end $$;
revoke all on function bot_pace(uuid,uuid,int) from public, anon, authenticated;

do $do$
declare d text := pg_get_functiondef('public.bot_step(uuid)'::regprocedure);
  k text := pg_get_functiondef('public._bot_picks(uuid)'::regprocedure);
begin
  if position('bot_pace' in d)=0 then
    if position('elig := b.squad_count<rm.max_squad' in d)=0 then raise exception 'bot_step is different. Nothing changed.'; end if;
    execute replace(d,'elig := b.squad_count<rm.max_squad','elig := bot_pace(p_room,b.id,rp.player_id) and b.squad_count<rm.max_squad');
  end if;
  -- accelerated round: bots choose by rating, not base price
  if position('bot_level' in k)=0 then
    if position('order by r.base_lakh *' in k)=0 then raise exception '_bot_picks is different. Nothing changed.'; end if;
    execute replace(k,'order by r.base_lakh *','order by coalesce(bot_level(r.player_id),3)*30 *');
  end if;
end $do$;
commit;
select 'pacing installed' as result;
