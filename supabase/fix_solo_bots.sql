-- IPL Auction Arena: allow one human host to start an auction against AI franchises.
-- Run this AFTER update_bots.sql and update_bot_controls.sql (and after any other auction migrations).
-- Safe to re-run. Existing rooms and auction data are not changed.

create or replace function start_room(p_room uuid) returns text
language plpgsql security definer set search_path=public as $$
declare
  rm rooms;
  n int;
  t record;
begin
  perform _host(p_room);

  select * into rm from rooms where id=p_room for update;
  if rm.id is null then
    return 'Room not found';
  end if;
  if rm.status <> 'lobby' then
    return 'Already started';
  end if;

  select count(*) into n from franchises where room_id=p_room;

  -- Fill the room FIRST, before checking the minimum team count.
  -- This permits one human player plus up to nine AI franchises.
  if coalesce(rm.fill_bots, false) then
    for t in
      select x.name, x.color
      from ipl_teams() x
      where not exists (
        select 1 from franchises f
        where f.room_id=p_room and lower(f.team)=lower(x.name)
      )
      order by random()
      limit greatest(10-n, 0)
    loop
      insert into franchises(room_id,user_id,owner,team,color,is_bot)
      values(p_room,null,'AI Bot',t.name,t.color,true);
    end loop;
  end if;

  select count(*) into n from franchises where room_id=p_room;
  if n < 3 then
    return 'Need at least 3 franchises. Enable AI bot teams or invite more players.';
  end if;

  perform _advance(p_room);
  return 'ok';
end $$;
