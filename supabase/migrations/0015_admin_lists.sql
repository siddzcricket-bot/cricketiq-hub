-- 0015_admin_lists.sql: per-category article counts for the admin list.
-- Runs with the caller's permissions, so row security still applies.
create or replace function public.admin_article_category_counts(
  p_status text default null,
  p_format text default null,
  p_q text default null
)
returns table (category_id bigint, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select a.category_id, count(*)::bigint
  from public.articles a
  where public.is_admin()
    and (p_status is null or a.status = p_status)
    and (p_format is null or a.format = p_format)
    and (p_q is null or (a.title ilike '%' || p_q || '%' or a.slug ilike '%' || p_q || '%'))
  group by a.category_id;
$$;

revoke all on function public.admin_article_category_counts(text, text, text) from public, anon;
grant execute on function public.admin_article_category_counts(text, text, text) to authenticated;