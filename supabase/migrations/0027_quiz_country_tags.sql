-- Country quizzes share the same published question bank. Do not match distractor
-- options: only the question and explanation are considered for automatic tagging.
begin;
create or replace function public.quiz_country_tags(question text, explanation text)
returns text[] language sql immutable set search_path=public as $$
  select coalesce(array_agg(code order by code), array[]::text[])
  from (values
    ('IN','india|indian|indians'),
    ('AU','australia|australian|australians'),
    ('EN','england|english'),
    ('PK','pakistan|pakistani|pakistanis'),
    ('NZ','new zealand|new zealander|black caps|blackcaps'),
    ('ZA','south africa|south african|proteas'),
    ('LK','sri lanka|sri lankan|ceylon'),
    ('WI','west indies|west indian|windies'),
    ('BD','bangladesh|bangladeshi'),
    ('AF','afghanistan|afghan'),
    ('ZW','zimbabwe|zimbabwean'),
    ('IE','ireland|irish'),
    ('NP','nepal|nepali|nepalese'),
    ('NL','netherlands|dutch'),
    ('SC','scotland|scottish'),
    ('US','united states|usa'),
    ('AE','united arab emirates|uae'),
    ('CA','canada|canadian'),
    ('OM','oman|omani')
  ) as teams(code, pattern)
  where concat(coalesce(question,''),' ',coalesce(explanation,'')) ~*
    ('\m(' || pattern || ')\M');
$$;
-- NULL = auto-tag, empty array = explicitly untagged. Generated tags also update
-- on future CSV imports and edits, without touching existing question IDs.
alter table public.quiz_questions add column if not exists country_override text[];
alter table public.quiz_questions drop constraint if exists quiz_country_override_valid;
alter table public.quiz_questions add constraint quiz_country_override_valid check (
  country_override is null or (
    array_position(country_override, null) is null and
    country_override <@ array['IN','AU','EN','PK','NZ','ZA','LK','WI','BD','AF','ZW','IE','NP','NL','SC','US','AE','CA','OM']::text[]
  )
);
alter table public.quiz_questions add column if not exists country_codes text[]
  generated always as (coalesce(country_override, public.quiz_country_tags(question_text, explanation))) stored;
create index if not exists quiz_country_codes_idx on public.quiz_questions using gin(country_codes);

-- Preserve the existing atomic question/answer save, with one extra optional
-- admin-only classification field. Old clients that omit it retain overrides.
create or replace function public.admin_save_managed_quiz(p_id bigint,p jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare qid bigint; tags text[];
begin
  if not public.is_admin() then raise exception 'Admin required'; end if;
  if p_id is null then
    qid:=public.admin_create_quiz(p);
    perform public.log_quiz_admin_activity('create',1,jsonb_build_object('question_id',qid));
  else
    perform 1 from public.quiz_questions where id=p_id and deleted_at is null for update;
    if not found then raise exception 'Question not found or in Trash'; end if;
    qid:=public.admin_update_quiz(p_id,p);
    perform public.log_quiz_admin_activity('update',1,jsonb_build_object('question_id',qid));
  end if;
  if p ? 'country_override' then
    if p->'country_override' = 'null'::jsonb then tags := null;
    elsif jsonb_typeof(p->'country_override') = 'array' then
      select coalesce(array_agg(distinct value),array[]::text[]) into tags
      from jsonb_array_elements_text(p->'country_override') as v(value);
    else raise exception 'Invalid country tags';
    end if;
    update public.quiz_questions set country_override=tags where id=qid;
  end if;
  return qid;
end;
$$;
revoke all on function public.admin_save_managed_quiz(bigint,jsonb) from public,anon;
grant execute on function public.admin_save_managed_quiz(bigint,jsonb) to authenticated;
commit;
