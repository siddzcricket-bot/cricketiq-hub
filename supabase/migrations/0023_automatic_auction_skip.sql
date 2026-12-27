-- Keep the existing RPC signatures and grants. Human-hosted rooms are unaffected.
begin;
create or replace function public.auto_ipl_tick(p_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare g ipl_auto_games; s jsonb; lot jsonb; t text; next_amount bigint; leader text; now_at timestamptz:=clock_timestamp(); available jsonb; human_waiting boolean; bot_team text; result jsonb; purse bigint; fast_forward boolean;
begin
 select * into g from ipl_auto_games where id=p_id for update;
 if not found or g.stage<>'live' then return; end if;
 s:=g.state; lot:=s->'lot';
 if lot is null or lot='null' then
  if coalesce((s->>'nextAt')::timestamptz,now_at)>now_at then return; end if;
  available:=s->'players';
  if (select count(*) from jsonb_object_keys(s->'teams') x where jsonb_array_length(public.auction_team_squad(s,x))<25)=0 then available:='[]'; s:=jsonb_set(s,'{recallRound}','true'); end if;
  if jsonb_array_length(available)=0 then
   if not coalesce((s->>'recallRound')::boolean,false) and jsonb_array_length(s->'unsold')>0 then
    available:=s->'unsold';s:=s||jsonb_build_object('recallRound',true,'unsold','[]'::jsonb);
   else update ipl_auto_games set stage='completed',state=s||jsonb_build_object('stage','completed','deadline',null,'finishedAt',now_at),version=version+1,updated_at=now_at where id=p_id;return; end if;
  end if;
  lot:=available->0;
  s:=s||jsonb_build_object('players',available-0,'lot',lot,'bid',(lot->>'base')::bigint,'leader',null,'passed','[]'::jsonb,'deadline',now_at+make_interval(secs=>g.duration),'nextAt',now_at+make_interval(secs=>1+random()*2),'lotBids','[]'::jsonb);
  s:=s||jsonb_build_object('caps',public.auto_ipl_caps(s,g.difficulty,p_id));
 else
  -- Only explicit passes count. A leading human may still want to counterbid.
  select not exists (
    select 1 from ipl_auto_members m
    where m.game_id=p_id and not (s->'passed' ? m.team)
  ) into fast_forward;

  -- Each legal bid increases the price towards a finite private cap. Resolve
  -- only this nomination, recording every bid without a write per increment.
  loop
    leader:=s->>'leader';
    next_amount:=case when leader is null then (lot->>'base')::bigint else (s->>'bid')::bigint+public.auction_increment(s,(s->>'bid')::bigint) end;
    select exists(select 1 from ipl_auto_members m where m.game_id=p_id and public.auto_ipl_eligible(s,m.team,next_amount)) into human_waiting;
    select x.key into bot_team from jsonb_each_text(coalesce(s->'caps','{}')) x where x.value::bigint>=next_amount and public.auto_ipl_eligible(s,x.key,next_amount) order by random() limit 1;
    if (s->>'deadline')::timestamptz<=now_at or (not human_waiting and bot_team is null) then
     if leader is null then
      s:=jsonb_set(s,'{unsold}',s->'unsold'||jsonb_build_array(lot));result:=jsonb_build_object('status','unsold','player',lot->>'name','at',now_at);
     else
      purse:=(s->'teams'->leader->>'purse')::bigint-(s->>'bid')::bigint;
      s:=jsonb_set(s,array['teams',leader,'purse'],to_jsonb(purse));
      s:=jsonb_set(s,'{sold}',s->'sold'||jsonb_build_array(lot||jsonb_build_object('team',leader,'price',(s->>'bid')::bigint)));
      result:=jsonb_build_object('status','sold','player',lot->>'name','team',leader,'amount',(s->>'bid')::bigint,'at',now_at);
     end if;
     s:=s||jsonb_build_object('lot',null,'leader',null,'deadline',null,'lastResult',result,'nextAt',now_at+interval '2 seconds','caps','{}'::jsonb);
     exit;
    elsif bot_team is not null and (fast_forward or (s->>'nextAt')::timestamptz<=now_at) then
     result:=jsonb_build_object('player',lot->>'name','team',bot_team,'amount',next_amount,'at',now_at,'actor','Computer');
     s:=s||jsonb_build_object('bid',next_amount,'leader',bot_team,'deadline',now_at+make_interval(secs=>g.duration),'nextAt',now_at+make_interval(secs=>1+random()*3),'history',s->'history'||jsonb_build_array(result),'lotBids',s->'lotBids'||jsonb_build_array(result));
     exit when not fast_forward;
    else return;
    end if;
  end loop;
 end if;
 update ipl_auto_games set state=s,version=version+1,updated_at=now_at where id=p_id;
end $$;
create or replace function public.auto_ipl_action(p_id uuid,p_version bigint,p_action text,p_value jsonb default '{}') returns void
language plpgsql security definer set search_path=public as $$
declare g ipl_auto_games; m ipl_auto_members; s jsonb; amount bigint; now_at timestamptz:=clock_timestamp(); b jsonb; strategies jsonb; queue jsonb; labels text[]:=array['Aggressive','Budget-conscious','Balanced','Young talent','Experienced','Tactical'];
begin
 if not public.auction_is_active() then raise exception 'Active account required'; end if;
 select * into g from ipl_auto_games where id=p_id for update;
 select * into m from ipl_auto_members where game_id=p_id and user_id=auth.uid();
 if not found then raise exception 'Game access denied'; end if;
 s:=g.state;
 if p_action='watchlist' then
  if jsonb_typeof(p_value->'players') is distinct from 'array' or jsonb_array_length(p_value->'players')>50 or exists(select 1 from jsonb_array_elements_text(p_value->'players') n where length(n)>150) then raise exception 'Invalid watchlist'; end if;
  update ipl_auto_members set watchlist=p_value->'players' where game_id=p_id and user_id=auth.uid();return;
 end if;
 -- Simultaneous skips may arrive at different versions. Accept them only
 -- for the same player and round. Legacy clients still require exact versions.
 now_at := clock_timestamp();
 if p_action='pass' and p_value ? 'player' then
  if (p_value->>'player') is distinct from (s->'lot'->>'name')
     or (p_value->'recall') is distinct from (s->'recallRound') then
   raise exception 'This nomination has ended. Review the current player.';
  end if;
 elsif g.version is distinct from p_version then
  raise exception 'Game changed. Review the latest bid and try again.';
 end if;
 if p_action='start' then
  if g.host_id<>auth.uid() or g.stage<>'lobby' then raise exception 'Only the lobby host can start'; end if;
  select jsonb_object_agg(x,labels[1+floor(random()*6)::int]) into strategies from jsonb_object_keys(s->'teams') x;
  select jsonb_agg(p order by coalesce((p->>'setNo')::int,999),random()) into queue from jsonb_array_elements(s->'players') p;
  s:=s||jsonb_build_object('stage','live','strategies',strategies,'players',queue,'nextAt',now_at);
  update ipl_auto_games set stage='live',state=s,version=version+1,updated_at=now_at where id=p_id;return;
 end if;
 if g.stage<>'live' or s->'lot'='null' or (s->>'deadline')::timestamptz<=now_at then raise exception 'Bidding is closed'; end if;
 amount:=case when s->>'leader' is null then (s->'lot'->>'base')::bigint else (s->>'bid')::bigint+public.auction_increment(s,(s->>'bid')::bigint) end;
 if p_action='bid' then
  if not public.auto_ipl_eligible(s,m.team,amount) then raise exception 'Team cannot bid'; end if;
  b:=jsonb_build_object('player',s->'lot'->>'name','team',m.team,'amount',amount,'at',now_at,'actor','Participant');
  s:=s||jsonb_build_object('bid',amount,'leader',m.team,'deadline',now_at+make_interval(secs=>g.duration),'nextAt',now_at+make_interval(secs=>1+random()*3),'history',s->'history'||jsonb_build_array(b),'lotBids',s->'lotBids'||jsonb_build_array(b));
 elsif p_action='pass' then
  -- Skipping prevents further bids but never cancels a standing bid.
  if not (s->'passed' ? m.team) then s:=jsonb_set(s,'{passed}',s->'passed'||to_jsonb(m.team)); end if;
 else raise exception 'Unknown game action'; end if;
 update ipl_auto_games set state=s,version=version+1,updated_at=now_at where id=p_id;
 if p_action='pass' then perform public.auto_ipl_tick(p_id); end if;
end $$;
commit;
