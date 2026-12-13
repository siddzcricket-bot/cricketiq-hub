-- 0001_core_schema.sql: users, articles, categories, tags

-- 1. Profiles: one row per user, linked to Supabase's built-in auth.users table
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Helper: is the logged-in user an active admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  );
$$;

-- 3. Create a profile automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 4. Stop normal users from changing their own role or active status
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.is_admin()
     and (new.role is distinct from old.role
          or new.is_active is distinct from old.is_active) then
    raise exception 'Only admins can change roles or account status';
  end if;
  return new;
end;
$$;

create trigger protect_profile_fields_trigger
before update on public.profiles
for each row execute function public.protect_profile_fields();

-- 5. Article categories (managed from the admin dashboard later)
create table public.article_categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. Articles
create table public.articles (
  id bigint generated always as identity primary key,
  title text not null,
  slug text not null unique,
  summary text,
  body_markdown text not null default '',
  cover_image_url text,
  category_id bigint references public.article_categories (id) on delete set null,
  format text check (format in ('test', 'odi', 't20i', 't20_league', 'general')),
  author_id uuid references public.profiles (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  seo_title text,
  seo_description text,
  is_demo boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Tags and the article-tag link table
create table public.tags (
  id bigint generated always as identity primary key,
  name text not null unique,
  slug text not null unique
);

create table public.article_tags (
  article_id bigint not null references public.articles (id) on delete cascade,
  tag_id bigint not null references public.tags (id) on delete cascade,
  primary key (article_id, tag_id)
);

-- 8. Indexes for common queries
create index articles_status_published_idx on public.articles (status, published_at desc);
create index articles_category_idx on public.articles (category_id);
create index article_tags_tag_idx on public.article_tags (tag_id);

-- 9. Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.article_categories enable row level security;
alter table public.articles enable row level security;
alter table public.tags enable row level security;
alter table public.article_tags enable row level security;

-- 10. Access rules
create policy "Users see own profile; admins see all"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "Users update own profile; admins update any"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy "Admins delete profiles"
  on public.profiles for delete
  using (public.is_admin());

create policy "Anyone reads active categories; admins read all"
  on public.article_categories for select
  using (is_active or public.is_admin());

create policy "Admins manage categories"
  on public.article_categories for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Anyone reads published articles; admins read all"
  on public.articles for select
  using (status = 'published' or public.is_admin());

create policy "Admins manage articles"
  on public.articles for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Anyone reads tags"
  on public.tags for select
  using (true);

create policy "Admins manage tags"
  on public.tags for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Anyone reads article tags"
  on public.article_tags for select
  using (true);

create policy "Admins manage article tags"
  on public.article_tags for all
  using (public.is_admin())
  with check (public.is_admin());