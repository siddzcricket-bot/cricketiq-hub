-- Daily quiz snapshots and game reach. All public daily scores are computed
-- from the server's immutable answer snapshot, never submitted by the browser.
begin;
create table public.daily_challenges(
 challenge_date date primary key, category_id bigint references public.quiz_categories(id) on delete set null,
 difficulty text check(difficulty is null or difficulty in ('beginner','intermediate','advanced','expert','legend')),
 manual_ids bigint[] not null default '{}', snapshot jsonb, created_at timestamptz not null default now(),
 created_by uuid references public.profiles(id) on delete set null
);
create table public.daily_attempts(
 challenge_date date not null references public.daily_challenges(challenge_date) on delete restrict,
 user_id uuid not null references public.profiles(id) on delete cascade,
 started_at timestamptz not null default now(), finished_at timestamptz,
 score int, total int, answers jsonb,
 primary key(challenge_date,user_id)
);
create index daily_attempts_user_date on public.daily_attempts(user_id,challenge_date desc);
create table public.guess_round_events(
 round_id uuid primary key,user_id uuid not null references public.profiles(id) on delete cascade,
 mode text not null check(mode in ('random','country','era')), selection text not null, difficulty text not null,
 responses jsonb not null default '[]', correct int not null default 0,total int not null default 0,revealed int not null default 0, created_at timestamptz not null default now(),finished_at timestamptz
);
create index guess_round_events_date on public.guess_round_events(created_at desc);
alter table public.daily_challenges enable row level security;
alter table public.daily_attempts enable row level security;
alter table public.guess_round_events enable row level security;
-- Snapshots contain secret answer keys, so no direct table reads are granted.
revoke all on public.daily_challenges,public.daily_attempts,public.guess_round_events from public,anon,authenticated;
create function public.cricket_ist_day() returns date language sql stable set search_path=public as $$select (now() at time zone 'Asia/Kolkata')::date$$;

create function public.admin_daily_schedule(p_date date,p_category bigint,p_difficulty text,p_ids bigint[]) returns void
language plpgsql security definer set search_path=public as $$
declare d public.daily_challenges%rowtype;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if p_date<public.cricket_ist_day() or p_date>public.cricket_ist_day()+365 or (p_difficulty is not null and p_difficulty not in ('beginner','intermediate','advanced','expert','legend')) then raise exception 'Choose a date today through the next 365 days and valid difficulty'; end if;
 if coalesce(cardinality(p_ids),0) not in (0,10) then raise exception 'Manual challenge needs exactly ten question IDs'; end if;
 if cardinality(p_ids)=10 and (select count(*) from public.quiz_questions q join public.quiz_answer_keys k on k.question_id=q.id where q.id=any(p_ids) and q.is_published and q.deleted_at is null and (select count(*) from public.quiz_options o where o.question_id=q.id)=4)<>10 then raise exception 'Manual IDs must be ten distinct published questions with four options'; end if;
 perform pg_advisory_xact_lock(87021,p_date-'2000-01-01'::date);
 select * into d from public.daily_challenges where challenge_date=p_date;
 if d.snapshot is not null then raise exception 'This challenge is already live; its questions are locked'; end if;
 insert into public.daily_challenges(challenge_date,category_id,difficulty,manual_ids,created_by) values(p_date,p_category,p_difficulty,coalesce(p_ids,'{}'),auth.uid())
 on conflict(challenge_date) do update set category_id=excluded.category_id,difficulty=excluded.difficulty,manual_ids=excluded.manual_ids,created_by=excluded.created_by;
end $$;

create function public.daily_materialize(p_date date) returns jsonb
language plpgsql security definer set search_path=public as $$
declare d public.daily_challenges%rowtype; questions jsonb;
begin
 perform pg_advisory_xact_lock(87021,p_date-'2000-01-01'::date);
 insert into public.daily_challenges(challenge_date) values(p_date) on conflict do nothing;
 select * into d from public.daily_challenges where challenge_date=p_date;
 if d.snapshot is not null then return d.snapshot; end if;
 -- Prioritize questions not used in recent challenges, then a stable day-based
 -- hash. Manual selection is respected and does not expose an answer key.
 select coalesce(jsonb_agg(to_jsonb(q) order by q.position),'[]') into questions from (
  select q.id,q.question_text as question,q.explanation,k.correct_option_id as correct,
   (select jsonb_agg(jsonb_build_object('id',o.id,'text',o.option_text) order by md5(o.id::text||p_date::text)) from public.quiz_options o where o.question_id=q.id) as options,
   row_number() over(order by case when cardinality(d.manual_ids)>0 then array_position(d.manual_ids,q.id) else null end,
    exists(select 1 from public.daily_challenges x where x.challenge_date between p_date-30 and p_date-1 and x.snapshot @> jsonb_build_array(jsonb_build_object('id',q.id))),
    md5(q.id::text||p_date::text)) position
  from public.quiz_questions q join public.quiz_answer_keys k on k.question_id=q.id
  where q.is_published and q.deleted_at is null and (select count(*) from public.quiz_options o where o.question_id=q.id)=4
    and (case when cardinality(d.manual_ids)>0 then q.id=any(d.manual_ids) else (d.category_id is null or q.category_id=d.category_id) and (d.difficulty is null or q.difficulty=d.difficulty) end)
  order by position limit 10
 )q;
 -- An empty bank stays unlocked so adding questions can make it available today.
 if cardinality(d.manual_ids)>0 and jsonb_array_length(questions)<>10 then return '[]'::jsonb; end if;
 if jsonb_array_length(questions)>0 then update public.daily_challenges set snapshot=questions where challenge_date=p_date; end if;
 return questions;
end $$;

create function public.daily_get() returns jsonb language plpgsql security definer set search_path=public as $$
declare d date:=public.cricket_ist_day(); questions jsonb; attempt public.daily_attempts%rowtype;
begin
 questions:=public.daily_materialize(d);
 if auth.uid() is not null and jsonb_array_length(questions)>0 then
  insert into public.daily_attempts(challenge_date,user_id) values(d,auth.uid()) on conflict do nothing;
  select * into attempt from public.daily_attempts where challenge_date=d and user_id=auth.uid();
 end if;
 return jsonb_build_object('date',d,'questions',(select coalesce(jsonb_agg(x-'correct'-'explanation' order by (x->>'position')::int),'[]') from jsonb_array_elements(questions)x),
 'result',case when attempt.finished_at is not null then jsonb_build_object('score',attempt.score,'total',attempt.total,'answers',attempt.answers) else null end);
end $$;

create function public.daily_finish(p_date date,p_answers bigint[]) returns jsonb language plpgsql security definer set search_path=public as $$
declare q jsonb; v_total int; v_score int:=0; n int:=0; reviewed jsonb:='[]'; a public.daily_attempts%rowtype;
begin
 if p_date<>public.cricket_ist_day() then raise exception 'The daily challenge has changed. Start today’s challenge.'; end if;
 select snapshot into q from public.daily_challenges where challenge_date=p_date;
 if q is null or jsonb_array_length(q)=0 or cardinality(p_answers) is distinct from jsonb_array_length(q) then raise exception 'Answer every question in today’s challenge'; end if;
 if auth.uid() is not null then
  select * into a from public.daily_attempts where challenge_date=p_date and user_id=auth.uid() for update;
  if not found then raise exception 'Start today’s challenge first'; end if;
  if a.finished_at is not null then return jsonb_build_object('score',a.score,'total',a.total,'answers',a.answers); end if;
 end if;
 v_total:=jsonb_array_length(q);
 for q in select value from jsonb_array_elements(q) loop
  n:=n+1;
  if not exists(select 1 from jsonb_array_elements(q->'options')o where (o->>'id')::bigint=p_answers[n]) then raise exception 'Invalid answer option'; end if;
  if p_answers[n]=(q->>'correct')::bigint then v_score:=v_score+1; end if;
  reviewed:=reviewed||jsonb_build_array(jsonb_build_object('question',q->>'question','selected',p_answers[n],'correct',q->'correct','options',q->'options','explanation',q->>'explanation'));
 end loop;
 if auth.uid() is not null then update public.daily_attempts set score=v_score,total=v_total,answers=reviewed,finished_at=now() where challenge_date=p_date and user_id=auth.uid(); end if;
 return jsonb_build_object('score',v_score,'total',v_total,'answers',reviewed);
end $$;

create function public.daily_leaderboard(p_week boolean default false) returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(x),'[]') from (
 select coalesce(nullif(p.display_name,''),'Cricket fan') name,sum(a.score) score,sum(a.total) total,count(*) days
 from public.daily_attempts a join public.profiles p on p.id=a.user_id
 where a.finished_at is not null and a.challenge_date between case when p_week then date_trunc('week',public.cricket_ist_day()::timestamp)::date else public.cricket_ist_day() end and public.cricket_ist_day()
 group by p.id,p.display_name order by score desc,total asc,min(a.finished_at),p.id limit 20)x
$$;
create function public.daily_my_streak() returns int language sql stable security definer set search_path=public as $$
 with dates as (select challenge_date,row_number() over(order by challenge_date desc)::int n from public.daily_attempts where user_id=auth.uid() and finished_at is not null),
 start_day as (select max(challenge_date) d from dates)
 select case when (select d from start_day)<public.cricket_ist_day()-1 then 0 else count(*)::int end
 from dates,start_day where challenge_date=d-(n-1)
$$;

create function public.admin_daily_overview(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if p_to<p_from or p_to-p_from>366 then raise exception 'Invalid date range'; end if;
 return coalesce((select jsonb_agg(x order by x.challenge_date desc) from (
 select d.challenge_date,d.category_id,d.difficulty,d.manual_ids,d.snapshot is not null as locked,
 coalesce(jsonb_array_length(d.snapshot),0) question_count,count(a.user_id) participants,count(a.finished_at) completed,
 round(avg(a.score::numeric),2) average_score
 from public.daily_challenges d left join public.daily_attempts a on a.challenge_date=d.challenge_date
 where d.challenge_date between p_from and p_to group by d.challenge_date)x),'[]');
end $$;

-- Guess analytics are explicitly unverified client telemetry, not a leaderboard.
create function public.record_guess_start(p_id uuid,p_mode text,p_selection text,p_difficulty text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then return; end if;
 if p_mode not in ('random','country','era') or length(p_selection)>80 or p_difficulty not in ('','Easy','Medium','Hard') then raise exception 'Invalid game telemetry'; end if;
 insert into public.guess_round_events(round_id,user_id,mode,selection,difficulty)
 values(p_id,auth.uid(),p_mode,left(p_selection,80),p_difficulty) on conflict(round_id) do nothing;
end $$;


create function public.record_guess_round(p_id uuid,p_mode text,p_selection text,p_difficulty text,p_responses jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare n int; c int; r int;
begin
 if auth.uid() is null then return; end if;
 if p_mode not in ('random','country','era') or length(p_selection)>80 or p_difficulty not in ('','Easy','Medium','Hard')
 or jsonb_typeof(p_responses)<>'array' or jsonb_array_length(p_responses) not between 1 and 100 or octet_length(p_responses::text)>50000 then raise exception 'Invalid game telemetry'; end if;
 if exists(select 1 from jsonb_array_elements(p_responses)x where jsonb_typeof(x->'hintIds') is distinct from 'array' or jsonb_array_length(x->'hintIds')<>3 or (x->>'revealed')::int not between 1 and 3 or jsonb_typeof(x->'correct') is distinct from 'boolean') then raise exception 'Invalid response'; end if;
 select count(*),count(*) filter(where (x->>'correct')::boolean),sum((x->>'revealed')::int) into n,c,r from jsonb_array_elements(p_responses)x;
 insert into public.guess_round_events(round_id,user_id,mode,selection,difficulty,responses,correct,total,revealed,finished_at)
 values(p_id,auth.uid(),p_mode,left(p_selection,80),p_difficulty,p_responses,c,n,r,now())
 on conflict(round_id) do update set responses=excluded.responses,correct=excluded.correct,total=excluded.total,revealed=excluded.revealed,finished_at=now()
 where guess_round_events.user_id=auth.uid() and guess_round_events.finished_at is null;
end $$;

create function public.admin_game_analytics(p_from date,p_to date) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare a timestamptz; z timestamptz; result jsonb;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if p_to<p_from or p_to-p_from>366 then raise exception 'Invalid date range'; end if;
 a:=p_from::timestamp at time zone 'Asia/Kolkata';z:=(p_to+1)::timestamp at time zone 'Asia/Kolkata';
 select jsonb_build_object(
  'quizAttempts',(select count(*) from public.quiz_attempts where finished_at>=a and finished_at<z),
  'quizUsers',(select count(distinct user_id) from public.quiz_attempts where finished_at>=a and finished_at<z),
  'quizAccuracy',(select coalesce(round(100.0*sum(score)/nullif(sum(total_questions),0),1),0) from public.quiz_attempts where finished_at>=a and finished_at<z),
  'hardQuestions',(select coalesce(jsonb_agg(t),'[]') from (select q.id,q.question_text title,count(*) attempts,round(100.0*count(*) filter(where ans.is_correct)/count(*),1) accuracy from public.quiz_answers ans join public.quiz_attempts at on at.id=ans.attempt_id join public.quiz_questions q on q.id=ans.question_id where at.finished_at>=a and at.finished_at<z group by q.id having count(*)>=1 order by accuracy asc,attempts desc limit 30)t),
  'categories',(select coalesce(jsonb_agg(t),'[]') from (select coalesce(c.name,'Uncategorized') name,count(*) answers from public.quiz_answers ans join public.quiz_attempts at on at.id=ans.attempt_id join public.quiz_questions q on q.id=ans.question_id left join public.quiz_categories c on c.id=q.category_id where at.finished_at>=a and at.finished_at<z group by c.name order by answers desc limit 20)t),
  'guessStarted',(select count(*) from public.guess_round_events where created_at>=a and created_at<z),
  'guessRounds',(select count(*) from public.guess_round_events where created_at>=a and created_at<z and finished_at is not null),
  'guessUsers',(select count(distinct user_id) from public.guess_round_events where created_at>=a and created_at<z),
  'guessHints',(select coalesce(round(sum(revealed)::numeric/nullif(sum(total),0),2),0) from public.guess_round_events where created_at>=a and created_at<z),
  'guessAccuracy',(select coalesce(round(100.0*sum(correct)/nullif(sum(total),0),1),0) from public.guess_round_events where created_at>=a and created_at<z),
  'guessCategories',(select coalesce(jsonb_agg(t),'[]') from (select mode,selection,count(*) rounds from public.guess_round_events where created_at>=a and created_at<z group by mode,selection order by rounds desc limit 20)t),
  'guessPlayers',(select coalesce(jsonb_agg(t),'[]') from (select h.player_name name,h.country,count(*) answers,round(avg((x->>'revealed')::numeric),2) hints from public.guess_round_events g cross join lateral jsonb_array_elements(g.responses)x join public.guess_player_hints h on h.id=(x->'hintIds'->>0)::bigint where g.created_at>=a and g.created_at<z group by h.player_name,h.country order by answers desc limit 30)t),
  'dailyStarted',(select count(*) from public.daily_attempts where challenge_date between p_from and p_to),
  'dailyCompleted',(select count(*) from public.daily_attempts where challenge_date between p_from and p_to and finished_at is not null),
  'dailyUsers',(select count(distinct user_id) from public.daily_attempts where challenge_date between p_from and p_to)
 )into result;
 return result;
end $$;

revoke all on function public.cricket_ist_day(),public.daily_materialize(date),public.admin_daily_schedule(date,bigint,text,bigint[]),public.admin_daily_overview(date,date),public.admin_game_analytics(date,date),public.daily_get(),public.daily_finish(date,bigint[]),public.daily_leaderboard(boolean),public.daily_my_streak(),public.record_guess_start(uuid,text,text,text),public.record_guess_round(uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_daily_schedule(date,bigint,text,bigint[]),public.admin_daily_overview(date,date),public.admin_game_analytics(date,date),public.record_guess_start(uuid,text,text,text),public.record_guess_round(uuid,text,text,text,jsonb),public.daily_my_streak() to authenticated;
grant execute on function public.daily_get(),public.daily_finish(date,bigint[]),public.daily_leaderboard(boolean) to anon,authenticated;
commit;
