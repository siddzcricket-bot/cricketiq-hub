-- Quiz admin category counts and atomic editing.
-- Both functions use caller permissions and existing row-level security.
create or replace function public.admin_quiz_category_counts(
  p_published boolean default null,
  p_era text default null,
  p_format text default null,
  p_difficulty text default null,
  p_q text default null
)
returns table (category_id bigint, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select q.category_id, count(*)::bigint
  from public.quiz_questions q
  where public.is_admin()
    and (p_published is null or q.is_published = p_published)
    and (p_era is null or q.era = p_era)
    and (p_format is null or q.format = p_format)
    and (p_difficulty is null or q.difficulty = p_difficulty)
    and (p_q is null or q.question_text ilike '%' || p_q || '%')
  group by q.category_id;
$$;

revoke all on function public.admin_quiz_category_counts(boolean, text, text, text, text) from public, anon;
grant execute on function public.admin_quiz_category_counts(boolean, text, text, text, text) to authenticated;

create or replace function public.admin_update_quiz(p_id bigint, p jsonb)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  option_id bigint;
  correct_id bigint;
  i integer;
begin
  if not public.is_admin() then
    raise exception 'Admin required';
  end if;

  -- Lock the question while changing its answer options and answer key.
  perform 1 from public.quiz_questions where id = p_id for update;
  if not found then
    raise exception 'Question not found';
  end if;

  if coalesce(trim(p->>'question'), '') = '' or coalesce(trim(p->>'explanation'), '') = ''
    or jsonb_typeof(p->'options') is distinct from 'array' then
    raise exception 'Invalid question';
  end if;

  if jsonb_array_length(p->'options') <> 4 or coalesce((p->>'correct')::int, 0) not between 1 and 4
    or exists (select 1 from jsonb_array_elements_text(p->'options') as t(v) where coalesce(trim(v), '') = '')
    or (select count(distinct lower(trim(v))) from jsonb_array_elements_text(p->'options') as t(v)) <> 4 then
    raise exception 'Enter four distinct options and a valid correct answer';
  end if;

  if exists (
    select 1 from public.quiz_questions
    where id <> p_id and lower(trim(question_text)) = lower(trim(p->>'question'))
  ) then
    raise exception 'Duplicate question';
  end if;

  update public.quiz_questions
  set question_text = trim(p->>'question'),
      explanation = trim(p->>'explanation'),
      category_id = nullif(p->>'category_id', '')::bigint,
      era = nullif(p->>'era', ''),
      format = nullif(p->>'format', ''),
      difficulty = coalesce(p->>'difficulty', 'beginner'),
      is_published = coalesce((p->>'published')::boolean, false),
      updated_at = now()
  where id = p_id;

  -- Preserve existing option IDs and stored attempt references; fill any missing
  -- positions without deleting answer history.
  for i in 1..4 loop
    insert into public.quiz_options (question_id, option_text, option_order)
    values (p_id, trim(p->'options'->>(i - 1)), i)
    on conflict (question_id, option_order)
    do update set option_text = excluded.option_text
    returning id into option_id;
    if i = (p->>'correct')::int then
      correct_id := option_id;
    end if;
  end loop;

  insert into public.quiz_answer_keys (question_id, correct_option_id)
  values (p_id, correct_id)
  on conflict (question_id) do update set correct_option_id = excluded.correct_option_id;

  return p_id;
end;
$$;

revoke all on function public.admin_update_quiz(bigint, jsonb) from public, anon;
grant execute on function public.admin_update_quiz(bigint, jsonb) to authenticated;
