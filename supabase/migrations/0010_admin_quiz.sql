-- Atomic admin-only quiz creation. Invoker permissions and existing RLS apply.
create or replace function public.admin_create_quiz(p jsonb)
returns bigint language plpgsql security invoker set search_path=public as $$
declare q bigint; o bigint; i integer;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if coalesce(trim(p->>'question'),'')='' or jsonb_typeof(p->'options') is distinct from 'array' or jsonb_array_length(p->'options')<>4 or coalesce((p->>'correct')::int,0) not between 1 and 4 then raise exception 'Invalid question'; end if;
 if exists(select 1 from jsonb_array_elements_text(p->'options') as t(v) where coalesce(trim(v),'')='') then raise exception 'Empty option'; end if;
 if (select count(distinct lower(trim(v))) from jsonb_array_elements_text(p->'options') as t(v))<>4 then raise exception 'Duplicate options'; end if;
 if exists(select 1 from quiz_questions where lower(trim(question_text))=lower(trim(p->>'question'))) then raise exception 'Duplicate question'; end if;
 insert into quiz_questions(question_text,explanation,category_id,era,format,difficulty,is_demo,is_published)
 values(trim(p->>'question'),coalesce(p->>'explanation',''),nullif(p->>'category_id','')::bigint,nullif(p->>'era',''),nullif(p->>'format',''),coalesce(p->>'difficulty','beginner'),false,coalesce((p->>'published')::boolean,false)) returning id into q;
 for i in 1..4 loop
 insert into quiz_options(question_id,option_text,option_order) values(q,p->'options'->>(i-1),i) returning id into o;
 if i=(p->>'correct')::int then insert into quiz_answer_keys values(q,o); end if;
 end loop;
 return q;
end; $$;
revoke all on function public.admin_create_quiz(jsonb) from public, anon;
grant execute on function public.admin_create_quiz(jsonb) to authenticated;
