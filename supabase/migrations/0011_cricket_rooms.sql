-- Shared tournament and auction rooms. All writes through checked RPCs.
create table public.cricket_rooms (
 id uuid primary key default gen_random_uuid(), host uuid not null references public.profiles(id),
 kind text not null check(kind in ('tournament','auction')), name text not null,
 state jsonb not null default '{}'::jsonb, version bigint not null default 0,
 created_at timestamptz not null default now()
);
create table public.cricket_room_members (
 room_id uuid references public.cricket_rooms(id) on delete cascade,
 user_id uuid references public.profiles(id) on delete cascade,
 role text not null check(role in ('scorer','owner','co-owner')),
 team text, primary key(room_id,user_id)
);
alter table public.cricket_rooms enable row level security;
alter table public.cricket_room_members enable row level security;
create policy room_read on public.cricket_rooms for select using(true);
create policy member_read on public.cricket_room_members for select using(user_id=auth.uid() or exists(select 1 from public.cricket_rooms r where r.id=room_id and r.host=auth.uid()));
grant select on public.cricket_rooms to anon,authenticated;
grant select on public.cricket_room_members to authenticated;
revoke insert,update,delete on public.cricket_rooms,public.cricket_room_members from anon,authenticated;
create function public.create_cricket_room(p_kind text,p_name text) returns uuid language plpgsql security definer set search_path=public as $$
declare rid uuid;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Active account required'; end if;
 if p_kind not in ('tournament','auction') or length(trim(p_name)) not between 1 and 100 then raise exception 'Invalid room'; end if;
 insert into cricket_rooms(host,kind,name,state) values(auth.uid(),p_kind,trim(p_name),case when p_kind='auction' then '{"teams":{},"players":[],"lot":null,"bid":0,"leader":null,"sold":[],"unsold":[]}'::jsonb else '{}'::jsonb end) returning id into rid;
 return rid;
end $$;
create function public.manage_cricket_room(p_id uuid,p_version bigint,p_action text,p jsonb) returns bigint language plpgsql security definer set search_path=public as $$
declare r cricket_rooms%rowtype; m cricket_room_members%rowtype; s jsonb; t text; amount bigint; purse bigint; lot jsonb; uid uuid; role_name text;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Active account required'; end if;
 select * into r from cricket_rooms where id=p_id for update;
 if not found then raise exception 'Room not found'; end if;
 if r.version<>p_version then raise exception 'Room changed; refresh and retry'; end if;
 select * into m from cricket_room_members where room_id=p_id and user_id=auth.uid();
 s=r.state;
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
 elsif p_action='bid' then
  if m.role is null or m.role not in ('owner','co-owner') then raise exception 'Team owner required'; end if;
  t=m.team; lot=s->'lot'; amount=(p->>'amount')::bigint; purse=(s->'teams'->t->>'purse')::bigint;
  if lot is null or lot='null'::jsonb or purse is null or amount is null or amount>purse or amount<greatest((lot->>'base')::bigint,(s->>'bid')::bigint+5) or s->>'leader'=t then raise exception 'Invalid bid'; end if;
  s=s||jsonb_build_object('bid',amount,'leader',t);
 else
  if r.host<>auth.uid() then raise exception 'Auctioneer required'; end if;
  if p_action='setup' then
   if s->'lot'<>'null'::jsonb or jsonb_array_length(s->'sold')>0 or jsonb_array_length(s->'unsold')>0 then raise exception 'Auction already started'; end if;
   if jsonb_typeof(p->'teams')<>'object' or jsonb_typeof(p->'players')<>'array' or jsonb_array_length(p->'players')>1500 then raise exception 'Invalid setup'; end if;
   if exists(select 1 from jsonb_each(p->'teams') x where coalesce((x.value->>'purse')::bigint,0)<=0) or exists(select 1 from jsonb_array_elements(p->'players') x where coalesce(trim(x->>'name'),'')='' or coalesce((x->>'base')::bigint,0)<=0) then raise exception 'Invalid purse or player'; end if;
   s=s||jsonb_build_object('teams',p->'teams','players',p->'players');
  elsif p_action='nominate' then
   if s->'lot'<>'null'::jsonb then raise exception 'Finish current lot'; end if;
   lot=s->'players'->((p->>'index')::int);
   if lot is null or (p->>'index')::int<0 then raise exception 'Invalid player'; end if;
   s=s||jsonb_build_object('lot',lot,'players',(s->'players')-((p->>'index')::int),'bid',0,'leader',null);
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
 update cricket_rooms set state=s,version=version+1 where id=p_id returning version into p_version;
 return p_version;
end $$;
revoke all on function public.create_cricket_room(text,text),public.manage_cricket_room(uuid,bigint,text,jsonb) from public,anon;
grant execute on function public.create_cricket_room(text,text),public.manage_cricket_room(uuid,bigint,text,jsonb) to authenticated;
