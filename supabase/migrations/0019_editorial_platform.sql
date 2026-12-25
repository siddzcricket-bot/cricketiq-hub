-- Editorial workflow: contributors never write the public articles table directly.
-- Approved revisions are applied transactionally by admins; previous live content
-- stays published while an author prepares a new revision.
begin;
create table public.contributor_access (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null check(status in ('pending','approved','rejected','suspended')),
  introduction text not null default '', interests text not null default '', sample text not null default '',
  feedback text not null default '', requested_at timestamptz not null default now(),
  decided_at timestamptz, decided_by uuid references public.profiles(id) on delete set null
);
create table public.author_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  name text not null, bio text not null default '', photo_url text,
  updated_at timestamptz not null default now()
);
create table public.article_submissions (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles(id) on delete cascade,
  article_id bigint references public.articles(id) on delete set null,
  status text not null default 'draft' check(status in ('draft','submitted','in_review','changes_requested','rejected','approved')),
  content jsonb not null default '{}', version int not null default 0,
  feedback text not null default '', created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), submitted_at timestamptz,
  unique(article_id)
);
create table public.editorial_activity (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  author_id uuid references public.profiles(id) on delete set null,
  submission_id bigint references public.article_submissions(id) on delete set null,
  action text not null, feedback text not null default '', snapshot jsonb,
  created_at timestamptz not null default now()
);
create table public.contributor_notifications (
  id bigint generated always as identity primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null, submission_id bigint references public.article_submissions(id) on delete set null,
  created_at timestamptz not null default now(), read_at timestamptz
);
create table public.article_bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  article_id bigint not null references public.articles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(user_id,article_id)
);
-- A pseudonymous visitor key and a half-hour time bucket prevent simple refresh inflation.
-- Raw visitor keys are never exposed by the public catalog or contributor analytics.
create table public.article_view_events (
  article_id bigint not null references public.articles(id) on delete cascade,
  visitor_key text not null, bucket timestamptz not null, viewed_at timestamptz not null default now(),
  primary key(article_id,visitor_key,bucket)
);
create index article_view_date_idx on public.article_view_events(viewed_at,article_id);
create index editorial_activity_author_idx on public.editorial_activity(author_id,created_at desc);
create index article_submissions_author_idx on public.article_submissions(author_id,updated_at desc);
alter table public.articles add column view_count bigint not null default 0;
create index articles_views_idx on public.articles(status,view_count desc);
create table public.cricket_history_events (
  id bigint generated always as identity primary key, event_date date not null,
  title text not null, description text not null default '', category text not null default 'History',
  image_url text, source_url text, is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(event_date,title)
);
create index history_calendar_idx on public.cricket_history_events(extract(month from event_date),extract(day from event_date),is_published);
insert into public.cricket_history_events(event_date,title,category,is_published) values
 ('1983-06-25','India won its first men’s ODI World Cup at Lord’s.','Milestone',true),
 ('2011-04-02','India won the men’s ODI World Cup in Mumbai.','Milestone',true),
 ('2007-09-24','India won the inaugural men’s T20 World Cup.','Milestone',true),
 ('2023-11-19','Australia won the men’s ODI World Cup in Ahmedabad.','Milestone',true),
 ('2024-06-29','India won the men’s T20 World Cup in Barbados.','Milestone',true),
 ('2019-07-14','England won its first men’s ODI World Cup.','Milestone',true)
on conflict do nothing;
-- Additional curated entries are paraphrased from the linked ICC reports.
insert into public.cricket_history_events(event_date,title,description,category,source_url,is_published) values
 ('2024-12-26','Sam Konstas made his Test debut at the MCG','Australia’s teenage opener struck a half-century against India on the first day of the Boxing Day Test.','Debut','https://www.icc-cricket.com/tournaments/world-test-championship/news/live-india-leave-out-star-batter-as-australia-bat-first-at-mcg',true),
 ('2020-12-26','Shubman Gill made his Test debut in Melbourne','India began the second Test against Australia with Ajinkya Rahane captaining the side and Gill opening the batting.','Debut','https://www.icc-cricket.com/news/unchanged-australia-take-on-ajinkya-rahanes-india',true),
 ('2012-03-16','Sachin Tendulkar reached 100 international hundreds','He completed the landmark against Bangladesh in the Asia Cup.','Record','https://www.icc-cricket.com/news/tendulkar-becomes-first-to-score-100-centuries',true),
 ('2010-02-24','Tendulkar scored the first men’s ODI double century','His unbeaten 200 came against South Africa in Gwalior.','Record','https://www.icc-cricket.com/news/tendulkar-achieves-highest-odi-score-in-history',true),
 ('2021-01-19','India clinched the Test series at the Gabba','Rishabh Pant finished unbeaten as India chased 328 to beat Australia in Brisbane.','Historic match','https://www.icc-cricket.com/news/rishabh-pant-leads-brilliant-india-to-historic-win-at-the-gabba',true),
 ('2019-08-25','Ben Stokes guided England to a dramatic Headingley win','Stokes finished on 135 not out in a one-wicket Ashes victory, with Jack Leach supporting the final partnership.','Historic match','https://www.icc-cricket.com/news/ben-stokes-remarkable-135-leads-england-to-incredible-one-wicket-victory',true),
 ('2021-11-14','Australia won its first men’s T20 World Cup','Mitchell Marsh helped Australia defeat New Zealand in Dubai.','Milestone','https://www.icc-cricket.com/news/magical-marsh-innings-fires-australia-to-maiden-icc-mens-t20-world-cup-crown',true),
 ('2022-10-23','Virat Kohli guided India to a last-ball World Cup victory','Kohli scored an unbeaten 82 against Pakistan at the Melbourne Cricket Ground.','Historic match','https://www.icc-cricket.com/news/i-am-really-lost-for-words-virat-kohli-after-his-match-winning-knock-against-pakistan',true)
on conflict do nothing;

create function public.is_contributor() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from profiles p left join contributor_access a on a.user_id=p.id where p.id=auth.uid() and p.is_active and (p.role='admin' or a.status='approved'))
$$;
create function public.editorial_active() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from profiles where id=auth.uid() and is_active)
$$;

alter table public.contributor_access enable row level security;
alter table public.author_profiles enable row level security;
alter table public.article_submissions enable row level security;
alter table public.editorial_activity enable row level security;
alter table public.contributor_notifications enable row level security;
alter table public.article_bookmarks enable row level security;
alter table public.article_view_events enable row level security;
alter table public.cricket_history_events enable row level security;
create policy contributor_access_read on public.contributor_access for select using(user_id=auth.uid() or public.is_admin());
create policy public_author_read on public.author_profiles for select using(true);
create policy submission_read on public.article_submissions for select using(public.is_admin() or (author_id=auth.uid() and public.is_contributor()));
create policy activity_read on public.editorial_activity for select using(public.is_admin() or (author_id=auth.uid() and public.is_contributor()));
create policy notification_read on public.contributor_notifications for select using(user_id=auth.uid() and public.editorial_active());
create policy bookmark_read on public.article_bookmarks for select using(user_id=auth.uid() and public.editorial_active());
create policy history_read on public.cricket_history_events for select using(is_published or public.is_admin());
create policy history_write on public.cricket_history_events for all using(public.is_admin()) with check(public.is_admin());
grant select on public.author_profiles,public.cricket_history_events to anon,authenticated;
grant select on public.contributor_access,public.article_submissions,public.editorial_activity,public.contributor_notifications,public.article_bookmarks to authenticated;
grant insert,update,delete on public.cricket_history_events to authenticated;

-- The public catalog contains only fields intended for publication, no private profile information.
create view public.article_public_catalog with (security_invoker=true) as
 select a.*, c.name category_name,c.slug category_slug,coalesce(p.name,'CricketIQ Editorial') author_name,p.user_id public_author_id
 from public.articles a left join public.article_categories c on c.id=a.category_id
 left join public.author_profiles p on p.user_id=a.author_id where a.status='published';
grant select on public.article_public_catalog to anon,authenticated;
create view public.editorial_users with (security_invoker=true) as
 select p.id,p.display_name,p.role,p.is_active,p.created_at,a.status contributor_status,
 case when p.role='admin' then 'admin' when a.status='approved' then 'contributor' else 'user' end effective_role
 from profiles p left join contributor_access a on a.user_id=p.id;
grant select on public.editorial_users to authenticated;
-- Record direct admin article edits/publication as well as the review RPC actions.
create function public.audit_admin_article_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if public.is_admin() then
  if tg_op='DELETE' then insert into editorial_activity(actor_id,author_id,action,snapshot) values(auth.uid(),old.author_id,'admin_article_deleted',to_jsonb(old)); return old; end if;
  if tg_op='INSERT' or (to_jsonb(new)-'view_count') is distinct from (to_jsonb(old)-'view_count') then
   insert into editorial_activity(actor_id,author_id,action,snapshot) values(auth.uid(),new.author_id,'admin_article_'||lower(tg_op),to_jsonb(new));
  end if;
 end if;
 return new;
end $$;
create trigger editorial_admin_article_audit after insert or update or delete on public.articles for each row execute function public.audit_admin_article_change();


create function public.request_contributor(p_intro text,p_interests text,p_sample text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.editorial_active() then raise exception 'Active account required'; end if;
 if length(trim(coalesce(p_intro,''))) not between 10 and 3000 or length(coalesce(p_interests,''))>500 or length(coalesce(p_sample,''))>10000 then raise exception 'Invalid application'; end if;
 insert into contributor_access(user_id,status,introduction,interests,sample)
 values(auth.uid(),'pending',trim(p_intro),coalesce(p_interests,''),coalesce(p_sample,''))
 on conflict(user_id) do update set status='pending',introduction=excluded.introduction,interests=excluded.interests,sample=excluded.sample,feedback='',requested_at=now(),decided_at=null,decided_by=null
 where contributor_access.status='rejected';
 if not found then raise exception 'Application already exists; contact an admin if suspended'; end if;
 insert into editorial_activity(actor_id,author_id,action) values(auth.uid(),auth.uid(),'access_requested');
end $$;
create function public.manage_contributor(p_user uuid,p_status text,p_feedback text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if p_status not in ('approved','rejected','suspended') or p_status is null or length(coalesce(p_feedback,''))>3000 then raise exception 'Invalid decision'; end if;
 if not exists(select 1 from profiles where id=p_user) then raise exception 'User not found'; end if;
 -- Even an admin role assignment must refer to a real user application.
 if not exists(select 1 from contributor_access where user_id=p_user) then raise exception 'User must request contributor access first'; end if;
 if p_status in ('rejected','suspended') and length(trim(coalesce(p_feedback,'')))=0 then raise exception 'Provide a reason'; end if;
 insert into contributor_access(user_id,status,feedback,decided_at,decided_by) values(p_user,p_status,coalesce(p_feedback,''),now(),auth.uid())
 on conflict(user_id) do update set status=excluded.status,feedback=excluded.feedback,decided_at=now(),decided_by=auth.uid();
 insert into editorial_activity(actor_id,author_id,action,feedback) values(auth.uid(),p_user,'access_'||p_status,coalesce(p_feedback,''));
 insert into contributor_notifications(user_id,message) values(p_user,'Contributor access: '||p_status||'. '||coalesce(p_feedback,''));
end $$;
-- Contributor is an editorial entitlement, not an admin role or room-level role.
create function public.manage_editorial_user(p_user uuid,p_role text,p_active boolean) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 if p_user=auth.uid() then raise exception 'Cannot change your own administrative access'; end if;
 if p_role not in ('admin','user','contributor') or p_role is null or p_active is null then raise exception 'Invalid role'; end if;
 update profiles set role=case when p_role='admin' then 'admin' else 'user' end,is_active=p_active where id=p_user;
 if not found then raise exception 'User not found'; end if;
 if p_role='contributor' then perform public.manage_contributor(p_user,'approved','Assigned by administrator');
 elsif p_role='user' and exists(select 1 from contributor_access where user_id=p_user and status='approved') then perform public.manage_contributor(p_user,'suspended','Contributor role removed by administrator'); end if;
 insert into editorial_activity(actor_id,author_id,action,feedback) values(auth.uid(),p_user,'user_role_changed',p_role||' / '||case when p_active then 'active' else 'inactive' end);
end $$;
create function public.save_public_author(p_name text,p_bio text,p_photo text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not public.is_contributor() then raise exception 'Contributor access required'; end if;
 if length(trim(coalesce(p_name,''))) not between 2 and 100 or length(coalesce(p_bio,''))>1500 or (coalesce(p_photo,'')<>'' and (p_photo !~* '^https://' or length(p_photo)>1000)) then raise exception 'Invalid public profile'; end if;
 insert into author_profiles(user_id,name,bio,photo_url) values(auth.uid(),trim(p_name),coalesce(p_bio,''),nullif(p_photo,''))
 on conflict(user_id) do update set name=excluded.name,bio=excluded.bio,photo_url=excluded.photo_url,updated_at=now();
end $$;

-- Store an entire validated revision. Optimistic concurrency prevents an autosave
-- from overwriting an article just submitted or reviewed in another browser tab.
create function public.save_article_revision(p_id bigint,p_version int,p_content jsonb,p_submit boolean) returns jsonb
language plpgsql security definer set search_path=public as $$
declare r article_submissions; v_title text; v_slug text; v_tags jsonb;
begin
 if not public.is_contributor() then raise exception 'Contributor access required'; end if;
 if jsonb_typeof(p_content) is distinct from 'object' or length(p_content::text)>250000 then raise exception 'Invalid article content'; end if;
 v_title:=trim(coalesce(p_content->>'title','')); v_slug:=trim(coalesce(p_content->>'slug','')); v_tags:=coalesce(p_content->'tag_ids','[]');
 if length(v_title)>200 or length(v_slug)>120 or length(coalesce(p_content->>'summary',''))>2000 or length(coalesce(p_content->>'body_markdown',''))>100000 or length(coalesce(p_content->>'seo_title',''))>200 or length(coalesce(p_content->>'seo_description',''))>500 or jsonb_typeof(v_tags) is distinct from 'array' or jsonb_array_length(v_tags)>30 then raise exception 'Article fields exceed limits'; end if;
 if coalesce(p_content->>'format','') not in ('','test','odi','t20i','t20_league','general') then raise exception 'Invalid format'; end if;
 if coalesce(p_content->>'cover_image_url','')<>'' and (p_content->>'cover_image_url' !~* '^https://' or length(p_content->>'cover_image_url')>1000) then raise exception 'Use an HTTPS cover image'; end if;
 if exists(select 1 from jsonb_array_elements_text(v_tags) t where t !~ '^[0-9]{1,12}$' or not exists(select 1 from tags where id::text=t)) then raise exception 'Unknown tag'; end if;
 if coalesce(p_content->>'category_id','')<>'' and not exists(select 1 from article_categories where id::text=p_content->>'category_id' and is_active) then raise exception 'Unknown category'; end if;
 if p_submit and (v_title='' or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(trim(coalesce(p_content->>'body_markdown','')))<20 or not exists(select 1 from author_profiles where user_id=auth.uid())) then raise exception 'Complete your public author profile, title, slug and article body before submitting'; end if;
 if p_id is not null then
  select * into r from article_submissions where id=p_id and author_id=auth.uid() for update;
  if not found then raise exception 'Submission not found'; end if;
  if r.version is distinct from p_version then raise exception 'Submission changed; reload before saving'; end if;
  if r.status in ('submitted','in_review') then raise exception 'Article is locked during review'; end if;
 else
  insert into article_submissions(author_id) values(auth.uid()) returning * into r;
 end if;
 if p_submit and exists(select 1 from articles a where a.slug=v_slug and a.id is distinct from r.article_id) then raise exception 'Article slug is already in use'; end if;
 -- Preserve existing live URLs when submitting a revision of a published article.
 if r.article_id is not null and exists(select 1 from articles a where a.id=r.article_id and a.slug<>v_slug) then raise exception 'Published article slug cannot change'; end if;
 update article_submissions set content=p_content,status=case when p_submit then 'submitted' else 'draft' end,version=version+1,updated_at=now(),submitted_at=case when p_submit then now() else submitted_at end where id=r.id returning * into r;
 if p_submit then insert into editorial_activity(actor_id,author_id,submission_id,action,snapshot) values(auth.uid(),auth.uid(),r.id,'submitted',r.content); end if;
 return jsonb_build_object('id',r.id,'version',r.version,'status',r.status);
end $$;
create function public.review_article_revision(p_id bigint,p_version int,p_decision text,p_feedback text) returns bigint
language plpgsql security definer set search_path=public as $$
declare r article_submissions; c jsonb; aid bigint;
begin
 if not public.is_admin() then raise exception 'Admin required'; end if;
 select * into r from article_submissions where id=p_id for update;
 if not found or r.version is distinct from p_version or r.status not in ('submitted','in_review') then raise exception 'Submission changed or is not awaiting review'; end if;
 if p_decision not in ('in_review','changes_requested','rejected','approved') or p_decision is null or length(coalesce(p_feedback,''))>3000 then raise exception 'Invalid review decision'; end if;
 if p_decision in ('changes_requested','rejected') and length(trim(coalesce(p_feedback,'')))=0 then raise exception 'Provide review feedback'; end if;
 aid:=r.article_id; c:=r.content;
 if p_decision='approved' then
  if not exists(select 1 from profiles p left join contributor_access x on p.id=x.user_id where p.id=r.author_id and p.is_active and (p.role='admin' or x.status='approved')) then raise exception 'Author access is not approved'; end if;
  if aid is null then
   insert into articles(author_id,title,slug,summary,body_markdown,category_id,format,cover_image_url,seo_title,seo_description,status,published_at)
   values(r.author_id,c->>'title',c->>'slug',c->>'summary',c->>'body_markdown',nullif(c->>'category_id','')::bigint,nullif(c->>'format',''),nullif(c->>'cover_image_url',''),nullif(c->>'seo_title',''),nullif(c->>'seo_description',''),'published',now()) returning id into aid;
  else
   update articles set title=c->>'title',summary=c->>'summary',body_markdown=c->>'body_markdown',category_id=nullif(c->>'category_id','')::bigint,format=nullif(c->>'format',''),cover_image_url=nullif(c->>'cover_image_url',''),seo_title=nullif(c->>'seo_title',''),seo_description=nullif(c->>'seo_description',''),status='published',published_at=coalesce(published_at,now()),updated_at=now() where id=aid and author_id=r.author_id;
   if not found then raise exception 'Published article no longer belongs to this author'; end if;
  end if;
  delete from article_tags where article_id=aid;
  insert into article_tags(article_id,tag_id) select distinct aid,t::bigint from jsonb_array_elements_text(coalesce(c->'tag_ids','[]')) t;
 end if;
 update article_submissions set article_id=aid,status=p_decision,feedback=coalesce(p_feedback,''),updated_at=now(),version=version+1 where id=r.id;
 insert into editorial_activity(actor_id,author_id,submission_id,action,feedback,snapshot) values(auth.uid(),r.author_id,r.id,p_decision,coalesce(p_feedback,''),c);
 insert into contributor_notifications(user_id,submission_id,message) values(r.author_id,r.id,'Article "'||left(coalesce(c->>'title','Untitled'),200)||'": '||replace(p_decision,'_',' ')||'. '||coalesce(p_feedback,''));
 return aid;
end $$;
-- Start an editable revision of an existing article owned by this contributor,
-- including articles originally created in the admin editor.
create function public.open_article_revision(p_article bigint) returns bigint language plpgsql security definer set search_path=public as $$
declare a articles; sid bigint;
begin
 if not public.is_contributor() then raise exception 'Contributor access required'; end if;
 select * into a from articles where id=p_article and author_id=auth.uid();
 if not found then raise exception 'Article not found'; end if;
 insert into article_submissions(author_id,article_id,status,content)
 values(auth.uid(),a.id,'draft',jsonb_build_object('title',a.title,'slug',a.slug,'summary',a.summary,'body_markdown',a.body_markdown,'format',a.format,'category_id',a.category_id,'cover_image_url',a.cover_image_url,'seo_title',a.seo_title,'seo_description',a.seo_description,'tag_ids',(select coalesce(jsonb_agg(tag_id),'[]') from article_tags where article_id=a.id)))
 on conflict(article_id) do nothing returning id into sid;
 if sid is null then select id into sid from article_submissions where article_id=a.id and author_id=auth.uid(); end if;
 return sid;
end $$;
create function public.mark_editorial_notifications() returns void language sql security definer set search_path=public as $$
 update contributor_notifications set read_at=now() where user_id=auth.uid() and read_at is null and public.editorial_active()
$$;
create function public.toggle_article_bookmark(p_article bigint,p_save boolean) returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.editorial_active() then raise exception 'Sign in with an active account'; end if;
 if p_save then
  if not exists(select 1 from articles where id=p_article and status='published') then raise exception 'Article not available'; end if;
  insert into article_bookmarks(user_id,article_id) values(auth.uid(),p_article) on conflict do nothing;
 else delete from article_bookmarks where user_id=auth.uid() and article_id=p_article; end if;
end $$;

create function public.record_article_view(p_article bigint,p_visitor uuid) returns bigint
language plpgsql security definer set search_path=public as $$
declare k text; n bigint;
begin
 if p_visitor is null then return null; end if;
 if not exists(select 1 from articles where id=p_article and status='published') then return null; end if;
 k:=md5(case when auth.uid() is null then 'visitor:'||p_visitor::text else 'user:'||auth.uid()::text end);
 insert into article_view_events(article_id,visitor_key,bucket) values(p_article,k,to_timestamp(floor(extract(epoch from now())/1800)*1800)) on conflict do nothing;
 if found then update articles set view_count=view_count+1 where id=p_article returning view_count into n;
 else select view_count into n from articles where id=p_article; end if;
 return n;
end $$;
create function public.trending_article_ids(p_limit int default 6) returns table(id bigint,recent_views bigint)
language sql stable security definer set search_path=public as $$
 select a.id,count(v.article_id) from articles a left join article_view_events v on v.article_id=a.id and v.viewed_at>=now()-interval '7 days'
 where a.status='published' group by a.id order by count(v.article_id) desc,a.published_at desc nulls last,a.id desc limit greatest(1,least(coalesce(p_limit,6),24))
$$;
-- Analytics use server-side ownership, and aggregate before returning data.
create function public.editorial_analytics(p_from date,p_to date,p_admin boolean default false) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare lo timestamptz; hi timestamptz; result jsonb;
begin
 if p_admin then if not public.is_admin() then raise exception 'Admin required'; end if;
 elsif not public.is_contributor() then raise exception 'Contributor access required'; end if;
 if p_from is null or p_to is null or p_from>p_to or p_to-p_from>366 then raise exception 'Select a date range of up to 367 days'; end if;
 lo:=p_from::timestamp at time zone 'Asia/Kolkata'; hi:=(p_to+1)::timestamp at time zone 'Asia/Kolkata';
 with owned as (select a.id,a.title,a.slug,a.status,a.author_id,a.view_count,a.created_at,a.published_at,coalesce(c.name,'Uncategorised') category,coalesce(ap.name,'CricketIQ Editorial') author
 from articles a left join article_categories c on c.id=a.category_id left join author_profiles ap on ap.user_id=a.author_id where p_admin or a.author_id=auth.uid()),
 period as (select v.* from article_view_events v join owned o on o.id=v.article_id where v.viewed_at>=lo and v.viewed_at<hi),
 totals as (select article_id,count(*) views,count(distinct visitor_key) readers from period group by article_id),
 daily as (select (viewed_at at time zone 'Asia/Kolkata')::date as view_day,count(*) views from period group by 1)
 select jsonb_build_object('totalViews',coalesce((select sum(view_count) from owned),0),'periodViews',(select count(*) from period),'readers',(select count(distinct visitor_key) from period),
 'previousViews',(select count(*) from article_view_events v join owned o on o.id=v.article_id where v.viewed_at>=lo-(hi-lo) and v.viewed_at<lo),
 'articles',coalesce((select jsonb_agg(to_jsonb(o)||jsonb_build_object('views',coalesce(t.views,0),'readers',coalesce(t.readers,0)) order by o.created_at desc) from owned o left join totals t on t.article_id=o.id),'[]'),
 'daily',coalesce((select jsonb_agg(jsonb_build_object('date',d::date,'views',coalesce(x.views,0)) order by d) from generate_series(p_from::timestamp,p_to::timestamp,'1 day') d left join daily x on x.view_day=d::date),'[]')) into result;
 return result;
end $$;

create function public.popular_article_authors(p_limit int default 6) returns table(user_id uuid,name text,bio text,photo_url text,views bigint,articles bigint)
language sql stable security definer set search_path=public as $$
 select p.user_id,p.name,p.bio,p.photo_url,coalesce(sum(a.view_count),0)::bigint,count(a.id)
 from author_profiles p join articles a on a.author_id=p.user_id and a.status='published'
 group by p.user_id order by sum(a.view_count) desc,count(a.id) desc,p.name limit greatest(1,least(coalesce(p_limit,6),24))
$$;
grant execute on function public.popular_article_authors(int) to anon,authenticated;
create function public.history_for_day(p_month int,p_day int) returns setof public.cricket_history_events
language sql stable security invoker set search_path=public as $$
 select * from cricket_history_events where is_published and extract(month from event_date)=p_month and extract(day from event_date)=p_day order by event_date desc,id desc
$$;
-- Storage objects are public cover images only, not private draft text. Limit
-- uploads to the signed-in contributor's own directory and image MIME types.
do $$ begin
 if to_regclass('storage.buckets') is not null and to_regclass('storage.objects') is not null then
  insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('article-covers','article-covers',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
  execute 'create policy contributor_cover_insert on storage.objects for insert to authenticated with check (bucket_id=''article-covers'' and public.is_contributor() and split_part(name,''/'',1)=auth.uid()::text)';
 end if;
end $$;

-- Explicit ACLs: public access is limited to the published catalog/history and
-- view-recording/aggregate trending. Mutation and private analytics RPCs require auth.
revoke execute on function public.is_contributor(),public.editorial_active(),public.request_contributor(text,text,text),public.manage_contributor(uuid,text,text),public.manage_editorial_user(uuid,text,boolean),public.save_public_author(text,text,text),public.save_article_revision(bigint,int,jsonb,boolean),public.review_article_revision(bigint,int,text,text),public.open_article_revision(bigint),public.mark_editorial_notifications(),public.toggle_article_bookmark(bigint,boolean),public.editorial_analytics(date,date,boolean) from public,anon;
grant execute on function public.is_contributor(),public.editorial_active(),public.request_contributor(text,text,text),public.manage_contributor(uuid,text,text),public.manage_editorial_user(uuid,text,boolean),public.save_public_author(text,text,text),public.save_article_revision(bigint,int,jsonb,boolean),public.review_article_revision(bigint,int,text,text),public.open_article_revision(bigint),public.mark_editorial_notifications(),public.toggle_article_bookmark(bigint,boolean),public.editorial_analytics(date,date,boolean) to authenticated;
grant execute on function public.record_article_view(bigint,uuid),public.trending_article_ids(int),public.history_for_day(int,int) to anon,authenticated;
commit;
