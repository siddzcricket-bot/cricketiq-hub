-- 0008_submit_answer.sql
-- Checks one answer and returns the result plus the explanation.
-- p_option_id may be null (time ran out): the answer counts as incorrect.

create or replace function public.submit_answer(p_question_id bigint, p_option_id bigint)
returns table (is_correct boolean, correct_option_id bigint, explanation text)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(k.correct_option_id = p_option_id, false) as is_correct,
    k.correct_option_id,
    q.explanation
  from public.quiz_answer_keys k
  join public.quiz_questions q on q.id = k.question_id
  where k.question_id = p_question_id
    and q.is_published;
$$;

-- New functions need explicit permission, just like new tables
grant execute on function public.submit_answer(bigint, bigint) to anon, authenticated;