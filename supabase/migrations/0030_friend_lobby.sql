begin;
alter table public.mobile_friend_challenges add column started_at timestamptz;
alter table public.mobile_friend_challenges add column filters jsonb not null default '{}';
create table public.mobile_friend_members(
 challenge_id uuid references public.mobile_friend_challenges(id) on delete cascade,
 user_id uuid references public.profiles(id) on delete cascade,
 joined_at timestamptz not null default now(),
 primary key(challenge_id,user_id)
);
alter table public.mobile_friend_members enable row level security;
revoke all on public.mobile_friend_members from public,anon,authenticated;

create function public.friend_lobby_create(p_filters jsonb) returns text
language plpgsql security definer set search_path=public as $$
declare cid uuid; c text; n int;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 if (select count(*) from mobile_friend_challenges where owner_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'Daily challenge limit reached'; end if;
 insert into mobile_friend_challenges(owner_id,snapshot,filters) values(auth.uid(),'[]',coalesce(p_filters,'{}')) returning id into cid;
 for n in 1..30 loop
  c:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  begin update mobile_friend_challenges set code=c where id=cid;
   insert into mobile_friend_members values(cid,auth.uid(),now());
   return c;
  exception when unique_violation then null; end;
 end loop;
 raise exception 'Unable to create challenge';
end $$;

create function public.friend_lobby_join(p_code text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; members jsonb; result jsonb;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 select * into c from mobile_friend_challenges where code=upper(trim(p_code)) and expires_at>now() for update;
 if not found then raise exception 'Challenge unavailable or expired'; end if;
 if c.started_at is not null and not exists(select 1 from mobile_friend_members where challenge_id=c.id and user_id=auth.uid()) then raise exception 'Challenge already started'; end if;
 insert into mobile_friend_members(challenge_id,user_id) values(c.id,auth.uid()) on conflict do nothing;
 select coalesce(jsonb_agg(jsonb_build_object('name',coalesce(nullif(p.display_name,''),'Cricket fan'),'host',m.user_id=c.owner_id,'me',m.user_id=auth.uid()) order by m.joined_at),'[]') into members
 from mobile_friend_members m join profiles p on p.id=m.user_id where m.challenge_id=c.id;
 if c.started_at is not null then result:=public.mobile_friend_get(c.id); end if;
 return jsonb_build_object('id',c.code,'host',c.owner_id=auth.uid(),'started',c.started_at is not null,'members',members,'round',result,'filters',c.filters);
end $$;

create function public.friend_lobby_start(p_code text) returns void
language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; bank jsonb;
begin
 select * into c from mobile_friend_challenges where code=upper(trim(p_code)) and expires_at>now() for update;
 if not found or c.owner_id is distinct from auth.uid() then raise exception 'Only the host can start this challenge'; end if;
 if c.started_at is not null then return; end if;
 if (select count(*) from mobile_friend_members where challenge_id=c.id)<2 then raise exception 'Wait for at least one friend to join'; end if;
 select coalesce(jsonb_agg(q),'[]') into bank from public.mobile_quiz_pool(c.filters,10) q;
 if jsonb_array_length(bank)<5 then raise exception 'Not enough questions in this selection'; end if;
 update mobile_friend_challenges set snapshot=bank,started_at=now() where id=c.id;
end $$;
revoke all on function public.friend_lobby_create(jsonb),public.friend_lobby_join(text),public.friend_lobby_start(text) from public,anon;
grant execute on function public.friend_lobby_create(jsonb),public.friend_lobby_join(text),public.friend_lobby_start(text) to authenticated;
commit;
