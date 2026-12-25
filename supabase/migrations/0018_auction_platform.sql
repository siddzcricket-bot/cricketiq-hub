-- Multiplayer auction platform: configurable rules, permission delegation,
-- private team workspaces, invitations and audited, transactional room actions.
begin;

alter table public.cricket_rooms
  add column if not exists visibility text not null default 'public',
  add column if not exists join_code text,
  add column if not exists join_expires_at timestamptz,
  add column if not exists scheduled_at timestamptz;
update public.cricket_rooms set join_code=upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)) where join_code is null;
alter table public.cricket_rooms alter column join_code set not null;
alter table public.cricket_rooms alter column join_code set default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
create unique index if not exists cricket_room_join_code_idx on public.cricket_rooms(join_code);
alter table public.cricket_rooms drop constraint if exists cricket_rooms_visibility_check;
alter table public.cricket_rooms add constraint cricket_rooms_visibility_check check(visibility in ('public','private'));

alter table public.cricket_room_members add column if not exists permissions text[];
alter table public.cricket_room_members add column if not exists transferred_permissions jsonb not null default '{}'::jsonb;
alter table public.cricket_room_members drop constraint if exists cricket_room_members_role_check;
alter table public.cricket_room_members add constraint cricket_room_members_role_check check(role in ('scorer','owner','co-owner','head-coach','assistant-coach','analyst','manager','spectator','co-auctioneer','auction-staff'));

-- Permissions are stored explicitly, so a transfer can actually remove a right
-- even from an owner or head coach. Roles are descriptive, not a hidden bypass.
create or replace function public.auction_role_permissions(p_role text) returns text[]
language sql immutable set search_path=public as $$
  select case p_role
    when 'owner' then array['bid','strategy','lineup','team_staff','team_delegate']
    when 'head-coach' then array['bid','strategy','lineup','team_delegate']
    when 'co-owner' then array['strategy','lineup']
    when 'co-auctioneer' then array['auction_conduct','auction_players','auction_participants','auction_correct','auction_announce','auction_finish','auction_delegate']
    when 'auction-staff' then array['auction_announce']
    else '{}'::text[] end
$$;
update public.cricket_room_members set permissions=case when role='co-owner' then array['bid','strategy','lineup'] else public.auction_role_permissions(role) end where permissions is null;
alter table public.cricket_room_members alter column permissions set default '{}'::text[];
alter table public.cricket_room_members alter column permissions set not null;

create table if not exists public.cricket_room_requests (
  room_id uuid not null references public.cricket_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
create table if not exists public.cricket_team_workspaces (
  room_id uuid not null references public.cricket_rooms(id) on delete cascade,
  team text not null,
  version bigint not null default 0,
  data jsonb not null default '{"watchlist":[],"lineup":[],"allocations":{},"messages":[],"suggestions":[]}'::jsonb,
  primary key(room_id,team)
);
create table if not exists public.cricket_auction_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check(length(name) between 1 and 100),
  config jsonb not null,
  created_at timestamptz not null default now()
);

create or replace function public.auction_is_active() returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and is_active)
$$;
create or replace function public.auction_can_read_room(p_room uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.cricket_rooms r where r.id=p_room and
    (r.visibility='public' or (public.auction_is_active() and (r.host=auth.uid() or exists(
       select 1 from public.cricket_room_members m where m.room_id=r.id and m.user_id=auth.uid())))))
$$;
create or replace function public.auction_has_room_permission(p_room uuid,p_permission text) returns boolean
language sql stable security definer set search_path=public as $$
  select public.auction_is_active() and exists(select 1 from public.cricket_rooms r where r.id=p_room and
    (r.host=auth.uid() or exists(select 1 from public.cricket_room_members m where m.room_id=r.id and m.user_id=auth.uid() and m.team is null and p_permission=any(m.permissions))))
$$;
create or replace function public.auction_is_team_member(p_room uuid,p_team text) returns boolean
language sql stable security definer set search_path=public as $$
  select public.auction_is_active() and exists(select 1 from public.cricket_room_members m where
    m.room_id=p_room and m.user_id=auth.uid() and m.team=p_team)
$$;

-- Private room state and private strategy use different RLS boundaries. A host
-- may administer teams, but must never read their private bids/watchlists/chat.
drop policy if exists room_read on public.cricket_rooms;
create policy room_read on public.cricket_rooms for select using(public.auction_can_read_room(id));
drop policy if exists member_read on public.cricket_room_members;
create policy member_read on public.cricket_room_members for select using(
  (user_id=auth.uid() and public.auction_is_active()) or public.auction_has_room_permission(room_id,'auction_participants')
  or (team is not null and public.auction_is_team_member(room_id,team))
);
alter table public.cricket_room_requests enable row level security;
alter table public.cricket_team_workspaces enable row level security;
alter table public.cricket_auction_templates enable row level security;
drop policy if exists request_read on public.cricket_room_requests;
create policy request_read on public.cricket_room_requests for select using(
  (user_id=auth.uid() and public.auction_is_active()) or public.auction_has_room_permission(room_id,'auction_participants'));
drop policy if exists workspace_read on public.cricket_team_workspaces;
create policy workspace_read on public.cricket_team_workspaces for select using(public.auction_is_team_member(room_id,team));
drop policy if exists template_owner on public.cricket_auction_templates;
create policy template_owner on public.cricket_auction_templates for all using(owner_id=auth.uid() and public.auction_is_active()) with check(owner_id=auth.uid() and public.auction_is_active());
revoke all on public.cricket_room_requests,public.cricket_team_workspaces,public.cricket_auction_templates from public,anon,authenticated;
grant select on public.cricket_room_requests,public.cricket_team_workspaces to authenticated;
grant select,delete on public.cricket_auction_templates to authenticated;

create or replace function public.create_cricket_room_v2(p_kind text,p_name text,p_visibility text,p_schedule timestamptz default null,p_invite_hours integer default 168)
returns uuid language plpgsql security definer set search_path=public as $$
declare rid uuid;
begin
  if not public.auction_is_active() then raise exception 'Active account required'; end if;
  if coalesce(p_kind,'') not in ('auction','tournament') or coalesce(length(trim(p_name)),0) not between 1 and 100
     or coalesce(p_visibility,'') not in ('public','private') or coalesce(p_invite_hours,0) not between 1 and 720 then raise exception 'Invalid room settings'; end if;
  insert into public.cricket_rooms(host,kind,name,visibility,scheduled_at,join_expires_at,state)
  values(auth.uid(),p_kind,trim(p_name),p_visibility,p_schedule,now()+make_interval(hours=>p_invite_hours),
    case when p_kind='auction' then '{"teams":{},"players":[],"sold":[],"unsold":[],"skipped":[],"lot":null,"bid":0,"leader":null,"stage":"draft"}'::jsonb else '{}'::jsonb end)
  returning id into rid;
  return rid;
end $$;

-- Join codes are invitations, not permission grants. An auctioneer explicitly
-- approves every participant. Public room UUIDs can still be watched directly.
create or replace function public.join_cricket_room(p_code text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r public.cricket_rooms%rowtype; req text; normalized text:=upper(trim(p_code));
begin
  if coalesce(length(normalized),0) not between 1 and 50 then raise exception 'Invalid invitation'; end if;
  select * into r from public.cricket_rooms where join_code=normalized or id::text=lower(normalized);
  if not found then raise exception 'Room or invitation not found'; end if;
  if public.auction_is_active() and (r.host=auth.uid() or exists(select 1 from public.cricket_room_members m where m.room_id=r.id and m.user_id=auth.uid())) then
    return jsonb_build_object('id',r.id,'status','approved');
  end if;
  if not public.auction_is_active() then
    if r.visibility='public' and r.id::text=lower(normalized) then return jsonb_build_object('id',r.id,'status','viewer'); end if;
    raise exception 'Sign in to request access';
  end if;
  if r.visibility='private' and r.join_code<>normalized then raise exception 'A valid private room invitation is required'; end if;
  if r.join_expires_at is not null and r.join_expires_at<=now() then
    if r.visibility='public' and r.id::text=lower(normalized) then return jsonb_build_object('id',r.id,'status','viewer'); end if;
    raise exception 'Invitation expired; ask the auctioneer for a new code';
  end if;
  insert into public.cricket_room_requests(room_id,user_id) values(r.id,auth.uid()) on conflict(room_id,user_id) do nothing;
  select status into req from public.cricket_room_requests where room_id=r.id and user_id=auth.uid();
  return jsonb_build_object('id',r.id,'status',case when r.visibility='public' and req='pending' then 'viewer' else req end);
end $$;

create or replace function public.list_my_cricket_rooms() returns jsonb
language sql stable security definer set search_path=public as $$
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc),'[]'::jsonb) from
  (select r.id,r.name,r.kind,r.visibility,r.scheduled_at,r.created_at,r.host=auth.uid() as host,
    coalesce(r.state->>'stage',case when r.state->'teams'<>'{}'::jsonb then 'live' else 'draft' end) as stage
    from public.cricket_rooms r where public.auction_is_active() and
    (r.host=auth.uid() or exists(select 1 from public.cricket_room_members m where m.room_id=r.id and m.user_id=auth.uid()))
    order by r.created_at desc limit 50) q
$$;

-- One read RPC resolves role, team, roster, invitations and the caller's own
-- private workspace. No private team data is ever included in a public room.
create or replace function public.read_cricket_room_v2(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path=public as $$
declare r public.cricket_rooms%rowtype; m public.cricket_room_members%rowtype; roster jsonb:='[]'; requests jsonb:='[]'; workspace jsonb; can_manage boolean; my_request text;
begin
  select * into r from public.cricket_rooms where id=p_id;
  if not found then raise exception 'Room not found'; end if;
  if public.auction_is_active() then
    select * into m from public.cricket_room_members where room_id=p_id and user_id=auth.uid();
    select status into my_request from public.cricket_room_requests where room_id=p_id and user_id=auth.uid();
  end if;
  if not public.auction_can_read_room(p_id) then
    if my_request is not null then return jsonb_build_object('pending',true,'requestStatus',my_request,'userId',auth.uid(),'serverTime',now()); end if;
    raise exception 'Private room: use a valid invitation';
  end if;
  -- Reconnecting participants settle an already-expired lot even if every
  -- browser was offline at zero. The same versioned mutation prevents a
  -- double-sale if another client already settled it.
  if r.kind='auction' and public.auction_is_active() and (r.host=auth.uid() or m.user_id is not null)
     and coalesce(r.state->>'stage','live')='live' and r.state->'lot' is not null and r.state->'lot'<>'null'::jsonb
     and not coalesce((r.state->>'paused')::boolean,false) and (r.state->>'deadline')::timestamptz<=clock_timestamp() then
    begin
      perform public.manage_cricket_room(p_id,r.version,'expire','{}'::jsonb);
    exception when raise_exception then
      -- A simultaneous settlement or pause may have won the version check.
      null;
    end;
    select * into r from public.cricket_rooms where id=p_id;
  end if;
  can_manage:=public.auction_has_room_permission(p_id,'auction_participants') or public.auction_has_room_permission(p_id,'auction_delegate');
  select coalesce(jsonb_agg(jsonb_build_object('user_id',a.user_id,'role',a.role,'team',a.team,'permissions',a.permissions,'name',coalesce(p.display_name,'Participant')) order by p.display_name),'[]'::jsonb)
  into roster from public.cricket_room_members a join public.profiles p on p.id=a.user_id
  where a.room_id=p_id and (can_manage or (m.team is not null and a.team=m.team) or exists(select 1 from jsonb_each_text(coalesce(m.transferred_permissions,'{}')) d where d.value=a.user_id::text));
  if public.auction_has_room_permission(p_id,'auction_participants') then
    select coalesce(jsonb_agg(jsonb_build_object('user_id',a.user_id,'name',coalesce(p.display_name,'Participant'),'status',a.status,'created_at',a.created_at) order by a.created_at),'[]'::jsonb)
    into requests from public.cricket_room_requests a join public.profiles p on p.id=a.user_id where a.room_id=p_id and a.status='pending';
  end if;
  if m.team is not null then
    select jsonb_build_object('version',w.version,'data',w.data) into workspace from public.cricket_team_workspaces w where w.room_id=p_id and w.team=m.team;
  end if;
  return jsonb_build_object('room',case when public.auction_has_room_permission(p_id,'auction_participants') then to_jsonb(r) else to_jsonb(r)-'join_code'-'join_expires_at' end,
    'host',r.host=auth.uid() and public.auction_is_active(),'member',case when m.user_id is null then null else to_jsonb(m) end,
    'userId',auth.uid(),'roster',roster,'requests',requests,'workspace',workspace,'requestStatus',my_request,'serverTime',now());
end $$;

-- Shared, immutable helpers for bid limits and audit events.
create or replace function public.auction_team_squad(s jsonb,t text) returns jsonb
language sql immutable set search_path=public as $$
  select coalesce((s->'teams')->t->'retained','[]'::jsonb) ||
    (select coalesce(jsonb_agg(x),'[]'::jsonb) from jsonb_array_elements(coalesce(s->'sold','[]')) x where x->>'team'=t)
$$;
create or replace function public.auction_increment(s jsonb,bid bigint) returns bigint
language sql immutable set search_path=public as $$
  select case when s->>'mode'='ipl2027' or s->>'incrementMode'='slabs' then
    case when bid<100 then 5 when bid<200 then 10 when bid<500 then 20 when bid<1000 then 25 else 50 end
    else coalesce((s->>'increment')::bigint,1) end
$$;
create or replace function public.auction_max_bid(s jsonb,t text) returns bigint
language sql immutable set search_path=public as $$
  select greatest(0,coalesce(((s->'teams')->t->>'purse')::bigint,0) -
    greatest(0,coalesce((s->>'minSquad')::int,0)-jsonb_array_length(public.auction_team_squad(s,t))-1)
      *coalesce((s->>'reservePerSlot')::bigint,case when s->>'mode'='ipl2027' then 30 else 0 end))
$$;
create or replace function public.auction_audit(s jsonb,a text,details jsonb) returns jsonb
language sql volatile security definer set search_path=public as $$
  select jsonb_set(s,'{activity}',coalesce(s->'activity','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
    'action',a,'actor',coalesce((select display_name from public.profiles where id=auth.uid()),'Participant'),
    'at',clock_timestamp(),'details',coalesce(details,'{}'::jsonb))))
$$;

-- Validate both the imported pool and retained squads at the DB boundary.
-- Integer budget units avoid floating point discrepancies or negative purses.
create or replace function public.auction_validate_setup(p jsonb) returns void
language plpgsql set search_path=public as $$
declare mode_name text:=p->>'mode'; overseas_mode text:=p->>'overseasMode'; ms int; mn int; mo int; reserve bigint;
  entry record; player jsonb; names text[]:='{}'; team_name text; retained jsonb;
begin
  if coalesce(mode_name,'') not in ('ipl2027','custom') or jsonb_typeof(p->'teams') is distinct from 'object' or jsonb_typeof(p->'players') is distinct from 'array' then raise exception 'Invalid auction setup'; end if;
  if (select count(*) from jsonb_object_keys(p->'teams')) not between 2 and 32 or jsonb_array_length(p->'players') not between 1 and 1500 then raise exception 'Use 2–32 teams and 1–1500 available players'; end if;
  ms:=coalesce((p->>'maxSquad')::int,0); mn:=coalesce((p->>'minSquad')::int,0); mo:=coalesce((p->>'maxOverseas')::int,0);
  reserve:=coalesce((p->>'reservePerSlot')::bigint,0);
  if ms not between 1 and 1500 or mn not between 0 and ms or mo not between 0 and ms or reserve not between 0 and 1000000000000
    or coalesce((p->>'duration')::int,0) not between 10 and 600 or coalesce(p->>'unit','') not in ('rupees','lakhs','points')
    or coalesce(overseas_mode,'') not in ('disabled','unlimited','limited','local')
    or coalesce(p->>'incrementMode','') not in ('fixed','slabs') or coalesce((p->>'increment')::bigint,0) not between 1 and 1000000000000
    or (overseas_mode<>'disabled' and coalesce(length(trim(p->>'homeCountry')),0) not between 1 and 100) then raise exception 'Invalid auction rules'; end if;
  for entry in select key,value from jsonb_each(p->'teams') loop
    team_name:=entry.key;
    if length(trim(team_name)) not between 1 and 60 or team_name<>trim(team_name) or jsonb_typeof(entry.value) is distinct from 'object'
      or coalesce((entry.value->>'purse')::bigint,0) not between 1 and 1000000000000
      or (coalesce(entry.value->>'logo_url','')<>'' and ((entry.value->>'logo_url') !~* '^https://' or length(entry.value->>'logo_url')>500)) then raise exception 'Invalid team or budget'; end if;
    retained:=coalesce(entry.value->'retained','[]');
    if jsonb_typeof(retained) is distinct from 'array' or jsonb_array_length(retained)>ms then raise exception 'Retained squad exceeds limits'; end if;
    if overseas_mode in ('local','limited') and (select count(*) from jsonb_array_elements(retained) x where coalesce((x->>'overseas')::boolean,false))> (case when overseas_mode='local' then 0 else mo end) then raise exception 'Retained squad exceeds overseas limit'; end if;
    if (entry.value->>'purse')::bigint < greatest(0,mn-jsonb_array_length(retained))*reserve then raise exception 'Team purse cannot cover its minimum squad reserve'; end if;
    for player in select value from jsonb_array_elements(retained) loop
      if coalesce(length(trim(player->>'name')),0) not between 1 and 150 or lower(trim(player->>'name'))=any(names)
        or coalesce((player->>'price')::bigint,-1) not between 0 and 1000000000000
        or (overseas_mode<>'disabled' and jsonb_typeof(player->'overseas') is distinct from 'boolean') then raise exception 'Invalid or duplicate retained player'; end if;
      names:=array_append(names,lower(trim(player->>'name')));
    end loop;
  end loop;
  if (select count(distinct lower(key)) from jsonb_object_keys(p->'teams') key)<>(select count(*) from jsonb_object_keys(p->'teams')) then raise exception 'Duplicate team names'; end if;
  for player in select value from jsonb_array_elements(p->'players') loop
    if coalesce(length(trim(player->>'name')),0) not between 1 and 150 or lower(trim(player->>'name'))=any(names)
      or (coalesce(player->>'photo_url','')<>'' and ((player->>'photo_url') !~* '^https://' or length(player->>'photo_url')>500))
      or coalesce((player->>'base')::bigint,0) not between 1 and 1000000000000
      or upper(coalesce(player->>'role','')) not in ('BATTER','BOWLER','WICKETKEEPER','ALL-ROUNDER')
      or (overseas_mode<>'disabled' and jsonb_typeof(player->'overseas') is distinct from 'boolean')
      or (overseas_mode='local' and coalesce((player->>'overseas')::boolean,false)) then raise exception 'Invalid, duplicate or ineligible player: %',player->>'name'; end if;
    names:=array_append(names,lower(trim(player->>'name')));
  end loop;
end $$;

-- The room row is locked before every mutation. Stale clients cannot overwrite
-- bids, permissions, a sale or a correction that another participant just made.
create or replace function public.manage_cricket_room(p_id uuid,p_version bigint,p_action text,p jsonb)
returns bigint language plpgsql security definer set search_path=public as $$
declare r public.cricket_rooms%rowtype; m public.cricket_room_members%rowtype; target public.cricket_room_members%rowtype;
  s jsonb; lot jsonb; team_name text; target_team text; role_name text; uid uuid; perms text[]; requested text[]; allowed text[];
  act_permission text; stage_name text; mode_name text; overseas_mode text; duration integer; remaining integer;
  amount bigint; purse bigint; minimum bigint; squad jsonb; last_bid jsonb; lot_bids jsonb; idx int;
  host_user boolean; target_player jsonb; last_sale jsonb; old_team jsonb; corrected jsonb; details jsonb:='{}';
  all_auction_permissions text[]:=array['auction_setup','auction_conduct','auction_players','auction_participants','auction_correct','auction_announce','auction_finish','auction_delegate'];
  all_team_permissions text[]:=array['bid','strategy','lineup','team_staff','team_delegate'];
begin
  if not public.auction_is_active() then raise exception 'Active account required'; end if;
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>1500000 then raise exception 'Invalid room payload'; end if;
  select * into r from public.cricket_rooms where id=p_id for update;
  if not found or not public.auction_can_read_room(p_id) then raise exception 'Room not found or access denied'; end if;
  if p_version is null or r.version<>p_version then raise exception 'Room changed; refresh and retry'; end if;
  select * into m from public.cricket_room_members where room_id=p_id and user_id=auth.uid();
  host_user:=r.host=auth.uid(); s:=r.state;
  perms:=case when host_user then all_auction_permissions else coalesce(m.permissions,'{}') end;

  -- Tournament behaviour remains compatible; scorers are restricted to results.
  if r.kind='tournament' then
    if p_action='assign' and host_user then
      uid:=(p->>'user_id')::uuid;
      if uid=r.host or p->>'role'<>'scorer' or not exists(select 1 from public.profiles where id=uid and is_active) then raise exception 'Invalid scorer'; end if;
      insert into public.cricket_room_members(room_id,user_id,role,team,permissions) values(p_id,uid,'scorer',null,'{}')
      on conflict(room_id,user_id) do update set role='scorer',team=null,permissions='{}';
    elsif p_action='save' and host_user then s:=p;
    else raise exception 'Tournament host required'; end if;
    update public.cricket_rooms set state=s,version=version+1 where id=p_id returning version into p_version;
    return p_version;
  end if;

  -- Backwards compatible defaults for rooms created with migration 0014.
  stage_name:=coalesce(s->>'stage',case when s->'teams'='{}'::jsonb or s->'teams' is null then 'draft' else 'live' end);
  mode_name:=coalesce(s->>'mode','custom'); duration:=coalesce((s->>'duration')::int,120);
  overseas_mode:=coalesce(s->>'overseasMode','limited');
  s:=s||jsonb_build_object('stage',stage_name,'overseasMode',overseas_mode,'unit',coalesce(s->>'unit','lakhs'),
    'incrementMode',coalesce(s->>'incrementMode','slabs'),'resetTimer',coalesce((s->>'resetTimer')::boolean,true),
    'recallEnabled',coalesce((s->>'recallEnabled')::boolean,true),'passed',coalesce(s->'passed','[]'),
    'lotBids',coalesce(s->'lotBids','[]'),'readyTeams',coalesce(s->'readyTeams','[]'));
  lot:=coalesce(s->'lot','null'::jsonb);
  -- An existing in-flight lot from 0014 has no per-lot bid stack. Preserve its
  -- accepted leader as a non-reversible baseline when adding subsequent bids.
  if lot<>'null'::jsonb and s->>'leader' is not null and jsonb_array_length(s->'lotBids')=0 then
    s:=jsonb_set(s,'{lotBids}',jsonb_build_array(jsonb_build_object('player',lot->>'name','team',s->>'leader','amount',(s->>'bid')::bigint,'at',clock_timestamp(),'legacy',true)));
  end if;


  -- Membership approval and role assignment. Assistants may manage ordinary
  -- participants, but only the host can create or change an auction-side role.
  if p_action in ('assign','reject','remove','renew_invite') then
    if not ('auction_participants'=any(perms)) or (not host_user and m.team is not null) then raise exception 'Participant management permission required'; end if;
    if p_action='renew_invite' then
      remaining:=coalesce((p->>'hours')::int,168);
      if remaining not between 1 and 720 then raise exception 'Invalid invitation expiry'; end if;
      update public.cricket_rooms set join_code=upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),join_expires_at=now()+make_interval(hours=>remaining) where id=p_id;
      details:=jsonb_build_object('hours',remaining);
    else
      uid:=(p->>'user_id')::uuid;
      if uid is null or uid=r.host or not exists(select 1 from public.profiles where id=uid and is_active) then raise exception 'Invalid participant'; end if;
      select * into target from public.cricket_room_members where room_id=p_id and user_id=uid;
      if not host_user and target.role in ('co-auctioneer','auction-staff') then raise exception 'Only the host manages auction-side roles'; end if;
      if p_action='assign' then
        role_name:=p->>'role'; target_team:=nullif(trim(p->>'team'),'');
        if role_name in ('co-auctioneer','auction-staff') then
          if not host_user then raise exception 'Only the host assigns auction staff'; end if; target_team:=null;
        elsif role_name='spectator' then target_team:=null;
        elsif role_name in ('owner','co-owner','head-coach','assistant-coach','analyst','manager') then
          if target_team is null or not coalesce(s->'teams' ? target_team,false) then raise exception 'Choose an existing team'; end if;
          if stage_name='live' and target.team is not null and target.team<>target_team then raise exception 'Cannot move a participant between teams during a live auction'; end if;
        else raise exception 'Invalid participant role'; end if;
        -- Preserve explicitly delegated rights on re-saving the same assignment.
        requested:=case when target.role=role_name and target.team is not distinct from target_team then target.permissions else public.auction_role_permissions(role_name) end;
        insert into public.cricket_room_members(room_id,user_id,role,team,permissions) values(p_id,uid,role_name,target_team,requested)
        on conflict(room_id,user_id) do update set role=excluded.role,team=excluded.team,permissions=excluded.permissions,
          transferred_permissions=case when cricket_room_members.role=excluded.role and cricket_room_members.team is not distinct from excluded.team then cricket_room_members.transferred_permissions else '{}'::jsonb end;
        insert into public.cricket_room_requests(room_id,user_id,status) values(p_id,uid,'approved') on conflict(room_id,user_id) do update set status='approved';
        if target_team is not null then insert into public.cricket_team_workspaces(room_id,team) values(p_id,target_team) on conflict do nothing; end if;
        details:=jsonb_build_object('participant',uid,'role',role_name,'team',target_team);
      else
        if p_action='remove' then delete from public.cricket_room_members where room_id=p_id and user_id=uid;
        elsif target.user_id is not null then raise exception 'Remove an approved member instead'; end if;
        insert into public.cricket_room_requests(room_id,user_id,status) values(p_id,uid,'rejected') on conflict(room_id,user_id) do update set status='rejected';
        details:=jsonb_build_object('participant',uid);
      end if;
    end if;

  -- Grant/transfer/revoke only rights the sender currently holds. Team rights
  -- cannot cross team boundaries; auction staff cannot acquire team rights.
  -- The original host always retains emergency recovery authority.
  elsif p_action='delegate' then
    if p->>'operation'='reclaim' then
      uid:=(p->>'user_id')::uuid;
      if host_user or uid is null or uid=auth.uid() or jsonb_typeof(p->'permissions') is distinct from 'array' then raise exception 'Invalid reclaim request'; end if;
      select coalesce(array_agg(distinct x),'{}') into requested from jsonb_array_elements_text(p->'permissions') x;
      if cardinality(requested)<1 or exists(select 1 from unnest(requested) x where m.transferred_permissions->>x is distinct from uid::text) then raise exception 'Only your own transferred permissions can be reclaimed'; end if;
      select * into target from public.cricket_room_members where room_id=p_id and user_id=uid for update;
      if found and (target.team is distinct from m.team or (m.team is null and target.role not in ('co-auctioneer','auction-staff'))) then raise exception 'Recipient changed roles; ask the host to recover your powers'; end if;
      if found and not requested<@target.permissions then raise exception 'Recipient no longer holds those rights; ask the host to recover them'; end if;
      update public.cricket_room_members set permissions=array(select x from unnest(permissions) x where not x=any(requested)) where room_id=p_id and user_id=uid;
      update public.cricket_room_members set permissions=array(select distinct x from unnest(permissions||requested) x order by x),
        transferred_permissions=transferred_permissions-requested where room_id=p_id and user_id=auth.uid();
      details:=jsonb_build_object('participant',uid,'permissions',requested,'operation','reclaim','team',m.team);
    else
    uid:=(p->>'user_id')::uuid; role_name:=p->>'operation';
    if uid is null or uid=auth.uid() or coalesce(role_name,'') not in ('grant','transfer','revoke') or jsonb_typeof(p->'permissions') is distinct from 'array' then raise exception 'Invalid delegation'; end if;
    select * into target from public.cricket_room_members where room_id=p_id and user_id=uid for update;
    if not found or not exists(select 1 from public.profiles where id=uid and is_active) then raise exception 'Participant not found'; end if;
    select coalesce(array_agg(distinct x),'{}') into requested from jsonb_array_elements_text(p->'permissions') x;
    if cardinality(requested)<1 then raise exception 'Select permissions'; end if;
    if target.team is not null then
      allowed:=all_team_permissions;
      if not host_user and (m.team is distinct from target.team or not ('team_delegate'=any(perms)) or not requested<@perms) then raise exception 'You may delegate only your own team permissions'; end if;
    elsif target.role in ('co-auctioneer','auction-staff') then
      allowed:=all_auction_permissions;
      if not host_user and (m.team is not null or not ('auction_delegate'=any(perms)) or not requested<@perms) then raise exception 'Auction delegation permission required'; end if;
    else raise exception 'Assign an auction or team role first'; end if;
    if not requested<@allowed then raise exception 'Invalid permission for this role'; end if;
    -- A transfer is exclusive: do not create overlapping transfer receipts for
    -- a capability the recipient already holds. Ordinary grants may be shared.
    if role_name='transfer' and not host_user and requested && target.permissions then raise exception 'Recipient already has a selected permission; select only missing rights'; end if;
    if role_name='revoke' then
      update public.cricket_room_members set permissions=array(select x from unnest(permissions) x where not x=any(requested)) where room_id=p_id and user_id=uid;
    else
      update public.cricket_room_members set permissions=array(select distinct x from unnest(permissions||requested) x order by x) where room_id=p_id and user_id=uid;
      if role_name='transfer' and not host_user then
        update public.cricket_room_members set permissions=array(select x from unnest(permissions) x where not x=any(requested)),
          transferred_permissions=transferred_permissions||(select jsonb_object_agg(x,uid::text) from unnest(requested) x)
          where room_id=p_id and user_id=auth.uid();
      end if;
    end if;
    details:=jsonb_build_object('participant',uid,'permissions',requested,'operation',role_name,'team',target.team);
    end if;
  elsif p_action='team_role' then
    if m.team is null or not ('team_staff'=any(perms)) then raise exception 'Team staff management permission required'; end if;
    uid:=(p->>'user_id')::uuid; role_name:=p->>'role';
    if uid=auth.uid() or role_name not in ('co-owner','assistant-coach','analyst','manager') then raise exception 'Invalid staff role'; end if;
    update public.cricket_room_members set role=role_name where room_id=p_id and user_id=uid and team=m.team and role not in ('owner','head-coach');
    if not found then raise exception 'Staff member not found'; end if;
    details:=jsonb_build_object('team',m.team,'participant',uid,'role',role_name);
  elsif p_action='ready' then
    if m.team is null or not ('bid'=any(perms) or 'team_staff'=any(perms) or 'team_delegate'=any(perms)) then raise exception 'Team leader required'; end if;
    s:=jsonb_set(s,'{readyTeams}',case when coalesce((p->>'ready')::boolean,true) then
      (select coalesce(jsonb_agg(distinct x),'[]') from jsonb_array_elements_text(s->'readyTeams'||jsonb_build_array(m.team)) x)
      else (s->'readyTeams')-m.team end);
    details:=jsonb_build_object('team',m.team,'ready',p->>'ready');
  elsif p_action='bid' then
    if m.team is null or not ('bid'=any(perms)) then raise exception 'Bidding permission required'; end if;
    if stage_name<>'live' or lot='null'::jsonb or coalesce((s->>'paused')::boolean,false) or s->>'deadline' is null
      or (s->>'deadline')::timestamptz<=clock_timestamp() then raise exception 'Bidding is closed or paused'; end if;
    team_name:=m.team; amount:=(p->>'amount')::bigint; purse:=((s->'teams')->team_name->>'purse')::bigint;
    minimum:=case when s->>'leader' is null then (lot->>'base')::bigint else (s->>'bid')::bigint+public.auction_increment(s,(s->>'bid')::bigint) end;
    squad:=public.auction_team_squad(s,team_name);
    if amount is null or amount<minimum or purse is null or amount>public.auction_max_bid(s,team_name) or s->>'leader'=team_name
      or jsonb_array_length(squad)>=coalesce((s->>'maxSquad')::int,25)
      or (overseas_mode='local' and coalesce((lot->>'overseas')::boolean,false))
      or (overseas_mode='limited' and coalesce((lot->>'overseas')::boolean,false) and
        (select count(*) from jsonb_array_elements(squad) x where coalesce((x->>'overseas')::boolean,false))>=coalesce((s->>'maxOverseas')::int,8))
      then raise exception 'Bid exceeds budget/reserve or squad restrictions, or is below the next valid bid'; end if;
    last_bid:=jsonb_build_object('player',lot->>'name','team',team_name,'amount',amount,'at',clock_timestamp(),'actor',coalesce((select display_name from public.profiles where id=auth.uid()),'Participant'));
    s:=s||jsonb_build_object('bid',amount,'leader',team_name,'passed',(s->'passed')-team_name,
      'history',coalesce(s->'history','[]')||jsonb_build_array(last_bid),'lotBids',s->'lotBids'||jsonb_build_array(last_bid),
      'deadline',case when (s->>'resetTimer')::boolean then to_jsonb(clock_timestamp()+make_interval(secs=>duration)) else s->'deadline' end);
    -- Bid history itself is the audit trail; avoid duplicating every bid event.
    update public.cricket_rooms set state=s,version=version+1 where id=p_id returning version into p_version;
    return p_version;
  elsif p_action='pass' then
    if m.team is null or not ('bid'=any(perms)) or stage_name<>'live' or lot='null'::jsonb then raise exception 'No eligible active lot'; end if;
    if s->>'leader'=m.team then raise exception 'Leading team cannot pass'; end if;
    s:=jsonb_set(s,'{passed}',case when coalesce((p->>'pass')::boolean,true) then
      (select coalesce(jsonb_agg(distinct x),'[]') from jsonb_array_elements_text(s->'passed'||jsonb_build_array(m.team)) x)
      else (s->'passed')-m.team end);
    details:=jsonb_build_object('team',m.team,'pass',p->>'pass');
  else
    -- Only trusted permission holders may conduct, edit, correct or finalise.
    act_permission:=case
      when p_action in ('setup','timer_settings') then 'auction_setup'
      when p_action in ('edit_player','add_player','remove_player') then 'auction_players'
      when p_action in ('undo_bid','undo_sale','cancel_lot') then 'auction_correct'
      when p_action='announce' then 'auction_announce'
      when p_action='finish' then 'auction_finish'
      else 'auction_conduct' end;
    if p_action='expire' then
      if not host_user and m.user_id is null then raise exception 'Participant required'; end if;
      if stage_name<>'live' or coalesce((s->>'paused')::boolean,false) or lot='null'::jsonb or s->>'deadline' is null or (s->>'deadline')::timestamptz>clock_timestamp() then raise exception 'Lot has not expired'; end if;
      p_action:=case when s->>'leader' is null then 'unsold' else 'sold' end;
    elsif not (act_permission=any(perms)) or (not host_user and m.team is not null) then raise exception 'Auction permission required: %',act_permission; end if;
    if stage_name='completed' and p_action<>'announce' then raise exception 'Auction is complete'; end if;
    if p_action='setup' then
      if stage_name not in ('draft','ready') or lot<>'null'::jsonb or jsonb_array_length(coalesce(s->'sold','[]'))>0 then raise exception 'Auction already started'; end if;
      if p->>'mode'='ipl2027' then
        p:=p||'{"unit":"lakhs","maxSquad":25,"minSquad":18,"overseasMode":"limited","maxOverseas":8,"homeCountry":"India","reservePerSlot":30,"incrementMode":"slabs","increment":5}'::jsonb;
      end if;
      perform public.auction_validate_setup(p);
      if exists(select 1 from public.cricket_room_members a where a.room_id=p_id and a.team is not null and not (p->'teams' ? a.team)) then raise exception 'Remove or reassign participants before replacing teams'; end if;
      delete from public.cricket_team_workspaces where room_id=p_id and not (p->'teams' ? team);
      select jsonb_object_agg(key,value||jsonb_build_object('startingPurse',(value->>'purse')::bigint)) into old_team from jsonb_each(p->'teams');
      s:=s||jsonb_build_object('teams',old_team,'players',p->'players','mode',p->>'mode','unit',p->>'unit','duration',(p->>'duration')::int,
        'maxSquad',(p->>'maxSquad')::int,'minSquad',(p->>'minSquad')::int,'maxOverseas',(p->>'maxOverseas')::int,
        'overseasMode',p->>'overseasMode','homeCountry',p->>'homeCountry','reservePerSlot',(p->>'reservePerSlot')::bigint,
        'incrementMode',p->>'incrementMode','increment',(p->>'increment')::bigint,'resetTimer',coalesce((p->>'resetTimer')::boolean,true),
        'recallEnabled',coalesce((p->>'recallEnabled')::boolean,true),'stage','ready','paused',false,'history','[]'::jsonb,'sold','[]'::jsonb,
        'unsold','[]'::jsonb,'skipped','[]'::jsonb,'recallRound',false,'lot',null,'leader',null,'bid',0,'lotBids','[]'::jsonb,'readyTeams','[]'::jsonb);
      details:=jsonb_build_object('mode',p->>'mode','players',jsonb_array_length(p->'players'));
    elsif p_action='start' then
      if stage_name<>'ready' then raise exception 'Configure the auction first'; end if;
      s:=s||'{"stage":"live","paused":false}'::jsonb;
    elsif p_action='announce' then
      if coalesce(length(trim(p->>'message')),0) not between 1 and 500 then raise exception 'Enter an announcement'; end if;
      s:=s||jsonb_build_object('announcement',jsonb_build_object('message',trim(p->>'message'),'at',clock_timestamp()));
      details:=jsonb_build_object('message',trim(p->>'message'));
    elsif p_action='timer_settings' then
      if lot<>'null'::jsonb then raise exception 'Change the timer between lots'; end if;
      duration:=coalesce((p->>'duration')::int,0);
      if duration not between 10 and 600 then raise exception 'Timer must be 10–600 seconds'; end if;
      s:=s||jsonb_build_object('duration',duration,'resetTimer',coalesce((p->>'resetTimer')::boolean,true));
      details:=jsonb_build_object('duration',duration);
    elsif p_action in ('add_player','edit_player','remove_player') then
      if mode_name='ipl2027' and p_action<>'edit_player' then raise exception 'IPL preset player pool is fixed'; end if;
      if stage_name not in ('ready','live') then raise exception 'Configure the auction first'; end if;
      idx:=null;
      if p_action<>'add_player' then
        select (ord-1)::int,x into idx,target_player from jsonb_array_elements(s->'players') with ordinality a(x,ord)
          where lower(x->>'name')=lower(p->>'name');
        if idx is null then raise exception 'Player is no longer available'; end if;
      end if;
      if p_action='remove_player' then
        if stage_name='live' then raise exception 'Defer a live-auction player instead'; end if;
        s:=jsonb_set(s,'{players}',(s->'players')-idx);
      elsif p_action='edit_player' then
        amount:=coalesce((p->>'base')::bigint,0);
        if amount not between 1 and 1000000000000 or coalesce(length(trim(p->>'set')),0) not between 1 and 80 then raise exception 'Invalid base price or set'; end if;
        if mode_name='ipl2027' and amount<>(target_player->>'base')::bigint then raise exception 'IPL preset base price is fixed'; end if;
        s:=jsonb_set(s,array['players',idx::text],target_player||jsonb_build_object('base',amount,'set',trim(p->>'set')));
      else
        if stage_name='live' then raise exception 'Player registrations close when auction begins'; end if;
        target_player:=p->'player';
        corrected:=s||jsonb_build_object('players',s->'players'||jsonb_build_array(target_player));
        perform public.auction_validate_setup(corrected);
        s:=jsonb_set(s,'{players}',corrected->'players');
      end if;
      details:=jsonb_build_object('player',coalesce(target_player->>'name',p->>'name'),'base',p->>'base','set',p->>'set');
    elsif stage_name<>'live' then raise exception 'Start the auction first';
    elsif p_action='pause' then
      if coalesce((s->>'paused')::boolean,false) then raise exception 'Already paused'; end if;
      if lot<>'null'::jsonb and (s->>'deadline')::timestamptz<=clock_timestamp() then raise exception 'Lot has expired'; end if;
      remaining:=case when lot='null'::jsonb then duration else greatest(1,ceil(extract(epoch from (s->>'deadline')::timestamptz-clock_timestamp()))::int) end;
      s:=s||jsonb_build_object('paused',true,'remainingSeconds',remaining,'deadline',null);
    elsif p_action='resume' then
      if not coalesce((s->>'paused')::boolean,false) then raise exception 'Auction is not paused'; end if;
      s:=s||jsonb_build_object('paused',false,'deadline',case when lot='null'::jsonb then null else clock_timestamp()+make_interval(secs=>coalesce((s->>'remainingSeconds')::int,duration)) end);
    elsif p_action='extend' then
      remaining:=coalesce((p->>'seconds')::int,0);
      if lot='null'::jsonb or remaining not between 1 and 120 then raise exception 'Choose 1–120 extra seconds for an active lot'; end if;
      if coalesce((s->>'paused')::boolean,false) then s:=jsonb_set(s,'{remainingSeconds}',to_jsonb(coalesce((s->>'remainingSeconds')::int,duration)+remaining));
      elsif (s->>'deadline')::timestamptz>clock_timestamp() then s:=jsonb_set(s,'{deadline}',to_jsonb((s->>'deadline')::timestamptz+make_interval(secs=>remaining)));
      else raise exception 'Lot has expired'; end if;
      details:=jsonb_build_object('seconds',remaining);
    elsif p_action in ('skip_set','skip_player') then
      if lot<>'null'::jsonb or coalesce((s->>'recallRound')::boolean,false) or not (s->>'recallEnabled')::boolean then raise exception 'Deferral is unavailable now'; end if;
      if coalesce(p->>'set',p->>'name','')='' then raise exception 'Choose a player or set'; end if;
      s:=s||jsonb_build_object('skipped',coalesce(s->'skipped','[]')||(select coalesce(jsonb_agg(x order by ord),'[]') from jsonb_array_elements(s->'players') with ordinality a(x,ord)
        where case when p_action='skip_set' then coalesce(nullif(x->>'set',''),'General')=p->>'set' else lower(x->>'name')=lower(p->>'name') end),
        'players',(select coalesce(jsonb_agg(x order by ord),'[]') from jsonb_array_elements(s->'players') with ordinality a(x,ord)
        where not (case when p_action='skip_set' then coalesce(nullif(x->>'set',''),'General')=p->>'set' else lower(x->>'name')=lower(p->>'name') end)));
      details:=p;
    elsif p_action='recall' then
      if lot<>'null'::jsonb or jsonb_array_length(s->'players')>0 or coalesce((s->>'recallRound')::boolean,false) or not (s->>'recallEnabled')::boolean then raise exception 'Recall is available only at the end of round one'; end if;
      if jsonb_array_length(coalesce(s->'skipped','[]')||coalesce(s->'unsold','[]'))=0 then raise exception 'No players to recall'; end if;
      s:=s||jsonb_build_object('players',coalesce(s->'skipped','[]')||coalesce(s->'unsold','[]'),'unsold','[]'::jsonb,'skipped','[]'::jsonb,'recallRound',true);
    elsif p_action='nominate' then
      if lot<>'null'::jsonb or coalesce((s->>'paused')::boolean,false) then raise exception 'Finish current lot or resume auction'; end if;
      if p->>'name' is not null then
        select (ord-1)::int,x into idx,lot from jsonb_array_elements(s->'players') with ordinality a(x,ord) where lower(x->>'name')=lower(p->>'name');
      else idx:=(p->>'index')::int; lot:=(s->'players')->idx; end if;
      if idx is null or idx<0 or lot is null then raise exception 'Player is no longer available'; end if;
      s:=s||jsonb_build_object('lot',lot,'players',(s->'players')-idx,'bid',0,'leader',null,'deadline',clock_timestamp()+make_interval(secs=>duration),'lotBids','[]'::jsonb,'passed','[]'::jsonb,'lastSale',null);
      details:=jsonb_build_object('player',lot->>'name');
    elsif p_action in ('sold','unsold') then
      if lot='null'::jsonb then raise exception 'No active lot'; end if;
      team_name:=s->>'leader'; amount:=coalesce((s->>'bid')::bigint,0);
      if p_action='sold' then
        if team_name is null or amount<1 then raise exception 'No valid bid'; end if;
        purse:=((s->'teams')->team_name->>'purse')::bigint;
        if purse is null or purse<amount then raise exception 'Insufficient purse'; end if;
        last_sale:=lot||jsonb_build_object('team',team_name,'price',amount);
        s:=jsonb_set(s,array['teams',team_name,'purse'],to_jsonb(purse-amount));
        s:=s||jsonb_build_object('sold',coalesce(s->'sold','[]')||jsonb_build_array(last_sale),'lastSale',last_sale);
      else
        if team_name is not null then raise exception 'Cannot mark a bid lot unsold'; end if;
        s:=s||jsonb_build_object('unsold',coalesce(s->'unsold','[]')||jsonb_build_array(lot),'lastSale',null);
      end if;
      details:=jsonb_build_object('player',lot->>'name','team',team_name,'amount',amount);
      s:=s||jsonb_build_object('lot',null,'bid',0,'leader',null,'deadline',null,'lotBids','[]'::jsonb,'passed','[]'::jsonb,
        'lastResult',jsonb_build_object('status',p_action,'player',lot->>'name','team',team_name,'amount',amount,'at',clock_timestamp()));
    elsif p_action in ('undo_bid','undo_sale','cancel_lot') then
      if not coalesce((s->>'paused')::boolean,false) then raise exception 'Pause the auction before making a correction'; end if;
      if coalesce(length(trim(p->>'reason')),0) not between 3 and 300 then raise exception 'Enter a correction reason'; end if;
      if p_action='undo_bid' then
        lot_bids:=s->'lotBids';
        if lot='null'::jsonb or jsonb_array_length(lot_bids)=0 then raise exception 'No reversible bid on this lot'; end if;
        last_bid:=lot_bids->-1;
        if coalesce((last_bid->>'legacy')::boolean,false) then raise exception 'This bid predates correction tracking'; end if;
        lot_bids:=lot_bids-(-1);
        s:=s||jsonb_build_object('lotBids',lot_bids,'bid',coalesce((lot_bids->-1->>'amount')::bigint,0),'leader',lot_bids->-1->>'team');
        details:=last_bid||jsonb_build_object('reason',trim(p->>'reason'));
      elsif p_action='undo_sale' then
        last_sale:=s->'lastSale';
        if lot<>'null'::jsonb or last_sale is null or last_sale='null'::jsonb or (s->'sold')->-1<>last_sale then raise exception 'Only the latest sale before the next nomination can be reversed'; end if;
        team_name:=last_sale->>'team'; amount:=(last_sale->>'price')::bigint;
        s:=jsonb_set(s,array['teams',team_name,'purse'],to_jsonb(((s->'teams')->team_name->>'purse')::bigint+amount));
        s:=s||jsonb_build_object('sold',(s->'sold')-(-1),'players',jsonb_build_array(last_sale-'team'-'price')||(s->'players'),'lastSale',null,
          'lastResult',jsonb_build_object('status','reversed','player',last_sale->>'name','at',clock_timestamp()));
        update public.cricket_team_workspaces set data=jsonb_set(data,'{lineup}',coalesce(data->'lineup','[]'::jsonb)-(last_sale->>'name')),version=version+1
        where room_id=p_id and team=team_name and coalesce(data->'lineup','[]'::jsonb) ? (last_sale->>'name');
        details:=last_sale||jsonb_build_object('reason',trim(p->>'reason'));
      else
        if lot='null'::jsonb then raise exception 'No current lot'; end if;
        s:=s||jsonb_build_object('players',jsonb_build_array(lot)||(s->'players'),'lot',null,'leader',null,'bid',0,'deadline',null,'lotBids','[]'::jsonb,'passed','[]'::jsonb);
        details:=jsonb_build_object('player',lot->>'name','reason',trim(p->>'reason'));
      end if;
    elsif p_action='finish' then
      if lot<>'null'::jsonb then raise exception 'Settle the current lot first'; end if;
      if (jsonb_array_length(s->'players')>0 or jsonb_array_length(coalesce(s->'skipped','[]'))>0 or
        exists(select 1 from jsonb_object_keys(s->'teams') k where jsonb_array_length(public.auction_team_squad(s,k))<coalesce((s->>'minSquad')::int,0)))
        and not coalesce((p->>'confirmIncomplete')::boolean,false) then raise exception 'Unfinished queue or minimum squad requirements; confirm incomplete finalisation'; end if;
      s:=s||jsonb_build_object('stage','completed','paused',false,'finishedAt',clock_timestamp(),'deadline',null);
      details:=jsonb_build_object('incompleteConfirmed',p->>'confirmIncomplete');
    else raise exception 'Unknown room action'; end if;
  end if;
  s:=public.auction_audit(s,p_action,details);
  update public.cricket_rooms set state=s,version=version+1 where id=p_id returning version into p_version;
  return p_version;
end $$;

-- Private team writes use a separate version. Strategy actions do not contend
-- with public bid versions; the room is locked first to validate eligibility.
create or replace function public.manage_cricket_team(p_id uuid,p_version bigint,p_action text,p jsonb)
returns bigint language plpgsql security definer set search_path=public as $$
declare r public.cricket_rooms%rowtype; m public.cricket_room_members%rowtype; w public.cricket_team_workspaces%rowtype;
  d jsonb; record_value jsonb; player_name text; amount bigint; player_pool jsonb;
begin
  if not public.auction_is_active() or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>50000 then raise exception 'Invalid team request'; end if;
  select * into r from public.cricket_rooms where id=p_id for share;
  select * into m from public.cricket_room_members where room_id=p_id and user_id=auth.uid();
  if r.kind is distinct from 'auction' or m.team is null or not coalesce(r.state->'teams' ? m.team,false) then raise exception 'Team membership required'; end if;
  insert into public.cricket_team_workspaces(room_id,team) values(p_id,m.team) on conflict do nothing;
  select * into w from public.cricket_team_workspaces where room_id=p_id and team=m.team for update;
  if w.version is distinct from p_version then raise exception 'Team workspace changed; refresh and retry'; end if;
  d:=w.data;
  if p_action='message' or p_action='suggest' then
    if coalesce(length(trim(p->>'message')),0) not between 1 and 500 then raise exception 'Enter a message'; end if;
    record_value:=jsonb_build_object('message',trim(p->>'message'),'author',coalesce((select display_name from public.profiles where id=auth.uid()),'Team member'),'at',clock_timestamp());
    if p_action='suggest' then
      if r.state->'lot' is null or r.state->'lot'='null'::jsonb then raise exception 'No active player'; end if;
      amount:=(p->>'amount')::bigint;
      if amount is null or amount<1 or amount>1000000000000 then raise exception 'Invalid suggested bid'; end if;
      record_value:=record_value||jsonb_build_object('player',(r.state->'lot')->>'name','amount',amount);
      d:=jsonb_set(d,'{suggestions}',(select coalesce(jsonb_agg(x order by ord),'[]') from jsonb_array_elements(coalesce(d->'suggestions','[]')||jsonb_build_array(record_value)) with ordinality a(x,ord) where ord>greatest(0,jsonb_array_length(coalesce(d->'suggestions','[]'))-199)));
    else
      d:=jsonb_set(d,'{messages}',(select coalesce(jsonb_agg(x order by ord),'[]') from jsonb_array_elements(coalesce(d->'messages','[]')||jsonb_build_array(record_value)) with ordinality a(x,ord) where ord>greatest(0,jsonb_array_length(coalesce(d->'messages','[]'))-199)));
    end if;
  elsif p_action='watch' then
    if not ('strategy'=any(m.permissions)) then raise exception 'Strategy permission required'; end if;
    player_name:=trim(p->>'player');
    player_pool:=coalesce(r.state->'players','[]')||coalesce(r.state->'sold','[]')||coalesce(r.state->'unsold','[]')||coalesce(r.state->'skipped','[]')||jsonb_build_array(r.state->'lot');
    if not exists(select 1 from jsonb_array_elements(player_pool) x where x->>'name'=player_name) then raise exception 'Player not found'; end if;
    d:=jsonb_set(d,'{watchlist}',(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(coalesce(d->'watchlist','[]')) x where x->>'player'<>player_name));
    if not coalesce((p->>'remove')::boolean,false) then
      amount:=coalesce((p->>'target')::bigint,0);
      if coalesce(p->>'priority','') not in ('high','medium','low') or amount not between 0 and 1000000000000 or jsonb_array_length(d->'watchlist')>=1500 then raise exception 'Invalid watchlist entry'; end if;
      d:=jsonb_set(d,'{watchlist}',d->'watchlist'||jsonb_build_array(jsonb_build_object('player',player_name,'priority',p->>'priority','target',amount)));
    end if;
  elsif p_action='lineup' then
    if not ('lineup'=any(m.permissions)) then raise exception 'Playing XI permission required'; end if;
    if jsonb_typeof(p->'players') is distinct from 'array' or jsonb_array_length(p->'players')>11 then raise exception 'Choose up to eleven squad members'; end if;
    if (select count(distinct x) from jsonb_array_elements_text(p->'players') x)<>jsonb_array_length(p->'players')
      or exists(select 1 from jsonb_array_elements_text(p->'players') name where not exists(select 1 from jsonb_array_elements(public.auction_team_squad(r.state,m.team)) x where x->>'name'=name)) then raise exception 'Only unique members of your squad may be selected'; end if;
    d:=jsonb_set(d,'{lineup}',p->'players');
  elsif p_action='allocations' then
    if not ('strategy'=any(m.permissions)) then raise exception 'Strategy permission required'; end if;
    if jsonb_typeof(p->'allocations') is distinct from 'object' or ((p->'allocations')-array['BATTER','BOWLER','WICKETKEEPER','ALL-ROUNDER'])<>'{}'::jsonb
       or exists(select 1 from jsonb_each_text(p->'allocations') a where coalesce(a.value::bigint,-1)<0)
       or (select coalesce(sum(a.value::bigint),0) from jsonb_each_text(p->'allocations') a)>coalesce(((r.state->'teams')->m.team->>'purse')::bigint,0) then raise exception 'Budget allocations exceed available purse'; end if;
    d:=jsonb_set(d,'{allocations}',p->'allocations');
  else raise exception 'Unknown team action'; end if;
  update public.cricket_team_workspaces set data=d,version=version+1 where room_id=p_id and team=m.team returning version into p_version;
  return p_version;
end $$;

-- The setup can be reused in another room. Save only before the auction begins;
-- this avoids accidentally turning a sold/retained squad into a new player pool.
create or replace function public.save_cricket_auction_template(p_id uuid,p_name text)
returns uuid language plpgsql security definer set search_path=public as $$
declare r public.cricket_rooms%rowtype; c jsonb; tid uuid;
begin
  if not public.auction_has_room_permission(p_id,'auction_setup') then raise exception 'Setup permission required'; end if;
  select * into r from public.cricket_rooms where id=p_id;
  if r.kind<>'auction' or r.state->>'stage'<>'ready' or coalesce(length(trim(p_name)),0) not between 1 and 100 then raise exception 'Save a configured, not-started auction'; end if;
  if (select count(*) from public.cricket_auction_templates where owner_id=auth.uid())>=30 then raise exception 'Template limit reached'; end if;
  c:=r.state - array['activity','announcement','history','stage','readyTeams','sold','unsold','skipped','recallRound','lot','leader','bid','lotBids','passed','lastResult','lastSale','deadline','paused'];
  insert into public.cricket_auction_templates(owner_id,name,config) values(auth.uid(),trim(p_name),c) returning id into tid;
  return tid;
end $$;

-- Expose only the permitted public entry points. Shared helper functions are
-- read-only or internal, and the tables cannot be mutated directly by clients.
revoke all on function public.auction_audit(jsonb,text,jsonb),public.auction_validate_setup(jsonb) from public,anon,authenticated;
revoke all on function public.create_cricket_room_v2(text,text,text,timestamptz,integer),
 public.join_cricket_room(text),public.list_my_cricket_rooms(),public.read_cricket_room_v2(uuid),
 public.manage_cricket_room(uuid,bigint,text,jsonb),public.manage_cricket_team(uuid,bigint,text,jsonb),
 public.save_cricket_auction_template(uuid,text) from public,anon,authenticated;
grant execute on function public.create_cricket_room_v2(text,text,text,timestamptz,integer),
 public.list_my_cricket_rooms(),public.manage_cricket_room(uuid,bigint,text,jsonb),
 public.manage_cricket_team(uuid,bigint,text,jsonb),public.save_cricket_auction_template(uuid,text) to authenticated;
grant execute on function public.join_cricket_room(text),public.read_cricket_room_v2(uuid) to anon,authenticated;

-- Supabase Realtime uses RLS. On installations without the publication, the
-- client keeps polling; no external API or scheduled worker is required.
do $$
declare n text;
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    foreach n in array array['cricket_rooms','cricket_room_members','cricket_room_requests','cricket_team_workspaces'] loop
      if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=n) then
        execute format('alter publication supabase_realtime add table public.%I',n);
      end if;
    end loop;
  end if;
end $$;
commit;
