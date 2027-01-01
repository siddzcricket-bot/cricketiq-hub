-- Mobile v1.2: shared quiz packs, casual friend challenges, daily player
-- puzzle, question reports and account-deletion requests.
begin;

-- Internal pool: answer keys never leave through the ranked/normal round API.
create function public.mobile_quiz_pool(p_filters jsonb, p_count int)
returns setof jsonb language sql volatile security definer set search_path=public as $$
  select jsonb_build_object('id',q.id,'text',q.question_text,'difficulty',q.difficulty,
    'category',coalesce(c.name,'General cricket'),'options',o.options,
    'correct',k.correct_option_id,'explanation',q.explanation)
  from quiz_questions q
  join quiz_answer_keys k on k.question_id=q.id
  left join quiz_categories c on c.id=q.category_id
  cross join lateral (
    select jsonb_agg(jsonb_build_object('id',id,'text',option_text) order by random()) options,
      count(*) n from quiz_options where question_id=q.id
  ) o
  where q.is_published and q.deleted_at is null and o.n=4
    and (coalesce(p_filters->>'subject','')='' or q.category_id::text=p_filters->>'subject')
    and (coalesce(p_filters->>'country','')='' or q.country_codes @> array[p_filters->>'country'])
    and (coalesce(p_filters->>'era','')='' or q.era=p_filters->>'era')
    and (coalesce(p_filters->>'format','')='' or q.format=p_filters->>'format')
    and (coalesce(p_filters->>'difficulty','')='' or q.difficulty=p_filters->>'difficulty')
    and case coalesce(p_filters->>'pack','')
      when '' then true
      when 'ipl' then concat_ws(' ',c.name,q.question_text) ~* '\m(ipl|indian premier league)\M'
      when 'world-cup' then concat_ws(' ',c.name,q.question_text) ~* '\m(world cup|world cups|world t20)\M'
      when 'women' then concat_ws(' ',c.name,q.question_text) ~* '\m(women|womens|women.s|wpl|female)\M'
      when 'eras' then q.era is not null
      when 'matches' then concat_ws(' ',c.name,q.question_text) ~* '\m(final|innings|match|matches|chase|series)\M'
      when 'records' then concat_ws(' ',c.name,q.question_text) ~* '\m(record|records|highest|most|fastest|first|leading)\M'
      when 'laws' then concat_ws(' ',c.name,q.question_text) ~* '\m(law|laws|rule|rules|umpire|umpiring|dismissal|equipment)\M'
      when 'grounds' then concat_ws(' ',c.name,q.question_text) ~* '\m(stadium|stadiums|ground|grounds|venue|venues)\M'
      else false end
  order by random() limit least(greatest(coalesce(p_count,10),1),30)
$$;
revoke all on function public.mobile_quiz_pool(jsonb,int) from public,anon,authenticated;

create function public.mobile_quiz_round(p_filters jsonb,p_count int)
returns jsonb language sql volatile security definer set search_path=public as $$
 select coalesce(jsonb_agg(q-'correct'-'explanation'),'[]') from mobile_quiz_pool(p_filters,least(p_count,20)) q
$$;
-- Return only distinct countries with a complete, published question; avoid
-- fetching the entire bank and its options on a mobile network.
create function public.mobile_quiz_countries()
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(code order by code),'[]') from (
   select distinct unnest(q.country_codes) code from quiz_questions q
   join quiz_answer_keys k on k.question_id=q.id
   where q.is_published and q.deleted_at is null
     and (select count(*) from quiz_options o where o.question_id=q.id)=4
 ) countries
$$;
revoke all on function public.mobile_quiz_countries() from public,anon,authenticated;
grant execute on function public.mobile_quiz_countries() to anon,authenticated;
-- Offline packs intentionally contain answers. They are revision-only and cannot
-- be submitted by the app to a leaderboard or counted toward competitive XP.
create function public.mobile_offline_pack(p_filters jsonb)
returns jsonb language sql volatile security definer set search_path=public as $$
 select coalesce(jsonb_agg(q),'[]') from mobile_quiz_pool(p_filters,30) q
$$;

create table public.mobile_friend_challenges(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 snapshot jsonb not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days'
);
create table public.mobile_friend_results(
 challenge_id uuid references public.mobile_friend_challenges(id) on delete cascade,
 user_id uuid references public.profiles(id) on delete cascade,
 score int not null check(score>=0), result jsonb not null,
 completed_at timestamptz not null default now(),
 primary key(challenge_id,user_id)
);
alter table public.mobile_friend_challenges enable row level security;
alter table public.mobile_friend_results enable row level security;
revoke all on public.mobile_friend_challenges,public.mobile_friend_results from public,anon,authenticated;

create function public.mobile_friend_create()
returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_snapshot jsonb;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 if (select count(*) from mobile_friend_challenges where owner_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'Daily challenge creation limit reached'; end if;
 select coalesce(jsonb_agg(q),'[]') into v_snapshot from mobile_quiz_pool('{}',10) q;
 if jsonb_array_length(v_snapshot)<5 then raise exception 'Not enough published questions'; end if;
 insert into mobile_friend_challenges(owner_id,snapshot) values(auth.uid(),v_snapshot) returning id into v_id;
 return v_id;
end $$;

create function public.mobile_friend_get(p_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; r jsonb;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 select * into c from mobile_friend_challenges where id=p_id and expires_at>now();
 if not found then raise exception 'Challenge unavailable or expired'; end if;
 select result into r from mobile_friend_results where challenge_id=p_id and user_id=auth.uid();
 return jsonb_build_object('id',c.id,'questions',(select jsonb_agg(q-'correct'-'explanation' order by ord) from jsonb_array_elements(c.snapshot) with ordinality as e(q,ord)),
 'result',r,'board',case when r is not null then (select coalesce(jsonb_agg(b),'[]') from (
   select coalesce(nullif(p.display_name,''),'Cricket fan') name, f.score,
     jsonb_array_length(c.snapshot) total, f.user_id=auth.uid() as me
   from mobile_friend_results f join profiles p on p.id=f.user_id where f.challenge_id=p_id
   order by f.score desc, f.completed_at limit 100)b) else '[]'::jsonb end);
end $$;

create function public.mobile_friend_finish(p_id uuid,p_answers bigint[])
returns jsonb language plpgsql security definer set search_path=public as $$
declare c mobile_friend_challenges%rowtype; q jsonb; n int:=0; v_score int:=0; a jsonb:='[]'; r jsonb;
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 select * into c from mobile_friend_challenges where id=p_id and expires_at>now();
 if not found then raise exception 'Challenge unavailable or expired'; end if;
 select result into r from mobile_friend_results where challenge_id=p_id and user_id=auth.uid();
 if found then return r; end if;
 if cardinality(p_answers) is distinct from jsonb_array_length(c.snapshot) then raise exception 'Answer every question'; end if;
 for q in select value from jsonb_array_elements(c.snapshot) loop
  n:=n+1;
  if p_answers[n] is null or not exists(select 1 from jsonb_array_elements(q->'options') o where (o->>'id')::bigint=p_answers[n]) then raise exception 'Invalid answer'; end if;
  if p_answers[n]=(q->>'correct')::bigint then v_score:=v_score+1; end if;
  a:=a||jsonb_build_array(jsonb_build_object('question',q->>'text','selected',p_answers[n],'correct',q->'correct','options',q->'options','explanation',q->>'explanation'));
 end loop;
 r:=jsonb_build_object('score',v_score,'total',n,'answers',a);
 insert into mobile_friend_results(challenge_id,user_id,score,result) values(p_id,auth.uid(),v_score,r) on conflict do nothing;
 select result into r from mobile_friend_results where challenge_id=p_id and user_id=auth.uid();
 return r;
end $$;

-- Persist a single puzzle per IST day, even if editors change the hint bank.
create table public.mobile_player_puzzles(day date primary key, answer text not null, clues jsonb not null);
alter table public.mobile_player_puzzles enable row level security;
revoke all on public.mobile_player_puzzles from public,anon,authenticated;
create function public.mobile_player_puzzle()
returns jsonb language plpgsql security definer set search_path=public as $$
declare d date:= (now() at time zone 'Asia/Kolkata')::date; p mobile_player_puzzles%rowtype; h guess_player_hints%rowtype; extra jsonb;
begin
 select * into p from mobile_player_puzzles where day=d;
 if not found then
   select * into h from guess_player_hints where is_published and deleted_at is null
     and position(lower(player_name) in lower(hint))=0 order by md5(d::text||id::text) limit 1;
   if not found then raise exception 'No player puzzle is available today'; end if;
   select coalesce(jsonb_agg(x.hint),'[]') into extra from (
    select hint from guess_player_hints where is_published and deleted_at is null
     and lower(player_name)=lower(h.player_name) and country=h.country and id<>h.id
     and position(lower(player_name) in lower(hint))=0 order by id limit 2)x;
   insert into mobile_player_puzzles values(d,h.player_name,
    jsonb_build_array(h.hint)||extra||jsonb_build_array('Era: '||h.era,'Role: '||h.role,'Team: '||h.country)) on conflict do nothing;
   select * into p from mobile_player_puzzles where day=d;
 end if;
 return jsonb_build_object('date',p.day,'count',jsonb_array_length(p.clues),'first',p.clues->0);
end $$;
create function public.mobile_player_clue(p_day date,p_index int)
returns text language sql stable security definer set search_path=public as $$
 select clues->>p_index from mobile_player_puzzles where day=p_day and p_index>=0 and p_index<jsonb_array_length(clues)
$$;
create function public.mobile_player_guess(p_day date,p_guess text,p_reveal boolean default false)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('correct',lower(btrim(answer))=lower(btrim(coalesce(p_guess,''))),
 'answer',case when p_reveal or lower(btrim(answer))=lower(btrim(coalesce(p_guess,''))) then answer else null end)
 from mobile_player_puzzles where day=p_day
$$;

create table public.mobile_question_reports(
 id bigint generated always as identity primary key,
 user_id uuid references public.profiles(id) on delete cascade not null,
 question_id bigint references public.quiz_questions(id) on delete cascade not null,
 reason text not null check(reason in ('Wrong answer','Unclear question','Outdated fact','Other')),
 note text not null default '' check(length(note)<=500),
 created_at timestamptz not null default now(),
 resolved_at timestamptz, unique(user_id,question_id)
);
alter table public.mobile_question_reports enable row level security;
revoke all on public.mobile_question_reports from public,anon,authenticated;
grant select on public.mobile_question_reports to authenticated;
create policy mobile_reports_admin_read on public.mobile_question_reports for select to authenticated using(public.is_admin());
create function public.mobile_report_question(p_question bigint,p_reason text,p_note text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from profiles where id=auth.uid() and is_active) then raise exception 'Sign in first'; end if;
 if not exists(select 1 from quiz_questions where id=p_question and is_published and deleted_at is null) then raise exception 'Question unavailable'; end if;
 if (select count(*) from mobile_question_reports where user_id=auth.uid() and created_at>now()-interval '1 day')>=20 then raise exception 'Daily report limit reached'; end if;
 insert into mobile_question_reports(user_id,question_id,reason,note) values(auth.uid(),p_question,p_reason,coalesce(p_note,''))
 on conflict(user_id,question_id) do nothing;
end $$;
create function public.mobile_resolve_report(p_id bigint)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 update mobile_question_reports set resolved_at=now() where id=p_id;
end $$;

-- Requests can be submitted by the same authenticated account from app or web.
-- Admin fulfils after reviewing the shared website account and associated content.
create table public.mobile_account_deletion_requests(
 user_id uuid primary key references public.profiles(id) on delete cascade,
 requested_at timestamptz not null default now()
);
alter table public.mobile_account_deletion_requests enable row level security;
revoke all on public.mobile_account_deletion_requests from public,anon,authenticated;
grant select on public.mobile_account_deletion_requests to authenticated;
create policy mobile_deletion_read on public.mobile_account_deletion_requests for select to authenticated using(user_id=auth.uid() or public.is_admin());
create function public.mobile_request_deletion()
returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 insert into mobile_account_deletion_requests(user_id) values(auth.uid()) on conflict do nothing;
end $$;
create function public.mobile_cancel_deletion()
returns void language sql security definer set search_path=public as $$
 delete from mobile_account_deletion_requests where user_id=auth.uid()
$$;
create function public.mobile_fulfill_deletion(p_user uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 perform 1 from mobile_account_deletion_requests where user_id=p_user for update;
 if not found then raise exception 'No deletion request'; end if;
 if exists(select 1 from profiles where id=p_user and role='admin') then raise exception 'Administrator accounts require separate review'; end if;
 -- The legacy room host FK is restrictive. Hosted rooms and child membership
 -- rows are deleted explicitly; remaining account references cascade/set null.
 delete from cricket_rooms where host=p_user;
 delete from auth.users where id=p_user;
 if not found then raise exception 'Account unavailable'; end if;
end $$;

revoke all on function public.mobile_quiz_round(jsonb,int),public.mobile_offline_pack(jsonb),public.mobile_player_puzzle(),public.mobile_player_clue(date,int),public.mobile_player_guess(date,text,boolean) from public,anon,authenticated;
grant execute on function public.mobile_quiz_round(jsonb,int),public.mobile_offline_pack(jsonb),public.mobile_player_puzzle(),public.mobile_player_clue(date,int),public.mobile_player_guess(date,text,boolean) to anon,authenticated;
revoke all on function public.mobile_friend_create(),public.mobile_friend_get(uuid),public.mobile_friend_finish(uuid,bigint[]),public.mobile_report_question(bigint,text,text),public.mobile_resolve_report(bigint),public.mobile_request_deletion(),public.mobile_cancel_deletion(),public.mobile_fulfill_deletion(uuid) from public,anon,authenticated;
grant execute on function public.mobile_friend_create(),public.mobile_friend_get(uuid),public.mobile_friend_finish(uuid,bigint[]),public.mobile_report_question(bigint,text,text),public.mobile_resolve_report(bigint),public.mobile_request_deletion(),public.mobile_cancel_deletion(),public.mobile_fulfill_deletion(uuid) to authenticated;
commit;
