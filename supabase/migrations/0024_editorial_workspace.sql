-- Admin-only workflow events, personal read state, scheduled drafts and revision snapshots.
begin;
create table if not exists public.admin_notifications (
  id bigint generated always as identity primary key,
  message text not null, destination text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.admin_notification_reads (
  admin_id uuid not null references public.profiles(id) on delete cascade,
  notification_id bigint not null references public.admin_notifications(id) on delete cascade,
  primary key (admin_id, notification_id)
);
alter table public.admin_notifications enable row level security;
alter table public.admin_notification_reads enable row level security;
create policy admin_notification_select on public.admin_notifications for select to authenticated using(public.is_admin());
create policy own_admin_reads on public.admin_notification_reads for select to authenticated using(public.is_admin() and admin_id=auth.uid());
grant select on public.admin_notifications,public.admin_notification_reads to authenticated;
create function public.admin_notification_feed() returns jsonb
language plpgsql stable security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  return jsonb_build_object(
    'unread',(select count(*) from admin_notifications n where not exists(select 1 from admin_notification_reads r where r.admin_id=auth.uid() and r.notification_id=n.id)),
    'items',coalesce((select jsonb_agg(to_jsonb(x) order by x.id desc) from
      (select n.*,exists(select 1 from admin_notification_reads r where r.admin_id=auth.uid() and r.notification_id=n.id) as read
       from admin_notifications n order by n.id desc limit 30) x),'[]'::jsonb));
end $$;
create function public.mark_admin_notifications_read(p_through bigint) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  insert into admin_notification_reads(admin_id,notification_id)
  select auth.uid(),id from admin_notifications where id<=p_through on conflict do nothing;
end $$;
revoke all on function public.admin_notification_feed(),public.mark_admin_notifications_read(bigint) from public,anon;
grant execute on function public.admin_notification_feed(),public.mark_admin_notifications_read(bigint) to authenticated;

create function public.notify_editorial_workflow() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_table_name='contributor_access' and new.status='pending' then
    if tg_op='INSERT' or old.status is distinct from new.status then
      insert into admin_notifications(message,destination) values('New contributor access application','/admin/contributors?tab=requests&status=pending');
    end if;
  elsif tg_table_name='article_submissions' and new.status='submitted' then
    if tg_op='INSERT' or old.status is distinct from new.status then
      insert into admin_notifications(message,destination) values('Article awaiting editorial review: '||left(coalesce(to_jsonb(new)->'content'->>'title','Untitled article'),200),'/admin/contributors?tab=review');
    end if;
  end if;
  return new;
end $$;
create trigger admin_contributor_notification after insert or update of status on public.contributor_access for each row execute function public.notify_editorial_workflow();
create trigger admin_submission_notification after insert or update of status on public.article_submissions for each row execute function public.notify_editorial_workflow();
-- Include work already awaiting a decision at migration time.
insert into public.admin_notifications(message,destination)
select 'Contributor access application awaiting review','/admin/contributors?tab=requests&status=pending' from public.contributor_access where status='pending';
insert into public.admin_notifications(message,destination)
select 'Article awaiting editorial review: '||left(coalesce(content->>'title','Untitled article'),200),'/admin/contributors?tab=review' from public.article_submissions where status in ('submitted','in_review');

alter table public.articles add column scheduled_at timestamptz,
  add column is_featured boolean not null default false,
  add column is_breaking boolean not null default false;
create index curated_articles_idx on public.articles(is_breaking desc,published_at desc) where status='published' and (is_featured or is_breaking);
-- The homepage reads the administrator's curated flags, not contributor body markers.
create function public.curated_article() returns jsonb language sql stable security invoker set search_path=public as $$
  select to_jsonb(c)||jsonb_build_object('featured',a.is_featured,'breaking',a.is_breaking)
  from article_public_catalog c join articles a on a.id=c.id
  where a.is_featured or a.is_breaking
  order by a.is_breaking desc,a.published_at desc limit 1
$$;
grant execute on function public.curated_article() to anon,authenticated;
create index article_schedule_idx on public.articles(scheduled_at) where status='draft' and scheduled_at is not null;
create table public.article_revision_history (
  id bigint generated always as identity primary key,
  article_id bigint not null references public.articles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  snapshot jsonb not null, created_at timestamptz not null default now()
);
alter table public.article_revision_history enable row level security;
create policy revision_admin_read on public.article_revision_history for select to authenticated using(public.is_admin());
grant select on public.article_revision_history to authenticated;
create index article_revision_lookup on public.article_revision_history(article_id,id desc);
create function public.snapshot_article_revision() returns trigger language plpgsql security definer set search_path=public as $$
begin
  -- View increments and timestamps alone do not produce editorial revisions.
  if (to_jsonb(old)-'view_count'-'updated_at') is distinct from (to_jsonb(new)-'view_count'-'updated_at') then
    insert into article_revision_history(article_id,actor_id,snapshot)
    values(old.id,auth.uid(),to_jsonb(old)||jsonb_build_object('tag_ids',coalesce((select jsonb_agg(tag_id) from article_tags where article_id=old.id),'[]'::jsonb)));
  end if;
  if new.status='published' then new.scheduled_at=null; end if;
  return new;
end $$;
create trigger article_revision_snapshot before update on public.articles for each row execute function public.snapshot_article_revision();
create function public.publish_scheduled_articles() returns integer language plpgsql security definer set search_path=public as $$
declare item record; total integer=0;
begin
  for item in update articles set status='published',published_at=coalesce(published_at,now()),updated_at=now(),scheduled_at=null
    where status='draft' and scheduled_at<=now() returning id,title
  loop
    insert into admin_notifications(message,destination) values('Scheduled article published: '||left(item.title,200),'/admin/articles/'||item.id||'/edit');
    total=total+1;
  end loop;
  return total;
end $$;
revoke all on function public.publish_scheduled_articles() from public,anon,authenticated;
-- Existing contributor image policy also authorizes admins via is_contributor().
-- Allow listing of each writer's own media only.
create policy own_article_media_list on storage.objects for select to authenticated
using(bucket_id='article-covers' and public.is_contributor() and split_part(name,'/',1)=auth.uid()::text);
commit;
