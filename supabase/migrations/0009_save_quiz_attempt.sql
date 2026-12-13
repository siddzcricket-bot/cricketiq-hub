-- 0009_save_quiz_attempt.sql
-- Saves a finished quiz for the signed-in user. The score is calculated here from the
-- answer keys, never taken from the browser.

create or replace function public.save_quiz_attempt(
  p_answers jsonb,
  p_time_seconds int,
  p_mode text default 'standard'
)
returns table (out_attempt_id bigint, out_score int, out_total int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_total int;
  v_valid int;
  v_score int;
  v_attempt bigint;
  v_seconds int;
begin
  if v_user is null then
    raise exception 'Not signed in';
  end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Invalid answers';
  end if;

  v_total := jsonb_array_length(p_answers);
  if v_total < 1 or v_total > 20 then
    raise exception 'Invalid number of answers';
  end if;

  -- Count distinct, published questions and how many were answered correctly.
  with a as (
    select x.question_id, x.option_id
    from jsonb_to_recordset(p_answers) as x(question_id bigint, option_id bigint, time_ms int)
  )
  select
    count(distinct a.question_id),
    count(distinct a.question_id) filter (
      where a.option_id is not null and k.correct_option_id = a.option_id
    )
  into v_valid, v_score
  from a
  join public.quiz_questions q on q.id = a.question_id and q.is_published
  join public.quiz_answer_keys k on k.question_id = a.question_id;

  -- Every answer must be for a different, valid, published question.
  if v_valid <> v_total then
    raise exception 'Invalid or duplicate questions';
  end if;

  v_seconds := least(greatest(coalesce(p_time_seconds, 0), 0), v_total * 60);

  insert into public.quiz_attempts
    (user_id, mode, total_questions, score, time_taken_seconds, started_at, finished_at)
  values (
    v_user,
    coalesce(nullif(left(p_mode, 30), ''), 'standard'),
    v_total,
    v_score,
    v_seconds,
    now() - make_interval(secs => v_seconds),
    now()
  )
  returning id into v_attempt;

  insert into public.quiz_answers
    (attempt_id, question_id, selected_option_id, is_correct, time_taken_ms)
  select
    v_attempt,
    x.question_id,
    o.id,
    coalesce(k.correct_option_id = o.id, false),
    least(greatest(coalesce(x.time_ms, 0), 0), 60000)
  from jsonb_to_recordset(p_answers) as x(question_id bigint, option_id bigint, time_ms int)
  join public.quiz_answer_keys k on k.question_id = x.question_id
  left join public.quiz_options o on o.id = x.option_id and o.question_id = x.question_id;

  return query select v_attempt, v_score, v_total;
end;
$$;

-- Only signed-in users may save attempts
revoke execute on function public.save_quiz_attempt(jsonb, int, text) from public, anon;
grant execute on function public.save_quiz_attempt(jsonb, int, text) to authenticated;