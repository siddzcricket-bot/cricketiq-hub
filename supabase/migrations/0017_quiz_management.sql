-- Question-bank lifecycle, import tracking and admin activity.
-- Existing questions remain active and retain their original creation timestamps.
begin;

create table if not exists public.quiz_import_batches (
  id bigint generated always as identity primary key,
  session_key uuid not null unique,
  file_name text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_by_name text,
  total_rows integer not null check (total_rows between 1 and 20000),
  valid_rows integer not null check (valid_rows between 1 and total_rows),
  publish_immediately boolean not null,
  imported_count integer not null default 0,
  failed_count integer not null default 0,
  invalid_count integer not null default 0,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  cancelled_at timestamptz
);

alter table public.quiz_questions
  add column if not exists import_batch_id bigint references public.quiz_import_batches(id) on delete set null,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.profiles(id) on delete set null;

-- The old public policies already require is_published. This invariant also
-- prevents an old client or direct admin update from publishing a trashed row.
alter table public.quiz_questions
  drop constraint if exists quiz_questions_trash_unpublished;
alter table public.quiz_questions
  add constraint quiz_questions_trash_unpublished check (deleted_at is null or not is_published);

-- Prevent accidental cascades into saved quiz history, including direct SQL
-- deletion of a question. Trash remains reversible, regardless of usage.
alter table public.quiz_answers drop constraint if exists quiz_answers_question_id_fkey;
alter table public.quiz_answers add constraint quiz_answers_question_id_fkey
  foreign key (question_id) references public.quiz_questions(id) on delete restrict;
create index if not exists quiz_answers_question_idx on public.quiz_answers(question_id);
create index if not exists quiz_questions_import_batch_idx on public.quiz_questions(import_batch_id);
create index if not exists quiz_questions_added_idx on public.quiz_questions(created_at desc, id);
create index if not exists quiz_questions_trash_idx on public.quiz_questions(deleted_at, id);
create index if not exists quiz_questions_normalized_text_idx on public.quiz_questions using hash (lower(trim(question_text)));

create table if not exists public.quiz_import_rows (
  batch_id bigint not null references public.quiz_import_batches(id) on delete cascade,
  csv_line integer not null check (csv_line > 0),
  question_text text not null,
  question_id bigint references public.quiz_questions(id) on delete set null,
  outcome text not null check (outcome in ('imported','failed','invalid')),
  message text not null,
  created_at timestamptz not null default now(),
  primary key (batch_id, csv_line)
);

create table if not exists public.quiz_admin_activity (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  affected_count bigint not null default 0,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists quiz_admin_activity_date_idx on public.quiz_admin_activity(created_at desc, id desc);

alter table public.quiz_import_batches enable row level security;
alter table public.quiz_import_rows enable row level security;
alter table public.quiz_admin_activity enable row level security;
drop policy if exists "Admin reads quiz import batches" on public.quiz_import_batches;
create policy "Admin reads quiz import batches" on public.quiz_import_batches for select using (public.is_admin());
drop policy if exists "Admin reads quiz import rows" on public.quiz_import_rows;
create policy "Admin reads quiz import rows" on public.quiz_import_rows for select using (public.is_admin());
drop policy if exists "Admin reads quiz activity" on public.quiz_admin_activity;
create policy "Admin reads quiz activity" on public.quiz_admin_activity for select using (public.is_admin());
revoke all on public.quiz_import_batches,public.quiz_import_rows,public.quiz_admin_activity from public,anon,authenticated;
grant select on public.quiz_import_batches,public.quiz_import_rows,public.quiz_admin_activity to authenticated;

-- Protect original timestamps and prohibit deleting active questions. The
-- restrictive foreign key is the final safeguard against concurrent attempts.
create or replace function public.guard_quiz_question_lifecycle()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.deleted_at is null then
      raise exception 'Move the question to Trash before permanent deletion';
    end if;
    return old;
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'Question creation time cannot be changed';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_quiz_question_lifecycle_trigger on public.quiz_questions;
create trigger guard_quiz_question_lifecycle_trigger before update or delete on public.quiz_questions
for each row execute function public.guard_quiz_question_lifecycle();

-- Internal, append-only audit writer. No direct execute permission is granted
-- to clients; admin RPCs write their log in the same database transaction.
create or replace function public.log_quiz_admin_activity(p_action text,p_count bigint,p_details jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.quiz_admin_activity(actor_id,actor_name,action,affected_count,details)
  values(auth.uid(),(select display_name from public.profiles where id=auth.uid()),
         p_action,p_count,coalesce(p_details,'{}'::jsonb));
$$;
revoke all on function public.log_quiz_admin_activity(text,bigint,jsonb) from public,anon,authenticated;

-- Shared predicate for filtered admin management and category counts. Filters
-- are canonical values from the application, never SQL fragments.
create or replace function public.quiz_management_matches(q public.quiz_questions,p jsonb)
returns boolean language sql stable set search_path = public as $$
  select
    (case p->>'view' when 'trash' then q.deleted_at is not null when 'bank' then q.deleted_at is null else false end)
    and (coalesce(p->>'status','all')='all' or q.is_published=(p->>'status'='published'))
    and (coalesce(p->>'category','')='' or
         (p->>'category'='none' and q.category_id is null) or q.category_id::text=p->>'category')
    and (coalesce(p->>'era','')='' or q.era=p->>'era')
    and (coalesce(p->>'format','')='' or q.format=p->>'format')
    and (coalesce(p->>'difficulty','')='' or q.difficulty=p->>'difficulty')
    and (coalesce(p->>'q','')='' or q.question_text ilike '%'||(p->>'q')||'%')
    and (coalesce(p->>'batch','')='' or (p->>'batch'='none' and q.import_batch_id is null) or q.import_batch_id::text=p->>'batch')
    and (p->>'from' is null or q.created_at >= (p->>'from')::timestamptz)
    and (p->>'to' is null or q.created_at < (p->>'to')::timestamptz)
$$;
revoke all on function public.quiz_management_matches(public.quiz_questions,jsonb) from public,anon,authenticated;

create or replace function public.admin_quiz_management_counts(p_filters jsonb)
returns table(category_id bigint,total bigint)
language sql stable security definer set search_path = public as $$
  select q.category_id,count(*)::bigint from public.quiz_questions q
  where public.is_admin() and public.quiz_management_matches(q,p_filters - 'category')
  group by q.category_id;
$$;
revoke all on function public.admin_quiz_management_counts(jsonb) from public,anon;
grant execute on function public.admin_quiz_management_counts(jsonb) to authenticated;

-- The new app uses one atomic RPC for single, selected and all-filtered actions.
-- Explicit scope and expected count guard against unexpectedly broad changes.
create or replace function public.admin_manage_quiz_questions(
  p_action text,p_filters jsonb,p_scope text,p_ids bigint[],p_expected integer,p_changes jsonb default '{}'::jsonb
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  target_ids bigint[];
  actual integer;
  affected integer := 0;
  blocked integer := 0;
  batch_row public.quiz_import_batches%rowtype;
begin
  if not public.is_admin() then raise exception 'Admin required'; end if;
  if jsonb_typeof(p_filters) is distinct from 'object' or
     coalesce(p_filters->>'view','') not in ('bank','trash') or
     coalesce(p_filters->>'status','') not in ('all','draft','published') or
     coalesce(p_action,'') not in ('publish','unpublish','trash','restore','purge','edit') or
     coalesce(p_scope,'') not in ('selected','matching') or coalesce(p_expected,0)<1
     then raise exception 'Invalid management request'; end if;
  if (p_scope='selected' and (coalesce(cardinality(p_ids),0)<1 or cardinality(p_ids)>20 or cardinality(p_ids)<>p_expected))
     or (p_scope='matching' and coalesce(cardinality(p_ids),0)<>0) then
    raise exception 'Invalid selection';
  end if;
  if (p_filters->>'view'='trash') is distinct from (p_action in ('restore','purge')) then
    raise exception 'Invalid action for this question view';
  end if;
  if p_filters->>'from' is not null and p_filters->>'to' is not null
     and (p_filters->>'from')::timestamptz >= (p_filters->>'to')::timestamptz then
    raise exception 'Invalid date range';
  end if;

  -- Stop an active batch before moving all its matching questions to Trash.
  -- The row lock serializes this check against any in-flight import chunk.
  if p_action='trash' and p_scope='matching' and coalesce(p_filters->>'batch','') ~ '^[1-9][0-9]*$' then
    select * into batch_row from public.quiz_import_batches where id=(p_filters->>'batch')::bigint for update;
    if found and batch_row.completed_at is null and batch_row.cancelled_at is null then
      raise exception 'Stop the running import from Import History before deleting its questions';
    end if;
  end if;

  -- Lock precisely the rows being acted on, then capture their IDs. The count
  -- must still match the user's selection before any mutation can proceed.
  select coalesce(array_agg(t.id order by t.id),'{}'::bigint[]) into target_ids from (
    select q.id from public.quiz_questions q
    where public.quiz_management_matches(q,p_filters)
      and (p_scope='matching' or q.id=any(p_ids))
    order by q.id for update
  ) t;
  actual := cardinality(target_ids);
  if actual<>p_expected then raise exception 'Selection changed (expected %, found %). Refresh the list and select again.',p_expected,actual; end if;

  if p_action in ('publish','unpublish') then
    update public.quiz_questions set is_published=(p_action='publish'),updated_at=now()
    where id=any(target_ids) and is_published is distinct from (p_action='publish');
    get diagnostics affected=row_count;
  elsif p_action='trash' then
    update public.quiz_questions set deleted_at=now(),deleted_by=auth.uid(),is_published=false,updated_at=now()
    where id=any(target_ids);
    get diagnostics affected=row_count;
  elsif p_action='restore' then
    -- Restore as drafts; an admin explicitly republishes after review.
    update public.quiz_questions set deleted_at=null,deleted_by=null,is_published=false,updated_at=now()
    where id=any(target_ids);
    get diagnostics affected=row_count;
  elsif p_action='purge' then
    delete from public.quiz_questions q where q.id=any(target_ids)
      and q.deleted_at is not null and not exists(select 1 from public.quiz_answers a where a.question_id=q.id);
    get diagnostics affected=row_count;
    blocked:=actual-affected;
  else
    if jsonb_typeof(p_changes) is distinct from 'object' or p_changes='{}'::jsonb
      or (p_changes - array['category','era','format','difficulty']) <> '{}'::jsonb
      or (p_changes ? 'difficulty' and coalesce(p_changes->>'difficulty','') not in ('beginner','intermediate','advanced','expert','legend')) then
      raise exception 'Invalid bulk edit values';
    end if;
    update public.quiz_questions q set
      category_id=case when p_changes ? 'category' then nullif(p_changes->>'category','')::bigint else q.category_id end,
      era=case when p_changes ? 'era' then nullif(p_changes->>'era','') else q.era end,
      format=case when p_changes ? 'format' then nullif(p_changes->>'format','') else q.format end,
      difficulty=case when p_changes ? 'difficulty' then p_changes->>'difficulty' else q.difficulty end,
      updated_at=now()
    where q.id=any(target_ids);
    get diagnostics affected=row_count;
  end if;
  perform public.log_quiz_admin_activity(p_action,affected,jsonb_build_object(
    'scope',p_scope,'filters',p_filters,'selected_ids',case when p_scope='selected' then to_jsonb(p_ids) else null end,
    'changes',case when p_action='edit' then p_changes else null end,'protected',blocked));
  return jsonb_build_object('affected',affected,'blocked',blocked);
end;
$$;
revoke all on function public.admin_manage_quiz_questions(text,jsonb,text,bigint[],integer,jsonb) from public,anon;
grant execute on function public.admin_manage_quiz_questions(text,jsonb,text,bigint[],integer,jsonb) to authenticated;

-- Manual new/edit uses the existing atomic option/answer RPCs, with an
-- additional lifecycle check and a single activity record.
create or replace function public.admin_save_managed_quiz(p_id bigint,p jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare qid bigint;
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
  return qid;
end;
$$;
revoke all on function public.admin_save_managed_quiz(bigint,jsonb) from public,anon;
grant execute on function public.admin_save_managed_quiz(bigint,jsonb) to authenticated;

-- A stable browser session key prevents duplicate history records if the
-- response to starting an import is lost.
create or replace function public.admin_start_quiz_import(p_key uuid,p_file text,p_total integer,p_valid integer,p_publish boolean)
returns bigint language plpgsql security definer set search_path = public as $$
declare b public.quiz_import_batches%rowtype;
begin
  if not public.is_admin() then raise exception 'Admin required'; end if;
  if p_key is null or coalesce(trim(p_file),'')='' or length(p_file)>255
    or p_total not between 1 and 20000 or p_valid not between 1 and p_total or p_publish is null
    then raise exception 'Invalid import details'; end if;
  insert into public.quiz_import_batches(session_key,file_name,created_by,created_by_name,total_rows,valid_rows,publish_immediately)
  values(p_key,trim(p_file),auth.uid(),(select display_name from public.profiles where id=auth.uid()),p_total,p_valid,p_publish)
  on conflict(session_key) do nothing returning * into b;
  if found then
    perform public.log_quiz_admin_activity('import_started',0,jsonb_build_object('batch_id',b.id,'file_name',b.file_name,'total',p_total));
  else
    select * into b from public.quiz_import_batches where session_key=p_key;
    if b.created_by is distinct from auth.uid() or b.file_name<>trim(p_file) or b.total_rows<>p_total
      or b.valid_rows<>p_valid or b.publish_immediately is distinct from p_publish then
      raise exception 'Import session does not match';
    end if;
  end if;
  return b.id;
end;
$$;
revoke all on function public.admin_start_quiz_import(uuid,text,integer,integer,boolean) from public,anon;
grant execute on function public.admin_start_quiz_import(uuid,text,integer,integer,boolean) to authenticated;

-- Bounded chunks run in one database request. Each question uses an independent
-- exception block so a bad row cannot roll back other questions in the chunk.
-- Row receipts make same-session retries idempotent, including lost responses.
create or replace function public.admin_quiz_import_chunk(p_batch_id bigint,p_rows jsonb)
returns table(csv_line integer,ok boolean,message text)
language plpgsql security definer set search_path = public as $$
declare
  b public.quiz_import_batches%rowtype;
  receipt public.quiz_import_rows%rowtype;
  item jsonb;
  line_number integer;
  qid bigint;
  outcome_value text;
  message_value text;
  added integer:=0;
begin
  if not public.is_admin() then raise exception 'Admin required'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 50 then
    raise exception 'Invalid import chunk';
  end if;
  select * into b from public.quiz_import_batches where id=p_batch_id for update;
  if not found or b.created_by is distinct from auth.uid() then raise exception 'Import batch not found'; end if;
  if b.cancelled_at is not null then raise exception 'Import was stopped'; end if;
  for item in select value from jsonb_array_elements(p_rows) loop
    line_number:=(item->>'line')::integer;
    if coalesce(line_number,0)<1 then raise exception 'Invalid CSV line'; end if;
    select * into receipt from public.quiz_import_rows r where r.batch_id=p_batch_id and r.csv_line=line_number;
    if found then
      csv_line:=receipt.csv_line; ok:=receipt.outcome='imported'; message:=receipt.message; return next;
      continue;
    end if;
    if b.completed_at is not null then raise exception 'Import has already completed'; end if;
    qid:=null;
    if item->>'kind'='invalid' then
      if b.invalid_count>=b.total_rows-b.valid_rows then raise exception 'Too many invalid rows'; end if;
      outcome_value:='invalid';
      message_value:=left(coalesce(item->>'issue','Invalid CSV row'),2000);
      b.invalid_count:=b.invalid_count+1;
    elsif item->>'kind'='valid' then
      if b.imported_count+b.failed_count>=b.valid_rows then raise exception 'Too many validated rows'; end if;
      begin
        if coalesce(item->>'issue','')<>'' then raise exception '%',item->>'issue'; end if;
        qid:=public.admin_create_quiz((item->'payload')||jsonb_build_object('published',b.publish_immediately));
        update public.quiz_questions set import_batch_id=b.id where id=qid;
        outcome_value:='imported';
        message_value:='Imported';
        b.imported_count:=b.imported_count+1;
        added:=added+1;
      exception when others then
        qid:=null; outcome_value:='failed'; message_value:=left(sqlerrm,2000);
        b.failed_count:=b.failed_count+1;
      end;
    else raise exception 'Invalid import row type';
    end if;
    insert into public.quiz_import_rows(batch_id,csv_line,question_text,question_id,outcome,message)
    values(b.id,line_number,left(coalesce(item->>'question',''),4000),qid,outcome_value,message_value);
    csv_line:=line_number; ok:=outcome_value='imported'; message:=message_value; return next;
  end loop;
  if b.imported_count+b.failed_count+b.invalid_count=b.total_rows and b.completed_at is null then
    b.completed_at:=now();
    perform public.log_quiz_admin_activity('import_completed',b.imported_count,jsonb_build_object(
      'batch_id',b.id,'failed',b.failed_count,'invalid',b.invalid_count,'file_name',b.file_name));
  end if;
  update public.quiz_import_batches set imported_count=b.imported_count,failed_count=b.failed_count,
    invalid_count=b.invalid_count,completed_at=b.completed_at where id=b.id;
  if added>0 then perform public.log_quiz_admin_activity('import_chunk',added,jsonb_build_object('batch_id',b.id)); end if;
end;
$$;
revoke all on function public.admin_quiz_import_chunk(bigint,jsonb) from public,anon;
grant execute on function public.admin_quiz_import_chunk(bigint,jsonb) to authenticated;

create or replace function public.admin_stop_quiz_import(p_batch_id bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'Admin required'; end if;
  update public.quiz_import_batches set cancelled_at=now()
  where id=p_batch_id and completed_at is null and cancelled_at is null;
  get diagnostics n=row_count;
  if n>0 then perform public.log_quiz_admin_activity('import_stopped',0,jsonb_build_object('batch_id',p_batch_id)); end if;
  return n>0;
end;
$$;
revoke all on function public.admin_stop_quiz_import(bigint) from public,anon;
grant execute on function public.admin_stop_quiz_import(bigint) to authenticated;

-- Counts are live: a batch can contain restored or permanently deleted rows.
create or replace function public.admin_quiz_batch_counts(p_ids bigint[])
returns table(batch_id bigint, active bigint, trashed bigint)
language sql stable security definer set search_path = public as $$
  select q.import_batch_id, count(*) filter (where q.deleted_at is null),
    count(*) filter (where q.deleted_at is not null)
  from public.quiz_questions q
  where public.is_admin() and q.import_batch_id=any(p_ids)
  group by q.import_batch_id;
$$;
revoke all on function public.admin_quiz_batch_counts(bigint[]) from public,anon;
grant execute on function public.admin_quiz_batch_counts(bigint[]) to authenticated;

commit;
