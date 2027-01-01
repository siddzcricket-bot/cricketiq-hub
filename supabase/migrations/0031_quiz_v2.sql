-- CricketIQ v2: shared game packs and private, authenticated friend rooms.
-- Run after 0028, 0029 and 0030. Anonymous Auth users are authenticated
-- identities, not unauthenticated callers; enable anonymous sign-ins in Supabase.
begin;
alter table public.mobile_friend_members add column if not exists status text not null default 'active'
 check(status in ('active','left','removed'));
alter table public.mobile_friend_members add column if not exists muted boolean not null default false;
alter table public.mobile_friend_challenges add column if not exists rematch_code text;
create table public.mobile_friend_chat (
 id bigint generated always as identity primary key,
 challenge_id uuid not null references public.mobile_friend_challenges(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 250),
 kind text not null check(kind in ('text','reaction')),
 created_at timestamptz not null default now()
);
create index mobile_friend_chat_room_idx on public.mobile_friend_chat(challenge_id,id desc);
create table public.mobile_friend_chat_reports (
 message_id bigint references public.mobile_friend_chat(id) on delete cascade,
 reporter_id uuid references public.profiles(id) on delete cascade,
 created_at timestamptz default now(), primary key(message_id,reporter_id)
);
alter table public.mobile_friend_chat enable row level security;
alter table public.mobile_friend_chat_reports enable row level security;
revoke all on public.mobile_friend_chat, public.mobile_friend_chat_reports from public,anon,authenticated;

-- Same published hints as the website. Only distinct player names form answers.
create function public.mobile_guess_pool(p_filters jsonb,p_count int)
returns setof jsonb language sql volatile security definer set search_path=public as $$
 select jsonb_build_object('id',-1000000000-h.id,'text',h.hint,'difficulty',h.difficulty,
 'category','Guess the Player · '||h.country,
 'clues',(select coalesce(jsonb_agg(hint),'[]') from (select distinct g.hint from guess_player_hints g where g.is_published and g.deleted_at is null and lower(g.player_name)=lower(h.player_name) and g.country=h.country and g.hint<>h.hint order by g.hint limit 2) hints),'correct',h.id,'explanation',coalesce(nullif(h.explanation,''),h.player_name||' · '||h.country),
 'options', o.options)
 from guess_player_hints h
 cross join lateral (
 select jsonb_agg(jsonb_build_object('id',d.id,'text',d.player_name) order by random()) options, count(*) n
 from (select h.id,h.player_name union all
  select x.id,x.player_name from (
   select p.id,p.player_name from (
    select distinct on (lower(player_name)) id, player_name from guess_player_hints
    where is_published and deleted_at is null and lower(player_name)<>lower(h.player_name)
    order by lower(player_name),id
   ) p order by random() limit 3
  ) x
 ) d
 ) o
 where h.is_published and h.deleted_at is null and o.n=4
 and (coalesce(p_filters->>'country','')='' or lower(h.country)=lower(p_filters->>'country'))
 and (coalesce(p_filters->>'era','')='' or lower(h.era)=lower(p_filters->>'era'))
 and (coalesce(p_filters->>'difficulty','')='' or lower(h.difficulty)=lower(p_filters->>'difficulty'))
 order by random() limit least(greatest(coalesce(p_count,10),1),30)
$$;
create function public.mobile_guess_pack(p_filters jsonb) returns jsonb
language sql volatile security definer set search_path=public as $$
 select coalesce(jsonb_agg(q),'[]') from mobile_guess_pool(p_filters,30) q
$$;
create function public.mobile_guess_filters() returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('countries',coalesce(jsonb_agg(distinct country),'[]'),'eras',coalesce(jsonb_agg(distinct era),'[]'))
 from guess_player_hints where is_published and deleted_at is null
$$;
create function public.mobile_guess_daily() returns jsonb language plpgsql volatile security definer set search_path=public as $$
declare puzzle jsonb; p mobile_player_puzzles%rowtype; options jsonb; n int;
begin
 puzzle:=mobile_player_puzzle();
 select * into p from mobile_player_puzzles where day=(puzzle->>'date')::date;
 if not found then raise exception 'Daily player unavailable'; end if;
 select jsonb_agg(jsonb_build_object('id',d.id,'text',d.player_name) order by md5(d.player_name||p.day::text)),count(*)
 into options,n from (
  select -1::bigint id,p.answer player_name union all
  select x.id,x.player_name from (
   select a.id,a.player_name from (select distinct on(lower(player_name)) id,player_name from guess_player_hints where is_published and deleted_at is null and lower(player_name)<>lower(p.answer) order by lower(player_name),id)a order by md5(a.player_name||p.day::text) limit 3
  )x
 )d;
 if n<4 then raise exception 'Not enough published players'; end if;
 return jsonb_build_object('id',-2000000000-(p.day-date '2000-01-01'),'text',p.clues->>0,'clues',p.clues-0,'difficulty','Daily','category','Daily Guess the Player','options',options,'correct',-1,'explanation',p.answer,'date',p.day);
end $$;
revoke all on function public.mobile_guess_daily() from public,anon,authenticated;
grant execute on function public.mobile_guess_daily() to anon,authenticated;
revoke all on function public.mobile_guess_pool(jsonb,int),public.mobile_guess_pack(jsonb),public.mobile_guess_filters() from public,anon,authenticated;
grant execute on function public.mobile_guess_pack(jsonb),public.mobile_guess_filters() to anon,authenticated;

create function public.friend_set_guest_name(p_name text) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or not coalesce((nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'is_anonymous')::boolean,false) then raise exception 'Guest session required'; end if;
 if char_length(trim(coalesce(p_name,''))) not between 2 and 30 or p_name ~ '[[:cntrl:]]' then raise exception 'Use a name of 2–30 characters'; end if;
 update profiles set display_name=trim(p_name) where id=auth.uid() and is_active;
end $$;

-- Legacy challenges keep their existing access; lobby rounds require membership
-- and cannot be fetched/submitted during the waiting or countdown phase.
alter function public.mobile_friend_get(uuid) rename to mobile_friend_get_legacy;
alter function public.mobile_friend_finish(uuid,bigint[]) rename to mobile_friend_finish_legacy;
revoke all on function public.mobile_friend_get_legacy(uuid),public.mobile_friend_finish_legacy(uuid,bigint[]) from public,anon,authenticated;
create function public.friend_room_id(p_code text) returns uuid language plpgsql stable security definer set search_path=public as $$
declare cid uuid;
begin
 select c.id into cid from mobile_friend_challenges c join mobile_friend_members m on m.challenge_id=c.id
 join profiles p on p.id=m.user_id
 where c.code=upper(trim(p_code)) and c.expires_at>now() and m.user_id=auth.uid() and m.status='active' and p.is_active;
 if cid is null then raise exception 'Room unavailable. Join the room first.'; end if;
 return cid;
end $$;
create function public.mobile_friend_get(p_id uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype;
begin
 select * into c from mobile_friend_challenges where id=p_id and expires_at>now();
 if not found then raise exception 'Challenge unavailable or expired'; end if;
 if exists(select 1 from mobile_friend_members where challenge_id=p_id) then
  perform friend_room_id(c.code);
  if c.started_at is null or c.started_at>now() then raise exception 'Waiting for the host'; end if;
 end if;
 return mobile_friend_get_legacy(p_id);
end $$;
create function public.mobile_friend_finish(p_id uuid,p_answers bigint[]) returns jsonb language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; q jsonb; n int:=0; v_score int:=0; a jsonb:='[]'; r jsonb;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 select * into c from mobile_friend_challenges where id=p_id and expires_at>now() for update;
 if not found then raise exception 'Challenge unavailable or expired'; end if;
 if not exists(select 1 from mobile_friend_members where challenge_id=p_id) then return mobile_friend_finish_legacy(p_id,p_answers); end if;
 perform friend_room_id(c.code);
 if c.started_at is null or c.started_at>now() then raise exception 'Waiting for the host'; end if;
 select result into r from mobile_friend_results where challenge_id=p_id and user_id=auth.uid();
 if found then return r; end if;
 if cardinality(p_answers) is distinct from jsonb_array_length(c.snapshot) then raise exception 'Answer every question'; end if;
 for q in select value from jsonb_array_elements(c.snapshot) loop
  n:=n+1;
  if p_answers[n] is not null and p_answers[n]<>0 and not exists(select 1 from jsonb_array_elements(q->'options') o where (o->>'id')::bigint=p_answers[n]) then raise exception 'Invalid answer'; end if;
  if p_answers[n]=(q->>'correct')::bigint then v_score:=v_score+1; end if;
  a:=a||jsonb_build_array(jsonb_build_object('question',q->>'text','selected',nullif(p_answers[n],0),'correct',q->'correct','options',q->'options','explanation',q->>'explanation'));
 end loop;
 r:=jsonb_build_object('score',v_score,'total',n,'answers',a);
 insert into mobile_friend_results(challenge_id,user_id,score,result) values(p_id,auth.uid(),v_score,r);
 return r;
end $$;

create or replace function public.friend_lobby_join(p_code text) returns jsonb
language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; member_state text;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 select * into c from mobile_friend_challenges where code=upper(trim(p_code)) and expires_at>now() for update;
 if not found then raise exception 'Challenge unavailable or expired'; end if;
 select status into member_state from mobile_friend_members where challenge_id=c.id and user_id=auth.uid();
 if member_state='removed' then raise exception 'You were removed from this room'; end if;
 if c.started_at is not null and member_state is distinct from 'active' then raise exception 'Challenge already started'; end if;
 if member_state is distinct from 'active' and (select count(*) from mobile_friend_members where challenge_id=c.id and status='active')>=12 then raise exception 'Room is full'; end if;
 insert into mobile_friend_members(challenge_id,user_id) values(c.id,auth.uid()) on conflict(challenge_id,user_id) do update set status='active';
 return friend_lobby_state(p_code);
end $$;
create function public.friend_lobby_state(p_code text) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; members jsonb; r jsonb; cid uuid;
begin
 cid:=friend_room_id(p_code);
 select * into c from mobile_friend_challenges where id=cid;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'name',coalesce(nullif(p.display_name,''),'Cricket fan'),'host',m.user_id=c.owner_id,'me',m.user_id=auth.uid(),'muted',m.muted,'finished',f.user_id is not null) order by m.joined_at),'[]') into members
 from mobile_friend_members m join profiles p on p.id=m.user_id left join mobile_friend_results f on f.challenge_id=m.challenge_id and f.user_id=m.user_id
 where m.challenge_id=cid and m.status='active';
 if c.started_at<=now() then r:=mobile_friend_get(cid); r:=jsonb_set(r,'{id}',to_jsonb(c.code)); end if;
 return jsonb_build_object('id',c.code,'host',c.owner_id=auth.uid(),'started',c.started_at is not null,'startsAt',c.started_at,'members',members,'round',r,'filters',c.filters,'rematchCode',c.rematch_code);
end $$;
create or replace function public.friend_lobby_start(p_code text) returns void
language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; bank jsonb; n int;
begin
 select * into c from mobile_friend_challenges where id=friend_room_id(p_code) for update;
 if c.owner_id is distinct from auth.uid() then raise exception 'Only the host can start this challenge'; end if;
 if c.started_at is not null then return; end if;
 if (select count(*) from mobile_friend_members where challenge_id=c.id and status='active')<2 then raise exception 'Wait for at least one friend to join'; end if;
 n:=case when c.filters->>'count' in ('5','10','15','20') then (c.filters->>'count')::int else 10 end;
 if c.filters->>'game'='guess' then select coalesce(jsonb_agg(q),'[]') into bank from mobile_guess_pool(c.filters,n) q;
 else select coalesce(jsonb_agg(q),'[]') into bank from mobile_quiz_pool(c.filters,n) q; end if;
 if jsonb_array_length(bank)<n then raise exception 'Not enough questions in this selection. Try a broader selection or smaller round.'; end if;
 update mobile_friend_challenges set snapshot=bank,started_at=now()+interval '3 seconds' where id=c.id;
end $$;
create function public.friend_lobby_leave(p_code text) returns void language plpgsql security definer set search_path=public as $$
declare cid uuid; c mobile_friend_challenges%rowtype; next_host uuid;
begin
 cid:=friend_room_id(p_code);
 select * into c from mobile_friend_challenges where id=cid for update;
 -- A started round remains resumable; only explicit departure from a waiting room changes membership.
 if c.started_at is not null then return; end if;
 update mobile_friend_members set status='left' where challenge_id=cid and user_id=auth.uid();
 if c.owner_id=auth.uid() then
  select user_id into next_host from mobile_friend_members where challenge_id=cid and status='active' order by joined_at limit 1;
  if next_host is null then update mobile_friend_challenges set expires_at=now() where id=cid;
  else update mobile_friend_challenges set owner_id=next_host where id=cid; end if;
 end if;
end $$;
create function public.friend_lobby_rematch(p_code text) returns text language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; new_code text;
begin
 select * into c from mobile_friend_challenges where id=friend_room_id(p_code) for update;
 if c.owner_id<>auth.uid() or c.started_at is null then raise exception 'Only the host can offer a rematch'; end if;
 if c.rematch_code is not null then return c.rematch_code; end if;
 new_code:=friend_lobby_create(c.filters);
 update mobile_friend_challenges set rematch_code=new_code where id=c.id;
 return new_code;
end $$;
create function public.friend_lobby_moderate(p_code text,p_user uuid,p_action text) returns void language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype;
begin
 select * into c from mobile_friend_challenges where id=friend_room_id(p_code);
 if c.owner_id<>auth.uid() or p_user=auth.uid() then raise exception 'Host action only'; end if;
 if p_action='remove' then update mobile_friend_members set status='removed' where challenge_id=c.id and user_id=p_user;
 elsif p_action in ('mute','unmute') then update mobile_friend_members set muted=(p_action='mute') where challenge_id=c.id and user_id=p_user;
 else raise exception 'Invalid action'; end if;
end $$;
create function public.friend_chat_list(p_code text) returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from (
 select m.id,coalesce(p.display_name,'Cricket fan') name,m.body,m.kind,m.created_at,m.user_id=auth.uid() as me
 from mobile_friend_chat m join profiles p on p.id=m.user_id
 where m.challenge_id=friend_room_id(p_code) order by m.id desc limit 50
 ) t
$$;
create function public.friend_chat_send(p_code text,p_body text,p_kind text) returns void language plpgsql security definer set search_path=public as $$
declare cid uuid;
begin
 cid:=friend_room_id(p_code);
 perform 1 from mobile_friend_members where challenge_id=cid and user_id=auth.uid() and not muted for update;
 if not found then raise exception 'The host has muted your chat'; end if;
 if char_length(trim(coalesce(p_body,''))) not between 1 and 250 or p_kind not in ('text','reaction') then raise exception 'Invalid message'; end if;
 if p_kind='reaction' and p_body not in ('👏','🔥','🏏','😂','😮','💪','Good luck!','Great shot!','Well played!') then raise exception 'Invalid reaction'; end if;
 if (select count(*) from mobile_friend_chat where challenge_id=cid and user_id=auth.uid() and created_at>now()-interval '10 seconds')>=5 then raise exception 'Slow down a little'; end if;
 insert into mobile_friend_chat(challenge_id,user_id,body,kind) values(cid,auth.uid(),trim(p_body),p_kind);
end $$;
create function public.friend_chat_report(p_code text,p_message bigint) returns void language plpgsql security definer set search_path=public as $$
declare cid uuid;
begin
 cid:=friend_room_id(p_code);
 if not exists(select 1 from mobile_friend_chat where id=p_message and challenge_id=cid and user_id<>auth.uid()) then raise exception 'Invalid message'; end if;
 insert into mobile_friend_chat_reports(message_id,reporter_id) values(p_message,auth.uid()) on conflict do nothing;
end $$;
create function public.friend_chat_admin_reports() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin only'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(t)),'[]') from (select m.id,m.body,m.kind,m.created_at,count(*) reports from mobile_friend_chat_reports r join mobile_friend_chat m on m.id=r.message_id group by m.id order by m.id desc limit 100)t);
end $$;
create function public.friend_chat_resolve(p_message bigint) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin only'; end if;
 delete from mobile_friend_chat_reports where message_id=p_message;
end $$;
revoke all on function public.friend_chat_resolve(bigint) from public,anon,authenticated;
grant execute on function public.friend_chat_resolve(bigint) to authenticated;
revoke all on function public.friend_room_id(text),public.friend_set_guest_name(text),public.mobile_friend_get(uuid),public.mobile_friend_finish(uuid,bigint[]),public.friend_lobby_state(text),public.friend_lobby_leave(text),public.friend_lobby_rematch(text),public.friend_lobby_moderate(text,uuid,text),public.friend_chat_list(text),public.friend_chat_send(text,text,text),public.friend_chat_report(text,bigint),public.friend_chat_admin_reports() from public,anon,authenticated;
grant execute on function public.friend_set_guest_name(text),public.mobile_friend_get(uuid),public.mobile_friend_finish(uuid,bigint[]),public.friend_lobby_state(text),public.friend_lobby_leave(text),public.friend_lobby_rematch(text),public.friend_lobby_moderate(text,uuid,text),public.friend_chat_list(text),public.friend_chat_send(text,text,text),public.friend_chat_report(text,bigint),public.friend_chat_admin_reports() to authenticated;
create or replace function public.mobile_friend_short_create() returns text language plpgsql security definer set search_path=public as $$
declare uid uuid; c text; attempt int;
begin
 uid:=public.mobile_friend_create();
 for attempt in 1..30 loop
  c:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
  begin update mobile_friend_challenges set code=c where id=uid; return c;
  exception when unique_violation then null; end;
 end loop;
 raise exception 'Unable to create challenge code';
end $$;

-- Anonymous room identities may not enter ranked attempts.
do $$
declare def text;
begin
 if to_regprocedure('public.daily_get()') is not null then
  def:=pg_get_functiondef('public.daily_get()'::regprocedure);
  execute replace(def,'auth.uid() is not null','auth.uid() is not null and not coalesce((nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''is_anonymous'')::boolean,false)');
 end if;
 if to_regprocedure('public.daily_finish(date,bigint[])') is not null then
  def:=pg_get_functiondef('public.daily_finish(date,bigint[])'::regprocedure);
  execute replace(def,'auth.uid() is not null','auth.uid() is not null and not coalesce((nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''is_anonymous'')::boolean,false)');
 end if;
 if to_regprocedure('public.save_quiz_attempt(jsonb,integer,text)') is not null then
  def:=pg_get_functiondef('public.save_quiz_attempt(jsonb,integer,text)'::regprocedure);
  execute replace(def,'if v_user is null then','if v_user is null or coalesce((nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb->>''is_anonymous'')::boolean,false) then');
 end if;
end $$;
commit;
