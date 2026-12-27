-- Administrators may publish their own writing without an editorial submission.
-- Contributors still use the existing submission and administrator review RPCs.
begin;

create function public.publish_own_admin_article_revision(
  p_id bigint, p_version int, p_content jsonb
) returns jsonb
language plpgsql security definer set search_path=public as $$
declare
  r article_submissions;
  c jsonb;
  saved jsonb;
  aid bigint;
  v_slug text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Admin required';
  end if;

  -- Permit an administrator to publish their own previously submitted work.
  -- The lock prevents a concurrent editor or reviewer from changing its version.
  if p_id is not null then
    select * into r from article_submissions
      where id=p_id and author_id=auth.uid() for update;
    if not found then raise exception 'Submission not found'; end if;
    if r.version is distinct from p_version then
      raise exception 'Submission changed; reload before saving';
    end if;
    if r.status in ('submitted','in_review') then
      update article_submissions set status='draft' where id=r.id;
    end if;
  end if;

  -- Reuse the normal draft validation (field limits, formats, tags, categories,
  -- image URL, ownership and version). Do not submit or send approval alerts.
  saved := public.save_article_revision(p_id,p_version,p_content,false);
  select * into r from article_submissions where id=(saved->>'id')::bigint;
  c := r.content;
  v_slug := trim(coalesce(c->>'slug',''));
  if trim(coalesce(c->>'title',''))='' or v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or length(trim(coalesce(c->>'body_markdown','')))<20 then
    raise exception 'Complete the title, slug and article body before publishing';
  end if;
  if exists(select 1 from articles a where a.slug=v_slug and a.id is distinct from r.article_id) then
    raise exception 'Article slug is already in use';
  end if;

  aid := r.article_id;
  if aid is null then
    insert into articles(author_id,title,slug,summary,body_markdown,category_id,format,
      cover_image_url,seo_title,seo_description,status,published_at)
    values(r.author_id,trim(c->>'title'),v_slug,c->>'summary',c->>'body_markdown',
      nullif(c->>'category_id','')::bigint,nullif(c->>'format',''),
      nullif(c->>'cover_image_url',''),nullif(c->>'seo_title',''),
      nullif(c->>'seo_description',''),'published',now()) returning id into aid;
  else
    update articles set title=trim(c->>'title'),summary=c->>'summary',
      body_markdown=c->>'body_markdown',category_id=nullif(c->>'category_id','')::bigint,
      format=nullif(c->>'format',''),cover_image_url=nullif(c->>'cover_image_url',''),
      seo_title=nullif(c->>'seo_title',''),seo_description=nullif(c->>'seo_description',''),
      status='published',published_at=coalesce(published_at,now()),updated_at=now()
      where id=aid and author_id=r.author_id;
    if not found then raise exception 'Published article no longer belongs to this author'; end if;
  end if;

  delete from article_tags where article_id=aid;
  insert into article_tags(article_id,tag_id)
    select distinct aid,t::bigint from jsonb_array_elements_text(coalesce(c->'tag_ids','[]')) t;

  -- Retain the existing terminal revision status for compatibility with the
  -- studio and moderation dashboard. The audit records direct publication.
  update article_submissions set article_id=aid,status='approved',feedback='',
    updated_at=now(),version=version+1 where id=r.id returning * into r;
  insert into editorial_activity(actor_id,author_id,submission_id,action,snapshot)
    values(auth.uid(),r.author_id,r.id,'admin_direct_publish',c);
  return jsonb_build_object('id',r.id,'version',r.version,'status',r.status,'slug',v_slug);
end $$;

revoke all on function public.publish_own_admin_article_revision(bigint,int,jsonb) from public,anon;
grant execute on function public.publish_own_admin_article_revision(bigint,int,jsonb) to authenticated;
commit;
