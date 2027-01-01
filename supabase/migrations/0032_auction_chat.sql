-- Room-wide chat, separate from private team workspaces and bidding state.
-- All access uses checked RPCs; chat bans never change a participant's auction permissions.
begin;
create table public.auction_chat_threads (
  id uuid primary key default gen_random_uuid(),
  manual_id uuid unique references public.cricket_rooms(id) on delete cascade,
  auto_id uuid unique references public.ipl_auto_games(id) on delete cascade,
  check (num_nonnulls(manual_id,auto_id)=1)
);
create table public.auction_chat_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.auction_chat_threads(id) on delete cascade,
  sender uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 250),
  created_at timestamptz not null default clock_timestamp()
);
create index auction_chat_history_idx on public.auction_chat_messages(thread_id,id desc);
create index auction_chat_rate_idx on public.auction_chat_messages(thread_id,sender,created_at desc);
create table public.auction_chat_restrictions (
  thread_id uuid not null references public.auction_chat_threads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check(kind in ('mute','block')),
  expires_at timestamptz,
  primary key(thread_id,user_id)
);
create table public.auction_chat_moderation_log (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.auction_chat_threads(id) on delete cascade,
  actor uuid references public.profiles(id) on delete set null,
  target uuid references public.profiles(id) on delete set null,
  action text not null check(action in ('mute','block','restore')),
  expires_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
alter table public.auction_chat_threads enable row level security;
alter table public.auction_chat_messages enable row level security;
alter table public.auction_chat_restrictions enable row level security;
alter table public.auction_chat_moderation_log enable row level security;
revoke all on public.auction_chat_threads,public.auction_chat_messages,public.auction_chat_restrictions,public.auction_chat_moderation_log from public,anon,authenticated;

-- Only approved active room members can use chat. Human-led auction staff share
-- moderation rights; only the host can restrict other moderators.
create function public.auction_chat_roster(p_scope text,p_id uuid)
returns table(uid uuid,name text,host boolean,moderator boolean)
language sql stable security definer set search_path=public as $$
  select r.host,coalesce(p.display_name,'Auctioneer'),true,true
  from public.cricket_rooms r join public.profiles p on p.id=r.host
  where p_scope='manual' and r.id=p_id and r.kind='auction' and p.is_active
  union all
  select m.user_id,coalesce(p.display_name,'Participant'),false,
    m.team is null and m.role in ('co-auctioneer','auction-staff')
  from public.cricket_room_members m join public.cricket_rooms r on r.id=m.room_id
  join public.profiles p on p.id=m.user_id
  where p_scope='manual' and r.id=p_id and r.kind='auction' and m.user_id<>r.host and p.is_active
  union all
  select m.user_id,coalesce(p.display_name,'Participant'),m.user_id=g.host_id,m.user_id=g.host_id
  from public.ipl_auto_members m join public.ipl_auto_games g on g.id=m.game_id
  join public.profiles p on p.id=m.user_id
  where p_scope='automatic' and g.id=p_id and g.mode='multi' and p.is_active
$$;
create function public.auction_chat_thread(p_scope text,p_id uuid,p_create boolean)
returns uuid language plpgsql security definer set search_path=public as $$
declare t uuid;
begin
  if not exists(select 1 from public.auction_chat_roster(p_scope,p_id) r where r.uid=auth.uid()) then
    raise exception 'Auction chat is available to approved participants only';
  end if;
  if p_create then
    if p_scope='manual' then
      insert into public.auction_chat_threads(manual_id) values(p_id) on conflict(manual_id) do nothing;
    elsif p_scope='automatic' then
      insert into public.auction_chat_threads(auto_id) values(p_id) on conflict(auto_id) do nothing;
    end if;
  end if;
  select id into t from public.auction_chat_threads where
    (p_scope='manual' and manual_id=p_id) or (p_scope='automatic' and auto_id=p_id);
  return t;
end $$;
create function public.auction_chat_read(p_scope text,p_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare t uuid; actor record; restriction text; expires timestamptz; items jsonb:='[]'; people jsonb:='[]';
begin
  t:=public.auction_chat_thread(p_scope,p_id,false);
  select * into actor from public.auction_chat_roster(p_scope,p_id) r where r.uid=auth.uid();
  select kind,expires_at into restriction,expires from public.auction_chat_restrictions
    where thread_id=t and user_id=auth.uid() and (expires_at is null or expires_at>clock_timestamp());
  if restriction is distinct from 'block' then
    select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]') into items from (
      select m.id,coalesce(p.display_name,'Participant') as name,m.sender=auth.uid() as me,m.body,m.created_at
      from public.auction_chat_messages m join public.profiles p on p.id=m.sender
      where m.thread_id=t order by m.id desc limit 60
    ) q;
  end if;
  if actor.moderator and restriction is null then
    select coalesce(jsonb_agg(jsonb_build_object('id',r.uid,'name',r.name,'restriction',x.kind,'expiresAt',x.expires_at) order by r.name),'[]')
    into people from public.auction_chat_roster(p_scope,p_id) r
    left join public.auction_chat_restrictions x on x.thread_id=t and x.user_id=r.uid and (x.expires_at is null or x.expires_at>clock_timestamp())
    where r.uid<>auth.uid() and not r.host and (actor.host or not r.moderator);
  end if;
  return jsonb_build_object('messages',items,'restriction',restriction,'expiresAt',expires,'canModerate',actor.moderator and restriction is null,'members',people);
end $$;
create function public.auction_chat_send(p_scope text,p_id uuid,p_body text)
returns void language plpgsql security definer set search_path=public as $$
declare t uuid; body text:=trim(p_body);
begin
  if coalesce(char_length(body),0) not between 1 and 250 then raise exception 'Enter a message of 1–250 characters'; end if;
  t:=public.auction_chat_thread(p_scope,p_id,true);
  -- Serialise moderation and sends so a restriction takes effect immediately.
  perform 1 from public.auction_chat_threads where id=t for update;
  if exists(select 1 from public.auction_chat_restrictions where thread_id=t and user_id=auth.uid() and (expires_at is null or expires_at>clock_timestamp())) then
    raise exception 'Your auction chat access is restricted';
  end if;
  if (select count(*) from public.auction_chat_messages where thread_id=t and sender=auth.uid() and created_at>clock_timestamp()-interval '10 seconds')>=5 then
    raise exception 'Please wait before sending another message';
  end if;
  insert into public.auction_chat_messages(thread_id,sender,body) values(t,auth.uid(),body);
end $$;
create function public.auction_chat_moderate(p_scope text,p_id uuid,p_target uuid,p_action text,p_minutes integer default null)
returns void language plpgsql security definer set search_path=public as $$
declare t uuid; actor record; target record; expires timestamptz;
begin
  select * into actor from public.auction_chat_roster(p_scope,p_id) r where r.uid=auth.uid();
  select * into target from public.auction_chat_roster(p_scope,p_id) r where r.uid=p_target;
  if actor.uid is null or not actor.moderator or target.uid is null or target.host or p_target=auth.uid() or (target.moderator and not actor.host) then
    raise exception 'You cannot moderate this participant';
  end if;
  if p_action is null or p_action not in ('mute','block','restore') or (p_minutes is not null and p_minutes not in (5,15,60,1440)) then
    raise exception 'Invalid chat moderation setting';
  end if;
  t:=public.auction_chat_thread(p_scope,p_id,true);
  perform 1 from public.auction_chat_threads where id=t for update;
  if exists(select 1 from public.auction_chat_restrictions where thread_id=t and user_id=auth.uid() and (expires_at is null or expires_at>clock_timestamp())) then
    raise exception 'Your auction chat access is restricted';
  end if;
  if p_action='restore' then
    delete from public.auction_chat_restrictions where thread_id=t and user_id=p_target;
  else
    expires:=case when p_minutes is not null then clock_timestamp()+make_interval(mins=>p_minutes) end;
    insert into public.auction_chat_restrictions(thread_id,user_id,kind,expires_at) values(t,p_target,p_action,expires)
      on conflict(thread_id,user_id) do update set kind=excluded.kind,expires_at=excluded.expires_at;
  end if;
  insert into public.auction_chat_moderation_log(thread_id,actor,target,action,expires_at) values(t,auth.uid(),p_target,p_action,expires);
end $$;
revoke all on function public.auction_chat_roster(text,uuid),public.auction_chat_thread(text,uuid,boolean),public.auction_chat_read(text,uuid),public.auction_chat_send(text,uuid,text),public.auction_chat_moderate(text,uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.auction_chat_read(text,uuid),public.auction_chat_send(text,uuid,text),public.auction_chat_moderate(text,uuid,uuid,text,integer) to authenticated;
commit;
