-- Back to base-price behaviour. To also reset scores, run player_scores.sql again.
begin;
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
drop function if exists bot_level(int);
commit;
