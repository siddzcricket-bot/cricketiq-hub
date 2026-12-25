-- Shared content lifecycle for Guess the Player and On This Day.
-- Existing history events and timestamps remain unchanged. Each Guess row is one
-- independently publishable clue; a player may have any number of distinct clues.
begin;

create function public.cms_normalize(p text) returns text language sql immutable
set search_path=public as $$ select lower(btrim(regexp_replace(coalesce(p,''),'[[:space:]]+',' ','g'))) $$;

create table public.cms_import_batches(
 id bigint generated always as identity primary key, kind text not null check(kind in ('guess','history')),
 session_key uuid not null unique, file_name text not null, total_rows int not null check(total_rows between 1 and 500),
 publish_immediately boolean not null, created_by uuid references public.profiles(id) on delete set null, created_by_name text,
 created_at timestamptz not null default now(), completed_at timestamptz
);
create table public.cms_import_rows(
 batch_id bigint not null references public.cms_import_batches(id) on delete cascade,
 csv_line int not null check(csv_line>=2), record_label text not null, record_id bigint,
 outcome text not null check(outcome in ('imported','duplicate','invalid','failed')),
 message text not null, created_at timestamptz not null default now(), primary key(batch_id,csv_line)
);
create table public.cms_activity(
 id bigint generated always as identity primary key, kind text not null check(kind in ('guess','history')),
 actor_id uuid references public.profiles(id) on delete set null, actor_name text,
 action text not null, affected_count int not null, details jsonb not null default '{}',
 created_at timestamptz not null default now()
);
alter table public.cricket_history_events
 add column import_batch_id bigint references public.cms_import_batches(id) on delete set null,
 add column created_by uuid references public.profiles(id) on delete set null,
 add column deleted_at timestamptz, add column deleted_by uuid references public.profiles(id) on delete set null,
 add constraint history_trash_unpublished check(deleted_at is null or not is_published);

create table public.guess_player_hints(
 id bigint generated always as identity primary key,
 player_name text not null check(length(player_name) between 1 and 150),
 country text not null check(length(country) between 1 and 80),
 era text not null check(length(era) between 1 and 80),
 role text not null default 'Other' check(length(role) between 1 and 80),
 difficulty text not null check(difficulty in ('Easy','Medium','Hard')),
 hint text not null check(length(hint) between 1 and 1000),
 explanation text not null default '' check(length(explanation)<=3000),
 source_url text, is_published boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 created_by uuid references public.profiles(id) on delete set null,
 import_batch_id bigint references public.cms_import_batches(id) on delete set null,
 deleted_at timestamptz, deleted_by uuid references public.profiles(id) on delete set null,
 constraint guess_trash_unpublished check(deleted_at is null or not is_published)
);
-- Name + country distinguish namesakes; the clue is the final key, NEVER name alone.
-- Keep the key across Trash so a mistaken reimport does not create another copy.
create unique index guess_unique_player_hint on public.guess_player_hints(
 public.cms_normalize(player_name),public.cms_normalize(country),public.cms_normalize(hint));
create index guess_status_date_idx on public.guess_player_hints(deleted_at,is_published,created_at desc);
create index history_status_date_idx on public.cricket_history_events(deleted_at,is_published,created_at desc);
create index history_import_batch_idx on public.cricket_history_events(import_batch_id);
create index guess_import_batch_idx on public.guess_player_hints(import_batch_id);
create index cms_activity_kind_idx on public.cms_activity(kind,created_at desc);
create index cms_import_kind_idx on public.cms_import_batches(kind,created_at desc);

alter table public.guess_player_hints enable row level security;
alter table public.cms_import_batches enable row level security;
alter table public.cms_import_rows enable row level security;
alter table public.cms_activity enable row level security;
create policy guess_read on public.guess_player_hints for select using((is_published and deleted_at is null) or public.is_admin());
create policy cms_batches_read on public.cms_import_batches for select using(public.is_admin());
create policy cms_rows_read on public.cms_import_rows for select using(public.is_admin());
create policy cms_activity_read on public.cms_activity for select using(public.is_admin());
revoke all on public.guess_player_hints,public.cms_import_batches,public.cms_import_rows,public.cms_activity from public,anon,authenticated;
grant select(id,player_name,country,era,role,difficulty,hint,explanation,is_published,deleted_at) on public.guess_player_hints to anon,authenticated;
grant select on public.cms_import_batches,public.cms_import_rows,public.cms_activity to authenticated;
-- All changes go through audited RPCs, including lifecycle and imports.
revoke insert,update,delete on public.cricket_history_events from anon,authenticated;
drop policy history_read on public.cricket_history_events;
create policy history_read on public.cricket_history_events for select using((is_published and deleted_at is null) or public.is_admin());

create function public.cms_guard() returns trigger language plpgsql set search_path=public as $$
begin
 if tg_op='DELETE' then
  if old.deleted_at is null then raise exception 'Move the record to Trash before permanent deletion'; end if;
  return old;
 end if;
 if new.created_at is distinct from old.created_at then
  raise exception 'Original import and creation metadata cannot be changed';
 end if;
 return new;
end $$;
create trigger history_lifecycle before update or delete on public.cricket_history_events for each row execute function public.cms_guard();
create trigger guess_lifecycle before update or delete on public.guess_player_hints for each row execute function public.cms_guard();

-- Private adapter view lets both admin modules reuse one filter/sort/pagination path.
create view public.cms_records as
 select 'history'::text as kind,id,title,description as content,event_date,category,
 ''::text as country,''::text as era,''::text as role,''::text as difficulty,
 ''::text as explanation,image_url,source_url,is_published,created_at,updated_at,deleted_at,created_by,import_batch_id
 from public.cricket_history_events
 union all
 select 'guess',id,player_name,hint,null::date,'',country,era,role,difficulty,explanation,null::text,source_url,
 is_published,created_at,updated_at,deleted_at,created_by,import_batch_id from public.guess_player_hints;
revoke all on public.cms_records from public,anon,authenticated;

create function public.cms_key(k text,p jsonb) returns text language sql immutable set search_path=public as $$
 select case when k='guess' then jsonb_build_array(public.cms_normalize(p->>'title'),public.cms_normalize(p->>'country'),public.cms_normalize(p->>'content'))::text
 else jsonb_build_array(p->>'event_date',public.cms_normalize(p->>'title'))::text end
$$;
create function public.cms_match(r public.cms_records,p jsonb) returns boolean language sql stable set search_path=public as $$
 select (case p->>'view' when 'trash' then r.deleted_at is not null when 'bank' then r.deleted_at is null else false end)
 and (coalesce(p->>'status','all')='all' or r.is_published=(p->>'status'='published'))
 and (coalesce(p->>'q','')='' or strpos(public.cms_normalize(r.title||' '||r.content),public.cms_normalize(p->>'q'))>0)
 and (coalesce(p->>'player','')='' or public.cms_normalize(r.title)=public.cms_normalize(p->>'player'))
 and (coalesce(p->>'country','')='' or r.country=p->>'country')
 and (coalesce(p->>'era','')='' or r.era=p->>'era')
 and (coalesce(p->>'role','')='' or r.role=p->>'role')
 and (coalesce(p->>'difficulty','')='' or r.difficulty=p->>'difficulty')
 and (coalesce(p->>'category','')='' or r.category=p->>'category')
 and (coalesce(p->>'batch','')='' or (p->>'batch'='none' and r.import_batch_id is null) or r.import_batch_id::text=p->>'batch')
 and (p->>'from' is null or r.created_at >= (p->>'from')::timestamptz)
 and (p->>'to' is null or r.created_at < (p->>'to')::timestamptz)
 and (coalesce(p->>'month','')='' or extract(month from r.event_date)::text=p->>'month')
 and (coalesce(p->>'day','')='' or extract(day from r.event_date)::text=p->>'day')
 and (coalesce(p->>'year','')='' or extract(year from r.event_date)::text=p->>'year')
 and (coalesce(p->>'quality','')='' or (p->>'quality'='missing_source' and coalesce(r.source_url,'')='')
 or (p->>'quality'='missing_description' and btrim(r.content)='')
 or (p->>'quality'='few_hints' and r.kind='guess' and (select count(*) from public.guess_player_hints h
 where h.deleted_at is null and h.is_published and public.cms_normalize(h.player_name)=public.cms_normalize(r.title)
 and public.cms_normalize(h.country)=public.cms_normalize(r.country) and public.cms_normalize(h.era)=public.cms_normalize(r.era))<3))
$$;
create function public.cms_log(k text,a text,n int,d jsonb) returns void language sql security definer set search_path=public as $$
 insert into public.cms_activity(kind,actor_id,actor_name,action,affected_count,details)
 values(k,auth.uid(),(select display_name from public.profiles where id=auth.uid()),a,n,coalesce(d,'{}'))
$$;

-- Internal writer validates even direct RPC callers; unique check includes Trash.
-- Serialize edits/imports for one module to protect legacy history duplicates.
create function public.cms_write(k text,p_id bigint,p jsonb,p_batch bigint default null) returns bigint
language plpgsql security definer set search_path=public as $$
declare t text:=btrim(coalesce(p->>'title','')); c text:=btrim(coalesce(p->>'content',''));
 v_country text:=btrim(coalesce(p->>'country','')); v_era text:=btrim(coalesce(p->>'era',''));
 ro text:=coalesce(nullif(btrim(p->>'role'),''),'Other'); v_difficulty text:=coalesce(nullif(p->>'difficulty',''),'Medium');
 cat text:=coalesce(nullif(p->>'category',''),'History'); ex text:=coalesce(p->>'explanation','');
 src text:=nullif(btrim(p->>'source_url'),''); img text:=nullif(btrim(p->>'image_url'),'');
 published boolean:=coalesce((p->>'is_published')::boolean,false); dt date; out_id bigint;
begin
 if k not in ('guess','history') then raise exception 'Invalid module'; end if;
 if t='' or length(t)>(case when k='guess' then 150 else 250 end) or length(c)>(case when k='guess' then 1000 else 10000 end)
 or length(ex)>3000 or (src is not null and (src !~* '^https?://[^[:space:]]+$' or length(src)>1000))
 or (img is not null and (img !~* '^https?://[^[:space:]]+$' or length(img)>1000)) then raise exception 'Invalid title, content or URL'; end if;
 if k='guess' then
  if c='' or v_country='' or v_era='' or length(v_country)>80 or length(v_era)>80 or length(ro)>80 or v_difficulty not in ('Easy','Medium','Hard') then raise exception 'Enter country, era, difficulty and a hint'; end if;
  lock table public.guess_player_hints in share row exclusive mode;
 else
  if p->>'event_date' is null or p->>'event_date' !~ '^\d{4}-\d{2}-\d{2}$' or cat not in ('History','Record','Birthday','Debut','Retirement','Historic match','Milestone') then raise exception 'Invalid event date or category'; end if;
  dt:=(p->>'event_date')::date;
  lock table public.cricket_history_events in share row exclusive mode;
 end if;
 if exists(select 1 from public.cms_records r where r.kind=k and r.id is distinct from p_id and public.cms_key(k,to_jsonb(r))=public.cms_key(k,p)) then
  raise exception 'Duplicate record: same player and hint, or same event date and title (including Trash)' using errcode='23505';
 end if;
 if k='guess' then
  if p_id is null then
   insert into public.guess_player_hints(player_name,country,era,role,difficulty,hint,explanation,source_url,is_published,created_by,import_batch_id)
   values(t,v_country,v_era,ro,v_difficulty,c,ex,src,published,auth.uid(),p_batch) returning id into out_id;
  else
   update public.guess_player_hints set player_name=t,country=v_country,era=v_era,role=ro,difficulty=v_difficulty,hint=c,explanation=ex,source_url=src,is_published=published,updated_at=now()
   where id=p_id and deleted_at is null returning id into out_id;
  end if;
 else
  if p_id is null then
   insert into public.cricket_history_events(event_date,title,description,category,image_url,source_url,is_published,created_by,import_batch_id)
   values(dt,t,c,cat,img,src,published,auth.uid(),p_batch) returning id into out_id;
  else
   update public.cricket_history_events set event_date=dt,title=t,description=c,category=cat,image_url=img,source_url=src,is_published=published,updated_at=now()
   where id=p_id and deleted_at is null returning id into out_id;
  end if;
 end if;
 if out_id is null then raise exception 'Record unavailable or in Trash'; end if;
 return out_id;
end $$;

create function public.admin_cms_save(k text,p_id bigint,p jsonb) returns bigint
language plpgsql security definer set search_path=public as $$
declare n bigint;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 n:=public.cms_write(k,p_id,p); perform public.cms_log(k,case when p_id is null then 'create' else 'edit' end,1,jsonb_build_object('id',n)); return n;
end $$;

create function public.admin_cms_list(k text,p jsonb,p_sort text,p_dir text,p_offset int,p_limit int,p_ids bigint[] default null) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare total bigint; rows jsonb; sql text;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if k not in ('guess','history') or p_sort not in ('title','content','event_date','country','era','role','difficulty','category','is_published','created_at','updated_at','deleted_at','import_batch_id','id')
 or p_dir not in ('asc','desc') or p_offset<0 or p_limit not between 1 and 500 then raise exception 'Invalid list query'; end if;
 select count(*) into total from public.cms_records r where r.kind=k and public.cms_match(r,p) and (p_ids is null or r.id=any(p_ids));
 sql:=format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from (select r.*, (select display_name from public.profiles where id=r.created_by) as author from public.cms_records r where r.kind=$1 and public.cms_match(r,$2) and ($5 is null or r.id=any($5)) order by %I %s nulls last,id %s offset $3 limit $4) x',p_sort,p_dir,p_dir);
 execute sql into rows using k,p,p_offset,p_limit,p_ids;
 return jsonb_build_object('total',total,'rows',rows);
end $$;

create function public.admin_cms_summary(k text) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb; extras jsonb;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 select jsonb_build_object('active',count(*) filter(where deleted_at is null),'published',count(*) filter(where deleted_at is null and is_published),
 'drafts',count(*) filter(where deleted_at is null and not is_published),'trash',count(*) filter(where deleted_at is not null),
 'missingSource',count(*) filter(where deleted_at is null and coalesce(source_url,'')=''),
 'missingDescription',count(*) filter(where deleted_at is null and btrim(content)=''),
 'countries',coalesce(jsonb_agg(distinct country) filter(where country<>''),'[]'),'eras',coalesce(jsonb_agg(distinct era) filter(where era<>''),'[]'),
 'roles',coalesce(jsonb_agg(distinct role) filter(where role<>''),'[]'),'categories',coalesce(jsonb_agg(distinct category) filter(where category<>''),'[]'))
 into result from public.cms_records where kind=k;
 if k='guess' then
  select jsonb_build_object('players',count(distinct (player,country)),'fewHints',count(distinct (player,country)) filter(where published<3))
  into extras from (select public.cms_normalize(player_name) player,public.cms_normalize(country) country,public.cms_normalize(era) era,count(*) filter(where is_published) published from public.guess_player_hints where deleted_at is null group by 1,2,3) x;
 else
  select jsonb_build_object('calendar',coalesce(jsonb_object_agg(calendar_day,n),'{}')) into extras from
   (select to_char(event_date,'MM-DD') calendar_day,count(*) n from public.cricket_history_events where is_published and deleted_at is null group by 1)x;
 end if;
 return result||extras;
end $$;

create function public.admin_cms_manage(k text,p jsonb,p_action text,p_scope text,p_ids bigint[],p_expected int,p_changes jsonb default '{}') returns int
language plpgsql security definer set search_path=public as $$
declare ids bigint[]; n int; tbl text; changes jsonb:=coalesce(p_changes,'{}');
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if k not in ('guess','history') or p_scope not in ('selected','matching') or coalesce(p_expected,0)<1 or p_action not in ('publish','unpublish','trash','restore','purge','edit')
 or coalesce(p->>'view','') not in ('bank','trash') or ((p->>'view'='trash')<>(p_action in ('restore','purge')))
 or (p_scope='selected' and (coalesce(cardinality(p_ids),0)<>p_expected or cardinality(p_ids)>20)) then raise exception 'Invalid operation or selection'; end if;
 tbl:=case k when 'guess' then 'guess_player_hints' else 'cricket_history_events' end;
 execute format('lock table public.%I in share row exclusive mode',tbl);
 select array_agg(id),count(*) into ids,n from public.cms_records r where kind=k and public.cms_match(r,p) and (p_scope='matching' or r.id=any(p_ids));
 if n<>p_expected then raise exception 'Selection changed. Refresh the list and confirm again'; end if;
 if p_action='purge' then execute format('delete from public.%I where id=any($1) and deleted_at is not null',tbl) using ids;
 elsif p_action='trash' then execute format('update public.%I set deleted_at=now(),deleted_by=auth.uid(),is_published=false,updated_at=now() where id=any($1)',tbl) using ids;
 elsif p_action='restore' then execute format('update public.%I set deleted_at=null,deleted_by=null,is_published=false,updated_at=now() where id=any($1)',tbl) using ids;
 elsif p_action in ('publish','unpublish') then execute format('update public.%I set is_published=$2,updated_at=now() where id=any($1)',tbl) using ids,(p_action='publish');
 elsif k='guess' then
  if changes='{}' or exists(select 1 from jsonb_each_text(changes) as z(key,value) where key not in ('era','role','difficulty') or length(value) not between 1 and 80)
    or (changes?'difficulty' and changes->>'difficulty' not in ('Easy','Medium','Hard')) then raise exception 'Invalid classifications'; end if;
  update public.guess_player_hints set era=coalesce(changes->>'era',era),role=coalesce(changes->>'role',role),difficulty=coalesce(changes->>'difficulty',difficulty),updated_at=now() where id=any(ids);
 else
  if changes->>'category' is null or changes->>'category' not in ('History','Record','Birthday','Debut','Retirement','Historic match','Milestone') then raise exception 'Invalid category'; end if;
  update public.cricket_history_events set category=changes->>'category',updated_at=now() where id=any(ids);
 end if;
 perform public.cms_log(k,p_action,n,jsonb_build_object('filters',p,'scope',p_scope,'ids',case when p_scope='selected' then to_jsonb(ids) else '[]'::jsonb end,'changes',changes));
 return n;
end $$;

create function public.admin_cms_duplicates(k text,p jsonb) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if k not in ('guess','history') or jsonb_typeof(p)<>'array' or jsonb_array_length(p)>500 then raise exception 'Invalid duplicate check'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('line',x->'line','id',r.id,'trash',r.deleted_at is not null))
 from jsonb_array_elements(p)x join lateral (select id,deleted_at from public.cms_records r where r.kind=k and public.cms_key(k,to_jsonb(r))=public.cms_key(k,x->'record') order by id limit 1)r on true),'[]');
end $$;
create function public.admin_cms_duplicate_review(k text) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 -- Normalized punctuation review is advisory; never auto-delete a distinct hint.
 return coalesce((select jsonb_agg(x) from (
 select jsonb_agg(jsonb_build_object('id',id,'title',title,'content',content,'country',country,'event_date',event_date,'trash',deleted_at is not null) order by id) as records
 from public.cms_records r where kind=k group by case when k='guess' then public.cms_normalize(title)||'|'||public.cms_normalize(country) else event_date::text end,
 regexp_replace(public.cms_normalize(case when k='guess' then content else title end),'[^[:alnum:]]','','g') having count(*)>1 limit 100)x),'[]');
end $$;

create function public.admin_cms_import_start(k text,p_session uuid,p_file text,p_total int,p_publish boolean) returns bigint
language plpgsql security definer set search_path=public as $$
declare b public.cms_import_batches%rowtype;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if k not in ('guess','history') or p_total not between 1 and 500 or length(btrim(p_file)) not between 1 and 255 then raise exception 'Invalid import'; end if;
 insert into public.cms_import_batches(kind,session_key,file_name,total_rows,publish_immediately,created_by,created_by_name)
 values(k,p_session,p_file,p_total,p_publish,auth.uid(),(select display_name from public.profiles where id=auth.uid())) on conflict(session_key) do nothing;
 select * into b from public.cms_import_batches where session_key=p_session;
 if b.kind<>k or b.created_by is distinct from auth.uid() or b.file_name<>p_file or b.total_rows<>p_total or b.publish_immediately<>p_publish then raise exception 'Import session mismatch'; end if;
 return b.id;
end $$;
create function public.admin_cms_import_chunk(p_batch bigint,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare b public.cms_import_batches%rowtype; x jsonb; r jsonb; ln int; rid bigint; outcome text; msg text; done int; result jsonb:='[]';
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 50 or octet_length(p_rows::text)>350000 then raise exception 'Invalid import chunk'; end if;
 select * into b from public.cms_import_batches where id=p_batch for update;
 if not found or b.created_by is distinct from auth.uid() then raise exception 'Import unavailable'; end if;
 for x in select value from jsonb_array_elements(p_rows) loop
  ln:=(x->>'line')::int; r:=x->'record';
  if ln<2 then raise exception 'Invalid CSV line'; end if;
  if not exists(select 1 from public.cms_import_rows where batch_id=p_batch and csv_line=ln) then
   if b.completed_at is not null or (select count(*) from public.cms_import_rows where batch_id=p_batch)>=b.total_rows then raise exception 'Import already complete'; end if;
   rid:=null; outcome:='imported'; msg:='Imported';
   if coalesce(x->>'issue','')<>'' then outcome:='invalid'; msg:=left(x->>'issue',4000);
   else
    begin
     rid:=public.cms_write(b.kind,null,r||jsonb_build_object('is_published',b.publish_immediately),p_batch);
    exception when unique_violation then outcome:='duplicate'; msg:='Already exists (including Trash)';
    when others then outcome:='failed'; msg:=sqlerrm;
    end;
   end if;
   insert into public.cms_import_rows(batch_id,csv_line,record_label,record_id,outcome,message)
   values(p_batch,ln,left(coalesce(r->>'title','')||case when b.kind='guess' then ' — '||coalesce(r->>'content','') else '' end,1200),rid,outcome,msg);
  end if;
  result:=result||(select jsonb_build_array(to_jsonb(cr)) from public.cms_import_rows cr where batch_id=p_batch and csv_line=ln);
 end loop;
 select count(*) into done from public.cms_import_rows where batch_id=p_batch;
 if done=b.total_rows and b.completed_at is null then
  update public.cms_import_batches set completed_at=now() where id=p_batch;
  perform public.cms_log(b.kind,'import',(select count(*)::int from public.cms_import_rows cr where cr.batch_id=p_batch and cr.outcome='imported'),jsonb_build_object('batch',p_batch,'rows',done));
 end if;
 return result;
end $$;

-- Existing public history query excludes Trash and preserves recurring calendar dates.
revoke select on public.cricket_history_events from anon,authenticated;
grant select(id,event_date,title,description,category,image_url,source_url,is_published,deleted_at) on public.cricket_history_events to anon,authenticated;
drop function public.history_for_day(int,int);
create function public.history_for_day(p_month int,p_day int)
returns table(id bigint,event_date date,title text,description text,category text,image_url text,source_url text,is_published boolean)
language sql stable security invoker set search_path=public as $$
 select e.id,e.event_date,e.title,e.description,e.category,e.image_url,e.source_url,e.is_published from public.cricket_history_events e
 where e.is_published and e.deleted_at is null and extract(month from e.event_date)=p_month and extract(day from e.event_date)=p_day order by e.event_date desc,e.id desc
$$;
revoke all on function public.history_for_day(int,int) from public,anon,authenticated;
grant execute on function public.history_for_day(int,int) to anon,authenticated;

-- Restrict internal functions and explicitly grant only the checked admin entry points.
revoke all on function public.cms_normalize(text),public.cms_key(text,jsonb),public.cms_match(public.cms_records,jsonb),public.cms_guard(),public.cms_log(text,text,int,jsonb),public.cms_write(text,bigint,jsonb,bigint) from public,anon,authenticated;
grant execute on function public.cms_normalize(text) to authenticated,anon;
revoke all on function public.admin_cms_save(text,bigint,jsonb),public.admin_cms_list(text,jsonb,text,text,int,int,bigint[]),public.admin_cms_summary(text),public.admin_cms_manage(text,jsonb,text,text,bigint[],int,jsonb),public.admin_cms_duplicates(text,jsonb),public.admin_cms_duplicate_review(text),public.admin_cms_import_start(text,uuid,text,int,boolean),public.admin_cms_import_chunk(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.admin_cms_save(text,bigint,jsonb),public.admin_cms_list(text,jsonb,text,text,int,int,bigint[]),public.admin_cms_summary(text),public.admin_cms_manage(text,jsonb,text,text,bigint[],int,jsonb),public.admin_cms_duplicates(text,jsonb),public.admin_cms_duplicate_review(text),public.admin_cms_import_start(text,uuid,text,int,boolean),public.admin_cms_import_chunk(bigint,jsonb) to authenticated;

-- Existing curated JSON bank is seeded as individual published clues.
insert into public.guess_player_hints(player_name,country,era,role,difficulty,hint,is_published) values
 ('Sachin Tendulkar','India','Classic','Batter','Easy','Scored 114 at Perth in 1992',true),
 ('Sachin Tendulkar','India','Classic','Batter','Easy','First men''s ODI double century',true),
 ('Sachin Tendulkar','India','Classic','Batter','Easy','Made Test debut aged 16',true),
 ('Sachin Tendulkar','India','Classic','Batter','Easy','100 international centuries',true),
 ('Sachin Tendulkar','India','Classic','Batter','Easy','Little Master',true),
 ('Virat Kohli','India','Modern','Batter','Easy','Scored 183 in the 2012 Asia Cup',true),
 ('Virat Kohli','India','Modern','Batter','Easy','Made 82 not out at Melbourne in the 2022 T20 World Cup',true),
 ('Virat Kohli','India','Modern','Batter','Easy','Won the 2018 ICC men''s cricketer of the year award',true),
 ('Virat Kohli','India','Modern','Batter','Easy','2008 U19 World Cup winning captain',true),
 ('Virat Kohli','India','Modern','Batter','Easy','50th ODI century in 2023',true),
 ('Rohit Sharma','India','Modern','Batter','Easy','Scored five centuries at the 2019 World Cup',true),
 ('Rohit Sharma','India','Modern','Batter','Easy','Made 177 on Test debut',true),
 ('Rohit Sharma','India','Modern','Batter','Easy','Led Mumbai to five IPL titles',true),
 ('Rohit Sharma','India','Modern','Batter','Easy','264 in an ODI',true),
 ('Rohit Sharma','India','Modern','Batter','Easy','Hitman',true),
 ('MS Dhoni','India','Modern','Batter','Easy','Scored 183 not out against Sri Lanka at Jaipur',true),
 ('MS Dhoni','India','Modern','Batter','Easy','Made 224 against Australia at Chennai',true),
 ('MS Dhoni','India','Modern','Batter','Easy','Led Chennai to five IPL titles',true),
 ('MS Dhoni','India','Modern','Batter','Easy','2011 World Cup winning captain',true),
 ('MS Dhoni','India','Modern','Batter','Easy','Helicopter shot',true),
 ('Rahul Dravid','India','Classic','Batter','Easy','Scored 233 at Adelaide in 2003',true),
 ('Rahul Dravid','India','Classic','Batter','Easy','Made 270 at Rawalpindi in 2004',true),
 ('Rahul Dravid','India','Classic','Batter','Easy','Scored centuries in both innings at Kolkata in 2005',true),
 ('Rahul Dravid','India','Classic','Batter','Easy','180 in Kolkata in 2001',true),
 ('Rahul Dravid','India','Classic','Batter','Easy','The Wall',true),
 ('Sourav Ganguly','India','Classic','Batter','Medium','Scored 183 at Taunton in the 1999 World Cup',true),
 ('Sourav Ganguly','India','Classic','Batter','Medium','Made 144 at Brisbane in 2003',true),
 ('Sourav Ganguly','India','Classic','Batter','Medium','Opened ODIs with Tendulkar for many years',true),
 ('Sourav Ganguly','India','Classic','Batter','Medium','Test debut century at Lord''s',true),
 ('Sourav Ganguly','India','Classic','Batter','Medium','2002 NatWest final balcony celebration',true),
 ('Virender Sehwag','India','Classic','Batter','Medium','Scored 219 against West Indies in Indore',true),
 ('Virender Sehwag','India','Classic','Batter','Medium','Made 293 at Mumbai against Sri Lanka',true),
 ('Virender Sehwag','India','Classic','Batter','Medium','Scored a century on Test debut at Bloemfontein',true),
 ('Virender Sehwag','India','Classic','Batter','Medium','Two Test triple centuries',true),
 ('Virender Sehwag','India','Classic','Batter','Medium','309 at Multan',true),
 ('Anil Kumble','India','Classic','Bowler','Medium','Took 6 for 12 in the 1993 Hero Cup final',true),
 ('Anil Kumble','India','Classic','Bowler','Medium','Scored a Test century at The Oval in 2007',true),
 ('Anil Kumble','India','Classic','Bowler','Medium','Captained in the 2007 Sydney Test tour',true),
 ('Anil Kumble','India','Classic','Bowler','Medium','619 Test wickets',true),
 ('Anil Kumble','India','Classic','Bowler','Medium','Ten wickets in Delhi against Pakistan',true),
 ('Harbhajan Singh','India','Classic','Bowler','Medium','Scored consecutive Test centuries against New Zealand in 2010',true),
 ('Harbhajan Singh','India','Classic','Bowler','Medium','Took 32 wickets in the 2001 Border-Gavaskar series',true),
 ('Harbhajan Singh','India','Classic','Bowler','Medium','Played for Mumbai in the inaugural IPL',true),
 ('Harbhajan Singh','India','Classic','Bowler','Medium','Off-spinner from Punjab',true),
 ('Harbhajan Singh','India','Classic','Bowler','Medium','2001 Kolkata Test hat-trick',true),
 ('Kapil Dev','India','Classic','All-rounder','Medium','Took 9 for 83 against West Indies at Ahmedabad',true),
 ('Kapil Dev','India','Classic','All-rounder','Medium','Hit four consecutive sixes off Eddie Hemmings at Lord''s',true),
 ('Kapil Dev','India','Classic','All-rounder','Medium','Finished with 434 Test wickets',true),
 ('Kapil Dev','India','Classic','All-rounder','Medium','175 not out at Tunbridge Wells',true),
 ('Kapil Dev','India','Classic','All-rounder','Medium','1983 World Cup winning captain',true),
 ('Yuvraj Singh','India','Modern','All-rounder','Hard','Scored 84 on his first ODI batting appearance',true),
 ('Yuvraj Singh','India','Modern','All-rounder','Hard','Hit a 12-ball T20I fifty in Durban',true),
 ('Yuvraj Singh','India','Modern','All-rounder','Hard','Scored 150 against England at Cuttack in 2017',true),
 ('Yuvraj Singh','India','Modern','All-rounder','Hard','2011 World Cup player of tournament',true),
 ('Yuvraj Singh','India','Modern','All-rounder','Hard','Six sixes off Stuart Broad',true),
 ('Zaheer Khan','India','Classic','Bowler','Hard','Took 5 for 52 at Trent Bridge in 2007',true),
 ('Zaheer Khan','India','Classic','Bowler','Hard','Dismissed Graeme Smith in the 2011 World Cup',true),
 ('Zaheer Khan','India','Classic','Bowler','Hard','Played county cricket for Worcestershire',true),
 ('Zaheer Khan','India','Classic','Bowler','Hard','Left-arm pace bowler',true),
 ('Zaheer Khan','India','Classic','Bowler','Hard','Joint leading wicket taker at 2011 World Cup',true),
 ('Jasprit Bumrah','India','Modern','Bowler','Hard','Took a Test hat-trick at Kingston in 2019',true),
 ('Jasprit Bumrah','India','Modern','Bowler','Hard','Took 6 for 27 at Melbourne in 2018',true),
 ('Jasprit Bumrah','India','Modern','Bowler','Hard','Scored 35 runs off a Stuart Broad over including extras',true),
 ('Jasprit Bumrah','India','Modern','Bowler','Hard','Unorthodox pace action',true),
 ('Jasprit Bumrah','India','Modern','Bowler','Hard','2024 T20 World Cup player of tournament',true),
 ('Ravindra Jadeja','India','Modern','All-rounder','Hard','Scored 175 not out at Mohali in 2022',true),
 ('Ravindra Jadeja','India','Modern','All-rounder','Hard','Took 7 for 42 at Delhi in 2023',true),
 ('Ravindra Jadeja','India','Modern','All-rounder','Hard','Hit the winning boundary in the 2023 IPL final',true),
 ('Ravindra Jadeja','India','Modern','All-rounder','Hard','Three first-class triple centuries',true),
 ('Ravindra Jadeja','India','Modern','All-rounder','Hard','Sword celebration',true),
 ('Ravichandran Ashwin','India','Modern','Bowler','Hard','Took a wicket in his first Test over',true),
 ('Ravichandran Ashwin','India','Modern','Bowler','Hard','Scored 124 at Kolkata against West Indies in 2013',true),
 ('Ravichandran Ashwin','India','Modern','Bowler','Hard','Won the 2016 ICC men''s cricketer of the year award',true),
 ('Ravichandran Ashwin','India','Modern','Bowler','Hard','Off-spinner from Chennai',true),
 ('Ravichandran Ashwin','India','Modern','Bowler','Hard','500th Test wicket at Rajkot',true),
 ('Hardik Pandya','India','Modern','All-rounder','Hard','Scored 93 at Cape Town in 2018',true),
 ('Hardik Pandya','India','Modern','All-rounder','Hard','Hit three consecutive sixes off Imad Wasim in the 2017 Champions Trophy final',true),
 ('Hardik Pandya','India','Modern','All-rounder','Hard','Made a Test century at Pallekele',true),
 ('Hardik Pandya','India','Modern','All-rounder','Hard','2022 IPL winning captain',true),
 ('Hardik Pandya','India','Modern','All-rounder','Hard','Bowled final over of 2024 T20 World Cup final',true),
 ('Rishabh Pant','India','Modern','Wicketkeeper','Hard','Scored 159 not out at Sydney in 2019',true),
 ('Rishabh Pant','India','Modern','Wicketkeeper','Hard','Made 146 at Edgbaston in 2022',true),
 ('Rishabh Pant','India','Modern','Wicketkeeper','Hard','Scored 97 at Sydney in 2021',true),
 ('Rishabh Pant','India','Modern','Wicketkeeper','Hard','Test century at The Oval in 2018',true),
 ('Rishabh Pant','India','Modern','Wicketkeeper','Hard','Winning boundary at Gabba in 2021',true),
 ('Shubman Gill','India','Modern','Batter','Hard','Scored 91 at Brisbane in 2021',true),
 ('Shubman Gill','India','Modern','Batter','Hard','Made 208 at Hyderabad in 2023',true),
 ('Shubman Gill','India','Modern','Batter','Hard','Scored 129 in the 2023 IPL second qualifier',true),
 ('Shubman Gill','India','Modern','Batter','Hard','2018 U19 World Cup player of tournament',true),
 ('Shubman Gill','India','Modern','Batter','Hard','2023 IPL Orange Cap',true),
 ('VVS Laxman','India','Classic','Batter','Hard','Scored 96 at Durban in 2010',true),
 ('VVS Laxman','India','Classic','Batter','Hard','Made 73 not out at Mohali in 2010',true),
 ('VVS Laxman','India','Classic','Batter','Hard','Shared a 376-run partnership with Dravid in 2001',true),
 ('VVS Laxman','India','Classic','Batter','Hard','167 at Sydney in 2000',true),
 ('VVS Laxman','India','Classic','Batter','Hard','281 at Kolkata',true),
 ('Sunil Gavaskar','India','Classic','Batter','Hard','Scored 774 runs in his debut Test series',true),
 ('Sunil Gavaskar','India','Classic','Batter','Hard','Made 236 not out at Chennai in 1983',true),
 ('Sunil Gavaskar','India','Classic','Batter','Hard','Scored 36 not out from 174 balls in the 1975 World Cup',true),
 ('Sunil Gavaskar','India','Classic','Batter','Hard','Test debut in Caribbean in 1971',true),
 ('Sunil Gavaskar','India','Classic','Batter','Hard','First to 10000 Test runs',true),
 ('Don Bradman','Australia','Classic','Batter','Easy','Scored 309 in a single day at Headingley in 1930',true),
 ('Don Bradman','Australia','Classic','Batter','Easy','Made 452 not out for New South Wales',true),
 ('Don Bradman','Australia','Classic','Batter','Easy','Dismissed for a duck in his final Test innings',true),
 ('Don Bradman','Australia','Classic','Batter','Easy','334 at Headingley',true),
 ('Don Bradman','Australia','Classic','Batter','Easy','Test average 99.94',true),
 ('Ricky Ponting','Australia','Classic','Batter','Easy','Scored 257 at Melbourne in 2003',true),
 ('Ricky Ponting','Australia','Classic','Batter','Easy','Made twin centuries in his 100th Test',true),
 ('Ricky Ponting','Australia','Classic','Batter','Easy','Won the 2006 Champions Trophy as captain',true),
 ('Ricky Ponting','Australia','Classic','Batter','Easy','Tasmanian batter',true),
 ('Ricky Ponting','Australia','Classic','Batter','Easy','140 not out in 2003 World Cup final',true),
 ('Shane Warne','Australia','Classic','Bowler','Easy','Took 40 wickets in the 2005 Ashes',true),
 ('Shane Warne','Australia','Classic','Bowler','Easy','Took 7 for 52 at Melbourne in 1992',true),
 ('Shane Warne','Australia','Classic','Bowler','Easy','Captained Rajasthan to the inaugural IPL title',true),
 ('Shane Warne','Australia','Classic','Bowler','Easy','708 Test wickets',true),
 ('Shane Warne','Australia','Classic','Bowler','Easy','Ball of the Century',true),
 ('Glenn McGrath','Australia','Classic','Bowler','Easy','Took 8 for 24 at Perth in 2004',true),
 ('Glenn McGrath','Australia','Classic','Bowler','Easy','Took 7 for 15 against Namibia in 2003',true),
 ('Glenn McGrath','Australia','Classic','Bowler','Easy','Finished with 563 Test wickets',true),
 ('Glenn McGrath','Australia','Classic','Bowler','Easy','2007 World Cup player of tournament',true),
 ('Glenn McGrath','Australia','Classic','Bowler','Easy','Pigeon',true),
 ('Adam Gilchrist','Australia','Classic','Wicketkeeper','Easy','Scored 204 not out at Johannesburg in 2002',true),
 ('Adam Gilchrist','Australia','Classic','Wicketkeeper','Easy','Made 122 on Test debut against Pakistan',true),
 ('Adam Gilchrist','Australia','Classic','Wicketkeeper','Easy','Hit 100 sixes in Test cricket',true),
 ('Adam Gilchrist','Australia','Classic','Wicketkeeper','Easy','Left-handed keeper',true),
 ('Adam Gilchrist','Australia','Classic','Wicketkeeper','Easy','149 in 2007 World Cup final',true),
 ('Steve Smith','Australia','Modern','Batter','Medium','Scored 239 at Perth in 2017',true),
 ('Steve Smith','Australia','Modern','Batter','Medium','Made twin centuries at Edgbaston in 2019',true),
 ('Steve Smith','Australia','Modern','Batter','Medium','Scored 144 at Brisbane in 2014',true),
 ('Steve Smith','Australia','Modern','Batter','Medium','Started Tests as leg-spinner',true),
 ('Steve Smith','Australia','Modern','Batter','Medium','774 runs in 2019 Ashes',true),
 ('David Warner','Australia','Modern','Batter','Medium','Scored 163 against Sri Lanka in the 2012 CB Series',true),
 ('David Warner','Australia','Modern','Batter','Medium','Made a century before lunch at Sydney in 2017',true),
 ('David Warner','Australia','Modern','Batter','Medium','Player of tournament at the 2021 T20 World Cup',true),
 ('David Warner','Australia','Modern','Batter','Medium','International debut before first-class debut',true),
 ('David Warner','Australia','Modern','Batter','Medium','335 not out against Pakistan',true),
 ('Pat Cummins','Australia','Modern','Bowler','Medium','Took 6 for 79 on Test debut at Johannesburg',true),
 ('Pat Cummins','Australia','Modern','Bowler','Medium','Hit a 14-ball IPL fifty in 2022',true),
 ('Pat Cummins','Australia','Modern','Bowler','Medium','Scored 44 not out at Edgbaston in 2023',true),
 ('Pat Cummins','Australia','Modern','Bowler','Medium','Test debut at 18',true),
 ('Pat Cummins','Australia','Modern','Bowler','Medium','2023 ODI World Cup winning captain',true),
 ('Mitchell Starc','Australia','Modern','Bowler','Medium','Took 6 for 28 against New Zealand in Auckland in 2015',true),
 ('Mitchell Starc','Australia','Modern','Bowler','Medium','Took 6 for 50 at Galle in 2016',true),
 ('Mitchell Starc','Australia','Modern','Bowler','Medium','Bowled the first ball of the 2015 World Cup final',true),
 ('Mitchell Starc','Australia','Modern','Bowler','Medium','Left-arm pace',true),
 ('Mitchell Starc','Australia','Modern','Bowler','Medium','27 wickets at 2019 World Cup',true),
 ('Brett Lee','Australia','Classic','Bowler','Medium','Took 5 for 47 on Test debut at Melbourne',true),
 ('Brett Lee','Australia','Classic','Bowler','Medium','Finished with 310 Test wickets',true),
 ('Brett Lee','Australia','Classic','Bowler','Medium','Played guitar in the band Six & Out',true),
 ('Brett Lee','Australia','Classic','Bowler','Medium','2007 World T20 hat-trick',true),
 ('Brett Lee','Australia','Classic','Bowler','Medium','Binga',true),
 ('Michael Clarke','Australia','Modern','Batter','Hard','Scored 230 against South Africa at Adelaide',true),
 ('Michael Clarke','Australia','Modern','Batter','Hard','Took 6 for 9 at Mumbai in 2004',true),
 ('Michael Clarke','Australia','Modern','Batter','Hard','Made 161 not out at Cape Town in 2014',true),
 ('Michael Clarke','Australia','Modern','Batter','Hard','151 on Test debut',true),
 ('Michael Clarke','Australia','Modern','Batter','Hard','2015 World Cup winning captain',true),
 ('Shane Watson','Australia','Modern','All-rounder','Hard','Scored 185 not out against Bangladesh in an ODI',true),
 ('Shane Watson','Australia','Modern','All-rounder','Hard','Won IPL MVP in 2008',true),
 ('Shane Watson','Australia','Modern','All-rounder','Hard','Scored 176 at The Oval in 2013',true),
 ('Shane Watson','Australia','Modern','All-rounder','Hard','2012 World T20 player of tournament',true),
 ('Shane Watson','Australia','Modern','All-rounder','Hard','2018 IPL final century',true),
 ('Andrew Symonds','Australia','Classic','All-rounder','Hard','Scored 162 not out at Sydney in 2008',true),
 ('Andrew Symonds','Australia','Classic','All-rounder','Hard','Made 156 at Melbourne in the 2006 Ashes',true),
 ('Andrew Symonds','Australia','Classic','All-rounder','Hard','Played for Deccan Chargers in the IPL',true),
 ('Andrew Symonds','Australia','Classic','All-rounder','Hard','Bowled pace and spin',true),
 ('Andrew Symonds','Australia','Classic','All-rounder','Hard','143 not out against Pakistan in 2003 World Cup',true),
 ('Matthew Hayden','Australia','Classic','Batter','Hard','Scored 203 at Chennai in 2001',true),
 ('Matthew Hayden','Australia','Classic','Batter','Hard','Leading scorer at the 2007 ODI World Cup',true),
 ('Matthew Hayden','Australia','Classic','Batter','Hard','Scored 181 not out against New Zealand in an ODI',true),
 ('Matthew Hayden','Australia','Classic','Batter','Hard','Opened with Justin Langer',true),
 ('Matthew Hayden','Australia','Classic','Batter','Hard','380 against Zimbabwe',true),
 ('Nathan Lyon','Australia','Modern','Bowler','Hard','Took 8 for 50 at Bengaluru in 2017',true),
 ('Nathan Lyon','Australia','Modern','Bowler','Hard','Took 13 wickets at Adelaide against India in 2014',true),
 ('Nathan Lyon','Australia','Modern','Bowler','Hard','Reached 500 Test wickets at Perth in 2023',true),
 ('Nathan Lyon','Australia','Modern','Bowler','Hard','Former groundsman',true),
 ('Nathan Lyon','Australia','Modern','Bowler','Hard','Wicket with first Test delivery',true),
 ('Joe Root','England','Modern','Batter','Easy','Scored 254 at Old Trafford in 2016',true),
 ('Joe Root','England','Modern','Batter','Easy','Made 228 at Galle in 2021',true),
 ('Joe Root','England','Modern','Batter','Easy','Scored a double century in his 100th Test',true),
 ('Joe Root','England','Modern','Batter','Easy','Yorkshire batter',true),
 ('Joe Root','England','Modern','Batter','Easy','Test debut at Nagpur in 2012',true),
 ('Ben Stokes','England','Modern','All-rounder','Easy','Scored 258 at Cape Town in 2016',true),
 ('Ben Stokes','England','Modern','All-rounder','Easy','Made 155 at Lord''s in 2023',true),
 ('Ben Stokes','England','Modern','All-rounder','Easy','Scored 52 not out in the 2022 T20 World Cup final',true),
 ('Ben Stokes','England','Modern','All-rounder','Easy','Born in Christchurch',true),
 ('Ben Stokes','England','Modern','All-rounder','Easy','135 not out at Headingley in 2019',true),
 ('James Anderson','England','Modern','Bowler','Easy','Took 5 for 73 on Test debut at Lord''s',true),
 ('James Anderson','England','Modern','Bowler','Easy','Took 7 for 42 at Lord''s in 2017',true),
 ('James Anderson','England','Modern','Bowler','Easy','Dismissed Kraigg Brathwaite for his 500th Test wicket',true),
 ('James Anderson','England','Modern','Bowler','Easy','Lancashire swing bowler',true),
 ('James Anderson','England','Modern','Bowler','Easy','704 Test wickets',true),
 ('Stuart Broad','England','Modern','Bowler','Easy','Scored 169 at Lord''s in 2010',true),
 ('Stuart Broad','England','Modern','Bowler','Easy','Took 6 for 17 at Johannesburg in 2016',true),
 ('Stuart Broad','England','Modern','Bowler','Easy','Hit a six off his final Test delivery faced',true),
 ('Stuart Broad','England','Modern','Bowler','Easy','Son of Chris Broad',true),
 ('Stuart Broad','England','Modern','Bowler','Easy','8 for 15 at Trent Bridge',true),
 ('Alastair Cook','England','Modern','Batter','Easy','Scored 235 not out at Brisbane in 2010',true),
 ('Alastair Cook','England','Modern','Batter','Easy','Made 244 not out at Melbourne in 2017',true),
 ('Alastair Cook','England','Modern','Batter','Easy','Finished with 12472 Test runs',true),
 ('Alastair Cook','England','Modern','Batter','Easy','Essex opener',true),
 ('Alastair Cook','England','Modern','Batter','Easy','Centuries in first and last Tests',true),
 ('Kevin Pietersen','England','Modern','Batter','Medium','Scored 158 at The Oval in 2005',true),
 ('Kevin Pietersen','England','Modern','Batter','Medium','Made 227 at Adelaide in 2010',true),
 ('Kevin Pietersen','England','Modern','Batter','Medium','Scored 186 at Mumbai in 2012',true),
 ('Kevin Pietersen','England','Modern','Batter','Medium','Born in Pietermaritzburg',true),
 ('Kevin Pietersen','England','Modern','Batter','Medium','2010 World T20 player of tournament',true),
 ('Jos Buttler','England','Modern','Wicketkeeper','Medium','Scored 162 not out against Netherlands in 2022',true),
 ('Jos Buttler','England','Modern','Wicketkeeper','Medium','Made a T20I century against Sri Lanka in 2021',true),
 ('Jos Buttler','England','Modern','Wicketkeeper','Medium','Scored 116 not out against Delhi in IPL 2022',true),
 ('Jos Buttler','England','Modern','Wicketkeeper','Medium','Somerset-born keeper',true),
 ('Jos Buttler','England','Modern','Wicketkeeper','Medium','2022 T20 World Cup winning captain',true),
 ('Eoin Morgan','England','Modern','Batter','Medium','Hit 17 sixes against Afghanistan in the 2019 World Cup',true),
 ('Eoin Morgan','England','Modern','Batter','Medium','Scored 148 in that innings',true),
 ('Eoin Morgan','England','Modern','Batter','Medium','Made an ODI century for Ireland against Canada in 2007',true),
 ('Eoin Morgan','England','Modern','Batter','Medium','Previously represented Ireland',true),
 ('Eoin Morgan','England','Modern','Batter','Medium','2019 World Cup winning captain',true),
 ('Andrew Flintoff','England','Classic','All-rounder','Medium','Scored 102 at Trent Bridge in 2005',true),
 ('Andrew Flintoff','England','Classic','All-rounder','Medium','Took 5 for 92 at Lord''s in 2009',true),
 ('Andrew Flintoff','England','Classic','All-rounder','Medium','Ran out Ricky Ponting at The Oval in 2009',true),
 ('Andrew Flintoff','England','Classic','All-rounder','Medium','Lancashire pace all-rounder',true),
 ('Andrew Flintoff','England','Classic','All-rounder','Medium','Freddie',true),
 ('Ian Botham','England','Classic','All-rounder','Medium','Took 8 for 34 at Lord''s in 1978',true),
 ('Ian Botham','England','Classic','All-rounder','Medium','Scored 208 at The Oval in 1982',true),
 ('Ian Botham','England','Classic','All-rounder','Medium','Took five wickets and scored a century at Mumbai in 1980',true),
 ('Ian Botham','England','Classic','All-rounder','Medium','149 not out at Headingley in 1981',true),
 ('Ian Botham','England','Classic','All-rounder','Medium','Beefy',true),
 ('Kane Williamson','New Zealand','Modern','Batter','Easy','Scored 251 at Hamilton in 2020',true),
 ('Kane Williamson','New Zealand','Modern','Batter','Easy','Made 242 not out at Wellington in 2015',true),
 ('Kane Williamson','New Zealand','Modern','Batter','Easy','Scored a century in each innings at Hamilton in 2023',true),
 ('Kane Williamson','New Zealand','Modern','Batter','Easy','Test debut century in Ahmedabad',true),
 ('Kane Williamson','New Zealand','Modern','Batter','Easy','2021 WTC winning captain',true),
 ('Brendon McCullum','New Zealand','Modern','Wicketkeeper','Easy','Scored 225 at Hyderabad in 2010',true),
 ('Brendon McCullum','New Zealand','Modern','Wicketkeeper','Easy','Made 202 at Sharjah in 2014',true),
 ('Brendon McCullum','New Zealand','Modern','Wicketkeeper','Easy','Scored a 54-ball Test century at Christchurch',true),
 ('Brendon McCullum','New Zealand','Modern','Wicketkeeper','Easy','302 against India',true),
 ('Brendon McCullum','New Zealand','Modern','Wicketkeeper','Easy','158 not out in first IPL match',true),
 ('Trent Boult','New Zealand','Modern','Bowler','Easy','Took 7 for 34 against West Indies in an ODI',true),
 ('Trent Boult','New Zealand','Modern','Bowler','Easy','Took 6 for 30 at Hobart in 2011',true),
 ('Trent Boult','New Zealand','Modern','Bowler','Easy','Played for Mumbai in the 2020 IPL final',true),
 ('Trent Boult','New Zealand','Modern','Bowler','Easy','Left-arm swing',true),
 ('Trent Boult','New Zealand','Modern','Bowler','Easy','2019 World Cup hat-trick against Australia',true),
 ('Tim Southee','New Zealand','Modern','Bowler','Easy','Took 5 for 55 on Test debut',true),
 ('Tim Southee','New Zealand','Modern','Bowler','Easy','Took 10 wickets at Lord''s in 2013',true),
 ('Tim Southee','New Zealand','Modern','Bowler','Easy','Captained in the 2023 Wellington one-run Test win',true),
 ('Tim Southee','New Zealand','Modern','Bowler','Easy','77 not out on Test debut',true),
 ('Tim Southee','New Zealand','Modern','Bowler','Easy','7 for 33 against England in 2015 World Cup',true),
 ('Ross Taylor','New Zealand','Modern','Batter','Easy','Scored 181 not out against England in an ODI',true),
 ('Ross Taylor','New Zealand','Modern','Batter','Easy','Made 154 not out at Old Trafford in 2008',true),
 ('Ross Taylor','New Zealand','Modern','Batter','Easy','Played his 100th Test at Wellington in 2020',true),
 ('Ross Taylor','New Zealand','Modern','Batter','Easy','290 at Perth',true),
 ('Ross Taylor','New Zealand','Modern','Batter','Easy','Winning runs in 2021 WTC final',true),
 ('Martin Guptill','New Zealand','Modern','Batter','Medium','Scored 189 not out against England in Southampton',true),
 ('Martin Guptill','New Zealand','Modern','Batter','Medium','Made 180 not out against South Africa in Hamilton',true),
 ('Martin Guptill','New Zealand','Modern','Batter','Medium','Scored 105 in a T20I at Auckland in 2018',true),
 ('Martin Guptill','New Zealand','Modern','Batter','Medium','Opening batter',true),
 ('Martin Guptill','New Zealand','Modern','Batter','Medium','237 not out in 2015 World Cup',true),
 ('Daniel Vettori','New Zealand','Classic','All-rounder','Medium','Scored 140 at Colombo in 2009',true),
 ('Daniel Vettori','New Zealand','Classic','All-rounder','Medium','Took 7 for 87 at Auckland in 2000',true),
 ('Daniel Vettori','New Zealand','Classic','All-rounder','Medium','Played for Royal Challengers Bangalore as captain',true),
 ('Daniel Vettori','New Zealand','Classic','All-rounder','Medium','Test debut at 18',true),
 ('Daniel Vettori','New Zealand','Classic','All-rounder','Medium','Spinner known for glasses',true),
 ('Richard Hadlee','New Zealand','Classic','All-rounder','Medium','Took 15 wickets at Brisbane in 1985',true),
 ('Richard Hadlee','New Zealand','Classic','All-rounder','Medium','Scored 151 not out at Colombo in 1986',true),
 ('Richard Hadlee','New Zealand','Classic','All-rounder','Medium','Finished with 431 Test wickets',true),
 ('Richard Hadlee','New Zealand','Classic','All-rounder','Medium','9 for 52 at Brisbane',true),
 ('Richard Hadlee','New Zealand','Classic','All-rounder','Medium','First to 400 Test wickets',true),
 ('AB de Villiers','South Africa','Modern','Wicketkeeper','Easy','Scored 162 not out off 66 balls at Sydney in 2015',true),
 ('AB de Villiers','South Africa','Modern','Wicketkeeper','Easy','Made 278 not out at Abu Dhabi',true),
 ('AB de Villiers','South Africa','Modern','Wicketkeeper','Easy','Scored 133 not out against Mumbai in IPL 2015',true),
 ('AB de Villiers','South Africa','Modern','Wicketkeeper','Easy','31-ball ODI century',true),
 ('AB de Villiers','South Africa','Modern','Wicketkeeper','Easy','Mr 360',true),
 ('Jacques Kallis','South Africa','Classic','All-rounder','Easy','Scored 224 at Cape Town in 2012',true),
 ('Jacques Kallis','South Africa','Classic','All-rounder','Easy','Made 201 not out at Centurion in 2010',true),
 ('Jacques Kallis','South Africa','Classic','All-rounder','Easy','Player of match in 2012 IPL final',true),
 ('Jacques Kallis','South Africa','Classic','All-rounder','Easy','45 Test centuries',true),
 ('Jacques Kallis','South Africa','Classic','All-rounder','Easy','292 Test wickets',true),
 ('Dale Steyn','South Africa','Modern','Bowler','Easy','Took 7 for 51 at Nagpur in 2010',true),
 ('Dale Steyn','South Africa','Modern','Bowler','Easy','Took 6 for 8 at Johannesburg in 2013',true),
 ('Dale Steyn','South Africa','Modern','Bowler','Easy','Reached 400 Test wickets at Mirpur',true),
 ('Dale Steyn','South Africa','Modern','Bowler','Easy','439 Test wickets',true),
 ('Dale Steyn','South Africa','Modern','Bowler','Easy','Steyn Gun',true),
 ('Hashim Amla','South Africa','Modern','Batter','Easy','Scored 253 not out at Nagpur in 2010',true),
 ('Hashim Amla','South Africa','Modern','Batter','Easy','Made 208 at Centurion in 2015',true),
 ('Hashim Amla','South Africa','Modern','Batter','Easy','Scored 159 against Ireland at the 2015 World Cup',true),
 ('Hashim Amla','South Africa','Modern','Batter','Easy','311 not out at The Oval',true),
 ('Hashim Amla','South Africa','Modern','Batter','Easy','First South African Test triple centurion',true),
 ('Graeme Smith','South Africa','Classic','Batter','Easy','Scored 277 at Edgbaston in 2003',true),
 ('Graeme Smith','South Africa','Classic','Batter','Easy','Made 259 at Lord''s in 2003',true),
 ('Graeme Smith','South Africa','Classic','Batter','Easy','Scored 108 not out at Edgbaston in 2008',true),
 ('Graeme Smith','South Africa','Classic','Batter','Easy','Test captain at 22',true),
 ('Graeme Smith','South Africa','Classic','Batter','Easy','Captained over 100 Tests',true),
 ('Faf du Plessis','South Africa','Modern','Batter','Medium','Scored 199 at Centurion in 2020',true),
 ('Faf du Plessis','South Africa','Modern','Batter','Medium','Scored 119 in a T20I at Johannesburg in 2015',true),
 ('Faf du Plessis','South Africa','Modern','Batter','Medium','Test debut century at Adelaide',true),
 ('Faf du Plessis','South Africa','Modern','Batter','Medium','RCB captain in 2022',true),
 ('Kagiso Rabada','South Africa','Modern','Bowler','Medium','Took 13 wickets at Centurion against England in 2016',true),
 ('Kagiso Rabada','South Africa','Modern','Bowler','Medium','Took 6 for 16 on ODI debut',true),
 ('Kagiso Rabada','South Africa','Modern','Bowler','Medium','Won the 2020 IPL Purple Cap',true),
 ('Kagiso Rabada','South Africa','Modern','Bowler','Medium','2014 U19 World Cup star',true),
 ('Kagiso Rabada','South Africa','Modern','Bowler','Medium','ODI debut hat-trick',true),
 ('Quinton de Kock','South Africa','Modern','Wicketkeeper','Medium','Scored 178 against Australia at Centurion in 2016',true),
 ('Quinton de Kock','South Africa','Modern','Wicketkeeper','Medium','Made 141 not out at Gros Islet in 2021',true),
 ('Quinton de Kock','South Africa','Modern','Wicketkeeper','Medium','Scored 140 not out against KKR in IPL 2022',true),
 ('Quinton de Kock','South Africa','Modern','Wicketkeeper','Medium','Three consecutive ODI centuries against India in 2013',true),
 ('Quinton de Kock','South Africa','Modern','Wicketkeeper','Medium','Four centuries in 2023 World Cup',true),
 ('Shaun Pollock','South Africa','Classic','All-rounder','Medium','Took 7 for 87 at Adelaide in 1998',true),
 ('Shaun Pollock','South Africa','Classic','All-rounder','Medium','Scored 111 at Centurion against Sri Lanka',true),
 ('Shaun Pollock','South Africa','Classic','All-rounder','Medium','Finished with 393 ODI wickets',true),
 ('Shaun Pollock','South Africa','Classic','All-rounder','Medium','Son of Peter Pollock',true),
 ('Shaun Pollock','South Africa','Classic','All-rounder','Medium','421 Test wickets',true),
 ('Allan Donald','South Africa','Classic','Bowler','Medium','Took 8 for 71 at Harare in 1995',true),
 ('Allan Donald','South Africa','Classic','Bowler','Medium','Took 6 for 88 at Lord''s in 1998',true),
 ('Allan Donald','South Africa','Classic','Bowler','Medium','Played county cricket for Warwickshire',true),
 ('Allan Donald','South Africa','Classic','Bowler','Medium','330 Test wickets',true),
 ('Allan Donald','South Africa','Classic','Bowler','Medium','White Lightning',true),
 ('Wasim Akram','Pakistan','Classic','Bowler','Easy','Scored 257 not out at Sheikhupura',true),
 ('Wasim Akram','Pakistan','Classic','Bowler','Easy','Took 7 for 119 at Melbourne in 1990',true),
 ('Wasim Akram','Pakistan','Classic','Bowler','Easy','Finished with 414 Test wickets',true),
 ('Wasim Akram','Pakistan','Classic','Bowler','Easy','502 ODI wickets',true),
 ('Wasim Akram','Pakistan','Classic','Bowler','Easy','1992 World Cup final player of match',true),
 ('Waqar Younis','Pakistan','Classic','Bowler','Easy','Took 7 for 36 at Leeds in 2001 ODI',true),
 ('Waqar Younis','Pakistan','Classic','Bowler','Easy','Took 7 for 76 at Faisalabad in 1993',true),
 ('Waqar Younis','Pakistan','Classic','Bowler','Easy','Finished with 416 ODI wickets',true),
 ('Waqar Younis','Pakistan','Classic','Bowler','Easy','Reverse swing yorkers',true),
 ('Waqar Younis','Pakistan','Classic','Bowler','Easy','Burewala Express',true),
 ('Imran Khan','Pakistan','Classic','All-rounder','Easy','Scored 136 at Adelaide in 1990',true),
 ('Imran Khan','Pakistan','Classic','All-rounder','Easy','Took 8 for 58 at Lahore in 1982',true),
 ('Imran Khan','Pakistan','Classic','All-rounder','Easy','Finished with six Test centuries',true),
 ('Imran Khan','Pakistan','Classic','All-rounder','Easy','362 Test wickets',true),
 ('Imran Khan','Pakistan','Classic','All-rounder','Easy','1992 World Cup winning captain',true),
 ('Inzamam-ul-Haq','Pakistan','Classic','Batter','Easy','Scored 60 off 37 balls in 1992 World Cup semifinal',true),
 ('Inzamam-ul-Haq','Pakistan','Classic','Batter','Easy','Made a century in his 100th Test',true),
 ('Inzamam-ul-Haq','Pakistan','Classic','Batter','Easy','Scored 184 at Sharjah in 2002',true),
 ('Inzamam-ul-Haq','Pakistan','Classic','Batter','Easy','329 against New Zealand',true),
 ('Inzamam-ul-Haq','Pakistan','Classic','Batter','Easy','Inzi',true),
 ('Shahid Afridi','Pakistan','Classic','All-rounder','Easy','Took 7 for 12 against West Indies in 2013',true),
 ('Shahid Afridi','Pakistan','Classic','All-rounder','Easy','Scored 54 not out in the 2009 World T20 final',true),
 ('Shahid Afridi','Pakistan','Classic','All-rounder','Easy','Took 395 ODI wickets',true),
 ('Shahid Afridi','Pakistan','Classic','All-rounder','Easy','37-ball ODI century in 1996',true),
 ('Shahid Afridi','Pakistan','Classic','All-rounder','Easy','2009 World T20 final player of match',true),
 ('Babar Azam','Pakistan','Modern','Batter','Medium','Scored 196 at Karachi in 2022',true),
 ('Babar Azam','Pakistan','Modern','Batter','Medium','Made 158 at Edgbaston in 2021',true),
 ('Babar Azam','Pakistan','Modern','Batter','Medium','Scored 122 in a T20I at Centurion in 2021',true),
 ('Babar Azam','Pakistan','Modern','Batter','Medium','Three consecutive ODI centuries against West Indies in 2016',true),
 ('Babar Azam','Pakistan','Modern','Batter','Medium','2022 T20 World Cup finalist captain',true),
 ('Shaheen Afridi','Pakistan','Modern','Bowler','Medium','Took 4 for 22 against Bangladesh in the 2023 World Cup',true),
 ('Shaheen Afridi','Pakistan','Modern','Bowler','Medium','Took 6 for 51 at Kingston in 2021',true),
 ('Shaheen Afridi','Pakistan','Modern','Bowler','Medium','Captained Lahore to PSL titles in 2022 and 2023',true),
 ('Shaheen Afridi','Pakistan','Modern','Bowler','Medium','Left-arm pace',true),
 ('Shaheen Afridi','Pakistan','Modern','Bowler','Medium','Dismissed both Indian openers in 2021 T20 World Cup',true),
 ('Mohammad Rizwan','Pakistan','Modern','Wicketkeeper','Medium','Scored 104 not out against South Africa in a T20I in 2021',true),
 ('Mohammad Rizwan','Pakistan','Modern','Wicketkeeper','Medium','Made 171 not out at Rawalpindi in 2024',true),
 ('Mohammad Rizwan','Pakistan','Modern','Wicketkeeper','Medium','Scored 131 not out against Sri Lanka in 2023 World Cup',true),
 ('Mohammad Rizwan','Pakistan','Modern','Wicketkeeper','Medium','Over 1000 T20I runs in 2021',true),
 ('Mohammad Rizwan','Pakistan','Modern','Wicketkeeper','Medium','Keeper from Peshawar',true),
 ('Shoaib Akhtar','Pakistan','Classic','Bowler','Medium','Took 6 for 11 against New Zealand at Lahore in 2002',true),
 ('Shoaib Akhtar','Pakistan','Classic','Bowler','Medium','Took 5 for 21 against Australia at Colombo in 2002',true),
 ('Shoaib Akhtar','Pakistan','Classic','Bowler','Medium','Dismissed Dravid and Tendulkar with consecutive balls at Kolkata in 1999',true),
 ('Shoaib Akhtar','Pakistan','Classic','Bowler','Medium','Delivery above 161 km/h in 2003',true),
 ('Shoaib Akhtar','Pakistan','Classic','Bowler','Medium','Rawalpindi Express',true),
 ('Saeed Anwar','Pakistan','Classic','Batter','Medium','Scored 188 not out at Kolkata in 1999',true),
 ('Saeed Anwar','Pakistan','Classic','Batter','Medium','Made 176 at Brisbane in 1999',true),
 ('Saeed Anwar','Pakistan','Classic','Batter','Medium','Scored 113 against India at the 2003 World Cup',true),
 ('Saeed Anwar','Pakistan','Classic','Batter','Medium','Left-handed opener',true),
 ('Saeed Anwar','Pakistan','Classic','Batter','Medium','194 against India in Chennai',true),
 ('Kumar Sangakkara','Sri Lanka','Modern','Wicketkeeper','Easy','Scored 287 at Colombo in 2006',true),
 ('Kumar Sangakkara','Sri Lanka','Modern','Wicketkeeper','Easy','Made 192 at Hobart in 2007',true),
 ('Kumar Sangakkara','Sri Lanka','Modern','Wicketkeeper','Easy','Finished with 12400 Test runs',true),
 ('Kumar Sangakkara','Sri Lanka','Modern','Wicketkeeper','Easy','319 against Bangladesh',true),
 ('Kumar Sangakkara','Sri Lanka','Modern','Wicketkeeper','Easy','Four consecutive centuries in 2015 World Cup',true),
 ('Mahela Jayawardene','Sri Lanka','Classic','Batter','Easy','Scored 180 at Galle against England in 2012',true),
 ('Mahela Jayawardene','Sri Lanka','Classic','Batter','Easy','Made 123 at Adelaide in 2006',true),
 ('Mahela Jayawardene','Sri Lanka','Classic','Batter','Easy','Captained in the 2007 World Cup final',true),
 ('Mahela Jayawardene','Sri Lanka','Classic','Batter','Easy','374 against South Africa',true),
 ('Mahela Jayawardene','Sri Lanka','Classic','Batter','Easy','2011 World Cup final century',true),
 ('Muttiah Muralitharan','Sri Lanka','Classic','Bowler','Easy','Took 16 wickets at The Oval in 1998',true),
 ('Muttiah Muralitharan','Sri Lanka','Classic','Bowler','Easy','Took 9 for 51 at Kandy in 2002',true),
 ('Muttiah Muralitharan','Sri Lanka','Classic','Bowler','Easy','Dismissed Pragyan Ojha for his 800th Test wicket',true),
 ('Muttiah Muralitharan','Sri Lanka','Classic','Bowler','Easy','534 ODI wickets',true),
 ('Muttiah Muralitharan','Sri Lanka','Classic','Bowler','Easy','800 Test wickets',true),
 ('Lasith Malinga','Sri Lanka','Modern','Bowler','Easy','Took 4 wickets in 4 balls against New Zealand in 2019',true),
 ('Lasith Malinga','Sri Lanka','Modern','Bowler','Easy','Won the 2011 IPL Purple Cap',true),
 ('Lasith Malinga','Sri Lanka','Modern','Bowler','Easy','Slingy action',true),
 ('Lasith Malinga','Sri Lanka','Modern','Bowler','Easy','Four wickets in four balls in 2007 World Cup',true),
 ('Sanath Jayasuriya','Sri Lanka','Classic','All-rounder','Easy','Scored 189 against India at Sharjah in 2000',true),
 ('Sanath Jayasuriya','Sri Lanka','Classic','All-rounder','Easy','Made 213 at The Oval in 1998',true),
 ('Sanath Jayasuriya','Sri Lanka','Classic','All-rounder','Easy','Scored 134 against Pakistan in Singapore in 1996',true),
 ('Sanath Jayasuriya','Sri Lanka','Classic','All-rounder','Easy','340 against India',true),
 ('Sanath Jayasuriya','Sri Lanka','Classic','All-rounder','Easy','1996 World Cup player of tournament',true),
 ('Tillakaratne Dilshan','Sri Lanka','Modern','Batter','Medium','Scored 193 at Lord''s in 2011',true),
 ('Tillakaratne Dilshan','Sri Lanka','Modern','Batter','Medium','Made 104 not out in a T20I at Pallekele in 2011',true),
 ('Tillakaratne Dilshan','Sri Lanka','Modern','Batter','Medium','Scored 161 not out against Bangladesh in 2015 World Cup',true),
 ('Tillakaratne Dilshan','Sri Lanka','Modern','Batter','Medium','2011 World Cup leading scorer',true),
 ('Tillakaratne Dilshan','Sri Lanka','Modern','Batter','Medium','Dilscoop',true),
 ('Chaminda Vaas','Sri Lanka','Classic','Bowler','Medium','Took 14 wickets at Napier in 1995',true),
 ('Chaminda Vaas','Sri Lanka','Classic','Bowler','Medium','Scored 100 not out at Colombo in 2007',true),
 ('Chaminda Vaas','Sri Lanka','Classic','Bowler','Medium','Finished with 400 ODI wickets',true),
 ('Chaminda Vaas','Sri Lanka','Classic','Bowler','Medium','8 for 19 against Zimbabwe',true),
 ('Chaminda Vaas','Sri Lanka','Classic','Bowler','Medium','Hat-trick with first three balls in 2003 World Cup match',true),
 ('Aravinda de Silva','Sri Lanka','Classic','Batter','Medium','Scored 107 not out at Lahore in the 1996 World Cup final',true),
 ('Aravinda de Silva','Sri Lanka','Classic','Batter','Medium','Made 168 at Brisbane in 1989',true),
 ('Aravinda de Silva','Sri Lanka','Classic','Batter','Medium','Scored twin centuries at Colombo against Pakistan in 1997',true),
 ('Aravinda de Silva','Sri Lanka','Classic','Batter','Medium','267 against New Zealand',true),
 ('Aravinda de Silva','Sri Lanka','Classic','Batter','Medium','Century and three wickets in 1996 World Cup final',true),
 ('Brian Lara','West Indies','Classic','Batter','Easy','Scored 153 not out at Bridgetown in 1999',true),
 ('Brian Lara','West Indies','Classic','Batter','Easy','Made 277 at Sydney in 1993',true),
 ('Brian Lara','West Indies','Classic','Batter','Easy','Scored 375 at St John''s in 1994',true),
 ('Brian Lara','West Indies','Classic','Batter','Easy','501 not out in first-class cricket',true),
 ('Brian Lara','West Indies','Classic','Batter','Easy','400 not out in Tests',true),
 ('Viv Richards','West Indies','Classic','Batter','Easy','Scored 291 at The Oval in 1976',true),
 ('Viv Richards','West Indies','Classic','Batter','Easy','Made a 56-ball Test century at St John''s in 1986',true),
 ('Viv Richards','West Indies','Classic','Batter','Easy','Scored 138 not out in the 1979 World Cup final',true),
 ('Viv Richards','West Indies','Classic','Batter','Easy','189 not out in ODI in 1984',true),
 ('Viv Richards','West Indies','Classic','Batter','Easy','Antiguan Master Blaster',true),
 ('Chris Gayle','West Indies','Modern','Batter','Easy','Scored 333 at Galle in 2010',true),
 ('Chris Gayle','West Indies','Modern','Batter','Easy','Made 215 against Zimbabwe in the 2015 World Cup',true),
 ('Chris Gayle','West Indies','Modern','Batter','Easy','Scored 117 in the first men''s T20 World Cup match',true),
 ('Chris Gayle','West Indies','Modern','Batter','Easy','Two Test triple centuries',true),
 ('Chris Gayle','West Indies','Modern','Batter','Easy','175 not out in IPL',true),
 ('Kieron Pollard','West Indies','Modern','All-rounder','Easy','Scored 83 off 31 balls against Punjab in IPL 2019',true),
 ('Kieron Pollard','West Indies','Modern','All-rounder','Easy','Made 87 not out against Chennai in IPL 2021',true),
 ('Kieron Pollard','West Indies','Modern','All-rounder','Easy','Played his 100th T20I in 2022',true),
 ('Kieron Pollard','West Indies','Modern','All-rounder','Easy','Six sixes against Sri Lanka in 2021',true),
 ('Kieron Pollard','West Indies','Modern','All-rounder','Easy','Long-time Mumbai Indians all-rounder',true),
 ('Andre Russell','West Indies','Modern','All-rounder','Easy','Scored 88 not out off 36 balls against Chennai in IPL 2018',true),
 ('Andre Russell','West Indies','Modern','All-rounder','Easy','Hit 48 not out off 13 balls against RCB in IPL 2019',true),
 ('Andre Russell','West Indies','Modern','All-rounder','Easy','IPL MVP in 2015 and 2019',true),
 ('Andre Russell','West Indies','Modern','All-rounder','Easy','Dre Russ',true),
 ('Dwayne Bravo','West Indies','Modern','All-rounder','Medium','Scored 107 at Hobart in 2005',true),
 ('Dwayne Bravo','West Indies','Modern','All-rounder','Medium','Took 6 for 55 at Manchester in 2004',true),
 ('Dwayne Bravo','West Indies','Modern','All-rounder','Medium','Took 32 wickets in IPL 2013',true),
 ('Dwayne Bravo','West Indies','Modern','All-rounder','Medium','Purple Caps in 2013 and 2015',true),
 ('Dwayne Bravo','West Indies','Modern','All-rounder','Medium','Song Champion',true),
 ('Courtney Walsh','West Indies','Classic','Bowler','Medium','Took 5 wickets for 1 run against Sri Lanka in an ODI',true),
 ('Courtney Walsh','West Indies','Classic','Bowler','Medium','Finished with 519 Test wickets',true),
 ('Courtney Walsh','West Indies','Classic','Bowler','Medium','Captained West Indies in 22 Tests',true),
 ('Courtney Walsh','West Indies','Classic','Bowler','Medium','Gloucestershire county bowler',true),
 ('Courtney Walsh','West Indies','Classic','Bowler','Medium','First to 500 Test wickets',true),
 ('Curtly Ambrose','West Indies','Classic','Bowler','Medium','Took 6 for 24 at Port of Spain in 1994',true),
 ('Curtly Ambrose','West Indies','Classic','Bowler','Medium','Took 8 for 45 at Bridgetown in 1990',true),
 ('Curtly Ambrose','West Indies','Classic','Bowler','Medium','Dismissed Mike Atherton 17 times in Tests',true),
 ('Curtly Ambrose','West Indies','Classic','Bowler','Medium','7 wickets for 1 run in Perth spell',true),
 ('Curtly Ambrose','West Indies','Classic','Bowler','Medium','405 Test wickets',true),
 ('Shakib Al Hasan','Bangladesh','Modern','All-rounder','Easy','Scored 217 at Wellington in 2017',true),
 ('Shakib Al Hasan','Bangladesh','Modern','All-rounder','Easy','Took 5 for 29 against Afghanistan in 2019 World Cup',true),
 ('Shakib Al Hasan','Bangladesh','Modern','All-rounder','Easy','Scored 114 against New Zealand in 2017 Champions Trophy',true),
 ('Shakib Al Hasan','Bangladesh','Modern','All-rounder','Easy','606 runs at 2019 World Cup',true),
 ('Shakib Al Hasan','Bangladesh','Modern','All-rounder','Easy','Century and ten wickets in 2014 Zimbabwe Test',true),
 ('Tamim Iqbal','Bangladesh','Modern','Batter','Easy','Scored 206 at Khulna in 2015',true),
 ('Tamim Iqbal','Bangladesh','Modern','Batter','Easy','Made 154 against Zimbabwe in an ODI in 2009',true),
 ('Tamim Iqbal','Bangladesh','Modern','Batter','Easy','Scored 128 against England in 2017 Champions Trophy',true),
 ('Tamim Iqbal','Bangladesh','Modern','Batter','Easy','Consecutive Test centuries in England in 2010',true),
 ('Tamim Iqbal','Bangladesh','Modern','Batter','Easy','First Bangladesh men''s T20I century',true),
 ('Mushfiqur Rahim','Bangladesh','Modern','Wicketkeeper','Easy','Scored 219 not out at Mirpur in 2018',true),
 ('Mushfiqur Rahim','Bangladesh','Modern','Wicketkeeper','Easy','Made 203 not out against Zimbabwe in 2020',true),
 ('Mushfiqur Rahim','Bangladesh','Modern','Wicketkeeper','Easy','Scored 144 against Sri Lanka in 2018 Asia Cup',true),
 ('Mushfiqur Rahim','Bangladesh','Modern','Wicketkeeper','Easy','Test debut at Lord''s in 2005',true),
 ('Mushfiqur Rahim','Bangladesh','Modern','Wicketkeeper','Easy','First Bangladesh Test double century',true),
 ('Mustafizur Rahman','Bangladesh','Modern','Bowler','Easy','Took 5 for 50 against India on ODI debut',true),
 ('Mustafizur Rahman','Bangladesh','Modern','Bowler','Easy','Won IPL emerging player award in 2016',true),
 ('Mustafizur Rahman','Bangladesh','Modern','Bowler','Easy','Took 5 for 59 against India in 2019 World Cup',true),
 ('Mustafizur Rahman','Bangladesh','Modern','Bowler','Easy','11 wickets in first two ODIs',true),
 ('Mustafizur Rahman','Bangladesh','Modern','Bowler','Easy','The Fizz',true),
 ('Rashid Khan','Afghanistan','Modern','Bowler','Easy','Took 11 wickets at Abu Dhabi against Zimbabwe in 2021',true),
 ('Rashid Khan','Afghanistan','Modern','Bowler','Easy','Took 4 wickets in 4 balls against Ireland in 2019',true),
 ('Rashid Khan','Afghanistan','Modern','Bowler','Easy','7 for 18 against West Indies',true),
 ('Rashid Khan','Afghanistan','Modern','Bowler','Easy','2024 T20 World Cup semifinal captain',true),
 ('Mohammad Nabi','Afghanistan','Modern','All-rounder','Easy','Played for Sunrisers Hyderabad in IPL 2017',true),
 ('Mohammad Nabi','Afghanistan','Modern','All-rounder','Easy','Scored 89 against Zimbabwe in a T20I in 2019',true),
 ('Mohammad Nabi','Afghanistan','Modern','All-rounder','Easy','Played inaugural Afghanistan Test',true),
 ('Mohammad Nabi','Afghanistan','Modern','All-rounder','Easy','The President',true),
 ('Mujeeb Ur Rahman','Afghanistan','Modern','Bowler','Easy','Took 3 for 16 against England in 2023 World Cup',true),
 ('Mujeeb Ur Rahman','Afghanistan','Modern','Bowler','Easy','Played for Punjab in IPL 2018',true),
 ('Mujeeb Ur Rahman','Afghanistan','Modern','Bowler','Easy','Took 5 for 20 against Scotland in 2021 T20 World Cup',true),
 ('Mujeeb Ur Rahman','Afghanistan','Modern','Bowler','Easy','ODI debut at 16',true),
 ('Mujeeb Ur Rahman','Afghanistan','Modern','Bowler','Easy','Mystery spinner with five wickets against Zimbabwe in 2018',true),
 ('Rahmanullah Gurbaz','Afghanistan','Modern','Wicketkeeper','Easy','Scored 151 against Pakistan in an ODI in 2023',true),
 ('Rahmanullah Gurbaz','Afghanistan','Modern','Wicketkeeper','Easy','Scored 80 against New Zealand in 2024 T20 World Cup',true),
 ('Rahmanullah Gurbaz','Afghanistan','Modern','Wicketkeeper','Easy','Scored 100 against Bangladesh in an ODI in 2024',true),
 ('Rahmanullah Gurbaz','Afghanistan','Modern','Wicketkeeper','Easy','ODI debut century against Ireland',true),
 ('Rahmanullah Gurbaz','Afghanistan','Modern','Wicketkeeper','Easy','KKR keeper in 2024 IPL final',true),
 ('Andy Flower','Zimbabwe','Classic','Wicketkeeper','Easy','Scored 199 not out at Harare against South Africa in 2001',true),
 ('Andy Flower','Zimbabwe','Classic','Wicketkeeper','Easy','Finished with a Test batting average above 51',true),
 ('Andy Flower','Zimbabwe','Classic','Wicketkeeper','Easy','Wore a black armband at the 2003 World Cup',true),
 ('Andy Flower','Zimbabwe','Classic','Wicketkeeper','Easy','232 not out at Nagpur',true),
 ('Andy Flower','Zimbabwe','Classic','Wicketkeeper','Easy','Coached England to 2010 World T20 title',true),
 ('Heath Streak','Zimbabwe','Classic','All-rounder','Easy','Took 6 for 73 at Harare against Pakistan in 1995',true),
 ('Heath Streak','Zimbabwe','Classic','All-rounder','Easy','Scored 127 not out at Harare against West Indies in 2003',true),
 ('Heath Streak','Zimbabwe','Classic','All-rounder','Easy','Took 239 ODI wickets',true),
 ('Heath Streak','Zimbabwe','Classic','All-rounder','Easy','216 Test wickets',true),
 ('Heath Streak','Zimbabwe','Classic','All-rounder','Easy','Former captain from Bulawayo',true),
 ('Paul Stirling','Ireland','Modern','Batter','Easy','Scored 142 against England at Southampton in 2020',true),
 ('Paul Stirling','Ireland','Modern','Batter','Easy','Made 131 against UAE in an ODI in 2021',true),
 ('Paul Stirling','Ireland','Modern','Batter','Easy','Scored 115 not out against Zimbabwe in a T20I in 2021',true),
 ('Paul Stirling','Ireland','Modern','Batter','Easy','177 against Canada in ODI',true),
 ('Paul Stirling','Ireland','Modern','Batter','Easy','Opening batter from Belfast',true)
on conflict do nothing;
commit;
