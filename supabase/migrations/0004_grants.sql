-- 0004_grants.sql: table-level permissions.
-- RLS policies decide WHICH rows a role can see or change.
-- These grants decide WHICH tables each role may touch at all.
-- Safe to run more than once.

grant usage on schema public to anon, authenticated;

-- Public visitors (anon): read-only, and only what the policies allow
grant select on public.article_categories, public.articles, public.tags, public.article_tags to anon;
grant select on public.quiz_categories, public.quiz_questions, public.quiz_options to anon;
grant execute on function public.check_answer(bigint, bigint) to anon;

-- Signed-in users: read and write, with RLS limiting each row
grant select, insert, update, delete on
  public.profiles,
  public.article_categories,
  public.articles,
  public.tags,
  public.article_tags,
  public.quiz_categories,
  public.quiz_questions,
  public.quiz_options,
  public.quiz_answer_keys,
  public.quiz_attempts,
  public.quiz_answers,
  public.user_achievements
to authenticated;

-- Identity columns (auto-numbered IDs) need access to their sequences for inserts
grant usage, select on all sequences in schema public to authenticated;