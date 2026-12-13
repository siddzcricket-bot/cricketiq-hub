-- Shared room mutation RPC. Lock the room before validating and applying changes.
-- The version check prevents concurrent clients from overwriting newer state.
create or replace function public.manage_cricket_room(p_id uuid,p_version bigint,p_action text,p jsonb) returns bigint language plpgsql security definer set search_path=public as $$
declare r cricket_rooms%rowtype; m cricket_room_members%rowtype; s jsonb; t text; amount bigint; purse bigint; lot jsonb; uid uuid; role_name text; squad_count int; overseas_count int; increment bigint; reserve bigint; duration int; max_squad int; max_overseas int; min_squad int;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Active account required'; end if;
 select * into r from cricket_rooms where id=p_id for update;
 if not found then raise exception 'Room not found'; end if;
 if p_version is null or r.version<>p_version then raise exception 'Room changed; refresh and retry'; end if;
 select * into m from cricket_room_members where room_id=p_id and user_id=auth.uid();
 s=r.state;
 duration=coalesce((s->>'duration')::int,120);
 max_squad=coalesce((s->>'maxSquad')::int,25);
 max_overseas=coalesce((s->>'maxOverseas')::int,8);
 min_squad=coalesce((s->>'minSquad')::int,18);
 -- Membership changes are restricted to the room host.
 if p_action='assign' then
  if r.host<>auth.uid() then raise exception 'Host required'; end if;
  uid=(p->>'user_id')::uuid; role_name=p->>'role'; t=p->>'team';
  if uid=r.host or not exists(select 1 from profiles where id=uid and is_active) then raise exception 'Invalid member'; end if;
  if r.kind='tournament' and role_name<>'scorer' or r.kind='auction' and (role_name not in ('owner','co-owner') or not coalesce((s->'teams') ? t,false)) then raise exception 'Invalid role or team'; end if;
  insert into cricket_room_members(room_id,user_id,role,team) values(p_id,uid,role_name,t) on conflict(room_id,user_id) do update set role=excluded.role,team=excluded.team;
 elsif r.kind='tournament' then
  if r.host<>auth.uid() then raise exception 'Tournament host required'; end if;
  if p_action<>'save' or jsonb_typeof(p)<>'object' or octet_length(p::text)>1000000 then raise exception 'Invalid tournament'; end if;
  s=p;
 -- Validate team ownership, purse, minimum bid and official-mode squad limits.
 elsif p_action='bid' then
  if m.role is null or m.role not in ('owner','co-owner') then raise exception 'Team owner required'; end if;
  if (s->>'deadline')::timestamptz<=now() then raise exception 'Bidding has closed'; end if;
  t=m.team; lot=s->'lot'; amount=(p->>'amount')::bigint; purse=(s->'teams'->t->>'purse')::bigint;
  increment=case when (s->>'bid')::bigint<100 then 5 when (s->>'bid')::bigint<200 then 10 when (s->>'bid')::bigint<500 then 20 when (s->>'bid')::bigint<1000 then 25 else 50 end;
  if lot is null or lot='null'::jsonb or purse is null or amount is null or amount>purse or amount < (case when s->>'leader' is null then (lot->>'base')::bigint else (s->>'bid')::bigint+increment end) or s->>'leader'=t or coalesce((s->>'paused')::boolean,false) then raise exception 'Invalid bid'; end if;
  if s->>'mode' in ('ipl2027','custom') then
   select count(*),count(*) filter(where coalesce((x->>'overseas')::boolean,false)) into squad_count,overseas_count from jsonb_array_elements(coalesce(s->'teams'->t->'retained','[]'::jsonb)||(select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(s->'sold') x where x->>'team'=t)) x;
   reserve=greatest(0,min_squad-squad_count-1)*case when s->>'mode'='ipl2027' then 30 else 0 end;
   if squad_count>=max_squad or (overseas_count>=max_overseas and coalesce((lot->>'overseas')::boolean,false)) or amount>purse-reserve then raise exception 'Squad limit or minimum squad reserve exceeded'; end if;
  end if;
  s=s||jsonb_build_object('bid',amount,'leader',t,'deadline',now()+make_interval(secs=>duration),'history',coalesce(s->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('player',lot->>'name','team',t,'amount',amount,'at',now())));
 else
  -- Any active signed-in participant may settle an expired lot; the row lock prevents double sales.
  if p_action='expire' then
   if coalesce((s->>'paused')::boolean,false) or s->'lot'='null'::jsonb or s->>'deadline' is null or (s->>'deadline')::timestamptz>now() then raise exception 'Lot has not expired'; end if;
   p_action=case when s->>'leader' is null then 'unsold' else 'sold' end;
  elsif r.host<>auth.uid() then raise exception 'Auctioneer required'; end if;
  if p_action='setup' then
   if s->'lot'<>'null'::jsonb or jsonb_array_length(s->'sold')>0 or jsonb_array_length(s->'unsold')>0 then raise exception 'Auction already started'; end if;
   if jsonb_typeof(p->'teams')<>'object' or jsonb_typeof(p->'players')<>'array' or jsonb_array_length(p->'players')>1500 then raise exception 'Invalid setup'; end if;
   if exists(select 1 from jsonb_each(p->'teams') x where coalesce((x.value->>'purse')::bigint,0)<=0) or exists(select 1 from jsonb_array_elements(p->'players') x where coalesce(trim(x->>'name'),'')='' or coalesce((x->>'base')::bigint,0)<=0) then raise exception 'Invalid purse or player'; end if;
   duration=coalesce((p->>'duration')::int,120);
   max_squad=case when p->>'mode'='ipl2027' then 25 else coalesce((p->>'maxSquad')::int,25) end;
   min_squad=case when p->>'mode'='ipl2027' then 18 else coalesce((p->>'minSquad')::int,0) end;
   max_overseas=case when p->>'mode'='ipl2027' then 8 else coalesce((p->>'maxOverseas')::int,8) end;
   if duration not between 10 and 600 or max_squad not between 1 and 1500 or min_squad not between 0 and max_squad or max_overseas not between 0 and max_squad then raise exception 'Invalid auction rules'; end if;
   s=s||jsonb_build_object('duration',duration,'maxSquad',max_squad,'minSquad',min_squad,'maxOverseas',max_overseas,'teams',p->'teams','players',p->'players','mode',coalesce(p->>'mode','custom'),'history','[]'::jsonb,'paused',false,'skipped','[]'::jsonb,'recallRound',false);
  elsif p_action='pause' then
   s=s||jsonb_build_object('paused',true);
  elsif p_action='resume' then
   s=s||jsonb_build_object('paused',false,'deadline',now()+make_interval(secs=>duration));
  -- Defer a complete set without marking its players as sold or unsold.
  elsif p_action='skip_set' then
   if s->'lot'<>'null'::jsonb or coalesce((s->>'recallRound')::boolean,false) then raise exception 'Cannot defer set now'; end if;
   if coalesce(p->>'set','')='' then raise exception 'Set required'; end if;
   s=s||jsonb_build_object('skipped',coalesce(s->'skipped','[]'::jsonb)||(select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) from jsonb_array_elements(s->'players') with ordinality a(x,ord) where coalesce(nullif(x->>'set',''),'General')=p->>'set'),'players',(select coalesce(jsonb_agg(x order by ord),'[]'::jsonb) from jsonb_array_elements(s->'players') with ordinality a(x,ord) where coalesce(nullif(x->>'set',''),'General')<>p->>'set'));
  -- Recall deferred and unsold players only after the first-round queue is empty.
  elsif p_action='recall' then
   if s->'lot'<>'null'::jsonb or jsonb_array_length(s->'players')>0 or coalesce((s->>'recallRound')::boolean,false) then raise exception 'Recall is available only after the first round'; end if;
   s=s||jsonb_build_object('players',coalesce(s->'skipped','[]'::jsonb)||(s->'unsold'),'unsold','[]'::jsonb,'skipped','[]'::jsonb,'recallRound',true);
  elsif p_action='nominate' then
   if s->'lot'<>'null'::jsonb then raise exception 'Finish current lot'; end if;
   lot=s->'players'->((p->>'index')::int);
   if lot is null or (p->>'index')::int<0 then raise exception 'Invalid player'; end if;
   s=s||jsonb_build_object('lot',lot,'players',(s->'players')-((p->>'index')::int),'bid',0,'leader',null,'deadline',now()+make_interval(secs=>duration));
  elsif p_action in ('sold','unsold') then
   lot=s->'lot'; t=s->>'leader'; amount=(s->>'bid')::bigint;
   if lot='null'::jsonb then raise exception 'No current lot'; end if;
   if p_action='sold' then
    if t is null then raise exception 'No bid'; end if;
    purse=(s->'teams'->t->>'purse')::bigint;
    if purse<amount then raise exception 'Insufficient purse'; end if;
    s=jsonb_set(s,array['teams',t,'purse'],to_jsonb(purse-amount));
    s=jsonb_set(s,'{sold}',(s->'sold')||jsonb_build_array(lot||jsonb_build_object('team',t,'price',amount)));
   else
    if t is not null then raise exception 'Cannot mark a bid lot unsold'; end if;
    s=jsonb_set(s,'{unsold}',(s->'unsold')||jsonb_build_array(lot));
   end if;
   s=s||'{"lot":null,"bid":0,"leader":null}'::jsonb;
  else raise exception 'Unknown action'; end if;
 end if;
 -- Persist the mutation and increment the optimistic concurrency version.
 update cricket_rooms set state=s,version=version+1 where id=p_id returning version into p_version;
 return p_version;
end $$;
